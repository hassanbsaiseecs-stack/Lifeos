import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { App } from '@capacitor/app';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

export const isNative = Capacitor.isNativePlatform();
export { App };

export async function initNative(onAction) {
  if (!isNative) return;
  const ch = [
    { id: 'meds', name: 'Medicine', description: 'Medicine reminders', importance: 5, visibility: 1, vibration: true, lights: true, lightColor: '#14b8a6' },
    { id: 'prayer', name: 'Prayer times', importance: 4, visibility: 1, vibration: true },
    { id: 'uni', name: 'Classes & quizzes', importance: 4, visibility: 1, vibration: true },
    { id: 'health', name: 'Water, food & check-ins', importance: 3, visibility: 1, vibration: true },
    { id: 'career', name: 'GitHub & LinkedIn', importance: 3, visibility: 1 },
  ];
  for (const c of ch) { try { await LocalNotifications.createChannel(c); } catch (e) { console.warn(e); } }
  await LocalNotifications.registerActionTypes({
    types: [
      { id: 'MED', actions: [{ id: 'taken', title: '✅ Taken' }, { id: 'snooze', title: '⏰ 10 min' }] },
      { id: 'WATER', actions: [{ id: 'drink', title: '💧 Drank a glass' }] },
    ],
  });
  LocalNotifications.addListener('localNotificationActionPerformed', a => onAction(a.actionId, a.notification?.extra || {}));
}

export async function permStatus() {
  if (!isNative) return { notif: 'web', exact: 'web' };
  const p = await LocalNotifications.checkPermissions();
  let exact = 'granted';
  try { exact = (await LocalNotifications.checkExactNotificationSetting()).exact_alarm; } catch { }
  return { notif: p.display, exact };
}
export async function requestNotif() { if (isNative) return LocalNotifications.requestPermissions(); }
export async function requestExact() { if (isNative) return LocalNotifications.changeExactNotificationSetting(); }

let busy = null, again = false;
export async function scheduleAll(list) {
  if (!isNative) return { count: list.length, web: true };
  if (busy) { again = list; return busy; }
  busy = (async () => {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map(n => ({ id: n.id })) });
    for (let i = 0; i < list.length; i += 60) await LocalNotifications.schedule({ notifications: list.slice(i, i + 60) });
    return { count: list.length };
  })();
  try { return await busy; } finally {
    busy = null;
    if (again) { const l = again; again = false; scheduleAll(l); }
  }
}

export async function notifyNow(title, body, channelId = 'meds') {
  if (!isNative) { alert(`${title}\n${body}`); return; }
  await LocalNotifications.schedule({ notifications: [{ id: Math.floor(Math.random() * 1e6) + 1, title, body, channelId, smallIcon: 'ic_stat_lifeos', schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true } }] });
}

export async function scheduleOne(n) { if (isNative) await LocalNotifications.schedule({ notifications: [n] }); }

export const tap = () => { if (isNative) Haptics.impact({ style: ImpactStyle.Light }).catch(() => { }); };

export async function exportFile(name, text) {
  if (!isNative) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name; a.click(); return 'downloaded';
  }
  const r = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title: 'LifeOS backup', text: 'LifeOS backup file', files: [r.uri], dialogTitle: 'Save your backup (Drive, WhatsApp to yourself…)' });
  return 'shared';
}
