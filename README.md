# Dashboard

A personal projects dashboard that runs in the browser, installs on a phone or computer, and works offline.

- Home, Projects (filters, sort, grouping), Board (drag between columns), Upcoming, Calendar. Ideas sit under Projects (switch at the title), so the bottom bar is four tabs and the +
- Gym: swipe between your routines (today's planned one first) and start one, or start a custom workout. Plan the week (a routine for set days, or a number of workouts on any days). Each workout shows what to beat from last time, which sets beat it, and a red RECORD mark on a new best. Finishing stamps the day: ink, red for a record, silver for beating last time on every lift, gold for the workout that finishes the week's plan, holo for about 1 in 50. Data has a month of stamps, the stamp book with earned badges, a graph per lift of its heaviest set each session (3M, 6M, 1Y or All; drag across it to read any session), a body map of the muscles that lift works (tap a muscle to change it), and History
- Gym data: the week plan and the muscle choices for built-in exercises are kept in the `exercises` list as items with `kind: "meta"` (the plan's id is `gym-plan`), so they sync like everything else and older copies of the app skip them. Custom exercises keep `main` and `helps` muscle lists on themselves. A finished workout keeps its `stamp` and `sealed` so its stamp never changes later
- A page per project: status, priority, area, mark, tags, dates, color, what it is, where it stands, steps with due dates, an updates log, links and notes
- Data is saved on the device first, so the app works fully offline. Devices sync over your own Wi-Fi through a small program on your Mac (`sync/`, see below). No data goes to GitHub or any cloud
- New look for phones (Settings > New look, off until it's turned on, kept per device): a smaller app with the orb on Home, Today, Calendar and Gym. Ask or tell the orb things in plain words ("add an idea to a project", "what's next"); it answers from the data on the device with plain code, not an AI. `look.js` draws all of it and is loaded only when the switch is on. It reads and writes the same data through `lookApi` at the end of `app.js`. If it can't start, the usual look opens, and after three failed starts it turns itself off. Its opening (the logo's y running into the orb) is in `look.js` too; computers and the usual look keep the one in `boot.js`
- New look for computers (the same switch in Settings, off until it's turned on, kept per device in `ws-desk`): Home with the orb and a box to ask or add things, Today, Calendar, Lists and Gym, over a sky that follows the time of day. `desk.js` draws all of it, with the same `lookApi`, data and fallback as the phone's. Starting and logging a workout, and editing routines, are on the phone or in the usual look.
- Extra fields the new look uses: `about` on an idea (the project it's for), `todayO` on a to-do (its place in Today), `w` on a routine's exercise (planned weight), `skip` on a repeating event (days left out); the computer look adds `listO` on a to-do (its place in Later and Next 7 days) and `col` on an idea (its column)
- Export and import as JSON
- Reorder any list by holding a row for a moment and moving it: a project's to-dos, the Flow lists (Now, Up next, Next, Later, Done), Ideas and a routine's exercises. The new place is saved as `order` with a fresh `updatedAt`, so it syncs. Today and Calendar stay in time order
- Project color: tap the small square by a project's name for a row of 12 calm colors
- Add and delete right on the pages: tap "Add to today" under a day or an empty time in the calendar to open the event window, tap an empty time on Home's timeline to name an event right there, swipe a task, idea or event left to delete it
- Voice ideas: the mic at the end of a New idea line records up to 5 minutes. The recording is kept on the device, then copied to the Mac, and other devices play it from there. A deleted voice idea's file is removed from the Mac a day later
- Light mode by default (Settings > Look to change it)
- Google Calendar, both ways: with the Client ID and Client secret saved under Settings > Google Calendar and the consent screen published (Audience > Publish app), connecting once per device keeps it syncing on its own. The app swaps its hour-long Google sign-in for a new one quietly, so there's no tap. The secret and the sign-in stay on that device

## Sync with your Mac

`sync/server.js` runs on the Mac with plain Node (no packages). Once:

```
git clone https://github.com/YamKabakov/dashboard.git ~/dashboard
node ~/dashboard/sync/server.js setup
```

Setup makes a certificate for the Mac's `.local` name (the app is https, so the Mac has to be too), asks for the Mac password once to trust it, starts syncing in the background at every login, and copies a sync link like `https://name.local:8787/#ABCD-EFGH-JKLM`. On iPhone, AirDrop `~/dashboard-sync/Dashboard-Sync.crt`, install it, and turn it on under Settings > General > About > Certificate Trust Settings. Then paste the link in the app under Settings > Mac sync, on each device (the Paste button there reads it from the clipboard).

- Data lives in `~/dashboard-sync`: `data.json`, `audio/`, and a daily copy in `backups/` (last 14 days)
- Every request needs the code in the link, and the traffic is encrypted. The certificate's signing key is deleted right after setup, so it can't sign anything else
- Devices sync when they can reach the Mac (same Wi-Fi, Mac awake). Some campus and public networks block devices from talking to each other; the iPhone's hotspot works then
- `node ~/dashboard-sync/server.js link` shows the link again, `stop` stops it, running `setup` again keeps the same certificate and code
- When two devices change the same item, the newer `updatedAt` wins (same rule as before)

No build step. The files here are served as they are (GitHub Pages).

Releasing a change: bump `VERSION` in `sw.js` in the same commit. Phones and computers keep one saved set of the app's files and only switch to a new set when `sw.js` changes, so a change without a bump does not reach them.
