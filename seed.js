/* preview only: fills this browser with sample gym data when the address has ?seed */
(function () {
  if (!/[?&]seed/.test(location.search)) return;
  const DAY = 864e5, t0 = new Date(); t0.setHours(0, 0, 0, 0);
  const at = (d, h, m) => { const x = new Date(t0.getTime() + d * DAY); x.setHours(h, m || 0, 0, 0); return x.getTime(); };
  let n = 0; const id = p => p + (++n).toString(36) + 'q';
  const R = {
    push: ['Push', [['x-bench', 155, 8], ['x-ohp', 95, 8], ['x-incdb', 50, 10], ['x-latraise', 20, 12], ['x-pushdown', 50, 12]]],
    pull: ['Pull', [['x-pullup', 0, 8], ['x-bbrow', 135, 8], ['x-latpd', 120, 10], ['x-facepull', 40, 15], ['x-bbcurl', 65, 10]]],
    legs: ['Legs', [['x-squat', 205, 6], ['x-rdl', 185, 8], ['x-legpress', 270, 10], ['x-legcurl', 90, 12], ['x-calf', 135, 12]]],
    upper: ['Upper', [['x-dbbench', 60, 10], ['x-cablerow', 120, 10], ['x-dbsp', 45, 10], ['x-hammer', 30, 12], ['x-ohtri', 50, 12]]]
  };
  const routines = {}, ri = {};
  Object.entries(R).forEach(([k, [name, items]], i) => { const r = { id: id('r'), name, items: items.map(([ex, , reps]) => ({ ex, sets: 3, reps: String(reps) })), order: (i + 1) * 10, createdAt: at(-90, 9), updatedAt: at(-90, 9) }; routines[r.id] = r; ri[k] = r.id; });
  /* plan: Mon Push, Wed Pull, Thu Legs, Sat Upper */
  const days = ['', ri.push, '', ri.pull, ri.legs, '', ri.upper];
  const exercises = { 'gym-plan': { id: 'gym-plan', name: 'Gym plan', muscle: '', kind: 'meta', goal: 4, mode: 'days', days, createdAt: at(-80, 9), updatedAt: at(-80, 9) } };
  const workouts = {}, today = t0.getDay();
  const add = (k, d, h, m, wk, beat) => {
    const [name, items] = R[k], st = at(d, h, m);
    const w = { id: id('w'), name, routine: ri[k], start: st, end: st + (52 + (d % 9)) * 6e4, notes: '', createdAt: st, updatedAt: st,
      items: items.map(([ex, base, reps], j) => ({ ex, target: String(reps), sets: [0, 1, 2].map(s => { const step = ex === 'x-pullup' ? 0 : (base > 100 ? 5 : 2.5); const wt = base ? base + step * Math.floor(wk * (j === 0 ? 0.9 : 0.6)) : 0; const r = reps - (s === 2 ? 1 : 0) + (beat && s === 0 ? 1 : 0) + (ex === 'x-pullup' ? Math.floor(wk / 3) : 0); return { w: wt ? String(wt) : '', r: String(Math.max(1, r)), done: true }; }) })) };
    workouts[w.id] = w;
  };
  /* ten weeks back, following the plan with a few misses and a few extra days */
  const back = (today + 6) % 7; /* days since Monday */
  for (let wk = 10; wk >= 1; wk--) {
    const mon = -back - wk * 7, g = 10 - wk;
    if (wk !== 7) add('push', mon, wk % 4 === 0 ? 6 : 17, 30, g, wk % 3 === 0);
    if (wk !== 5) add('pull', mon + 2, 18, 0, g);
    add('legs', mon + 3, wk === 4 ? 22 : 17, 15, g, wk % 2 === 0);
    if (wk !== 8 && wk !== 7) add('upper', mon + 5, 10, 0, g);
    if (wk === 6) add('upper', mon + 6, 11, 0, g);
  }
  /* this week: Monday's Push with new bests, Wednesday missed */
  if (back >= 1) add('push', -back, 6, 40, 11, true);
  const data = { version: 2, projects: [], steps: [], ideas: [], log: [], events: [], exercises: Object.values(exercises), routines: Object.values(routines), workouts: Object.values(workouts) };
  localStorage.setItem('ws-data', JSON.stringify(data));
  localStorage.setItem('ws-ui', JSON.stringify({ collapsed: { done: true } }));
  location.replace(location.pathname + '#gym');
})();
