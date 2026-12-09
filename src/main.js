import { S, save, onChange, day, sem } from './store.js';
import { dkey, esc } from './util.js';
import { $, toast, openSheet, closeSheet, sheetOpen, form } from './ui.js';
import * as N from './native.js';
import * as L from './logic.js';
import { vault } from './vault.js';
import { renderToday, todayActions } from './views/today.js';
import { renderHealth, healthActions } from './views/health.js';
import { renderUni, uniActions } from './views/uni.js';
import { renderCareer, careerActions } from './views/career.js';
import { renderMore, moreActions } from './views/more.js';

const ctx = {
  tab: 'today', perm: null, scheduled: null,
  render, go, sheet: html => openSheet(html),
  async refreshPerm() { ctx.perm = await N.permStatus(); render(); },
  refill(med) {
    form({ title: `Refill · ${med.name}`, fields: [{ key: 'n', label: 'How many tablets did you get?', type: 'number', value: 30, min: 1 }],
      onSave: v => { med.stock = (med.stock || 0) + (v.n || 0); S().refills.push({ medId: med.id, n: v.n, date: dkey() }); save(); toast(`💊 Stock: ${med.stock}`); } });
  },
};

const views = { today: renderToday, health: renderHealth, uni: renderUni, career: renderCareer, more: renderMore };
let actions = {};
function buildActions() {
  actions = { ...todayActions(ctx), ...healthActions(ctx), ...uniActions(ctx), ...careerActions(ctx), ...moreActions(ctx),
    goto(el) { go(el.dataset.tab); if (el.dataset.sec === 'sem') actions.sem(); },
  };
}

function render() {
  const y = window.scrollY;
  try { $('#view').innerHTML = views[ctx.tab](ctx); }
  catch (e) { console.error(e); $('#view').innerHTML = `<div class="card bad"><b>Something broke</b><div class="sub small">${esc(e.stack || e.message)}</div></div>`; }
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === ctx.tab));
  window.scrollTo(0, y);
}
function go(tab) { if (tab !== ctx.tab) { ctx.tab = tab; render(); window.scrollTo(0, 0); } else render(); }

document.addEventListener('click', async e => {
  const tabBtn = e.target.closest('#tabs button'); if (tabBtn) { go(tabBtn.dataset.tab); return; }
  if (e.target.id === 'sheet-backdrop' || e.target.closest('[data-close]')) { closeSheet(); return; }
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = actions[el.dataset.act]; if (!fn) return;
  e.preventDefault();
  try { await fn(el); } catch (err) { console.error(err); toast(err.message || 'Error'); }
});

// ---- notifications ----
let schedT;
function reschedule() {
  clearTimeout(schedT);
  schedT = setTimeout(async () => {
    try { const list = L.buildNotifications(); const r = await N.scheduleAll(list); ctx.scheduled = r?.count ?? list.length; }
    catch (e) { console.error('schedule failed', e); }
  }, 800);
}
onChange(() => { render(); reschedule(); });

function onNotifAction(actionId, extra) {
  if (extra.kind === 'med') {
    const med = S().meds.find(m => m.id === extra.medId);
    if (!med) return;
    if (actionId === 'taken') { L.takeDose(extra.date, med, extra.time, true); save(); toast('✅ Medicine marked taken'); }
    else if (actionId === 'snooze') N.scheduleOne({ id: Math.floor(Math.random() * 1e6) + 5e5, title: `💊 ${med.name} (snoozed)`, body: `${med.dose} — take it now.`, channelId: 'meds', smallIcon: 'ic_stat_lifeos', actionTypeId: 'MED', extra, schedule: { at: new Date(Date.now() + 10 * 60000), allowWhileIdle: true } });
    else { ctx.tab = 'today'; render(); }
  } else if (extra.kind === 'water' && actionId === 'drink') { day().water++; save(); toast('💧 +1 glass'); }
}

// ---- lifecycle ----
async function boot() {
  buildActions();
  render();
  await N.initNative(onNotifAction).catch(e => console.warn(e));
  ctx.perm = await N.permStatus().catch(() => null);
  render();
  reschedule();
  if (!S().onboarded) onboarding();
  if (N.isNative) {
    N.App.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) { if (vault.isOpen()) { vault.lock(); } }
      else { N.permStatus().then(p => { ctx.perm = p; render(); }); reschedule(); maybeGh(); }
    });
    N.App.addListener('backButton', () => { if (sheetOpen()) closeSheet(); else if (ctx.tab !== 'today') go('today'); else N.App.minimizeApp(); });
  }
  maybeGh();
  setInterval(render, 60000); // keep "next up" fresh
}
async function maybeGh() {
  const g = S().career.gh;
  if (Date.now() - (g.lastFetch || 0) > 3 * 3600e3 && S().settings.githubUser) { try { await L.fetchGithub(); save(); } catch (e) { g.error = e.message; save(true); } }
}

function onboarding() {
  const m = S().meds[0];
  openSheet(`<h1>Welcome to LifeOS 👋</h1><div class="sub">Your meds, water, mess, prayers, classes, quizzes, marks, health & GitHub — in one place.</div>
    <div class="card"><b>Already set up for you:</b><div class="sub small">💊 Meds at 8:00am, 1:20pm, 10:00pm<br>🍽️ Mess: 7:30–9:30 · 1:00–3:30 · 7:30–9:30<br>🕌 Prayer times for NUST H-12 (Hanafi)<br>🎓 Your 6 subjects · 🚀 GitHub @hassanbsaiseecs-stack</div></div>
    <label class="f">Medicine name</label><input class="i" id="ob-name" value="${esc(m.name)}" placeholder="e.g. Mesalamine">
    <label class="f">Tablets you have right now</label><input class="i" id="ob-stock" type="number" inputmode="numeric" value="${m.stock}">
    <label class="f">Tablets per dose</label><input class="i" id="ob-qty" type="number" inputmode="decimal" value="${m.qty}">
    <button class="btn p" id="ob-go" style="width:100%;margin-top:16px">Let's go 🚀</button>
    <div class="sub small" style="margin-top:10px">Next, Android will ask to allow notifications — tap <b>Allow</b>.</div>`, s => {
    s.querySelector('#ob-go').onclick = async () => {
      m.name = s.querySelector('#ob-name').value.trim() || m.name;
      m.stock = Number(s.querySelector('#ob-stock').value) || 0; m.qty = Number(s.querySelector('#ob-qty').value) || 1;
      S().onboarded = true; save(); closeSheet();
      if (N.isNative) {
        await N.requestNotif();
        ctx.perm = await N.permStatus();
        if (ctx.perm.exact !== 'granted') { toast('Now allow “Alarms & reminders” for on-time meds'); setTimeout(() => N.requestExact(), 1200); }
        render();
      }
      toast('All set! Add your timetable in Uni 🎓');
    };
  });
}

boot();
