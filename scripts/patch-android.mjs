// Applies LifeOS customisations to the Capacitor-generated android/ project (run after `npx cap add android`).
import fs from 'node:fs';
const R = 'android/app/src/main/res', M = 'android/app/src/main/AndroidManifest.xml', G = 'android/app/build.gradle';
const cp = (a, b) => { fs.mkdirSync(b.split('/').slice(0, -1).join('/'), { recursive: true }); fs.copyFileSync(a, b); };

cp('android-res/ic_stat_lifeos.xml', `${R}/drawable/ic_stat_lifeos.xml`);
cp('android-res/ic_launcher_foreground_lifeos.xml', `${R}/drawable/ic_launcher_foreground_lifeos.xml`);
cp('android-res/ic_launcher.xml', `${R}/mipmap-anydpi-v26/ic_launcher.xml`);
cp('android-res/ic_launcher.xml', `${R}/mipmap-anydpi-v26/ic_launcher_round.xml`);
fs.writeFileSync(`${R}/values/ic_launcher_background.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0B1220</color>\n</resources>\n');

// dark splash instead of the default Capacitor logo
let styles = fs.readFileSync(`${R}/values/styles.xml`, 'utf8');
styles = styles.replace('<item name="android:background">@drawable/splash</item>',
  '<item name="android:background">@color/ic_launcher_background</item>\n        <item name="windowSplashScreenBackground">@color/ic_launcher_background</item>\n        <item name="windowSplashScreenAnimatedIcon">@drawable/ic_launcher_foreground_lifeos</item>\n        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>');
fs.writeFileSync(`${R}/values/styles.xml`, styles);

// permissions: exact alarms for on-time medicine reminders
let man = fs.readFileSync(M, 'utf8');
const perms = ['USE_EXACT_ALARM', 'SCHEDULE_EXACT_ALARM', 'POST_NOTIFICATIONS', 'VIBRATE', 'RECEIVE_BOOT_COMPLETED', 'WAKE_LOCK'];
for (const p of perms) if (!man.includes(`android.permission.${p}"`)) man = man.replace('</manifest>', `    <uses-permission android:name="android.permission.${p}" />\n</manifest>`);
fs.writeFileSync(M, man);

// version number grows with every GitHub build so updates install over the old app (keeping your data)
let g = fs.readFileSync(G, 'utf8');
const run = process.env.GITHUB_RUN_NUMBER || '1';
g = g.replace(/versionCode \d+/, `versionCode ${Number(run) + 1}`).replace(/versionName "[^"]*"/, `versionName "1.0.${run}"`);
fs.writeFileSync(G, g);
console.log('LifeOS android patch applied, version 1.0.' + run);
