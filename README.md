# LifeOS 🗓️💊🕌🎓

My personal all-in-one daily routine app, built as a 3rd-semester student at NUST SEECS.

**Problem:** university classes, hostel mess timings, medicine three times a day (ulcerative colitis), five prayers, study, fitness and building a GitHub/LinkedIn presence, all scattered across different apps and my head.

**Solution:** one Android app that plans the day around the fixed things and reminds me at the right time.

## Features
- 💊 **Medicine**: dose reminders with ✅ Taken / ⏰ Snooze buttons, re-reminds if not taken, stock tracking and refill warnings, adherence streak
- 💧 **Water**: daily goal, smart reminders that stop once the goal is reached
- 🍽️ **Hostel mess**: breakfast, lunch and dinner windows, with meds tied to meals
- 🕌 **Prayer times**: calculated offline (Karachi method, Hanafi Asr) for NUST H-12, plus prayer tracking
- 🎓 **University**: semester system (archive and start new), weekly timetable with class reminders, quizzes and assignments with day-before reminders, weekly “any quizzes this week?” check
- 🔒 **Marks vault**: marks and grades encrypted with AES-256-GCM using a PIN-derived key (PBKDF2); SGPA and CGPA across semesters
- 📖 **Study planner**: finds free gaps in the day and suggests what to study
- 💚 **Recovery tracker**: daily 30-second UC check-in, wellness score, 30-day trend, flare warning
- 🥗 **Food check**: daily junk-food check with clean-eating streak
- 🏃 **Fitness**: workout log with suggestions that adapt to how I feel
- 🚀 **Career**: GitHub push-rhythm tracker (public API), LinkedIn activity log, daily push ideas
- 💾 **Backup and restore** to a JSON file

## Tech
Vanilla JS + [Capacitor 9](https://capacitorjs.com) (Android), `@capacitor/local-notifications` for exact alarms, [adhan-js](https://github.com/batoulapps/adhan-js) for prayer times, esbuild for bundling. The APK is built for free by GitHub Actions on every push (see Releases).

## Build locally
```bash
npm install
npx esbuild src/main.js --bundle --format=iife --minify --outfile=www/app.js
npx cap add android && node scripts/patch-android.mjs && npx cap sync android
cd android && ./gradlew assembleDebug
```
