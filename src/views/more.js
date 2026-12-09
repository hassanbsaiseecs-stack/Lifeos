import { S, save, sem, replaceState, resetAll } from '../store.js';
import { esc, uid, dkey, fmt12, DAYS_FULL } from '../util.js';
import { form, toast, confirmSheet, closeSheet } from '../ui.js';
import { isNative, requestNotif, requestExact, notifyNow, exportFile } from '../native.js';
import { vault } from '../vault.js';

const COLORS = ['#14b8a6', '#60a5fa', '#a78bfa', '#f472b6', '#f59e0b', '#34d399', '#fb7185', '#38bdf8'];

export function renderMore(ctx) {
  const st = S().settings, p = ctx.perm || {};
  const ok = v => v === 'granted' ? '<span class="pill g">On</span>' : v === 'web' ? '<span class="pill">App only</span>' : '<span class="pill b">Off</span>';
  const row = (act, icon, title, sub) => `<div class="row sp" data-act="${act}"><div class="row"><span style="font-size:20px">${icon}</span><div><b>${title}</b>${sub ? `<div class="sub small">${sub}</div>` : ''}</div></div><span class="sub">›</span></div>`;
  return `<h1>More ⚙️</h1>
  <div class="card" id="perms"><h2>🔔 Reminders reliability</h2>
    <div class="row sp" style="padding:6px 0"><span>Notifications</span>${ok(p.notif)}</div>
    <div class="row sp" style="padding:6px 0"><span>Exact alarms (on-time meds)</span>${ok(p.exact)}</div>
    <div class="row wrap" style="margin-top:8px"><button class="btn p s" data-act="perm-notif">Allow notifications</button><button class="btn s" data-act="perm-exact">Allow exact alarms</button><button class="btn s" data-act="test-notif">Test 🔔</button></div>
    <div class="sub small" style="margin-top:10px">Important on Xiaomi/Oppo/Vivo/Infinix/Realme: Settings → Apps → LifeOS → Battery → <b>Unrestricted / No restrictions</b>, and turn on <b>Autostart</b>. Otherwise the phone may kill your reminders.</div>
    <div class="sub small" style="margin-top:6px">${ctx.scheduled != null ? `📅 ${ctx.scheduled} reminders scheduled for the next 2 weeks.` : ''}</div></div>
  <div class="card list">
    ${row('profile', '👤', 'Profile', esc(S().profile.name))}
    ${row('sem', '🎓', 'Semesters & subjects', esc(sem().name) + ` · ${sem().subjects.length} subjects`)}
    ${row('mess', '🍽️', 'Mess timings', Object.entries(st.mess).map(([k, [a, b]]) => `${k[0].toUpperCase()}: ${fmt12(a)}–${fmt12(b)}`).join(' · '))}
    ${row('prayer', '🕌', 'Prayer settings', `${esc(st.city)} · ${st.method} · ${st.madhab === 'hanafi' ? 'Hanafi' : 'Shafi'} Asr`)}
    ${row('water', '💧', 'Water', `${st.waterGoal} glasses · every ${st.waterEvery}h ${fmt12(st.waterStart)}–${fmt12(st.waterEnd)}`)}
    ${row('reminders', '⏰', 'Reminder times', 'Med nags, food check, check-in, workout, classes, quiz check')}
    ${row('career', '🚀', 'Career settings', `GitHub @${esc(st.githubUser)} · every ${st.githubEvery} days`)}
    ${row('pin', '🔒', 'Marks PIN', vault.isSet() ? 'Change or reset PIN' : 'Not set')}
  </div>
  <div class="card list">
    ${row('backup', '💾', 'Backup data', 'Save a file to Drive / WhatsApp. Do this weekly!')}
    ${row('restore', '📥', 'Restore backup', 'Load a backup file (new phone)')}
    ${row('wipe', '🗑️', 'Reset everything', 'Start fresh')}
  </div>
  <div class="sub small" style="text-align:center;margin:16px 0">LifeOS v1.0 · Built for Hassan @ NUST · data stays on your phone</div>`;
}

