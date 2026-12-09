import { S, day, peekDay, sem, subjById } from './store.js';
import { dkey, addDays, atTime, hm, minsToT, nowMins, dateToT, parseKey, diffDays, weekKey, weekStart, nid, DAYS_FULL, fmt12 } from './util.js';
import { prayerTimes, PRAYERS } from './prayer.js';

// ---------- medicine ----------
export const doseKey = (medId, t) => `${medId}@${t}`;
export function doseStatus(k, med, t) {
  const d = peekDay(k);
  if (d?.meds?.[doseKey(med.id, t)]) return 'taken';
  const today = dkey();
  if (k < today) return 'missed';
  if (k > today) return 'later';
  const n = nowMins(), m = hm(t);
  if (n < m - 30) return 'later';
  if (n <= m + 90) return 'due';
  return 'missed';
}
export function takeDose(k, med, t, on = true) {
  const d = day(k); const key = doseKey(med.id, t);
  if (on && !d.meds[key]) { d.meds[key] = Date.now(); med.stock = Math.max(0, (med.stock || 0) - (Number(med.qty) || 1)); }
  else if (!on && d.meds[key]) { delete d.meds[key]; med.stock = (med.stock || 0) + (Number(med.qty) || 1); }
}
export const daysLeft = med => { const perDay = (med.times.length || 1) * (Number(med.qty) || 1); return Math.floor((med.stock || 0) / perDay); };
export function medAdherence(days = 7) {
  let due = 0, taken = 0; const today = dkey();
  for (let i = 0; i < days; i++) {
    const k = dkey(addDays(new Date(), -i));
    if (parseKey(k) < new Date(new Date(S().createdAt).setHours(0, 0, 0, 0))) break;
    for (const m of S().meds) for (const t of m.times) {
      if (k === today && hm(t) > nowMins()) continue;
      due++; if (peekDay(k)?.meds?.[doseKey(m.id, t)]) taken++;
    }
  }
  return { due, taken, pct: due ? Math.round(taken / due * 100) : 100 };
}
export function medStreak() { // consecutive days (ending yesterday or today if complete) with all doses
  let s = 0; const today = dkey();
  for (let i = 0; i < 400; i++) {
    const k = dkey(addDays(new Date(), -i)); const d = peekDay(k);
    const all = S().meds.every(m => m.times.every(t => d?.meds?.[doseKey(m.id, t)]));
    if (all) s++; else if (k === today) continue; else break;
  }
  return s;
}

// ---------- streak helpers ----------
export function streak(test, { allowTodayPending = true } = {}) {
  let s = 0; const today = dkey();
  for (let i = 0; i < 400; i++) {
    const k = dkey(addDays(new Date(), -i));
    if (test(peekDay(k), k)) s++;
    else if (k === today && allowTodayPending) continue;
    else break;
  }
  return s;
}
export const waterStreak = () => streak(d => (d?.water || 0) >= S().settings.waterGoal);
export const cleanStreak = () => streak(d => d?.food && !d.food.junk);
export const prayerCount = k => PRAYERS.filter(p => peekDay(k)?.prayers?.[p.key]).length;

