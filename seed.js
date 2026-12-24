/* preview only: fills this browser with sample data when the address has ?seed */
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

  /* preview only: sample projects, to-dos, ideas and events */
  const ymd = d => { const x = new Date(t0.getTime() + d * DAY); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const hm = (h, m) => String(h).padStart(2, '0') + ':' + String(m || 0).padStart(2, '0');
  const T = Date.now(), P = [], S = [], E = [], IDS = [];
  const proj = (name, status, color, steps, extra) => { const p = Object.assign({ id: id('p'), name, status, area: '', priority: '', mark: '', tags: [], color, pinned: false, order: (P.length + 1) * 10, summary: '', now: '', links: [], notes: '', start: '', target: '', createdAt: T - 9e8, updatedAt: T - 9e8 }, extra || {}); P.push(p); steps.forEach(([text, done, due, time], i) => S.push({ id: id('s'), project: p.id, text, done: !!done, due: due == null ? '' : ymd(due), time: time || '', notes: '', link: '', order: (i + 1) * 10, createdAt: T - 8e8 + i, doneAt: done ? T - 1e8 : 0, updatedAt: T - 8e8 + i })); return p; };
  proj('Chat Shop', 'doing', '#c7744d', [['Set up the WhatsApp sandbox', 1], ['Pick the storefront layout', 1], ['Write the onboarding flow', 0, 0], ['Order page and checkout', 0, 2], ['Invite two test shops', 0]], { home: T - 5e6 });
  proj('PoloMetrics', 'doing', '#3e8e8a', [['Scrape the 2026 rosters', 1], ['Fix the roster scraper', 0, 0, '16:00'], ['Player page charts', 0, 3]]);
  proj('shorts-studio', 'doing', '#8a5c9e', [['Hook test, day 3', 0, -1], ['Mascot redesign demos', 0]]);
  proj('Vensim PLE MCP', 'next', '#5b7bb5', [['Reply to the professor\'s notes', 0, 1], ['Write the README', 0]]);
  proj('Redis clone in Go', 'someday', '#7d7a74', [['Set up the TCP server', 0]]);
  proj('RAG study assistant', 'done', '#3e5c8a', [['Ship it', 1]]);
  const life = (text, due, done, home) => S.push({ id: id('l'), project: 'life', text, done: !!done, due: due == null ? '' : ymd(due), time: '', notes: '', link: '', order: S.length * 10, createdAt: T - 5e8 + S.length, doneAt: done ? T - 2e7 : 0, updatedAt: T - 5e8 + S.length, home: home ? T - 4e6 : 0 });
  life('Book dentist', -1); life('Return Amazon package', 0); life('Pay phone bill', 2, 0, 1); life('Groceries for the week', 3); life('Book a haircut'); life('Clean out the desk drawer'); life('Renew passport', 12); life('Call Grandma', 0, 1);
  const idea = (text, home) => S.push({ id: id('i'), project: 'inbox', text, done: false, due: '', time: '', notes: '', link: '', order: -S.length * 10, createdAt: T - 3e8 + S.length, doneAt: 0, updatedAt: T - 3e8 + S.length, home: home ? T - 3e6 : 0 });
  idea('Video: why planes don’t fall out of the sky'); idea('Rest timer that buzzes the phone'); idea('Lock Screen widget for the app', 1); idea('Water polo stats newsletter?'); idea('Redis: try a skip list for sorted sets');
  const nowH = new Date().getHours(), ev = (d, h, m, mins, title, place) => { const e = new Date(t0.getTime() + d * DAY); e.setHours(h, m); const f = new Date(e.getTime() + mins * 6e4); E.push({ id: id('e'), title, date: ymd(d), endDate: ymd(d), allDay: false, start: hm(h, m), end: hm(f.getHours(), f.getMinutes()), repeat: '', place: place || '', notes: '', toGoogle: '', createdAt: T, updatedAt: T }); };
  ev(0, Math.min(nowH + 1, 22), 0, 60, 'Push day', 'Lerner gym'); ev(0, Math.min(nowH + 2, 23), 30, 30, 'Call with mom'); ev(1, 10, 0, 60, 'EMSE office hours'); ev(1, 14, 0, 90, 'Chat Shop demo'); ev(3, 11, 0, 60, 'Groceries'); ev(-2, 15, 0, 60, 'Final exam');
  E.push({ id: id('e'), title: 'Winter break', date: ymd(0), endDate: ymd(4), allDay: true, start: '', end: '', repeat: '', place: '', notes: '', toGoogle: '', createdAt: T, updatedAt: T });
  const data = { version: 2, projects: P, steps: S, ideas: [], log: [], events: E, exercises: Object.values(exercises), routines: Object.values(routines), workouts: Object.values(workouts) };
  localStorage.setItem('ws-data', JSON.stringify(data));
  localStorage.setItem('ws-ui', JSON.stringify({ collapsed: { done: true }, lseg: 'todo' }));
  try { const c = JSON.parse(localStorage.getItem('ws-cfg') || '{}'); c.lifeV = 1; localStorage.setItem('ws-cfg', JSON.stringify(c)); } catch (e) {}
  location.replace(location.pathname + (location.hash || '#home'));
})();
