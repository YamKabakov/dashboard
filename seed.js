/* preview only: sample gym data, never merge */
(function(){ if (!/[?&]seed/.test(location.search) || sessionStorage.getItem("seeded")) return;
const DAY = 864e5, now = Date.now();
const set = (w, r, done = true) => ({ w: String(w), r: String(r), done });
const wk = (id, daysAgo, items, end = true) => ({ id, name: 'Pull', routine: 'r1', start: now - daysAgo * DAY, end: end ? now - daysAgo * DAY + 3600e3 : 0, items, notes: '', createdAt: now - daysAgo * DAY, updatedAt: now - daysAgo * DAY });
const reps = [6, 7, 7, 8, 8, 9, 10, 10, 11, 12];
const ws = reps.map((r, i) => wk('w' + i, 60 - i * 6, [
  { ex: 'x-pullup', target: '8-10', sets: [set(0, r), set(0, r - 1), set('', r - 2)] },
  { ex: 'x-bbrow', target: '8-10', sets: [set(135 + i * 5, 8), set(135 + i * 5, 8)] },
]));
ws.push(wk('live', 0, [
  { ex: 'x-pullup', target: '8-10', sets: [set('', 13), { w: '', r: '', done: false }, { w: '', r: '', done: false }] },
  { ex: 'x-bbrow', target: '8-10', sets: [set(185, 8), { w: '', r: '', done: false }] },
], false));
const data = { version: 2, projects: [], steps: [], ideas: [], log: [], events: [], exercises: [], routines: [{ id: 'r1', name: 'Pull', items: [{ ex: 'x-pullup', sets: 3, reps: '8-10' }, { ex: 'x-bbrow', sets: 2, reps: '8-10' }], order: 10, createdAt: now - 90 * DAY, updatedAt: now - 90 * DAY }], workouts: ws };
localStorage.setItem("ws-data", JSON.stringify(data)); localStorage.setItem("ws-ui", JSON.stringify({ gyEx: "x-pullup", gyRange: "1Y" })); sessionStorage.setItem("seeded","1");
})();