export function moreActions(ctx) {
  const st = () => S().settings;
  const timeOk = t => /^\d{2}:\d{2}$/.test(t);
  return {
    async 'perm-notif'() { await requestNotif(); await ctx.refreshPerm(); },
    async 'perm-exact'() { await requestExact(); setTimeout(ctx.refreshPerm, 1500); },
    'go-perms'() { ctx.go('more'); setTimeout(() => document.getElementById('perms')?.scrollIntoView(), 50); },
    async 'test-notif'() { await notifyNow('💊 Test reminder', 'If you see this, LifeOS reminders are working!'); toast('Sending in 3 seconds…'); },
    profile: () => form({ title: 'Profile', fields: [{ key: 'name', label: 'Your name', value: S().profile.name }], onSave: v => { S().profile.name = v.name || 'Hassan'; save(); } }),
    mess: () => {
      const m = st().mess;
      form({ title: 'Mess timings', fields: [
        { key: 'b1', label: 'Breakfast from', type: 'time', value: m.breakfast[0] }, { key: 'b2', label: 'Breakfast till', type: 'time', value: m.breakfast[1] },
        { key: 'l1', label: 'Lunch from', type: 'time', value: m.lunch[0] }, { key: 'l2', label: 'Lunch till', type: 'time', value: m.lunch[1] },
        { key: 'd1', label: 'Dinner from', type: 'time', value: m.dinner[0] }, { key: 'd2', label: 'Dinner till', type: 'time', value: m.dinner[1] },
        { key: 'messNotif', label: 'Notify when mess opens', type: 'toggle', value: st().messNotif },
      ], onSave: v => { st().mess = { breakfast: [v.b1, v.b2], lunch: [v.l1, v.l2], dinner: [v.d1, v.d2] }; st().messNotif = v.messNotif; save(); toast('Saved'); } });
    },
    prayer: () => form({ title: 'Prayer settings', fields: [
      { key: 'city', label: 'Location name', value: st().city },
      { key: 'lat', label: 'Latitude', type: 'number', value: st().lat, step: 'any' }, { key: 'lng', label: 'Longitude', type: 'number', value: st().lng, step: 'any', hint: 'Default: NUST H-12 Islamabad. Change if you go home for holidays.' },
      { key: 'method', label: 'Calculation method', type: 'select', value: st().method, options: [['Karachi', 'Univ. of Islamic Sciences, Karachi'], ['MuslimWorldLeague', 'Muslim World League'], ['UmmAlQura', 'Umm al-Qura'], ['Egyptian', 'Egyptian'], ['NorthAmerica', 'ISNA']] },
      { key: 'madhab', label: 'Asr', type: 'select', value: st().madhab, options: [['hanafi', 'Hanafi (later Asr)'], ['shafi', 'Shafi / others']] },
      { key: 'prayerOffset', label: 'Notify X minutes after adhan time', type: 'number', value: st().prayerOffset, min: -30, max: 60 },
      { key: 'prayerNotif', label: 'Prayer notifications', type: 'toggle', value: st().prayerNotif },
    ], onSave: v => { Object.assign(st(), { ...v, prayerOffset: v.prayerOffset || 0 }); save(); toast('Saved'); } }),
    water: () => form({ title: 'Water', fields: [
      { key: 'waterGoal', label: 'Daily goal (glasses, ~250ml)', type: 'number', value: st().waterGoal, min: 1, max: 20 },
      { key: 'waterStart', label: 'Remind from', type: 'time', value: st().waterStart }, { key: 'waterEnd', label: 'Remind until', type: 'time', value: st().waterEnd },
      { key: 'waterEvery', label: 'Every (hours)', type: 'select', value: st().waterEvery, options: [[1, '1 hour'], [1.5, '1.5 hours'], [2, '2 hours'], [3, '3 hours']] },
      { key: 'waterNotif', label: 'Water reminders', type: 'toggle', value: st().waterNotif },
    ], onSave: v => { Object.assign(st(), { ...v, waterEvery: Number(v.waterEvery) }); save(); toast('Saved'); } }),
    reminders: () => form({ title: 'Reminder times', fields: [
      { key: 'nag', label: 'Re-remind if medicine not marked taken', type: 'toggle', value: st().nag },
      { key: 'nagMins', label: 'Re-remind after (minutes)', value: st().nagMins.join(', ') },
      { key: 'classLead', label: 'Class reminder (minutes before)', type: 'number', value: st().classLead, min: 0 },
      { key: 'classNotif', label: 'Class reminders', type: 'toggle', value: st().classNotif },
      { key: 'foodCheckTime', label: 'Daily food check at', type: 'time', value: st().foodCheckTime },
      { key: 'checkinTime', label: 'Recovery check-in at', type: 'time', value: st().checkinTime },
      { key: 'workoutTime', label: 'Workout reminder at', type: 'time', value: st().workoutTime },
      { key: 'workoutGoalMin', label: 'Weekly workout goal (minutes)', type: 'number', value: st().workoutGoalMin },
      { key: 'workoutNotif', label: 'Workout reminders', type: 'toggle', value: st().workoutNotif },
      { key: 'quizCheckDay', label: 'Weekly quiz check day', type: 'select', value: st().quizCheckDay, options: [0, 1, 2, 3, 4, 5, 6].map(d => [d, DAYS_FULL[d]]) },
      { key: 'quizCheckTime', label: 'Weekly quiz check time', type: 'time', value: st().quizCheckTime },
      { key: 'sleepTime', label: 'Usual sleep time (for study planning)', type: 'time', value: st().sleepTime },
    ], onSave: v => {
      for (const t of ['foodCheckTime', 'checkinTime', 'workoutTime', 'quizCheckTime', 'sleepTime']) if (!timeOk(v[t])) { toast('Check the times'); return false; }
      Object.assign(st(), v, { quizCheckDay: Number(v.quizCheckDay), nagMins: v.nagMins.split(/[,\s]+/).map(Number).filter(x => x > 0).slice(0, 4) });
      save(); toast('Saved');
    } }),
    career: () => form({ title: 'Career settings', fields: [
      { key: 'githubUser', label: 'GitHub username', value: st().githubUser },
      { key: 'githubEvery', label: 'Push at least every … days', type: 'number', value: st().githubEvery, min: 1, max: 7 },
      { key: 'githubTime', label: 'GitHub reminder time', type: 'time', value: st().githubTime },
      { key: 'githubNotif', label: 'GitHub reminders', type: 'toggle', value: st().githubNotif },
      { key: 'linkedinWeekly', label: 'LinkedIn activities per week', type: 'number', value: st().linkedinWeekly, min: 0 },
      { key: 'linkedinNotif', label: 'Friday LinkedIn reminder', type: 'toggle', value: st().linkedinNotif },
    ], onSave: v => { const changed = v.githubUser !== st().githubUser; Object.assign(st(), v); if (changed) S().career.gh = { lastFetch: 0, pushDays: [], lastPush: null, error: null }; save(); toast('Saved'); } }),
    sem: () => semSheet(ctx),
    'sem-new': () => newSemester(ctx, true), 'sem-past': () => newSemester(ctx, false),
    'sem-current'(el) { S().semesters.forEach(s => (s.current = s.id === el.dataset.id)); save(); semSheet(ctx); },
    'subj-add'(el) { editSubject(ctx, el.dataset.sem); },
    'subj-edit'(el) { editSubject(ctx, el.dataset.sem, el.dataset.id); },
    'sem-rename'(el) { const s = S().semesters.find(x => x.id === el.dataset.id); form({ title: 'Rename semester', fields: [{ key: 'name', label: 'Name', value: s.name }], onDelete: S().semesters.length > 1 ? () => { S().semesters = S().semesters.filter(x => x !== s); if (!S().semesters.some(x => x.current)) S().semesters[S().semesters.length - 1].current = true; save(); } : null, onSave: v => { s.name = v.name || s.name; save(); setTimeout(() => semSheet(ctx), 0); return true; } }); },
    pin() {
      if (!vault.isSet()) { ctx.go('uni'); toast('Open Uni → Marks to set a PIN'); return; }
      ctx.sheet(`<div class="row sp"><h2 class="mb0">Marks PIN</h2><button class="btn g" data-close>✕</button></div>
        <div class="sub">To change the PIN, unlock marks first (Uni → Marks), then come back here.</div>
        <div class="row" style="margin-top:12px"><button class="btn p" data-act="pin-change">Change PIN</button><button class="btn d" data-act="pin-reset">Forgot PIN — reset</button></div>`);
    },
    'pin-change'() {
      if (!vault.isOpen()) { toast('Unlock marks first (Uni → Marks)'); return; }
      form({ title: 'New PIN', fields: [{ key: 'p', label: 'New 4-digit PIN', type: 'password', ph: '••••' }], onSave: async v => { if (!/^\d{4}$/.test(v.p)) { toast('PIN must be 4 digits'); return false; } await vault.changePin(v.p); toast('🔒 PIN changed'); } });
    },
    'pin-reset'() { confirmSheet('Reset PIN?', 'Without the PIN your saved marks <b>cannot be recovered</b> — they will be deleted. Timetable and everything else stay.', 'Delete marks & reset', () => { vault.wipe(); toast('Marks vault reset'); }, true); },
    async backup() {
      const name = `lifeos-backup-${dkey()}.json`;
      try { await exportFile(name, JSON.stringify(S())); S().lastBackup = Date.now(); save(true); toast('💾 Backup ready (marks stay encrypted)'); } catch (e) { toast('Backup failed: ' + e.message); }
    },
    restore() {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
      inp.onchange = async () => {
        try { const data = JSON.parse(await inp.files[0].text()); if (!data.settings || !data.semesters) throw new Error('Not a LifeOS backup');
          confirmSheet('Restore backup?', 'This replaces all data on this phone with the backup.', 'Restore', () => { vault.lock(); replaceState(data); toast('✅ Restored'); });
        } catch (e) { toast(e.message); }
      };
      inp.click();
    },
    wipe() { confirmSheet('Reset everything?', 'All your data on this phone will be deleted. Make a backup first!', 'Delete all', () => { vault.lock(); resetAll(); toast('Reset done'); }, true); },
  };
}