// ---------- health ----------
// Wellness score 0-100 from check-in
export function wellness(c) {
  if (!c) return null;
  let s = (c.feel - 1) / 4 * 40;                 // 0-40
  s += (c.energy - 1) / 4 * 15;                  // 0-15
  s += (10 - (c.pain || 0)) / 10 * 15;           // 0-15
  const f = Number(c.freq || 0); s += f <= 3 ? 15 : f <= 5 ? 10 : f <= 8 ? 4 : 0; // 0-15
  s += c.blood === 'none' ? 10 : c.blood === 'trace' ? 4 : 0; // 0-10
  s += c.urgency ? 0 : 5;
  return Math.round(s);
}
export function healthSeries(n = 30) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) { const k = dkey(addDays(new Date(), -i)); const c = peekDay(k)?.checkin; out.push({ k, score: wellness(c), freq: c ? Number(c.freq) : null }); }
  return out;
}
export function recoveryStatus() {
  const s = healthSeries(14).map(x => x.score);
  const avg = a => { const v = a.filter(x => x != null); return v.length ? v.reduce((p, c) => p + c, 0) / v.length : null; };
  const recent = avg(s.slice(7)), prev = avg(s.slice(0, 7));
  const n = s.slice(7).filter(x => x != null).length;
  let label = 'Not enough data', tone = '';
  if (recent != null && prev != null && n >= 3) {
    const d = recent - prev;
    if (d >= 6) { label = 'Improving'; tone = 'g'; } else if (d <= -6) { label = 'Getting worse'; tone = 'b'; } else { label = 'Stable'; tone = 'bl'; }
  } else if (recent != null) { label = recent >= 70 ? 'Doing well' : recent >= 45 ? 'Moderate' : 'Rough patch'; tone = recent >= 70 ? 'g' : recent >= 45 ? 'w' : 'b'; }
  return { recent: recent == null ? null : Math.round(recent), prev: prev == null ? null : Math.round(prev), label, tone };
}
export function flareWarning() {
  const last = [];
  for (let i = 0; i < 4; i++) { const c = peekDay(dkey(addDays(new Date(), -i)))?.checkin; if (c) last.push(c); }
  if (last.length < 2) return null;
  const blood = last.filter(c => c.blood === 'visible').length;
  const high = last.filter(c => Number(c.freq) >= 6).length;
  const low = last.filter(c => wellness(c) < 35).length;
  if (blood >= 2 || high >= 3 || low >= 3) return 'Your last few check-ins show signs that could mean a flare (more frequency / blood / low scores). Consider contacting your gastroenterologist rather than waiting it out.';
  return null;
}
export function workoutWeek() {
  const ws = weekStart(); let min = 0, sessions = 0;
  for (let i = 0; i < 7; i++) { const d = peekDay(dkey(addDays(ws, i))); for (const w of d?.workouts || []) { min += Number(w.min) || 0; sessions++; } }
  return { min, sessions };
}
export function workoutSuggestion() {
  const c = peekDay(dkey())?.checkin || peekDay(dkey(addDays(new Date(), -1)))?.checkin;
  const sc = wellness(c);
  if (sc == null) return { level: 'normal', text: 'Do a check-in to get a workout matched to how your body feels.' };
  if (sc < 40) return { level: 'rest', text: 'Rough day — rest, or a gentle 10–15 min walk / stretching only. Stay hydrated.' };
  if (sc < 65) return { level: 'light', text: 'Go light today: 20–30 min walk, yoga or light bodyweight work.' };
  return { level: 'normal', text: 'You’re feeling good — a normal gym session or sport is fine. Hydrate before & after.' };
}

// ---------- uni ----------
export const upcomingTasks = (days = 60) => {
  const today = dkey(), lim = dkey(addDays(new Date(), days));
  return (sem()?.tasks || []).filter(t => !t.done && t.date >= today && t.date <= lim).sort((a, b) => a.date.localeCompare(b.date));
};
export const overdueTasks = () => (sem()?.tasks || []).filter(t => !t.done && t.date < dkey());
export const classesOn = date => (sem()?.timetable || []).filter(c => Number(c.day) === date.getDay()).sort((a, b) => hm(a.start) - hm(b.start));
export function quizCheckNeeded() {
  const s = sem(); if (!s) return false;
  const wk = weekKey(new Date()); const dow = new Date().getDay();
  // ask on Sunday evening for the coming week, or on any weekday if this week not answered yet
  if (dow === 0 && nowMins() >= hm('17:00')) return !s.quizChecks.includes(weekKey(addDays(new Date(), 1)));
  return !s.quizChecks.includes(wk);
}
export const quizCheckTargetWeek = () => (new Date().getDay() === 0 ? weekKey(addDays(new Date(), 1)) : weekKey(new Date()));
export function studyWeek() {
  const ws = weekStart(); const per = {}; let total = 0;
  for (let i = 0; i < 7; i++) for (const s of peekDay(dkey(addDays(ws, i)))?.study || []) if (s.done) { per[s.subjectId] = (per[s.subjectId] || 0) + s.min; total += s.min; }
  return { per, total };
}
export function suggestSubject() {
  const up = upcomingTasks(7)[0]; if (up) return { id: up.subjectId, why: `${up.type} on ${DAYS_FULL[parseKey(up.date).getDay()]}` };
  const subs = sem()?.subjects || []; if (!subs.length) return null;
  const { per } = studyWeek();
  const s = [...subs].sort((a, b) => (per[a.id] || 0) / a.ch - (per[b.id] || 0) / b.ch)[0];
  return { id: s.id, why: 'least studied this week' };
}

