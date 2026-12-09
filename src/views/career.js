import { S, save, sem } from '../store.js';
import { dkey, addDays, esc, parseKey, prettyDate, uid } from '../util.js';
import * as L from '../logic.js';
import { form, toast } from '../ui.js';
import { isNative } from '../native.js';

const IDEAS = {
  DSA: ['Solve 1 LeetCode/Codeforces problem and push the solution with a short explanation', 'Implement a data structure from class (linked list, heap, AVL) with tests', 'Add a README comparing time complexities of what you implemented'],
  CN: ['Write a tiny TCP/UDP client–server in Python and push it', 'Push your CN lab task with a clean README + screenshots', 'Build a subnet calculator script'],
  AI: ['Implement BFS/DFS/A* on a grid and visualise it', 'Push a Jupyter notebook from an AI lab with notes', 'Build a tic-tac-toe with minimax'],
  InfoSec: ['Implement Caesar/Vigenère/RSA (toy) with explanations', 'Write a password-strength checker', 'Notes repo: summaries of each InfoSec lecture'],
  'P&S': ['Simulate dice/coin experiments in Python and plot the results', 'Push solved P&S problems as a notebook'],
  any: ['Improve LifeOS (this app!) — add a feature and push it', 'Polish a README with screenshots and setup steps', 'Add your semester notes to a “nust-notes” repo'],
};

export function renderCareer() {
  const st = S().settings, g = S().career.gh, gs = L.ghStats(), liw = L.linkedinWeek();
  const days = Array.from({ length: 28 }, (_, i) => dkey(addDays(new Date(), i - 27)));
  const dots = days.map(k => `<i class="${gs.days.has(k) ? 'g' : ''}" title="${k}"></i>`).join('');
  const subs = sem()?.subjects || []; const pick = subs[new Date().getDate() % Math.max(1, subs.length)];
  const pool = [...(IDEAS[pick?.code] || []), ...IDEAS.any]; const idea = pool[new Date().getDate() % pool.length];
  const sinceTxt = gs.since == null ? 'No pushes found yet' : gs.since === 0 ? 'Pushed today ✅' : `${gs.since} day${gs.since > 1 ? 's' : ''} since last push`;
  const tone = gs.since == null || gs.since >= st.githubEvery ? 'b' : gs.since === 0 ? 'g' : 'w';
  const li = S().career.linkedin.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  return `<h1>Career 🚀</h1><div class="sub">Show up consistently — recruiters notice.</div>
  <div class="card"><div class="row sp"><h2 class="mb0">GitHub · <span class="sub">@${esc(st.githubUser)}</span></h2><button class="btn s" data-act="gh-refresh">↻</button></div>
    <div class="row" style="margin:10px 0"><span class="pill ${tone}">${sinceTxt}</span></div>
    <div class="grid3"><div class="stat"><b>${gs.rhythm}</b><span>${st.githubEvery}-day rhythm streak</span></div><div class="stat"><b>${gs.week}</b><span>active days (7d)</span></div><div class="stat"><b>${g.repos ?? '–'}</b><span>public repos</span></div></div>
    <h3>Last 4 weeks</h3><div class="dots">${dots}</div>
    ${g.error ? `<div class="sub small" style="color:#fca5a5;margin-top:8px">${esc(g.error)}</div>` : ''}
    <div class="sub small" style="margin-top:8px">${g.lastFetch ? 'Updated ' + new Date(g.lastFetch).toLocaleString() : 'Tap ↻ to load'} · Only public activity is visible to the app. Tip: turn on “Include private contributions” in your GitHub profile settings.</div>
    <button class="btn" style="margin-top:8px;width:100%" data-act="open" data-url="https://github.com/${esc(st.githubUser)}">Open my GitHub</button></div>
  <div class="card hi"><h2>💡 Today’s push idea</h2><div>${esc(idea)}</div></div>
  <div class="card"><div class="row sp"><h2 class="mb0">LinkedIn</h2><span class="pill ${liw >= st.linkedinWeekly ? 'g' : 'w'}">${liw}/${st.linkedinWeekly} this week</span></div>
    <div class="sub small" style="margin:6px 0 10px">LinkedIn doesn’t let apps read your activity, so log it here after you post/update.</div>
    <div class="list">${li.map(x => `<div class="row sp" data-act="li-edit" data-id="${x.id}"><div><b>${esc(x.type)}</b> <span class="sub small">${prettyDate(parseKey(x.date))}</span>${x.note ? `<div class="sub small">${esc(x.note)}</div>` : ''}</div></div>`).join('') || '<div class="empty">Nothing logged yet</div>'}</div>
    <div class="row" style="margin-top:10px"><button class="btn p grow" data-act="li-add">+ Log activity</button><button class="btn" data-act="open" data-url="https://www.linkedin.com/feed/">Open LinkedIn</button></div></div>`;
}

export function careerActions(ctx) {
  const liForm = x => form({ title: x ? 'Edit activity' : 'Log LinkedIn activity', fields: [
    { key: 'type', label: 'What did you do?', type: 'select', value: x?.type || 'Posted', options: ['Posted', 'Shared a project', 'Updated profile', 'Added a skill/certificate', 'Connected with people', 'Commented / engaged', 'Applied to internship'] },
    { key: 'date', label: 'Date', type: 'date', value: x?.date || dkey() },
    { key: 'note', label: 'Note', value: x?.note || '' },
  ], onDelete: x ? () => { S().career.linkedin = S().career.linkedin.filter(y => y !== x); save(); } : null,
  onSave: v => { if (x) Object.assign(x, v); else S().career.linkedin.push({ id: uid(), ...v }); save(); toast('💼 Logged'); } });
  return {
    async 'gh-refresh'() {
      toast('Loading GitHub…');
      try { await L.fetchGithub(); toast('✅ GitHub updated'); } catch (e) { S().career.gh.error = e.message; toast(e.message); }
      save();
    },
    'li-add': () => liForm(), 'li-edit': el => liForm(S().career.linkedin.find(x => x.id === el.dataset.id)),
    open(el) { if (isNative) window.location.href = el.dataset.url; else window.open(el.dataset.url, '_blank'); },
  };
}