function semSheet(ctx) {
  const html = S().semesters.map(s => `<div class="card"><div class="row sp"><b>${esc(s.name)}</b>${s.current ? '<span class="pill g">current</span>' : `<button class="btn s" data-act="sem-current" data-id="${s.id}">Make current</button>`}</div>
    <div class="list">${s.subjects.map(sj => `<div class="row sp" data-act="subj-edit" data-sem="${s.id}" data-id="${sj.id}"><span><span style="color:${sj.color}">●</span> ${esc(sj.name)} <span class="sub small">${esc(sj.code)}</span></span><span class="sub small">${sj.ch} CH ›</span></div>`).join('')}</div>
    <div class="row" style="margin-top:8px"><button class="btn s" data-act="subj-add" data-sem="${s.id}">+ Subject</button><button class="btn g s" data-act="sem-rename" data-id="${s.id}">Rename / delete</button></div></div>`).join('');
  ctx.sheet(`<div class="row sp"><h2 class="mb0">Semesters</h2><button class="btn g" data-close>✕</button></div>
    <div class="sub small">Check credit hours match your NUST portal — GPA depends on them.</div>
    <div class="row" style="margin:10px 0"><button class="btn p s" data-act="sem-new">🆕 Start new semester</button><button class="btn s" data-act="sem-past">+ Add past semester</button></div>${html}`);
}

