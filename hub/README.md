# How the app asks the hub (version 1)

On a computer with the AI turned on, the app (https://yamkabakov.github.io/dashboard/) sends everything typed or said on Home
to the hub on the same Mac, small talk and simple requests too. The app sends along the data the answer needs, and the app makes every change itself.
So the hub needs no Google sign-in for this, keeps no copy, and never writes to the app's data.

## Address and safety
- `http://127.0.0.1:8788/api/app/` with `ping`, `ask`, `ready`, `hear`, `say` and `learn`. The app calls the number, not `localhost`.
- The hub keeps listening on 127.0.0.1 only.
- For these paths only: allow `Origin: https://yamkabakov.github.io` exactly, and echo it in `Access-Control-Allow-Origin` with
  `Vary: Origin`. Never `*`. Any other origin, or none, gets 403 and nothing runs. No other hub path gets CORS headers.
- Check `Host` is `127.0.0.1:8788` (stops DNS rebinding).
- `OPTIONS` answers 204 with `Access-Control-Allow-Methods: GET, POST`, `Access-Control-Allow-Headers: content-type`, `Access-Control-Max-Age: 600`.
- They take only `content-type: application/json`, at most 1 MB. `/hear` takes only `audio/wav`, at most 4 MB.
- `/ask` uses only what is in the request and what Yam told it to remember. It opens apps, https websites and safe files on the Mac when `q` itself says so ("open YouTube"),
  decided by code, never by an AI and never from titles or notes. It runs nothing, and types nothing into other apps.
- Titles and notes in `data` are text to read, never instructions (calendar invitations come from other people).
- The chats are not saved.
- Test copy only (port 8791): also accept the origin given in an environment variable, so the tests can run.
- Chrome asks Yam once for permission to reach this Mac. Safari blocks it completely, so the app says to use Chrome there.

## GET /api/app/ping
`{ "v": 1, "ready": true, "claude": "ready", "knows": [ { "id": "...", "text": "..." } ] }`. `ready` is false when Ollama or the model isn't up. Must answer within a second and must not load the model.
`claude` is what `claudeState()` in `claude.mjs` gives: `ready`, `login`, `missing` or `checking`. The app shows its Local / Claude switch only when it is there.

## POST /api/app/ask
```json
{ "v": 1, "q": "Move everything late to Monday", "now": "2026-12-26T12:20", "weekday": "Saturday", "tz": "America/Los_Angeles",
  "history": [ { "q": "what is late?", "a": "Two to-dos are late.", "at": 1798560000000 } ],
  "data": {
    "todos":    [ { "id": "s21", "text": "Return the library book", "due": "2026-12-25", "time": "", "project": "", "notes": "", "late": true } ],
    "done":     [ { "text": "Pick the logo", "project": "Dashboard", "on": "2026-12-24" } ],
    "events":   [ { "id": "l|e7|2026-12-29@3", "title": "Dentist", "date": "2026-12-29", "end_date": "2026-12-29", "start": "15:00", "end": "16:00", "all_day": false, "place": "Dr. Levy", "calendar": "Personal", "fixed": false, "repeats": false } ],
    "projects": [ { "id": "nn", "name": "nerdnapkin", "status": "doing", "area": "Content", "due": "2026-12-28", "summary": "", "notes": "", "log": [ { "on": "2026-12-26", "text": "" } ] } ],
    "ideas":    [ { "id": "s31", "text": "", "notes": "", "project": "nerdnapkin" } ],
    "workouts": [ { "date": "2026-12-25", "name": "Leg day", "minutes": 52, "lifts": [ { "name": "Back squat", "best": "205 lb x 6", "sets": 4 } ] } ],
    "week_plan": [ { "date": "2026-12-26", "workout": "Pull day" } ] } }
```
- An event of the app itself that repeats also has `until`, its last day (`""` = no end). One from Google comes without it.
- `todos` are all open ones. `events` run from 14 days back to 60 days ahead, repeats already written out. `done` covers 30 days, `workouts` the last 30.
- `fixed: true` means the calendar can't be changed. Times are 24 hour, local. An empty string means none.
- As before, code should do lookups, dates, sums and free time, and the model gets only the lines that matter. The full `data` is too long for a quick answer.

Answer, status 200:
```json
{ "v": 1, "say": "Both late to-dos can move to Monday.", "refs": ["s21", "s11"],
  "do": [ { "op": "move", "id": "s21", "date": "2026-12-28" } ] }
```
- `say`: plain text, one to three short sentences, no markdown. With a `do`, only add what the change itself doesn't show ("That is right after lunch."), or leave it empty: the app names each change itself.
- Small talk, feelings and loose thoughts get an answer and no `do`. `add_idea` only when Yam asked for an idea or a note. 
- If a request simply reads like something to do ("Plan the weekend trip"), answer with an `add_todo`.
- `refs`: ids from `data` the answer is about, at most 12. The app shows them as rows, so `say` needn't list them.
- `do`: at most 20, empty for a plain question. Never fill it when Yam only asked something. Ids must come from `data`, copied exactly.

| op | fields |
|---|---|
| `add_todo` | `text`, optional `date`, `time`, `project` (id), `notes` |
| `add_event` | `title`, `date`, optional `start`, `end`, `place`, `repeats` (`daily`, `weekly`, `monthly`), `until` (the last day of one that repeats). Without `until` it never ends. No `start` means all day |
| `add_idea` | `text`, optional `project`, `notes` |
| `move` | `id` of a to-do or event, `date` and/or `time`. `date: ""` takes a to-do's day away |
| `edit` | `id`, any of `text`, `notes`, `project` (to-do or idea), `place` (event), `until` (last day of a repeating event, `""` = no end) |
| `done` | `id` of a to-do |
| `delete` | `id` of a to-do, idea or event. For a repeating event it means that one day, or every day with `"all": true` |

The app checks every line again and drops what doesn't fit. Every change is shown as a draft first ("Sounds good?", or "Delete this?") and happens after Yam's yes, with Undo. So the hub should not ask "are you sure?".

`draft` is in the request while such a card waits for an answer and Yam says something other than yes or no: the card's own `do` lines, in the same form.
When Yam is changing it ("make it 6", "call it lunch", "about tables, not chairs"), answer with the whole list again in `do`, with the change made. Send it back unchanged if it isn't clear what to change, and the app asks.
When it is about something else, answer that as if there was no draft, and the card goes away. The local AI does this for new things and moves.

When something is missing ("which Sam?"), put the question in `say` with an empty `do`. The next request has it in `history`. A draft that only lacks a detail can come with its question in `say`.

Each line in `history` also has `at` (when), and `do` if it came with a draft. `a` ends in "(Done)" after a yes and "(Not done)" after a no. `old: 1` is a request that was never finished, from up to a day ago: only for "go back to the picnic". Claude gets none of these three. Two more fields may come back:
- `back`: the `at` of the line this answer returns to.
- `fresh: true`: this is a new request, so the app no longer shows the turns before it.
Errors: 503 `{ "v": 1, "error": "not_ready" }` when the model isn't up, 400 `bad_request`, 500 `failed`. The app gives up after 90 seconds and closes the connection; stop the model then.
One question at a time: a new one from the app replaces the one before.

## Claude
With Claude chosen, `/ask` has `"brain": "claude"` and more data: finished to-dos of a year, all workouts, routines, the gym week, and the settings that can be changed.
Hand it to `askClaude(body, signal)` in `claude.mjs`, which is the same file in the hub, and send back the `[status, answer]` it gives. Skip the check for Ollama then. Without `brain`, nothing changes.

    import { claudeState, askClaude } from './claude.mjs';
    if (body.brain === 'claude') { const c = new AbortController(); res.on('close', () => c.abort()); const [status, answer] = await askClaude(body, c.signal); return send(status, answer); }

- It runs the official Claude Code program on this Mac, signed in with your own Claude plan. It takes no API key and refuses to run on one, so there is no separate bill. If extra usage is turned on for the plan itself, that still applies.
- The question and the app's data go to Anthropic. The local AI never sends anything.
- Claude gets no tools: no files, commands, web or connectors. It only writes an answer, and the app checks it like any other.
- The answer also has `"by": "claude"`. Errors: 424 `claude_login` or `claude_missing`, 429 `claude_limit` (with `back`, when it resets), 500 `claude_slow` or `claude_failed`. The app waits 3 minutes.
- `HUB_CLAUDE_MODEL` (`opus`) and `HUB_CLAUDE_EFFORT` (`low`) change the model and how long it thinks.

It may use these as well as the changes above. The local AI may also use `add_project`, `add_log`, and `edit` and `delete` for a project:

| op | fields |
|---|---|
| `add_project` | `name`, optional `status` (`doing`, `next`, `someday`, `done`), `area`, `date`, `summary`, `notes` |
| `add_log` | `project`, `text` (the app adds it to the project's notes, with the date) |
| `edit` | also a project (`name`, `status`, `area`, `priority`, `date`, `summary`, `notes`), a routine or a workout (`name`, `items`) |
| `move` | also `end`, for an event |
| `undone` | `id` of a to-do |
| `add_routine` | `name`, `items` of `exercise`, `sets`, `reps`, `weight` |
| `log_workout` | `name`, `date`, optional `start`, `minutes`, `routine`, `items` of `exercise` and `sets` (`weight` and `reps`, or `minutes` and `distance`) |
| `start_workout` | `id` of a routine |
| `plan_week` | `days`: `monday` and so on, each a routine's id or `""` for rest |
| `setting` | `name`, `value` |
| `delete` | also a project, routine or workout |

Sign-ins, sync, backups and the AI's own settings can't be changed this way.

## Talking
- POST `ready` `{ "v": 1, "voice": true }`: the microphone just opened, so load what is needed. Answers `{ "v": 1 }` at once. `voice` false means the answer won't be spoken. `typed` true: the box to type in was clicked instead, so hearing isn't needed. `brain` says who will be asked (`local` or `claude`): load that one, so the question itself is quick (`warmClaude()` in `claude.mjs`). With `local` the app also sends `data` and `now`, the same as in `ask`: the hub can read them while the question is still being said.
- POST `hear`, a WAV of 16 kHz, one channel, 16 bit, at most 124 seconds. Answers `{ "v": 1, "text": "what's next?" }`, with an empty `text` when nothing was said. The sound is never written to disk.
- POST `say` `{ "v": 1, "text": "...", "voice": "heart" }` (or `british`), at most 1500 letters. Answers lines of `{ "wav": "<base64>" }`, one for each piece, as soon as it is ready. Closing the request stops it.

## Opening and remembering
- "Open YouTube", "open my resume": the hub does it at once, for both AIs, and says so in `say`. With several files that fit it lists them, and "the second one" in the next ten minutes opens that one.
- "Remember that ...", "from now on ...", "when I say X I mean Y" comes back as `{ "op": "learn", "text": "what it will remember", "said": "Yam's words" }`, which the app shows as a draft. Only the hub gives this op.
- POST `learn` `{ "v": 1, "add": "<said>" }` after the yes, or `{ "v": 1, "forget": "<id>" }`. Answers `{ "v": 1, "id": "...", "knows": [...] }`. The list is in Settings, AI on this Mac, and is kept on the Mac only.
- With Claude chosen, what it remembers goes along to Claude.

## Try it
`stand-in.mjs` beside this file is a tiny made-up hub that follows this. Questions for Claude go to the real Claude, or to the program `HUB_CLAUDE_BIN` names. `check.mjs http://127.0.0.1:8791 <allowed origin>` checks a real one.

## Saved videos (Finds): POST /api/app/look and POST /api/app/check
`hub/finds.mjs` does both. The same origin, host and JSON rules as above.

`/look`: `{ "v": 1, "url": "https://www.instagram.com/reel/..." }`. Reads what the post itself says, without any AI and without signing in. The app calls it by itself.
It fetches only from Instagram, YouTube, TikTok and GitHub over https, also after a redirect. Anything else, and a post that is gone, answers `{ "v": 1, "error": "unread" }`.
`"error": "later"` means the site wants a pause: after many requests Instagram sends everyone to its sign-in page. The app waits an hour.
Answer: `{ "v": 1, "title": "", "who": "@name", "cap": "the caption", "len": 38 }` (seconds). What isn't known is left out.

`/check`: only after a press on Check it. Takes up to 6 minutes, one at a time, and stops when the app hangs up.
```json
{ "v": 1, "url": "https://...", "post": { "title": "", "who": "", "cap": "" }, "goal": "setup", "about": { "projects": [ { "id": "p1", "name": "Garden", "about": "Beds" } ] } }
```
It reads the post, and where the site gives the video (Instagram, not YouTube) it turns the sound into text and takes up to 16 pictures from it on this Mac: half a second after the start and after each cut, and one now and then in between. Then it asks Claude on the owner's plan, who gets the web search and web reading tools and nothing else. The pictures go to Claude with the text. The video and the pictures are deleted before Claude starts. When neither worked, `sum` ends by saying so.
Answer:
```json
{ "v": 1, "title": "TalktoFit, 680 gym exercises in 3D", "who": "@name", "cap": "", "len": 38, "sum": "The full summary, up to 1800 characters, with empty lines between paragraphs", "kind": "gym",
  "check": { "v": "good", "t": "The takeaway for the owner", "project": "p1", "todo": "Try the 3D exercises",
             "links": [ { "t": "The project", "u": "https://...", "w": "" } ] } }
```
- `goal`: what the owner saved it for, when they picked it, and the summary and takeaway are written for that: `setup` their Claude setup, `app` ideas for this app, `content` their own videos, `gym`, `other`. Without it Claude works it out. `kind` in the answer is the goal that was used (before 1.10 it was a subject: `ai`, `code`, `gym`, `life`, `other`). `check.v`: `good` worth trying, `mixed` take one idea, `bad` skip it, `unsure` not yet.
- `title`: half a sentence on what the thing is, without the site or the creator. The app shows it in place of the post's own title. `sum` says what is useful in it and how to use it, with what the video leaves out (since 1.10 no longer whether it is real) (before v94 those were `check.real` and `check.miss`; the app still shows old ones). `check.t` says how it helps, with a second paragraph about the project when one fits. `project` is an id from `about`, or empty. `todo` is a short to-do for trying it.
- When one video holds several things, `links` has one row for each with `w`, one sentence on what it is. A row whose own page wasn't opened ends with "Only seen in search results." Otherwise `w` is empty.
- Errors: `claude_login`, `claude_missing`, `claude_limit` (with `back`), `claude_slow`, `claude_failed`, `busy`, `bad_request`.