// ---------- timeline ----------
export function timeline(date = new Date()) {
  const st = S().settings, k = dkey(date), items = [];
  const pt = prayerTimes(date, st);
  for (const p of pt) items.push({ m: hm(dateToT(p.time)), kind: 'prayer', icon: '🕌', title: p.name, key: p.key, done: !!peekDay(k)?.prayers?.[p.key], dur: 20 });
  const meals = { breakfast: '🍳', lunch: '🍛', dinner: '🍲' };
  for (const [name, [a, b]] of Object.entries(st.mess)) items.push({ m: hm(a), end: hm(b), kind: 'mess', icon: meals[name], title: `Mess ${name}`, sub: `${fmt12(a)} – ${fmt12(b)}`, dur: 0 });
  for (const med of S().meds) for (const t of med.times) items.push({ m: hm(t), kind: 'med', icon: '💊', title: med.name, sub: med.dose, med, t, status: doseStatus(k, med, t), dur: 0 });
  for (const c of classesOn(date)) { const s = subjById(c.subjectId); items.push({ m: hm(c.start), end: hm(c.end), kind: 'class', icon: c.kind === 'Lab' ? '🧪' : '📚', title: s?.name || 'Class', sub: `${fmt12(c.start)}–${fmt12(c.end)}${c.room ? ' · ' + c.room : ''}`, dur: hm(c.end) - hm(c.start), color: s?.color }); }
  for (const s of peekDay(k)?.study || []) { const sj = subjById(s.subjectId); items.push({ m: hm(s.start), end: hm(s.start) + s.min, kind: 'study', icon: '📖', title: `Study ${sj?.code || ''}`, sub: `${s.min} min`, done: s.done, ref: s, dur: s.min }); }
  for (const t of (sem()?.tasks || []).filter(t => t.date === k && !t.done)) { const sj = subjById(t.subjectId); items.push({ m: t.time ? hm(t.time) : 9 * 60, kind: 'task', icon: '📝', title: `${t.type}: ${sj?.code || ''} ${t.title || ''}`, sub: t.time ? fmt12(t.time) : 'today', dur: 0 }); }
  if (st.workoutNotif) items.push({ m: hm(st.workoutTime), kind: 'workout', icon: '🏃', title: 'Workout', sub: workoutSuggestion().level === 'rest' ? 'rest / gentle walk' : 'move your body', done: (peekDay(k)?.workouts || []).length > 0, dur: 45 });
  return items.sort((a, b) => a.m - b.m);
}

export function freeSlots(date = new Date(), minLen = 60) {
  const st = S().settings; const start = Math.max(hm('08:00'), dkey(date) === dkey() ? nowMins() + 5 : 0), end = hm(st.sleepTime) - 30;
  const busy = timeline(date).filter(i => i.dur > 0).map(i => [i.m, i.m + i.dur]);
  // meals: block 40 minutes around med times as eating
  for (const med of S().meds) for (const t of med.times) busy.push([hm(t) - 20, hm(t) + 20]);
  busy.sort((a, b) => a[0] - b[0]);
  const out = []; let cur = start;
  for (const [a, b] of busy) { if (a > cur && a - cur >= minLen) out.push([cur, a]); cur = Math.max(cur, b); }
  if (end - cur >= minLen) out.push([cur, end]);
  return out.filter(([a, b]) => b > start).map(([a, b]) => ({ start: minsToT(a), end: minsToT(b), min: b - a }));
}