function newSemester(ctx, isNext) {
  form({ title: isNext ? 'Start new semester' : 'Add past semester', fields: [
    { key: 'name', label: 'Name', value: isNext ? 'Semester 4 (Spring 2027)' : 'Semester 1 (Fall 2025)' },
    { key: 'subjects', label: 'Subjects — one per line: Name, CODE, credit hours', type: 'textarea', ph: 'Operating Systems, OS, 4\nDatabase Systems, DB, 4', hint: isNext ? 'Your current semester will be archived (marks, grades & history are kept). You’ll add the new timetable in Uni.' : 'Then set grades in Uni → Marks → All semesters.' },
  ], onSave: v => {
    const subjects = v.subjects.split('\n').map(l => l.split(',').map(x => x.trim())).filter(a => a[0]).map((a, i) => ({ id: uid(), name: a[0], code: a[1] || a[0].split(/\s+/).map(w => w[0]).join('').toUpperCase(), ch: Number(a[2]) || 3, color: COLORS[i % COLORS.length] }));
    if (!subjects.length) { toast('Add at least one subject'); return false; }
    const s = { id: uid(), name: v.name, current: false, subjects, timetable: [], tasks: [], quizChecks: [] };
    if (isNext) { S().semesters.forEach(x => (x.current = false)); s.current = true; S().semesters.push(s); }
    else { const i = S().semesters.findIndex(x => x.current); S().semesters.splice(Math.max(0, i), 0, s); }
    save(); toast(isNext ? '🎉 New semester started' : 'Past semester added'); setTimeout(() => semSheet(ctx), 0);
  } });
}

function editSubject(ctx, semId, id) {
  const s = S().semesters.find(x => x.id === semId); const sj = s.subjects.find(x => x.id === id);
  form({ title: sj ? 'Edit subject' : 'Add subject', fields: [
    { key: 'name', label: 'Name', value: sj?.name || '' }, { key: 'code', label: 'Short code', value: sj?.code || '' },
    { key: 'ch', label: 'Credit hours', type: 'number', value: sj?.ch ?? 3, min: 0, max: 6 },
    { key: 'color', label: 'Colour', type: 'select', value: sj?.color || COLORS[s.subjects.length % COLORS.length], options: COLORS.map(c => [c, c]) },
  ], onDelete: sj ? () => { s.subjects = s.subjects.filter(x => x !== sj); s.timetable = s.timetable.filter(c => c.subjectId !== sj.id); save(); setTimeout(() => semSheet(ctx), 0); } : null,
  onSave: v => { if (!v.name) return false; v.code ||= v.name.split(/\s+/).map(w => w[0]).join('').toUpperCase(); if (sj) Object.assign(sj, v); else s.subjects.push({ id: uid(), ...v }); save(); setTimeout(() => semSheet(ctx), 0); } });
}
