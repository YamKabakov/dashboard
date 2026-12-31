# Finding your way in this repo

A web app in plain JavaScript with no build step: what is in the repo is what is served. `README.md` says what the app does, this file says where things are.

## Rules
- Any change to a file listed in `sw.js` needs a higher `VERSION` in `sw.js` in the same commit, or devices never get it. It counts 1.0, 1.1, then 1.10 after 1.9, and the opening shows it.
- The repo is public. No real data, names, keys or addresses in code, tests or docs.
- Lines run up to 1,500 characters. Cut search output (`grep -n "word" glass.js | cut -c1-200`), then read only the lines you need.
- Most names here are short and rarely match everyday words, so look below first and then search for the name.
- When you add, rename or move something listed here, change its line too. `node map-check.mjs` says which names no longer exist.

## The files
- `app.js`: data, sync, Google, recordings, gym numbers, calls to the hub. Draws nothing. `lookApi` at its end is what `glass.js` may use, there as `A`.
- `glass.js`: everything you see. One big function, in parts that each start with `/* ---------- name`. List them: `grep -n "^/\* -----" glass.js | cut -c1-120`
- `index.html`: start-up guard and the first picture. `sw.js`: offline files. `widget.js`: the iPhone widget, on its own.
- `connector/`: server that lets Claude chats use the app (`npm test` there). `hub/`: how the app talks to the AI on a Mac, a stand-in for it, and `hub/claude.mjs`.

## How data flows in glass.js
`load` turns the saved data into short-named copies (`D`), pages draw from `data()`, a press changes the copy, `commit` compares it with `picture` and saves what differs. `undoable` starts a change that can be undone. `render` draws again.
Short names on a to-do: `t` text, `due` day counted from today, `time` minutes, `no` notes, `lk` link, `p` project, `o` `o2` `lo` places in lists. On an event: `t`, `d0` `d1` days, `s0` start, `len`, `w` place, `no`, `g` from Google.

