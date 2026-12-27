# Dashboard

A personal projects dashboard that runs in the browser, installs on a phone or computer, and works offline.

- One look for phones and computers: glass panels and a glass blob over a sky that follows the time of day (light by day, dark at night)
- Home: what is next, a workout that is still going, and a box to ask or add anything ("add an idea to a project", "what's next"). It answers from the data on the device with plain code. On a Mac, once turned on under Settings, questions the plain code can't handle go to a free AI on that same Mac (see below). On the phone you can press the blob or the mic and talk
- Today, Calendar and Gym on both. Computers also have Lists (projects, to-dos and ideas); on the phone, ask Home for those, or add with the +
- To-dos, ideas, events and projects open where they are and are edited there. Hold and drag to move them. Every delete asks first and has Undo
- Gym: pick a routine or press the muscles for a custom workout, then type what really happened next to last time's numbers. Routines are only goals. Plan the week, see each lift's progress, past workouts and which muscles were trained
- Settings: Google Calendar, Google Drive sync (with the space it uses), Mac sync and backups in rows that fold, plus how the app looks (sky, blob, sliding, opening), Home, days and gym. Look, blob, clock and the switches are kept per device
- Data is saved on the device first, so the app works fully offline. Devices sync through a hidden folder in your own Google Drive once you allow it (see below), and over your own Wi-Fi through a small program on your Mac (`sync/`), which stays until Drive has proved itself. Nothing goes to GitHub or anywhere else
- Voice ideas: the mic on a computer's Home, or Idea under the phone's +, records up to 5 minutes. The recording is kept on the device, then copied to Google Drive and the Mac, and other devices play it from there. A deleted voice idea's file is removed from both a day later
- Google, one sign-in for the calendar (both ways) and Drive: with the Client ID and Client secret saved under Settings and the consent screen published (Audience > Publish app), connecting once per device keeps it syncing on its own. The secret and the sign-in stay on that device

## The AI on a Mac

Home's own rules always go first (`talk` in `glass.js`). `hard` decides what is too much for them, such as "move everything late to Monday" or "how busy am I next week?". Those go to the hub, a separate program on the same Mac that runs a local model. `hub/README.md` says exactly how.

- Off on each device until AI on this Mac is turned on in Settings. Chrome asks once whether the app may reach programs on the computer. Safari doesn't allow it at all, and a phone never tries
- The question and the app's data go to `127.0.0.1` only, so they never leave the computer
- The AI only suggests. `line` checks each change and drops what doesn't fit. Adding things, or one small change, happens at once with Undo. Deletes, several changes and moving a whole repeating event ask first
- When the hub isn't open the question waits up to 12 hours and is asked again by itself
- `hub/stand-in.mjs` is a made-up hub for tests, `hub/check.mjs` checks a real one

## The files

- `app.js`: data, sync, Google Calendar, recordings and gym numbers. It draws nothing. At its end `lookApi` lists everything the look may use
- `glass.js`: everything you see. The order of its parts is at the top of the file. A window up to 820 wide gets the phone's pages, a wider one the computer's
- `index.html`: the start-up guard. If the app can't open, it throws the saved files away and loads them fresh once, then offers Reload. The data is never touched by that
- `sw.js`: keeps one matching set of the files for offline use

