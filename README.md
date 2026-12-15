# Dashboard

A personal projects dashboard that runs in the browser, installs on a phone or computer, and works offline.

- Home, Projects (filters, sort, grouping), Board (drag between columns), Upcoming, Ideas
- A page per project: status, priority, area, mark, tags, dates, color, what it is, where it stands, steps with due dates, an updates log, live repo activity, links and notes
- Data is saved on the device and synced to `data.json` in the private repo `dashboard-data` through the GitHub API, using a fine-grained token you paste in Settings
- Export and import as JSON

No build step. The files here are served as they are (GitHub Pages).

Releasing a change: bump `VERSION` in `sw.js` in the same commit. Phones and computers keep one saved set of the app's files and only switch to a new set when `sw.js` changes, so a change without a bump does not reach them.
