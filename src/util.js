export const pad = n => String(n).padStart(2, '0');
export const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const hm = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
export const atTime = (date, t) => { const x = new Date(date); const [h, m] = t.split(':').map(Number); x.setHours(h, m || 0, 0, 0); return x; };
export const minsToT = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
export const nowMins = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
export const dateToT = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const fmt12 = t => { const m = hm(t); let h = Math.floor(m / 60), mm = m % 60; const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return `${h}:${pad(mm)}${ap}`; };
export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DAYS_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const prettyDate = d => `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
export const diffDays = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 864e5); // b - a
// Monday-based week key (the Monday's date)
export const weekStart = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); const dow = (x.getDay() + 6) % 7; x.setDate(x.getDate() - dow); return x; };
export const weekKey = d => dkey(weekStart(d));
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const round1 = v => Math.round(v * 10) / 10;
export function nid(str) { // stable positive 31-bit id for notifications
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) & 0x7fffffff) || 1;
}
