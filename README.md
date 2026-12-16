# Dashboard

A personal projects dashboard that runs in the browser, installs on a phone or computer, and works offline.

- Home, Projects (filters, sort, grouping), Board (drag between columns), Upcoming, Calendar. Ideas sit under Projects (switch at the title), so the bottom bar is four tabs and the +
- Gym: pick a routine or a custom workout and start it, type weight and reps for each set, with a workout timer. Data shows this week's workouts as logo stamps, a weight graph per exercise for each rep count, plus a Body weight tab that graphs the most reps in a set when no weight was added (search the exercise list), and History folded up
- A page per project: status, priority, area, mark, tags, dates, color, what it is, where it stands, steps with due dates, an updates log, live repo activity, links and notes
- Data is saved on the device and synced to `data.json` in the private repo `dashboard-data` through the GitHub API, using a fine-grained token you paste in Settings
- Export and import as JSON
- Add and delete right on the pages: tap "Add to today" under a day or an empty time in the calendar to open the event window, tap an empty time on Home's timeline to name an event right there, swipe a task, idea or event left to delete it
- Voice ideas: the mic at the end of a New idea line records up to 5 minutes. The recording is kept on the device, then uploaded to `audio/<id>.m4a` (or `.webm`) in the data repo, and played back from there on other devices. A deleted voice idea's file is removed from the repo a day later
- Light mode by default (Settings > Look to change it)

No build step. The files here are served as they are (GitHub Pages).

Releasing a change: bump `VERSION` in `sw.js` in the same commit. Phones and computers keep one saved set of the app's files and only switch to a new set when `sw.js` changes, so a change without a bump does not reach them.
