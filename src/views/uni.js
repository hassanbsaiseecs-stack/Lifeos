import { S, save, sem, subjById, peekDay } from '../store.js';
import { dkey, esc, DAYS, DAYS_FULL, fmt12, uid, parseKey, prettyDate, addDays, hm, round1, diffDays } from '../util.js';
import * as L from '../logic.js';
import { form, toast, openSheet, closeSheet } from '../ui.js';
import { vault } from '../vault.js';

export const GRADES = [['A', 4.0], ['B+', 3.5], ['B', 3.0], ['C+', 2.5], ['C', 2.0], ['D+', 1.5], ['D', 1.0], ['F', 0]];
const GP = Object.fromEntries(GRADES);
const TYPES = ['Quiz', 'Assignment', 'Mid', 'Final', 'Lab', 'Project', 'Presentation'];
const CATS = [['quiz', 'Quizzes'], ['assignment', 'Assignments'], ['mid', 'Mid / OHTs'], ['final', 'Final (ESE)'], ['lab', 'Lab'], ['project', 'Project']];
const DEFAULT_W = { quiz: 10, assignment: 10, mid: 30, final: 50, lab: 0, project: 0 };

let seg = 'schedule';
export function renderUni(ctx) {
  const s = sem();
  const segs = [['schedule', 'Timetable'], ['tasks', 'Quizzes'], ['marks', '🔒 Marks'], ['study', 'Study']];
  let body = '';
  if (seg === 'schedule') body = schedule(s);
  else if (seg === 'tasks') body = tasks(s);
  else if (seg === 'marks') body = vault.isOpen() ? marks(s) : lockScreen();
  else body = study(s);
  return `<div class="row sp"><div><h1>Uni 🎓</h1><div class="sub">${esc(s.name)}</div></div><button class="btn s" data-act="goto" data-tab="more" data-sec="sem">Semesters</button></div>
  <div class="seg">${segs.map(([k, t]) => `<button class="${seg === k ? 'on' : ''}" data-act="seg" data-seg="${k}">${t}</button>`).join('')}</div>${body}`;
}

function schedule(s) {
  const today = new Date().getDay();
  const order = [1, 2, 3, 4, 5, 6, 0];
  const days = order.map(dw => {
    const cls = s.timetable.filter(c => Number(c.day) === dw).sort((a, b) => hm(a.start) - hm(b.start));
    if (!cls.length && (dw === 0 || dw === 6)) return '';
    return `<div class="card ${dw === today ? 'hi' : ''}"><div class="row sp"><h2 class="mb0">${DAYS_FULL[dw]}${dw === today ? ' · today' : ''}</h2><button class="btn g s" data-act="cls-add" data-day="${dw}">+ Class</button></div>
      ${cls.length ? `<div class="list">${cls.map(c => { const sj = subjById(c.subjectId); return `<div class="row" data-act="cls-edit" data-id="${c.id}"><span style="width:4px;align-self:stretch;border-radius:4px;background:${sj?.color || '#555'}"></span><div class="grow"><b>${esc(sj?.name || '?')}</b> ${c.kind === 'Lab' ? '<span class="pill bl">Lab</span>' : ''}<div class="sub small">${fmt12(c.start)} – ${fmt12(c.end)}${c.room ? ' · ' + esc(c.room) : ''}</div></div></div>`; }).join('')}</div>` : '<div class="empty">No classes</div>'}</div>`;
  }).join('');
  return `${s.timetable.length ? '' : '<div class="card hi"><b>Add your class timetable 👇</b><div class="sub">Tap “+ Class” on each day. Do it once per semester — you’ll get a reminder 10 min before every class.</div></div>'}${days}`;
}