## Where things are
**Data (app.js)**: read `live` `get`, write `put` `patch`, save `changed` `saveData`, two devices' versions combined `merge`
**Drive sync (app.js)**: `driveSync` `scheduleSync`, daily copies `driveCopy`, back to a day `goBack`, recordings `driveAudio`
**Google sign-in and calendar (app.js)**: `gAuth`, renewing it `gEnsure` `gPost`, through the connector `gVia` (server side: `keep`), `gapi` `gRefresh`, event to Google `gBody`, waiting ones `gPushPending` `gSettle`
**Repeating events (app.js)**: `localOccs` makes the days, `occs` adds Google's. The rule for Google `gLine`, reading and changing it there `gSeries` `gRepeat`. In glass.js: `on` one day's events, `evFind` `saveEvent` `dropEvent`, how often and the last day `saveRepeat`
**Reminders (app.js)**: minutes `REM_MIN`, to-dos `remSync` `remWant` `remBody`, events `remDefaults`
**Recording and the mic (app.js)**: `recStart` `recEnd`, noticing you stopped talking `turn`, playing `togglePlay`
**AI on the Mac (app.js)**: `aiAsk` `aiHear` `aiSay` `aiSet` `stAI`, getting ready before the question `aiReady` `aiWarm` `hearEarly`, remembering `aiLearn`
**AI answers (glass.js)**: ask `think`, data sent along `snapshot` `snapshotAll`, show `show` `answer`, errors `cant`, spoken `heard` `speak`, Local or Claude `brain`, the turns of one request `turns`, unfinished ones kept `aside` `goOn`
**Drafts (glass.js)**: check each change `line` `line2`, make the draft `plan`, do it `carry`, its rows `ansRow`, text and buttons `ansSay` `ansYes`, the two panels beside the blob `work` `floats`, a draft inside its day `inDay` `landsOn`, what counts as yes `YES` in `told`
**Plain sentences without AI (glass.js)**: dates and times `readQ`, the rest `talk`
**Pages (glass.js)**: computer `Page` (`cal` is Plan, `li` `gy`, `co` is Content), phone `Phone` (Plan's week opens into the month with `mo`), the phone's bar `TABS` `lens`, put on screen `drawDesk` `drawPhone` `drawSheet`, greeting `hello`, what is next `nextUp`
**One to-do, idea or event (glass.js)**: details `panel` `eventPanel`, rows `task` (computer) `tdr` (phone), the + sheet `addRows` `addPlan`, are-you-sure box `askFirst`
**Presses, typing, dragging (glass.js)**: `act` has one function per button, `typed` for text fields, `dragging` and `dropped`, menus `drop` `drops`, what is in each sheet `Sh`
**Gym (glass.js)**: numbers and next workout `gym`, next weight `nextW`, a running workout's sets `nextSet`, pages `deskGym` `phoneGym`, body `body`, week plan `planW`. In app.js: `startWorkout` `finishWorkout` `plannedOn` `savePlan`
**Saved videos (Finds)**: in app.js reading and checking one through the hub `findWork` `findCheck`, links from the phone's Share button `boxPull` `boxKey` (server side: `box` in connector). In glass.js: page `findsPage`, one find `findBody` `findBtns` `findJob`, saving a link `addFind` `saveFind`, what it was saved for `KINDS` `findGoal` `setGoal`, the three lists `fIn` `fList`, how many `toPick`, verdicts `VERD`. In the hub: hub/finds.mjs
**Content (glass.js, computer only)**: everything is inside `Co`, its look `CCSS`; saved as `videos`, here `vids` (`t` title, `x` the one text of its page, `st` step 0 to 4, `film` `edit` `post` days, `lk` links, `nm` numbers typed in, `nx` next time). Pages `curveP` `listP` `ideasP` `schedP` `statsP`, one video's page `lab`, its numbers `boxP` `typedC`, moving days `put` `back`, headings in the text `HD` `part`, talking `talk0` (the mic in app.js with `auto` = 'long'), Claude's script `build` `ASKB`
**Numbers from Instagram, YouTube and Buffer**: in app.js asking `socPull` (YouTube `ytAll`), which post is which video `socFill`, what goes under How it was watched `socHow`, connecting `socSet` `ytAuth` (server side: `numbers` `instagram` `buffer` in connector). In glass.js: Settings, Social media `socR` `socA` `socB`. In a video's numbers `at` is how fresh a platform's are, `auto` which of the shared ones weren't typed
**Settings (glass.js)**: `SETS` `TALK` `setRow` `setSw` `phoneSet`
**Look and motion (glass.js)**: all styles `CSS`, the look over it `LOOK` (shared `BOTH`, phone `PCSS`, computer `DCSS`), blob `Orb` `Feel` `Glass`, Claude's star `Star`, it lives on Home and fades along with a swipe `fadeOrb`, the phone's logo in the corner `logoAt`, the name beside it on the computer `IYAM`, the menu's width on the computer `SIDE`, the version at its bottom `VER`, every frame `loop`, the line of your voice while it listens `voice`, logo opening `opening`, sky `paintSky`, moves after a press `touches`, keyboard height `lift` `soonKb` `kbKind`, sizes `measure` `geo`

## Changes that touch several places
- A new field on a to-do: `load` (read), `picture` (save), `addTask` (default), `panel` (edit), `snapshot` and `hub/README.md` (the AI), `vTask` and `add` in `connector/src/data.js` (Claude), `slim` in `widget.js` if the widget shows it. The same path works for an idea (`addIdea`, `vIdea`).
- A new field on a video: `load`, `picture`, `add` inside `Co`.
- A new kind of change the AI can make: `line` or `line2`, `hub/README.md`, `hub/claude.mjs`.
- A new setting: `SETS`, and `SETTABLE` if Claude may change it.