// ---------- github ----------
export function ghStats() {
  const g = S().career.gh; const days = new Set(g.pushDays || []); const today = dkey();
  let streakDays = 0;
  for (let i = 0; i < 90; i++) { const k = dkey(addDays(new Date(), -i)); if (days.has(k)) streakDays++; else if (k === today) continue; else break; }
  // rhythm streak: number of consecutive "every N days" windows with at least one push
  const every = S().settings.githubEvery || 2; let rhythm = 0;
  for (let w = 0; w < 60; w++) {
    let hit = false; for (let j = 0; j < every; j++) if (days.has(dkey(addDays(new Date(), -(w * every + j))))) hit = true;
    if (hit) rhythm++; else if (w === 0) continue; else break;
  }
  const since = g.lastPush ? diffDays(g.lastPush, today) : null;
  let week = 0; for (let i = 0; i < 7; i++) if (days.has(dkey(addDays(new Date(), -i)))) week++;
  return { streakDays, rhythm, since, week, days };
}
export async function fetchGithub() {
  const g = S().career.gh, user = S().settings.githubUser.trim();
  if (!user) throw new Error('Set your GitHub username in More → Career');
  const r = await fetch(`https://api.github.com/users/${encodeURIComponent(user)}/events/public?per_page=100`, { headers: { Accept: 'application/vnd.github+json' } });
  if (r.status === 404) throw new Error(`GitHub user "${user}" not found`);
  if (!r.ok) throw new Error(`GitHub error ${r.status}`);
  const ev = await r.json();
  const days = new Set(g.pushDays || []);
  for (const e of ev) if (['PushEvent', 'CreateEvent', 'PullRequestEvent'].includes(e.type)) days.add(dkey(new Date(e.created_at)));
  const arr = [...days].sort(); g.pushDays = arr.slice(-200); g.lastPush = arr[arr.length - 1] || null; g.lastFetch = Date.now(); g.error = null;
  try { const u = await fetch(`https://api.github.com/users/${encodeURIComponent(user)}`); if (u.ok) { const j = await u.json(); g.repos = j.public_repos; g.avatar = j.avatar_url; } } catch { }
}
export function linkedinWeek() { const wk = weekKey(new Date()); return S().career.linkedin.filter(x => weekKey(parseKey(x.date)) === wk).length; }