function tasks(s) {
  const up = L.upcomingTasks(120), past = s.tasks.filter(t => t.done || t.date < dkey()).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15);
  const row = t => { const sj = subjById(t.subjectId), dd = diffDays(dkey(), t.date); return `<div class="row"><button class="chip ${t.done ? 'on' : ''}" data-act="task-done" data-id="${t.id}">${t.done ? '✅' : '⬜'}</button><div class="grow" data-act="task-edit" data-id="${t.id}"><b>${esc(t.type)} · ${esc(sj?.code || '')}</b> ${esc(t.title || '')}<div class="sub small">${prettyDate(parseKey(t.date))}${t.time ? ' · ' + fmt12(t.time) : ''}</div></div>${!t.done ? `<span class="pill ${dd <= 1 ? 'b' : dd <= 3 ? 'w' : ''}">${dd === 0 ? 'today' : dd === 1 ? 'tomorrow' : dd < 0 ? 'overdue' : dd + 'd'}</span>` : ''}</div>`; };
  return `${L.quizCheckNeeded() ? `<div class="card hi"><b>📅 Weekly check: any quizzes expected?</b><div class="row" style="margin-top:8px"><button class="btn p s" data-act="quizcheck">Add</button><button class="btn s" data-act="quiz-none">None</button></div></div>` : ''}
  <div class="card"><div class="row sp"><h2 class="mb0">Upcoming</h2><button class="btn p s" data-act="task-add">+ Add</button></div><div class="list">${up.map(row).join('') || '<div class="empty">Nothing upcoming 🎉</div>'}</div></div>
  ${past.length ? `<div class="card"><h2>Done / past</h2><div class="list">${past.map(row).join('')}</div></div>` : ''}`;
}

function study(s) {
  const { per, total } = L.studyWeek();
  return `<div class="card"><div class="row sp"><h2 class="mb0">This week</h2><b>${round1(total / 60)}h</b></div>
    <div class="list">${s.subjects.map(sj => { const m = per[sj.id] || 0, goal = sj.ch * 60 * 1.5; return `<div><div class="row sp"><span>${esc(sj.name)}</span><span class="sub small num">${round1(m / 60)}h / ${round1(goal / 60)}h</span></div><div class="bar" style="margin-top:6px"><i style="width:${Math.min(100, m / goal * 100)}%;background:${sj.color}"></i></div></div>`; }).join('')}</div>
    <div class="sub small" style="margin-top:8px">Target ≈ 1.5h self-study per credit hour per week.</div>
    <button class="btn p" style="width:100%;margin-top:10px" data-act="study-log">+ Log study session</button></div>`;
}

function lockScreen() {
  const set = vault.isSet();
  return `<div class="card" style="text-align:center"><div style="font-size:40px">🔒</div><h2>${set ? 'Marks are locked' : 'Protect your marks with a PIN'}</h2>
    <div class="sub">${set ? 'Enter your PIN to view results.' : 'Your marks will be encrypted on this phone. Nobody can open them without the PIN.'}</div>
    <button class="btn p" style="margin-top:12px" data-act="${set ? 'unlock' : 'setpin'}">${set ? 'Unlock' : 'Set PIN'}</button></div>`;
}

// ---- marks ----
function subjCalc(sj) {
  const list = vault.data.marks[sj.id] || [], w = { ...DEFAULT_W, ...(vault.data.weights[sj.id] || {}) };
  const cat = {}; for (const [c] of CATS) { const xs = list.filter(x => x.cat === c && x.total > 0); if (xs.length) cat[c] = xs.reduce((p, x) => p + x.obt / x.total, 0) / xs.length * 100; }
  let wSum = 0, got = 0; for (const [c, p] of Object.entries(cat)) { if (w[c] > 0) { wSum += w[c]; got += p * w[c] / 100; } }
  return { list, w, cat, est: wSum ? got / wSum * 100 : null, covered: wSum, earned: got };
}
export function gpaFor(s) {
  let pts = 0, ch = 0; for (const sj of s.subjects) { const g = vault.data.grades[sj.id]; if (g && GP[g] != null) { pts += GP[g] * sj.ch; ch += sj.ch; } }
  return ch ? { gpa: pts / ch, ch } : null;
}
function cgpa() { let pts = 0, ch = 0; for (const s of S().semesters) { const g = gpaFor(s); if (g) { pts += g.gpa * g.ch; ch += g.ch; } } return ch ? pts / ch : null; }

