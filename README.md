# iYam

A personal projects dashboard that runs in the browser, installs on a phone or computer, and works offline.

- One look for phones and computers: glass panels and a glass blob over a sky that follows the time of day (light by day, dark at night)
- Home: what is next, a workout that is still going, and a box to ask or add anything ("add an idea to a project", "what's next"). It answers from the data on the device with plain code. On a Mac, once turned on under Settings, everything typed or said there goes to a free AI on that same Mac instead (see below). On the phone you can press the blob or the mic and talk
- Plan, Finds and Gym on both. Plan is the day and the calendar in one: on the phone a week that opens into the month, on a computer the month with the picked day's events and to-dos beside it. Computers also have Lists (projects, to-dos and ideas); on the phone, ask Home for those, or add with the +
- Content, on the computer only: short videos from a thought to a post. Videos (a curve or a list), Ideas (one text per video that you type, talk or let Claude turn into a script), Schedule (drag filming, editing and posting between days) and Analytics. The numbers are typed in by hand, nothing is fetched from TikTok, Instagram or YouTube; only a YouTube link shows that video's own picture. Talk and Claude need the AI on the Mac (`Co` in `glass.js`)
- On the phone, swipe sideways to go between Home, Plan, Finds and Gym. The bar has no name for Home: pressing the faded logo in the corner goes there. The blob, the gym's body card (it changes the routine) and the chart keep their own moves
- To-dos, ideas, events and projects open where they are and are edited there. Hold and drag to move them. Every delete asks first and has Undo
- Gym: pick a routine or press the muscles for a custom workout, then type what really happened next to last time's numbers. Routines are only goals. Plan the week, see each lift's progress, past workouts and which muscles were trained
- Small touches: what you choose in a pill slides there, finished to-dos close their gap, rows unfold, switches and buttons move under the finger, and a sheet can be flicked down. Nothing moves while you type, and all of it is off when the device asks for less motion (`touches` in `glass.js`)
- Dropdowns: one glass menu grows out of the row you press (`drop`, `drops` in `glass.js`), two choices are pills (`setRow`), and dates open the app's own month. Only the times in Add still use the phone's own wheel
- Opens at once: `index.html` first shows the sky of the moment and the logo as a still picture where it stood last time (`ws-open`), loads the app after that, and the moving logo takes over from the picture. The sky's pictures and sums live there too (`window.SKY`)
- Smooth on a phone: the page leaves together with the keyboard, whose height is remembered per device (`lift`), things only glide after one change of layout, and the blob rests while a sheet, a menu or the keyboard moves (`calm`)
- Settings: Google Calendar, Google Drive sync (with the space it uses) and backups in rows that fold, plus how the app looks (sky, blob, sliding, opening), Home, days and gym. Look, blob, clock and the switches are kept per device
- Data is saved on the device first, so the app works fully offline. Devices sync through a hidden folder in your own Google Drive once you allow it (see below). Nothing goes to GitHub or anywhere else
- Voice ideas: Idea under the phone's +, or the mic on Home of a computer without the AI, records up to 5 minutes. The recording is kept on the device, then copied to Google Drive, and other devices play it from there. A deleted voice idea's file is removed from there a day later
- Social media, on the computer: Instagram and YouTube connect directly, Buffer covers TikTok, and the numbers of posted videos in Content fill in by themselves. It only reads, and the sign-ins stay on that device
- Google, one sign-in for the calendar (both ways) and Drive: with the Client ID saved under Settings and the consent screen published (Audience > Publish app, after filling in the links under Branding), connecting once per device keeps it syncing on its own. Google renews a sign-in only with the Client secret: the Life connector adds it (`/google` in `connector/`), or it is saved on the device. The sign-in itself stays on that device. While the consent screen says Testing, Google ends every sign-in after 7 days

## The AI on a Mac

With it on, everything typed or said on the computer's Home goes to the AI. Only the name of a page ("gym") opens that page. Nothing becomes an idea unless you ask for one. Anything you ask for, adding, moving, editing or ticking off, is shown as a draft first ("Sounds good?"): say, type or press yes or no, or say what to change ("make it 6"). It goes to the hub, a separate program on the same Mac that runs a local model. `hub/README.md` says exactly how. The plain rules (`talk` in `glass.js`) are for the phone, for a computer without the AI, and for simple questions while the hub is closed.

