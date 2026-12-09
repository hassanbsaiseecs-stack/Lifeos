import { S, save, day, peekDay } from '../store.js';
import { dkey, addDays, esc, DAYS, weekStart, fmt12, uid } from '../util.js';
import * as L from '../logic.js';
import { form, toast, lineChart, bars } from '../ui.js';
import { tap } from '../native.js';

export function renderHealth(ctx) {
  const st = S().settings, k = dkey(), d = peekDay(k) || {};
  const rs = L.recoveryStatus(), series = L.healthSeries(30), adh = L.medAdherence(7), ww = L.workoutWeek(), ws = L.workoutSuggestion();
  const c = d.checkin;
  const last14 = Array.from({ length: 14 }, (_, i) => dkey(addDays(new Date(), i - 13)));
  const foodDots = last14.map(x => { const f = peekDay(x)?.food; return `<i class="${f ? (f.junk ? 'b' : 'g') : ''}" title="${x}"></i>`; }).join('');
  const wk = weekStart(); const wVals = Array.from({ length: 7 }, (_, i) => peekDay(dkey(addDays(wk, i)))?.water || 0);
  const flare = L.flareWarning();

  const meds = S().meds.map(m => { const dl = L.daysLeft(m); return `<div class="row sp"><div class="grow"><b>${esc(m.name)}</b> <span class="sub">· ${esc(m.dose)}</span><div class="sub small">${m.times.map(fmt12).join(' · ')} — ${esc(m.note || '')}</div>
      <div class="row" style="margin-top:6px"><div class="bar grow"><i style="width:${Math.min(100, dl / 30 * 100)}%;background:${dl <= m.warnDays ? '#ef4444' : dl <= 10 ? '#f59e0b' : '#14b8a6'}"></i></div><span class="small num">${m.stock} left · ${dl}d</span></div></div>
      <div class="row" style="flex-direction:column;gap:6px"><button class="btn s" data-act="refill" data-id="${m.id}">+ Refill</button><button class="btn g s" data-act="med-edit" data-id="${m.id}">Edit</button></div></div>`; }).join('<hr style="border:0;border-top:1px solid #1c2740;margin:10px 0">');

  return `<h1>Health 💚</h1><div class="sub">Recovery, meds, water, food & fitness</div>
  ${flare ? `<div class="card bad"><b>🩺 Heads up</b><div class="sub">${esc(flare)}</div></div>` : ''}
  <div class="card ${rs.tone === 'g' ? 'hi' : ''}">
    <div class="row sp"><h2 class="mb0">📈 Recovery status</h2><span class="pill ${rs.tone}">${rs.label}</span></div>
    <div class="grid3" style="margin:10px 0">
      <div class="stat"><b>${rs.recent ?? '–'}</b><span>7-day score</span></div>
      <div class="stat"><b>${adh.pct}%</b><span>meds taken (7d)</span></div>
      <div class="stat"><b>${L.cleanStreak()}</b><span>clean-food streak</span></div></div>
    ${lineChart(series.map(x => x.score), { label: 'Wellness score, last 30 days' })}
    <div class="row sp sub small"><span>30 days ago</span><span>Wellness score (0–100)</span><span>today</span></div>
    <div class="row" style="margin-top:10px"><button class="btn ${c ? '' : 'p'} grow" data-act="checkin">${c ? `✏️ Edit today's check-in (${L.wellness(c)})` : '📝 Today’s check-in'}</button><button class="btn" data-act="history">History</button></div>
  </div>
  <div class="card"><div class="row sp"><h2 class="mb0">💊 Medicine stock</h2><button class="btn g s" data-act="med-add">+ Add</button></div><div style="margin-top:10px">${meds || '<div class="empty">No medicines</div>'}</div></div>
  <div class="card"><div class="row sp"><h2 class="mb0">💧 Water this week</h2><span class="pill ${L.waterStreak() ? 'g' : ''}">🔥 ${L.waterStreak()}d</span></div>
    ${bars(wVals, { labels: DAYS.slice(1).concat(DAYS[0]), goal: st.waterGoal })}
    <div class="row" style="margin-top:8px"><button class="btn p grow" data-act="water+">+1 glass (${d.water || 0}/${st.waterGoal})</button></div></div>
  <div class="card"><div class="row sp"><h2 class="mb0">🥗 Food check</h2><span class="pill ${L.cleanStreak() ? 'g' : ''}">🔥 ${L.cleanStreak()} clean days</span></div>
    <div class="dots" style="margin:10px 0">${foodDots}</div><div class="sub small">Last 14 days · green = clean, red = junk</div>
    <div class="row" style="margin-top:10px"><button class="btn ${d.food && !d.food.junk ? 'p' : ''} grow" data-act="food-clean">Ate clean today</button><button class="btn ${d.food?.junk ? 'd' : ''} grow" data-act="food">Had junk</button></div></div>
  <div class="card"><div class="row sp"><h2 class="mb0">🏃 Fitness</h2><span class="sub num">${ww.min}/${st.workoutGoalMin} min this week</span></div>
    <div class="bar" style="margin:10px 0"><i style="width:${Math.min(100, ww.min / st.workoutGoalMin * 100)}%"></i></div>
    <div class="sub">${esc(ws.text)}</div>
    ${(d.workouts || []).map(w => `<div class="sub small">✅ ${esc(w.type)} · ${w.min} min</div>`).join('')}
    <button class="btn p" style="margin-top:10px;width:100%" data-act="workout">+ Log workout</button></div>`;
}

export function openCheckin(k = dkey()) {
  const c = peekDay(k)?.checkin || {};
  form({ title: `Check-in · ${k === dkey() ? 'today' : k}`, submit: 'Save check-in', fields: [
    { key: 'feel', label: 'Overall, how do you feel?', type: 'scale', value: c.feel ?? 3, options: [[1, '😣'], [2, '😕'], [3, '😐'], [4, '🙂'], [5, '😄']] },
    { key: 'freq', label: 'Bathroom trips today', type: 'number', value: c.freq ?? '', min: 0, max: 30, ph: 'e.g. 3' },
    { key: 'blood', label: 'Blood in stool', type: 'scale', value: c.blood ?? 'none', options: [['none', 'None'], ['trace', 'Trace'], ['visible', 'Visible']] },
    { key: 'pain', label: 'Abdominal pain (0–10)', type: 'scale', value: c.pain ?? 0, options: [[0, '0'], [2, '2'], [4, '4'], [6, '6'], [8, '8'], [10, '10']] },
    { key: 'urgency', label: 'Urgency today?', type: 'scale', value: c.urgency ? '1' : '0', options: [['0', 'No'], ['1', 'Yes']] },
    { key: 'energy', label: 'Energy', type: 'scale', value: c.energy ?? 3, options: [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']] },
    { key: 'sleep', label: 'Sleep last night (hours)', type: 'number', value: c.sleep ?? '', min: 0, max: 14, step: 0.5 },
    { key: 'note', label: 'Notes (food triggers, stress, anything)', type: 'textarea', value: c.note ?? '' },
  ], onSave: v => {
    day(k).checkin = { feel: Number(v.feel), freq: v.freq ?? 0, blood: v.blood, pain: Number(v.pain), urgency: v.urgency === '1', energy: Number(v.energy), sleep: v.sleep, note: v.note, at: Date.now() };
    save(); toast(`Saved · score ${L.wellness(day(k).checkin)}`);
  } });
}

export function openFood() {
  const f = peekDay(dkey())?.food || {};
  form({ title: 'Food check', fields: [
    { key: 'junk', label: 'Did you eat junk / unhealthy food today?', type: 'scale', value: f.junk === false ? '0' : '1', options: [['0', 'No, clean 💪'], ['1', 'Yes']] },
    { key: 'what', label: 'What? (helps spot triggers)', type: 'text', value: f.what || '', ph: 'fries, cold drink, spicy…' },
    { key: 'skipped', label: 'Skipped any mess meal?', type: 'select', value: f.skipped || 'none', options: [['none', 'No'], ['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['multiple', 'More than one']] },
  ], onSave: v => { day().food = { junk: v.junk === '1', what: v.what, skipped: v.skipped, at: Date.now() }; save(); toast(v.junk === '1' ? 'Logged. Tomorrow is a new day 💪' : '💪 Clean day logged'); } });
}

export function healthActions(ctx) {
  return {
    checkin: () => openCheckin(), food: () => openFood(),
    'food-clean'() { day().food = { junk: false, at: Date.now() }; save(); toast('💪 Clean day logged'); },
    'water+'() { day().water++; tap(); save(); },
    refill(el) { ctx.refill(S().meds.find(m => m.id === el.dataset.id)); },
    'med-add': () => editMed(), 'med-edit': el => editMed(S().meds.find(m => m.id === el.dataset.id)),
    workout() {
      form({ title: 'Log workout', fields: [
        { key: 'type', label: 'Type', type: 'select', value: 'Walk', options: ['Walk', 'Gym', 'Stretching / Yoga', 'Running', 'Football', 'Cricket', 'Badminton', 'Swimming', 'Other'] },
        { key: 'min', label: 'Minutes', type: 'number', value: 30, min: 5, step: 5 },
      ], onSave: v => { day().workouts.push({ type: v.type, min: v.min || 0 }); save(); toast('🏃 Workout logged'); } });
    },
    history() {
      const rows = [];
      for (let i = 0; i < 30; i++) { const k = dkey(addDays(new Date(), -i)), c = peekDay(k)?.checkin; if (c) rows.push(`<div class="row sp" data-act="checkin-day" data-k="${k}"><div><b>${k}</b><div class="sub small">${['😣', '😕', '😐', '🙂', '😄'][c.feel - 1]} · ${c.freq} trips · blood: ${c.blood} · pain ${c.pain}${c.note ? ' · ' + esc(c.note) : ''}</div></div><span class="pill">${L.wellness(c)}</span></div>`); }
      ctx.sheet(`<div class="row sp"><h2 class="mb0">Check-in history</h2><button class="btn g" data-close>✕</button></div><div class="sub small">Tap a day to edit. Show this to your doctor at checkups.</div><div class="list">${rows.join('') || '<div class="empty">No check-ins yet</div>'}</div>`);
    },
    'checkin-day': el => openCheckin(el.dataset.k),
  };
}

function editMed(m) {
  const isNew = !m; m = m || { id: uid(), name: '', dose: '1 tablet', qty: 1, times: ['08:00'], stock: 30, warnDays: 5, note: 'Take after eating' };
  form({ title: isNew ? 'Add medicine' : 'Edit medicine', fields: [
    { key: 'name', label: 'Name', value: m.name, ph: 'e.g. Mesalamine' },
    { key: 'dose', label: 'Dose', value: m.dose },
    { key: 'qty', label: 'Tablets per dose (for stock)', type: 'number', value: m.qty, min: 0, step: 0.5 },
    { key: 'times', label: 'Times (comma separated, 24h)', value: m.times.join(', '), hint: 'e.g. 08:00, 13:20, 22:00' },
    { key: 'stock', label: 'Tablets in stock now', type: 'number', value: m.stock, min: 0 },
    { key: 'warnDays', label: 'Warn me when this many days are left', type: 'number', value: m.warnDays, min: 1 },
    { key: 'note', label: 'Note', value: m.note },
  ], onDelete: isNew ? null : () => { S().meds = S().meds.filter(x => x.id !== m.id); save(); },
  onSave: v => {
    const times = v.times.split(/[,\s]+/).filter(Boolean).map(t => t.replace('.', ':')).filter(t => /^\d{1,2}:\d{2}$/.test(t)).map(t => t.padStart(5, '0')).sort();
    if (!v.name || !times.length) { toast('Name and at least one time needed'); return false; }
    Object.assign(m, { name: v.name, dose: v.dose, qty: v.qty ?? 1, times, stock: v.stock ?? 0, warnDays: v.warnDays ?? 5, note: v.note });
    if (isNew) S().meds.push(m); save(); toast('Saved');
  } });
}
