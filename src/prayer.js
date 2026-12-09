import { Coordinates, CalculationMethod, PrayerTimes, Madhab } from 'adhan';

export const PRAYERS = [
  { key: 'fajr', name: 'Fajr' }, { key: 'dhuhr', name: 'Dhuhr' }, { key: 'asr', name: 'Asr' },
  { key: 'maghrib', name: 'Maghrib' }, { key: 'isha', name: 'Isha' },
];

const cache = new Map();
export function prayerTimes(date, s) {
  const k = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}|${s.lat}|${s.lng}|${s.madhab}|${s.method}`;
  if (cache.has(k)) return cache.get(k);
  const coords = new Coordinates(Number(s.lat), Number(s.lng));
  const params = (CalculationMethod[s.method] || CalculationMethod.Karachi)();
  params.madhab = s.madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  const t = new PrayerTimes(coords, d, params);
  const out = PRAYERS.map(p => ({ ...p, time: t[p.key] }));
  out.sunrise = t.sunrise;
  cache.set(k, out);
  return out;
}
