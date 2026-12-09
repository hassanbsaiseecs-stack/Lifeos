import { S, save, day, peekDay, sem, subjById } from '../store.js';
import { dkey, fmt12, minsToT, nowMins, prettyDate, esc, hm, dateToT } from '../util.js';
import { prayerTimes, PRAYERS } from '../prayer.js';
import * as L from '../logic.js';
import { form, toast } from '../ui.js';
import { isNative, tap } from '../native.js';
import { openCheckin, openFood } from './health.js';
import { openQuizCheck } from './uni.js';

export function renderToday(ctx) {
  const st = S().settings, k = dkey(), d = peekDay(k) || {}, now = nowMins();
  const hr = new Date().getHours();
  const greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const tl = L.timeline();
  const next = tl.find(i => i.m >= now - 5 && !(i.kind === 'med' && i.status === 'taken') && !i.done);
  const cards = [];

  if (isNative && ctx.perm && (ctx.perm.notif !== 'granted' || ctx.perm.exact !== 'granted'))
    cards.push(`<div class="card bad"><b>⚠️ Reminders need permission</b><div class="sub">Without this your medicine alarms won't ring.</div><button class="btn p s" style="margin-top:8px" data-act="go-perms">Fix now</button></div>`);
  for (const med of S().meds) { const dl = L.daysLeft(med); if (dl <= med.warnDays) cards.push(`<div class="card warn"><b>💊 ${esc(med.name)}: ~${dl} days left</b><div class="sub">${med.stock} left. Refill before it runs out.</div><button class="btn s" style="margin-top:8px" data-act="refill" data-id="${med.id}">I refilled</button></div>`); }
  const flare = L.flareWarning(); if (flare) cards.push(`<div class="card bad"><b>🩺 Heads up</b><div class="sub">${esc(flare)}</div></div>`);
  if (L.quizCheckNeeded()) cards.push(`<div class="card hi"><b>📅 Any quizzes or assignments ${new Date().getDay() === 0 ? 'next' : 'this'} week?</b><div class="sub">Tell me once — I'll remind you and plan study time.</div><div class="row" style="margin-top:8px"><button class="btn p s" data-act="quizcheck">Add them</button><button class="btn s" data-act="quiz-none">None expected</button></div></div>`);
  const od = L.overdueTasks(); if (od.length) cards.push(`<div class="card warn"><b>📝 ${od.length} past task${od.length > 1 ? 's' : ''} not marked done</b><div class="sub">${od.map(t => esc(subjById(t.subjectId)?.code + ' ' + t.type)).join(', ')}</div><button class="btn s" style="margin-top:8px" data-act="goto" data-tab="uni">Review</button></div>`);
  if (hr >= 20 && !d.food) cards.push(`<div class="card hi"><b>🥗 Did you avoid junk today?</b><div class="row" style="margin-top:8px"><button class="btn p s" data-act="food-clean">Yes, ate clean 💪</button><button class="btn s" data-act="food">Had junk…</button></div></div>`);
  if (hr >= 20 && !d.checkin) cards.push(`<div class="card hi"><b>📝 Recovery check-in</b><div class="sub">30 seconds — how was your body today?</div><button class="btn p s" style="margin-top:8px" data-act="checkin">Check in</button></div>`);

  // meds row
  const medChips = S().meds.flatMap(m => m.times.map(t => { const s = L.doseStatus(k, m, t); return `<button class="chip ${s === 'taken' ? 'on' : s === 'missed' ? 'miss' : s === 'due' ? 'due' : ''}" data-act="dose" data-id="${m.id}" data-t="${t}">${s === 'taken' ? '✅' : s === 'missed' ? '⚠️' : '💊'} ${fmt12(t)}</button>`; })).join('');
  const pt = prayerTimes(new Date(), st);
  const prChips = pt.map(p => `<button class="chip ${d.prayers?.[p.key] ? 'on' : ''}" data-act="pray" data-k="${p.key}">${d.prayers?.[p.key] ? '✅' : '🕌'} ${p.name} <span class="sub small">${fmt12(dateToT(p.time))}</span></button>`).join('');
  const water = d.water || 0, goal = st.waterGoal;

  // study suggestion
  const slots = L.freeSlots().slice(0, 2), sug = L.suggestSubject();
  const slotHtml = slots.length && sug ? slots.map(s => `<div class="row sp" style="padding:6px 0"><div><b>${fmt12(s.start)} – ${fmt12(s.end)}</b> <span class="sub">(${Math.round(s.min / 6) / 10}h free)</span><div class="sub small">Suggest: ${esc(subjById(sug.id)?.name)} — ${esc(sug.why)}</div></div><button class="btn s" data-act="plan" data-s="${s.start}" data-sub="${sug.id}" data-max="${s.min}">Plan</button></div>`).join('') : '<div class="sub">No big free gaps left today. Rest well 😴</div>';

  const tlHtml = tl.map(i => {
    const past = (i.end || i.m + 15) < now, isNow = i.m <= now && now < (i.end || i.m + 15);
    let right = '';
    if (i.kind === 'med') right = i.status === 'taken' ? '<span class="done">✓ taken</span>' : i.status === 'missed' ? '<span class="pill b">missed</span>' : '';
    else if (i.done) right = '<span class="done">✓</span>';
    if (i.kind === 'study' && !i.done) right = `<button class="btn s" data-act="study-done" data-s="${i.ref.start}">Done</button>`;
    return `<li class="${past && !isNow ? 'past' : ''} ${isNow ? 'now' : ''}"><span class="t">${fmt12(minsToT(i.m))}</span><span class="ic">${i.icon}</span><div class="grow"><div>${esc(i.title)}</div>${i.sub ? `<div class="sub small">${esc(i.sub)}</div>` : ''}</div>${right}</li>`;
  }).join('');

  return `
  <div class="row sp"><div><div class="sub">${prettyDate(new Date())}</div><h1>${greet}, ${esc(S().profile.name)} 👋</h1></div></div>
  ${!isNative ? '<div class="banner-native">Preview mode — alarms & notifications work in the Android app.</div>' : ''}
  ${next ? `<div class="card hi"><div class="sub">Next up · ${fmt12(minsToT(next.m))}${next.m > now ? ` (in ${fmtIn(next.m - now)})` : ' (now)'}</div><div class="row" style="margin-top:4px"><span style="font-size:26px">${next.icon}</span><div><b style="font-size:17px">${esc(next.title)}</b>${next.sub ? `<div class="sub">${esc(next.sub)}</div>` : ''}</div></div></div>` : ''}
  ${cards.join('')}
  <div class="card"><div class="row sp"><h2 class="mb0">💊 Medicine</h2><span class="pill ${L.medStreak() ? 'g' : ''}">🔥 ${L.medStreak()} day streak</span></div><div class="chips" style="margin-top:10px">${medChips}</div></div>
  <div class="card"><div class="row sp"><h2 class="mb0">💧 Water</h2><span class="num"><b>${water}</b>/${goal}</span></div>
    <div class="water">${Array.from({ length: Math.max(goal, water) }, (_, i) => `<i class="${i < water ? 'f' : ''}">💧</i>`).join('')}</div>
    <div class="row"><button class="btn p grow" data-act="water+">+1 glass</button><button class="btn" data-act="water-">−</button></div></div>
  <div class="card"><div class="row sp"><h2 class="mb0">🕌 Prayers</h2><span class="sub">${L.prayerCount(k)}/5</span></div><div class="chips" style="margin-top:10px">${prChips}</div></div>
  <div class="card"><h2>📖 Study time</h2>${slotHtml}</div>
  <div class="card"><h2>🗓️ Today</h2><ul class="tl">${tlHtml}</ul></div>`;
}