function marks(s) {
  const g = gpaFor(s), cg = cgpa();
  const subj = s.subjects.map(sj => {
    const c = subjCalc(sj), grade = vault.data.grades[sj.id];
    return `<div class="card"><div class="row sp"><div class="grow"><b style="color:${sj.color}">${esc(sj.name)}</b> <span class="sub small">${sj.ch} CH</span></div>${grade ? `<span class="pill g">${grade}</span>` : ''}</div>
      <div class="grid3" style="margin:10px 0">${CATS.filter(([k]) => c.cat[k] != null || c.w[k] > 0).slice(0, 6).map(([k, t]) => `<div class="stat"><b>${c.cat[k] != null ? Math.round(c.cat[k]) + '%' : '–'}</b><span>${t} (${c.w[k]}%)</span></div>`).join('')}</div>
      ${c.est != null ? `<div class="row sp"><span class="sub">Current average (on ${c.covered}% of weight)</span><b>${round1(c.est)}%</b></div><div class="sub small">So far you've earned ${round1(c.earned)} of the ${c.covered} weighted points available.</div>` : '<div class="sub small">No marks entered yet.</div>'}
      <div class="list" style="margin-top:6px">${c.list.slice().reverse().slice(0, 6).map(x => `<div class="row sp" data-act="mark-edit" data-sid="${sj.id}" data-id="${x.id}"><span>${esc(x.title)} <span class="sub small">${CATS.find(z => z[0] === x.cat)?.[1]}</span></span><b class="num">${x.obt}/${x.total}</b></div>`).join('')}</div>
      <div class="row" style="margin-top:8px"><button class="btn p s" data-act="mark-add" data-sid="${sj.id}">+ Marks</button><button class="btn s" data-act="weights" data-sid="${sj.id}">Weights</button><button class="btn s" data-act="grade" data-sid="${sj.id}">Final grade</button></div></div>`;
  }).join('');
  return `<div class="card hi"><div class="row sp"><h2 class="mb0">🏆 Results</h2><button class="btn s" data-act="lock">🔒 Lock</button></div>
    <div class="grid2" style="margin-top:10px"><div class="stat"><b>${g ? g.gpa.toFixed(2) : '–'}</b><span>SGPA (this semester)</span></div><div class="stat"><b>${cg ? cg.toFixed(2) : '–'}</b><span>CGPA (all semesters)</span></div></div>
    <div class="sub small" style="margin-top:8px">GPA uses the final letter grades you enter. NUST grading is relative, so the % average is only a guide. Add semesters 1 & 2 in More → Semesters for a correct CGPA.</div>
    <button class="btn s" style="margin-top:8px" data-act="allgrades">All semesters & grades</button></div>${subj}`;
}

export function openQuizCheck() {
  const s = sem(), wk = L.quizCheckTargetWeek();
  const ws = parseKey(wk);
  form({ title: `Week of ${prettyDate(ws)}`, submit: 'Add & done', fields: [
    { type: 'html', html: '<div class="sub">Add one item now; you can add more from Uni → Quizzes.</div>' },
    ...taskFields({ date: dkey(addDays(ws, 2)), type: 'Quiz' }),
  ], onSave: v => { addTask(v); if (!s.quizChecks.includes(wk)) s.quizChecks.push(wk); save(); toast('📝 Added — I’ll remind you the day before'); } });
}
function taskFields(t) {
  return [
    { key: 'type', label: 'Type', type: 'select', value: t.type || 'Quiz', options: TYPES },
    { key: 'subjectId', label: 'Subject', type: 'select', value: t.subjectId, options: sem().subjects.map(s => [s.id, s.name]) },
    { key: 'date', label: 'Date', type: 'date', value: t.date || dkey(addDays(new Date(), 1)) },
    { key: 'time', label: 'Time (optional)', type: 'time', value: t.time || '' },
    { key: 'title', label: 'Topic / details', value: t.title || '', ph: 'e.g. Ch 3 – TCP' },
  ];
}
function addTask(v) { if (!v.date) return; sem().tasks.push({ id: uid(), ...v, done: false }); }

function pinPad(title, sub, onDone) {
  let pin = '';
  const draw = s => { s.querySelector('.pin').innerHTML = Array.from({ length: 4 }, (_, i) => `<i class="${i < pin.length ? 'f' : ''}"></i>`).join(''); };
  openSheet(`<div class="row sp"><h2 class="mb0">${esc(title)}</h2><button class="btn g" data-close>✕</button></div><div class="sub" id="pinsub">${esc(sub)}</div><div class="pin"></div>
    <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? '<span></span>' : `<button data-k="${k}">${k}</button>`).join('')}</div>`, s => {
    draw(s);
    s.querySelector('.pad').onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      const k = b.dataset.k; if (k === '⌫') pin = pin.slice(0, -1); else if (pin.length < 4) pin += k;
      draw(s);
      if (pin.length === 4) { const r = await onDone(pin); if (r === false) { pin = ''; draw(s); } else if (typeof r === 'string') { pin = ''; draw(s); s.querySelector('#pinsub').textContent = r; } }
    };
  });
}

export function uniActions(ctx) {
  return {
    seg(el) { seg = el.dataset.seg; ctx.render(); },
    'cls-add': el => editClass({ day: el.dataset.day }),
    'cls-edit': el => editClass(sem().timetable.find(c => c.id === el.dataset.id)),
    'task-add': () => form({ title: 'Add quiz / assignment', fields: taskFields({}), onSave: v => { addTask(v); save(); toast('Added'); } }),
    'task-edit'(el) { const t = sem().tasks.find(x => x.id === el.dataset.id); form({ title: 'Edit', fields: taskFields(t), onDelete: () => { sem().tasks = sem().tasks.filter(x => x !== t); save(); }, onSave: v => { Object.assign(t, v); save(); } }); },
    'task-done'(el) { const t = sem().tasks.find(x => x.id === el.dataset.id); t.done = !t.done; save(); if (t.done) toast('✅ Done'); },
    quizcheck: () => openQuizCheck(),
    'quiz-none'() { sem().quizChecks.push(L.quizCheckTargetWeek()); save(); toast('👍 Noted'); },
    'study-log'() {
      form({ title: 'Log study session', fields: [
        { key: 'subjectId', label: 'Subject', type: 'select', options: sem().subjects.map(s => [s.id, s.name]) },
        { key: 'min', label: 'Minutes', type: 'number', value: 60, min: 5, step: 5 },
        { key: 'date', label: 'Date', type: 'date', value: dkey() },
      ], onSave: v => { const d = S().log[v.date] ||= { meds: {}, water: 0, prayers: {}, workouts: [], study: [] }; (d.study ||= []).push({ subjectId: v.subjectId, start: '00:00', min: v.min || 0, done: true, manual: true }); save(); toast('📖 Logged'); } });
    },
    setpin() {
      pinPad('Create a 4-digit PIN', 'Don’t forget it — marks cannot be recovered without it.', first => {
        pinPad('Confirm PIN', 'Enter the same PIN again', async second => {
          if (second !== first) return 'PINs didn’t match — try again from the start.';
          await vault.create(first); closeSheet(); toast('🔒 Marks protected'); ctx.render();
        });
      });
    },
    unlock() {
      pinPad('Enter PIN', 'Unlock your marks', async pin => {
        const r = await vault.unlock(pin);
        if (r === 'ok') { closeSheet(); ctx.render(); return; }
        return r === 'wait' ? 'Too many tries. Wait 30 seconds.' : 'Wrong PIN';
      });
    },
    lock() { vault.lock(); ctx.render(); },
    'mark-add': el => editMark(el.dataset.sid),
    'mark-edit': el => editMark(el.dataset.sid, el.dataset.id),
    weights(el) {
      const sid = el.dataset.sid, w = { ...DEFAULT_W, ...(vault.data.weights[sid] || {}) };
      form({ title: `Weights · ${subjById(sid).code}`, fields: CATS.map(([k, t]) => ({ key: k, label: `${t} %`, type: 'number', value: w[k], min: 0, max: 100 })).concat([{ type: 'html', html: '<div class="sub small" style="margin-top:8px">Copy these from your course outline. Should add up to 100.</div>' }]),
        onSave: async v => { vault.data.weights[sid] = Object.fromEntries(CATS.map(([k]) => [k, v[k] || 0])); await vault.persist(); } });
    },
    grade(el) {
      const sid = el.dataset.sid;
      form({ title: `Final grade · ${subjById(sid).code}`, fields: [{ key: 'g', label: 'Grade (when result is out)', type: 'select', value: vault.data.grades[sid] || '', options: [['', '— not out yet —'], ...GRADES.map(([g, p]) => [g, `${g} (${p.toFixed(1)})`])] }],
        onSave: async v => { if (v.g) vault.data.grades[sid] = v.g; else delete vault.data.grades[sid]; await vault.persist(); } });
    },
    allgrades() {
      const html = S().semesters.map(s => { const g = gpaFor(s); return `<div class="card"><div class="row sp"><b>${esc(s.name)}</b><span class="pill ${g ? 'g' : ''}">${g ? 'GPA ' + g.gpa.toFixed(2) : 'no grades'}</span></div>${s.subjects.map(sj => `<div class="row sp" style="padding:6px 0" data-act="grade" data-sid="${sj.id}"><span>${esc(sj.name)} <span class="sub small">${sj.ch} CH</span></span><b>${vault.data.grades[sj.id] || '–'}</b></div>`).join('')}</div>`; }).join('');
      ctx.sheet(`<div class="row sp"><h2 class="mb0">All semesters</h2><button class="btn g" data-close>✕</button></div><div class="sub small">Tap a subject to set its grade. CGPA: <b>${cgpa()?.toFixed(2) ?? '–'}</b></div>${html}`);
    },
  };
}

function editClass(c) {
  const isNew = !c.id; c = isNew ? { id: uid(), day: c.day, start: '08:00', end: '08:50', kind: 'Lecture', room: '', subjectId: sem().subjects[0]?.id } : c;
  form({ title: isNew ? `Add class · ${DAYS_FULL[c.day]}` : 'Edit class', fields: [
    { key: 'subjectId', label: 'Subject', type: 'select', value: c.subjectId, options: sem().subjects.map(s => [s.id, s.name]) },
    { key: 'kind', label: 'Type', type: 'scale', value: c.kind, options: ['Lecture', 'Lab'] },
    { key: 'day', label: 'Day', type: 'select', value: c.day, options: [1, 2, 3, 4, 5, 6, 0].map(d => [d, DAYS_FULL[d]]) },
    { key: 'start', label: 'Start', type: 'time', value: c.start }, { key: 'end', label: 'End', type: 'time', value: c.end },
    { key: 'room', label: 'Room', value: c.room, ph: 'e.g. CR-12, Lab 3' },
  ], onDelete: isNew ? null : () => { sem().timetable = sem().timetable.filter(x => x.id !== c.id); save(); },
  onSave: v => { if (hm(v.end) <= hm(v.start)) { toast('End must be after start'); return false; } Object.assign(c, v, { day: Number(v.day) }); if (isNew) sem().timetable.push(c); save(); toast('Saved'); } });
}

function editMark(sid, id) {
  const list = (vault.data.marks[sid] ||= []);
  const m = list.find(x => x.id === id) || { id: uid(), cat: 'quiz', title: `Quiz ${list.filter(x => x.cat === 'quiz').length + 1}`, obt: '', total: 10 };
  form({ title: `${subjById(sid).code} marks`, fields: [
    { key: 'cat', label: 'Category', type: 'select', value: m.cat, options: CATS },
    { key: 'title', label: 'Title', value: m.title },
    { key: 'obt', label: 'Obtained', type: 'number', value: m.obt, min: 0, step: 0.25 },
    { key: 'total', label: 'Total', type: 'number', value: m.total, min: 1, step: 0.25 },
  ], onDelete: id ? async () => { vault.data.marks[sid] = list.filter(x => x.id !== id); await vault.persist(); } : null,
  onSave: async v => { if (v.obt == null || !v.total || v.obt > v.total) { toast('Check the numbers'); return false; } Object.assign(m, v); if (!id) list.push(m); await vault.persist(); toast('🔒 Saved (encrypted)'); } });
}