- Talking: the mic stops by itself when you do (`turn` in `app.js`), the hub writes down what was said, and the answer is read out loud. Then it listens again, and closes after 7 seconds without a word. Voice in Settings has the voices and turns speaking and listening again off. An answer to something typed is never read out loud
- A recording the hub can't take is kept until you close the message, and only becomes a voice idea when you press that
- Off on each device until AI on this Mac is turned on in Settings. Chrome asks once whether the app may reach programs on the computer. Safari doesn't allow it at all, and a phone never tries
- Local or Claude: the pill beside the box on Home picks who answers, and with Claude the blob grows into Claude's star (`Star` in `glass.js`). The conversation is a panel at the left of the blob. A draft shows at its right, inside the day it is for (`inDay`), and so do the things an answer is about. Both panels have a fixed place and are there only while they are used (`work` and `floats`). With Local, the question and the app's data go to `127.0.0.1` only, so they never leave the computer. With Claude, the hub passes them to Claude Code on the same Mac, signed in with your own Claude plan, and they go to Anthropic. The switch shows once the hub knows Claude (`hub/claude.mjs`)
- Claude can also change projects, the gym and a few settings (`line2` in `glass.js`), never sign-ins, sync or backups
- The AI only suggests. `line` checks each change and drops what doesn't fit. Everything it suggests is a draft first and happens after a yes, with Undo. A delete needs a clear yes ("delete it"), a thank-you isn't enough
- When the hub isn't running the question waits up to 12 hours and is asked again by itself
- "Open YouTube" or "open my resume" opens it on the Mac right away. "Remember that ..." or "when I say X I mean Y" is a draft like any other change, and what it remembers is listed in Settings, AI on this Mac, with a button to forget it
- `hub/stand-in.mjs` is a made-up hub for tests, `hub/check.mjs` checks a real one

## The files

- `app.js`: data, sync, Google Calendar, recordings and gym numbers. It draws nothing. At its end `lookApi` lists everything the look may use
- `glass.js`: everything you see. The order of its parts is at the top of the file. A window up to 820 wide gets the phone's pages, a wider one the computer's
- `index.html`: the start-up guard. If the app can't open, it throws the saved files away and loads them fresh once, then offers Reload. The data is never touched by that
- `sw.js`: keeps one matching set of the files for offline use

Fields worth knowing: `until` on a repeating event (its last day, empty = no end), `about` on an idea (the project it's for), `todayO` and `listO` on a to-do (its place in Today and in the lists), `col` on an idea (its column), `w` on a routine's exercise (planned weight), `skip` on a repeating event (days left out). The week plan and muscle choices for built-in exercises are items in `exercises` with `kind: "meta"` (the plan's id is `gym-plan`). Fields from the older look (`pinned`, `tags`, `stamp`, `sealed`) stay in the data but are no longer shown.

## Sync through Google Drive

Turn on the Google Drive API in the same Google Cloud project as the calendar (once), then press Allow Google Drive under Settings on each device. The scope is `drive.appdata`: the app's own hidden folder, never your other files. It is off until you allow it.

- Each device writes only its own file, `data-<device id>-<name>.json`, and reads the others'. Drive has no safe way to update one shared file from two devices at once, so this way nothing can be overwritten. The files are merged on the device, and the newer `updatedAt` wins
- It syncs a few seconds after a change, every 30 seconds while open, and when the app is opened or back online. Files are only downloaded when they changed
- Recordings are `audio-<id>.<ext>` in the same folder.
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

## The old Mac sync

Before v67 devices could also sync through a small program on the Mac. It is gone from the app. On a Mac that still runs it, stop it with `node ~/dashboard-sync/server.js stop`. Its files stay in `~/dashboard-sync`: the last `data.json`, the recordings, and the daily copies. To bring one back, use Backup in Settings.

No build step. The files here are served as they are (GitHub Pages).

Releasing a change: bump `VERSION` in `sw.js` in the same commit (1.0, 1.1, and 1.10 after 1.9; the opening shows it at the bottom). Phones and computers keep one saved set of the app's files and only switch to a new set when `sw.js` changes, so a change without a bump does not reach them.

## The app inside Claude
`connector/` is a small server that lets Claude read and change the app from any Claude chat, on the phone too. It has its own README and is not part of the app's files.
