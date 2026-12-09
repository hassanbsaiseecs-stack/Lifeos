import { dkey, uid } from './util.js';

const KEY = 'lifeos.v1';
const listeners = new Set();

const COLORS = ['#14b8a6', '#60a5fa', '#a78bfa', '#f472b6', '#f59e0b', '#34d399', '#fb7185', '#38bdf8'];

function subj(name, code, ch, i) { return { id: uid(), name, code, ch, color: COLORS[i % COLORS.length] }; }

export function defaults() {
  const subjects = [
    subj('Computer Networks', 'CN', 4, 0),
    subj('Data Structures & Algorithms', 'DSA', 4, 1),
    subj('Probability & Statistics', 'P&S', 3, 2),
    subj('Information Security', 'InfoSec', 3, 3),
    subj('Artificial Intelligence', 'AI', 4, 4),
    subj('Islamic Studies', 'ISL', 2, 5),
  ];
  return {
    v: 1,
    createdAt: Date.now(),
    profile: { name: 'Hassan' },
    onboarded: false,
    settings: {
      city: 'NUST H-12, Islamabad', lat: 33.6425, lng: 72.9917, madhab: 'hanafi', method: 'Karachi',
      prayerNotif: true, prayerOffset: 0,
      mess: { breakfast: ['07:30', '09:30'], lunch: ['13:00', '15:30'], dinner: ['19:30', '21:30'] },
      messNotif: true,
      waterGoal: 8, waterStart: '09:00', waterEnd: '21:00', waterEvery: 2, waterNotif: true,
      nag: true, nagMins: [15, 30],
      classLead: 10, classNotif: true,
      foodCheckTime: '21:45', checkinTime: '22:15', workoutTime: '17:30', workoutGoalMin: 150, workoutNotif: true,
      quizCheckDay: 0, quizCheckTime: '21:00',
      githubUser: 'hassanbsaiseecs-stack', githubEvery: 2, githubTime: '20:00', githubNotif: true,
      linkedinWeekly: 2, linkedinNotif: true,
      sleepTime: '23:30', wakeTime: '06:00',
    },
    meds: [{ id: uid(), name: 'UC medicine', dose: '1 tablet', qty: 1, times: ['08:00', '13:20', '22:00'], stock: 90, warnDays: 5, note: 'Take after eating' }],
    refills: [],
    log: {},
    semesters: [{ id: uid(), name: 'Semester 3 (Fall 2026)', current: true, subjects, timetable: [], tasks: [], quizChecks: [] }],
    career: { gh: { lastFetch: 0, pushDays: [], lastPush: null, error: null, repos: 0 }, linkedin: [] },
    vault: null,
  };
}

function migrate(s) {
  const d = defaults();
  s.settings = { ...d.settings, ...(s.settings || {}) };
  s.settings.mess = { ...d.settings.mess, ...(s.settings.mess || {}) };
  for (const k of Object.keys(d)) if (s[k] === undefined) s[k] = d[k];
  s.career.gh = { ...d.career.gh, ...(s.career.gh || {}) };
  s.career.linkedin ||= [];
  return s;
}

let state;
try { const raw = localStorage.getItem(KEY); state = raw ? migrate(JSON.parse(raw)) : defaults(); }
catch { state = defaults(); }

export const S = () => state;
export function save(silent) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.error(e); }
  if (!silent) listeners.forEach(f => f());
}
export function replaceState(n) { state = migrate(n); save(); }
export function resetAll() { state = defaults(); save(); }
export const onChange = f => listeners.add(f);

export function day(k = dkey()) {
  const L = state.log;
  if (!L[k]) L[k] = { meds: {}, water: 0, prayers: {}, food: null, checkin: null, workouts: [], study: [] };
  const d = L[k];
  d.meds ||= {}; d.prayers ||= {}; d.workouts ||= []; d.study ||= []; d.water ||= 0;
  return d;
}
export const peekDay = k => state.log[k] || null;
export const sem = () => state.semesters.find(s => s.current) || state.semesters[state.semesters.length - 1];
export const subjById = id => { for (const s of state.semesters) { const x = s.subjects.find(y => y.id === id); if (x) return x; } return null; };