Fields worth knowing: `about` on an idea (the project it's for), `todayO` and `listO` on a to-do (its place in Today and in the lists), `col` on an idea (its column), `w` on a routine's exercise (planned weight), `skip` on a repeating event (days left out). The week plan and muscle choices for built-in exercises are items in `exercises` with `kind: "meta"` (the plan's id is `gym-plan`). Fields from the older look (`pinned`, `tags`, `stamp`, `sealed`) stay in the data but are no longer shown.

## Sync through Google Drive

Turn on the Google Drive API in the same Google Cloud project as the calendar (once), then press Allow Google Drive under Settings on each device. The scope is `drive.appdata`: the app's own hidden folder, never your other files. It is off until you allow it.

- Each device writes only its own file, `data-<device id>-<name>.json`, and reads the others'. Drive has no safe way to update one shared file from two devices at once, so this way nothing can be overwritten. The files are merged on the device, and the newer `updatedAt` wins
- It syncs a few seconds after a change, every 30 seconds while open, and when the app is opened or back online. Files are only downloaded when they changed
- Recordings are `audio-<id>.<ext>` in the same folder. Ones only the Mac has are copied up when the Mac is in reach
- Once a day the first device to sync also saves a copy of everything, `backup-<date>.json`. The newest 14 stay. Go back to a day, under Backup in Settings, returns what was deleted or changed since; new things stay, and it has Undo. Google events are not touched
- A device's file that hasn't been touched for 25 days is taken in by another device and removed. The device writes a new one when it returns
- Another program (such as one on the Mac) can read the same data by signing in with the same Client ID and the same scope, and merging the `data-*.json` files by `updatedAt`

## Reminders

Google Calendar sends them, 10 minutes before anything with a time, so the phone needs the Google Calendar app with notifications allowed.

- Events: the app sets the standard alert of every calendar you can add to and have showing to 10 minutes, once per calendar on each device. Change it in Google afterwards and it stays changed. All-day events made in the app don't alert
- To-dos with a time are copied to a separate Google calendar, "To-dos", which the app makes and looks after, and never shows itself. Finishing, moving or deleting a to-do changes its copy. Changing a copy in Google does not change the to-do
- A reminder is set while the app is open and online. The phone moves reminders to its own time zone when you travel

## The iPhone widget

A web app can't add a widget by itself, so `widget.js` runs in the free app Scriptable. The app never loads it: Settings > Widgets on the phone copies it, and copies a sign-in for it (the Client ID, the secret and the refresh token of that phone), which the widget keeps in the Keychain. The person pastes both into Scriptable once.

- It only reads: the `data-*.json` files in the hidden Drive folder, merged like the app does, and Google Calendar. What it read last is kept, for when there is no connection
- Sizes: small, medium, large and the three on the Lock Screen. `gym` as its Parameter shows the next workout
- iOS decides when it is redrawn; it asks for every 15 minutes. After a change to `widget.js`, it has to be copied into Scriptable again
- When a field it shows changes in `app.js` (see `slim` and `work`), change it there too

## Sync with your Mac

`sync/server.js` runs on the Mac with plain Node (no packages). Once:

```
git clone https://github.com/YamKabakov/dashboard.git ~/dashboard
node ~/dashboard/sync/server.js setup
```

Setup makes a certificate for the Mac's `.local` name (the app is https, so the Mac has to be too), asks for the Mac password once to trust it, starts syncing in the background at every login, and copies a sync link like `https://name.local:8787/#ABCD-EFGH-JKLM`. On iPhone, AirDrop `~/dashboard-sync/Dashboard-Sync.crt`, install it, and turn it on under Settings > General > About > Certificate Trust Settings. Then paste the link in the app under Settings > Mac sync, on each device.

- Data lives in `~/dashboard-sync`: `data.json`, `audio/`, and a daily copy in `backups/` (last 14 days)
- Every request needs the code in the link, and the traffic is encrypted. The certificate's signing key is deleted right after setup, so it can't sign anything else
- Devices sync when they can reach the Mac (same Wi-Fi, Mac awake). Some campus and public networks block devices from talking to each other; the iPhone's hotspot works then
- `node ~/dashboard-sync/server.js link` shows the link again, `stop` stops it, running `setup` again keeps the same certificate and code
- When two devices change the same item, the newer `updatedAt` wins (same rule as before)

No build step. The files here are served as they are (GitHub Pages).

Releasing a change: bump `VERSION` in `sw.js` in the same commit. Phones and computers keep one saved set of the app's files and only switch to a new set when `sw.js` changes, so a change without a bump does not reach them.