// ---------- notifications ----------
export function buildNotifications() {
  const st = S().settings, now = Date.now() + 30000, list = [], seen = new Set();
  const add = (key, at, title, body, channelId, extra = {}, actionTypeId) => {
    if (!(at instanceof Date) || at.getTime() <= now) return;
    const id = nid(key); if (seen.has(id)) return; seen.add(id);
    const n = { id, title, body, channelId, smallIcon: 'ic_stat_lifeos', schedule: { at, allowWhileIdle: true }, extra: { key, ...extra } };
    if (actionTypeId) n.actionTypeId = actionTypeId;
    list.push(n);
  };
  const today = new Date(); today.setHours(0, 0, 0, 0);
  for (let i = 0; i < 14; i++) {
    const date = addDays(today, i), k = dkey(date), d = peekDay(k), near = i < 7;
    // medicine (14 days) + nags (7 days)
    for (const med of S().meds) for (const t of med.times) {
      if (d?.meds?.[doseKey(med.id, t)]) continue;
      const at = atTime(date, t), ex = { kind: 'med', date: k, medId: med.id, time: t };
      add(`med|${k}|${med.id}|${t}`, at, `💊 ${med.name} — time to take it`, `${med.dose}${med.note ? ' · ' + med.note : ''}`, 'meds', ex, 'MED');
      if (near && st.nag) for (const m of st.nagMins) add(`nag|${k}|${med.id}|${t}|${m}`, new Date(at.getTime() + m * 6e4), `💊 Did you take ${med.name}?`, `It was due at ${fmt12(t)}. Tap ✅ once taken.`, 'meds', ex, 'MED');
    }
    if (!near) continue;
    if (st.prayerNotif) for (const p of prayerTimes(date, st)) add(`pr|${k}|${p.key}`, new Date(p.time.getTime() + (st.prayerOffset || 0) * 6e4), `🕌 ${p.name}`, `${p.name} time — ${fmt12(dateToT(p.time))}`, 'prayer', { kind: 'prayer' });
    if (st.messNotif) for (const [name, [a, b]] of Object.entries(st.mess)) add(`mess|${k}|${name}`, atTime(date, a), `🍽️ Mess ${name} is open`, `Open till ${fmt12(b)}. Eat properly — your meds work better with food.`, 'health');
    if (st.waterNotif && !(i === 0 && (d?.water || 0) >= st.waterGoal)) {
      for (let m = hm(st.waterStart); m <= hm(st.waterEnd); m += st.waterEvery * 60) {
        const span = hm(st.waterEnd) - hm(st.waterStart) || 1;
        const target = Math.ceil(st.waterGoal * (m - hm(st.waterStart) + st.waterEvery * 60) / (span + st.waterEvery * 60));
        const have = i === 0 ? (d?.water || 0) : null;
        if (have != null && have >= target) continue;
        add(`wat|${k}|${m}`, atTime(date, minsToT(m)), '💧 Water break', have != null ? `You’re at ${have}/${st.waterGoal} glasses. Drink one now — hydration matters a lot with UC.` : `Aim for ~${target}/${st.waterGoal} glasses by now.`, 'health', { kind: 'water' }, 'WATER');
      }
    }
    if (st.classNotif) for (const c of classesOn(date)) { const s = subjById(c.subjectId); add(`cls|${k}|${c.id}`, new Date(atTime(date, c.start).getTime() - st.classLead * 6e4), `${c.kind === 'Lab' ? '🧪' : '📚'} ${s?.code || 'Class'} in ${st.classLead} min`, `${s?.name || ''} ${fmt12(c.start)}${c.room ? ' · ' + c.room : ''}`, 'uni'); }
    if (!d?.food) add(`food|${k}`, atTime(date, st.foodCheckTime), '🥗 Daily food check', 'Did you avoid junk today? Log it in 5 seconds.', 'health');
    if (!d?.checkin) add(`chk|${k}`, atTime(date, st.checkinTime), '📝 How was your body today?', '30-second recovery check-in.', 'health');
    if (st.workoutNotif && !(d?.workouts || []).length) add(`wo|${k}`, atTime(date, st.workoutTime), '🏃 Movement time', workoutSuggestion().text, 'health');
    if (date.getDay() === Number(st.quizCheckDay)) { const wk = weekKey(addDays(date, 1)); if (!(sem()?.quizChecks || []).includes(wk)) add(`qc|${wk}`, atTime(date, st.quizCheckTime), '📅 Any quizzes this week?', 'Add expected quizzes & assignments so I can remind you and plan study.', 'uni'); }
    for (const med of S().meds) if (daysLeft(med) - i <= med.warnDays && daysLeft(med) - i >= 0) add(`ref|${k}|${med.id}`, atTime(date, '10:00'), `💊 Refill ${med.name} soon`, `About ${Math.max(0, daysLeft(med) - i)} days of stock left.`, 'meds');
    if (st.githubNotif) {
      const g = S().career.gh; const pushed = (g.pushDays || []).includes(k);
      const since = g.lastPush ? diffDays(g.lastPush, k) : 99;
      if (!pushed && since >= st.githubEvery - 1) add(`gh|${k}`, atTime(date, st.githubTime), '🚀 Push something to GitHub today', since >= st.githubEvery ? `${since} days since your last push — keep the streak alive.` : 'Keep your every-other-day rhythm going.', 'career');
    }
    if (st.linkedinNotif && date.getDay() === 5 && linkedinWeek() < st.linkedinWeekly) add(`li|${k}`, atTime(date, '19:00'), '💼 LinkedIn this week', `Goal: ${st.linkedinWeekly} activities. Share what you built or learned.`, 'career');
  }
  // tasks: evening before + morning of
  for (const t of upcomingTasks(14)) {
    const s = subjById(t.subjectId), dt = parseKey(t.date);
    add(`tk1|${t.id}`, atTime(addDays(dt, -1), '20:00'), `📝 ${t.type} tomorrow: ${s?.code || ''}`, `${t.title || ''} — revise tonight.`, 'uni');
    add(`tk0|${t.id}`, atTime(dt, '07:15'), `📝 ${t.type} today: ${s?.code || ''}`, `${t.title || ''}${t.time ? ' at ' + fmt12(t.time) : ''}. You got this.`, 'uni');
  }
  // safety net: if app not opened for 12 days, the schedule runs out
  add(`reopen|${dkey(addDays(today, 12))}`, atTime(addDays(today, 12), '21:00'), '⚠️ Open LifeOS', 'Open the app so it can schedule your next 2 weeks of reminders.', 'meds');
  return list;
}