const fmtIn = m => m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;

export function todayActions(ctx) {
  return {
    dose(el) {
      const med = S().meds.find(m => m.id === el.dataset.id), k = dkey(), on = !peekDay(k)?.meds?.[L.doseKey(med.id, el.dataset.t)];
      L.takeDose(k, med, el.dataset.t, on); tap(); save(); toast(on ? '✅ Marked taken' : 'Unmarked');
    },
    pray(el) { const d = day(); d.prayers[el.dataset.k] = !d.prayers[el.dataset.k]; tap(); save(); },
    'water+'() { const d = day(); d.water++; tap(); save(); if (d.water === S().settings.waterGoal) toast('🎉 Water goal reached!'); },
    'water-'() { const d = day(); d.water = Math.max(0, d.water - 1); save(); },
    refill(el) { const med = S().meds.find(m => m.id === el.dataset.id); ctx.refill(med); },
    checkin: () => openCheckin(), food: () => openFood(),
    'food-clean'() { day().food = { junk: false, at: Date.now() }; save(); toast('💪 Clean day logged'); },
    quizcheck: () => openQuizCheck(),
    'quiz-none'() { sem().quizChecks.push(L.quizCheckTargetWeek()); save(); toast('👍 Noted — no quizzes expected'); },
    plan(el) {
      const max = Number(el.dataset.max);
      form({ title: 'Plan study block', fields: [
        { key: 'subjectId', label: 'Subject', type: 'select', value: el.dataset.sub, options: sem().subjects.map(s => [s.id, s.name]) },
        { key: 'start', label: 'Start', type: 'time', value: el.dataset.s },
        { key: 'min', label: 'Minutes', type: 'number', value: Math.min(90, max), min: 15, step: 5 },
      ], onSave: v => { day().study.push({ subjectId: v.subjectId, start: v.start, min: v.min || 60, done: false }); save(); toast('📖 Added to today'); } });
    },
    'study-done'(el) { const s = day().study.find(x => x.start === el.dataset.s); if (s) { s.done = true; save(); toast('🔥 Study logged'); } },
  };
}
