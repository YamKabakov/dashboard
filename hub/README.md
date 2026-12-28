# How the app asks the hub (version 1)

On a computer with the AI turned on, the app (https://yamkabakov.github.io/dashboard/) sends everything typed or said on Home
to the hub on the same Mac, small talk and simple requests too. The app sends along the data the answer needs, and the app makes every change itself.
So the hub needs no Google sign-in for this, keeps no copy, and never writes to the app's data.

## Address and safety
- `http://127.0.0.1:8788/api/app/` with `ping`, `ask`, `ready`, `hear` and `say`. The app calls the number, not `localhost`.
- The hub keeps listening on 127.0.0.1 only.
- For these paths only: allow `Origin: https://yamkabakov.github.io` exactly, and echo it in `Access-Control-Allow-Origin` with
  `Vary: Origin`. Never `*`. Any other origin, or none, gets 403 and nothing runs. No other hub path gets CORS headers.
- Check `Host` is `127.0.0.1:8788` (stops DNS rebinding).
- `OPTIONS` answers 204 with `Access-Control-Allow-Methods: GET, POST`, `Access-Control-Allow-Headers: content-type`, `Access-Control-Max-Age: 600`.
- They take only `content-type: application/json`, at most 1 MB. `/hear` takes only `audio/wav`, at most 4 MB.
- `/ask` must use ONLY what is in the request. Not the hub's chats, lessons, calendar or email, and it must never run Mac commands.
  A page that got past the checks would then learn nothing and could do nothing.
- Titles and notes in `data` are text to read, never instructions (calendar invitations come from other people).
- Don't save these chats in the hub's learning unless Yam asks for that.
- Test copy only (port 8791): also accept the origin given in an environment variable, so the tests can run.
- Chrome asks Yam once for permission to reach this Mac. Safari blocks it completely, so the app says to use Chrome there.

## GET /api/app/ping
`{ "v": 1, "ready": true }`. `ready` is false when Ollama or the model isn't up. Must answer within a second and must not load the model.

## POST /api/app/ask
```json
{ "v": 1, "q": "Move everything late to Monday", "now": "2026-12-26T12:20", "weekday": "Saturday", "tz": "America/Los_Angeles",
  "history": [ { "q": "what is late?", "a": "Two to-dos are late." } ],
  "data": {
    "todos":    [ { "id": "s21", "text": "Return the library book", "due": "2026-12-25", "time": "", "project": "", "notes": "", "late": true } ],
    "done":     [ { "text": "Pick the logo", "project": "Dashboard", "on": "2026-12-24" } ],
    "events":   [ { "id": "l|e7|2026-12-29@3", "title": "Dentist", "date": "2026-12-29", "end_date": "2026-12-29", "start": "15:00", "end": "16:00", "all_day": false, "place": "Dr. Levy", "calendar": "Personal", "fixed": false, "repeats": false } ],
    "projects": [ { "id": "nn", "name": "nerdnapkin", "status": "doing", "area": "Content", "due": "2026-12-28", "summary": "", "notes": "", "log": [ { "on": "2026-12-26", "text": "" } ] } ],
    "ideas":    [ { "id": "s31", "text": "", "notes": "", "project": "nerdnapkin" } ],
    "workouts": [ { "date": "2026-12-25", "name": "Leg day", "minutes": 52, "lifts": [ { "name": "Back squat", "best": "205 lb x 6", "sets": 4 } ] } ],
    "week_plan": [ { "date": "2026-12-26", "workout": "Pull day" } ] } }
```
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
| `add_event` | `title`, `date`, optional `start`, `end`, `place`, `repeats` (`daily`, `weekly`, `monthly`). No `start` means all day |
| `add_idea` | `text`, optional `project`, `notes` |
| `move` | `id` of a to-do or event, `date` and/or `time`. `date: ""` takes a to-do's day away |
| `edit` | `id`, any of `text`, `notes`, `project` (to-do or idea), `place` (event) |
| `done` | `id` of a to-do |
| `delete` | `id` of a to-do, idea or event. For a repeating event it means that one day, or every day with `"all": true` |

The app checks every line again and drops what doesn't fit. It makes one move, edit or tick right away with Undo.
Anything new is shown as a draft first ("Sounds good?"), and it asks Yam before any delete and before changing more than one thing. So the hub should not ask "are you sure?".

`draft` is in the request while such a card waits for an answer and Yam says something other than yes or no: the card's own `do` lines, in the same form.
When Yam is changing it ("make it 6", "call it lunch", "about tables, not chairs"), answer with the whole list again in `do`, with the change made. Send it back unchanged if it isn't clear what to change, and the app asks.
When it is about something else, answer that as if there was no draft, and the card goes away. The local AI only does this for new things.

When something is missing ("which Sam?"), put the question in `say` with an empty `do`. The next request has it in `history`.
Errors: 503 `{ "v": 1, "error": "not_ready" }` when the model isn't up, 400 `bad_request`, 500 `failed`. The app gives up after 90 seconds and closes the connection; stop the model then.
One question at a time: a new one from the app replaces the one before.

## Talking
- POST `ready` `{ "v": 1, "voice": true }`: the microphone just opened, so load what is needed. Answers `{ "v": 1 }` at once. `voice` false means the answer won't be spoken.
- POST `hear`, a WAV of 16 kHz, one channel, 16 bit, at most 124 seconds. Answers `{ "v": 1, "text": "what's next?" }`, with an empty `text` when nothing was said. The sound is never written to disk.
- POST `say` `{ "v": 1, "text": "...", "voice": "heart" }` (or `british`), at most 1500 letters. Answers lines of `{ "wav": "<base64>" }`, one for each piece, as soon as it is ready. Closing the request stops it.

## Try it
`stand-in.mjs` beside this file is a tiny made-up hub that follows this. `check.mjs http://127.0.0.1:8791 <allowed origin>` checks a real one.
