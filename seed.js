/* preview only: ?box=b or ?box=c shows the other looks for the selected-day box */
(function () {
  const q = /[?&]box=([abc])/.exec(location.search);
  if (q) try { sessionStorage.setItem('pv-box', q[1]); } catch (e) {}
  let b = q ? q[1] : ''; try { b = b || sessionStorage.getItem('pv-box') || ''; } catch (e) {}
  if (b !== 'b' && b !== 'c') return; const m = [0, b];
  const css = {
    b: `.mx2 .mc.sday::before,.mx2 .mc.sday::after{display:none}
.mx2 .mc.sday{background:linear-gradient(var(--acc),var(--acc)) left 2px top 1px/8px 1.5px,linear-gradient(var(--acc),var(--acc)) left 2px top 1px/1.5px 8px,linear-gradient(var(--acc),var(--acc)) right 2px top 1px/8px 1.5px,linear-gradient(var(--acc),var(--acc)) right 2px top 1px/1.5px 8px,linear-gradient(var(--acc),var(--acc)) left 2px bottom 1px/8px 1.5px,linear-gradient(var(--acc),var(--acc)) left 2px bottom 1px/1.5px 8px,linear-gradient(var(--acc),var(--acc)) right 2px bottom 1px/8px 1.5px,linear-gradient(var(--acc),var(--acc)) right 2px bottom 1px/1.5px 8px!important;background-repeat:no-repeat!important}`,
    c: `.mx2 .mc.sday::after{display:none}
.mx2 .mc.sday::before{left:2px!important;right:2px;top:1px!important;bottom:1px;width:auto!important;height:auto!important;border:1px solid color-mix(in srgb,var(--acc) 70%,transparent)!important;background:color-mix(in srgb,var(--acc) 8%,transparent)}`
  }[m[1]];
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
})();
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
  proj('nerdnapkin', 'doing', '#c9a227', [['Script: why planes fly', 1], ['Record voiceover', 1], ['Edit the planes video', 0, 1], ['Post to TikTok and Reels', 0, 2], ['Reply to comments', 0], ['Plan next week\'s 5 videos', 0, 4]], { home: T - 4e6 });
  proj('Internship hunt', 'doing', '#4f9d69', [['Shortlist 50 roles', 1], ['Rivian application', 1], ['Tailor resume for Anduril', 0, 0, '18:00'], ['Cover letter for SpaceX', 0, 1], ['Ask Nadav for a referral', 0, -2], ['Prep systems design notes', 0, 5]]);
  proj('Smush Lifts', 'next', '#d0607a', [['Fix the rest timer bug', 0, 3], ['TestFlight build', 0], ['App icon', 0]]);
  proj('Tripwire', 'someday', '#6b8f3e', [['Write 10 prompt attacks', 0], ['Score report page', 0]]);
  const life = (text, due, done, home) => S.push({ id: id('l'), project: 'life', text, done: !!done, due: due == null ? '' : ymd(due), time: '', notes: '', link: '', order: S.length * 10, createdAt: T - 5e8 + S.length, doneAt: done ? T - 2e7 : 0, updatedAt: T - 5e8 + S.length, home: home ? T - 4e6 : 0 });
  life('Book dentist', -1); life('Return Amazon package', 0); life('Pay phone bill', 2, 0, 1); life('Groceries for the week', 3); life('Book a haircut'); life('Clean out the desk drawer'); life('Renew passport', 12); life('Call Grandma', 0, 1); life('Pick up dry cleaning', 0); life('Buy Smush a gift', 1, 0, 1); life('Cancel the old gym membership', -3); life('Water the plants', 1); life('Book flights to Tel Aviv', 6); life('Sell the old monitor'); life('Laundry', 0, 1); life('Email the landlord about the heater', 2);
  const idea = (text, home) => S.push({ id: id('i'), project: 'inbox', text, done: false, due: '', time: '', notes: '', link: '', order: -S.length * 10, createdAt: T - 3e8 + S.length, doneAt: 0, updatedAt: T - 3e8 + S.length, home: home ? T - 3e6 : 0 });
  idea('Video: why planes don’t fall out of the sky'); idea('Rest timer that buzzes the phone'); idea('Lock Screen widget for the app', 1); idea('Water polo stats newsletter?'); idea('Redis: try a skip list for sorted sets'); idea('Body-double timer for focus sessions'); idea('Stamp for 30 days streak, holo version'); idea('Shorts: explain Bass diffusion with memes', 1); idea('Chat Shop: auto-reply with the catalog'); idea('Pool deck coaching drills library');
  const nowH = new Date().getHours(), ev = (d, h, m, mins, title, place) => { const e = new Date(t0.getTime() + d * DAY); e.setHours(h, m); const f = new Date(e.getTime() + mins * 6e4); E.push({ id: id('e'), title, date: ymd(d), endDate: ymd(d), allDay: false, start: hm(h, m), end: hm(f.getHours(), f.getMinutes()), repeat: '', place: place || '', notes: '', toGoogle: '', createdAt: T, updatedAt: T }); };
  ev(0, Math.min(nowH + 1, 22), 0, 60, 'Push day', 'Lerner gym'); ev(0, Math.min(nowH + 2, 23), 30, 30, 'Call with mom'); ev(1, 10, 0, 60, 'EMSE office hours'); ev(1, 14, 0, 90, 'Chat Shop demo'); ev(3, 11, 0, 60, 'Groceries'); ev(-2, 15, 0, 60, 'Final exam'); ev(0, 12, 30, 45, 'Lunch with Josh', 'Founding Farmers'); ev(0, 16, 0, 60, 'Deep work: Chat Shop'); ev(0, 19, 30, 90, 'Water polo film session'); ev(1, 9, 0, 30, 'Standup with Aidan'); ev(1, 18, 0, 60, 'Pull day', 'Lerner gym'); ev(2, 13, 0, 60, 'Dentist'); ev(2, 20, 0, 120, 'Dinner with Smush'); ev(-1, 10, 0, 60, 'Study group'); ev(-3, 17, 0, 60, 'Legs', 'Lerner gym'); ev(5, 11, 0, 120, 'Brunch with the team'); ev(8, 15, 0, 60, 'Interview prep call'); ev(-6, 14, 0, 90, 'EMSE 2801 final');
  E.push({ id: id('e'), title: 'Winter break', date: ymd(0), endDate: ymd(4), allDay: true, start: '', end: '', repeat: '', place: '', notes: '', toGoogle: '', createdAt: T, updatedAt: T });
  const data = { version: 2, projects: P, steps: S, ideas: [], log: [], events: E, exercises: Object.values(exercises), routines: Object.values(routines), workouts: Object.values(workouts) };
  localStorage.setItem('ws-data', JSON.stringify(data));
  localStorage.setItem('ws-ui', JSON.stringify({ collapsed: { done: true }, lseg: 'todo' }));
  try { const c = JSON.parse(localStorage.getItem('ws-cfg') || '{}'); c.lifeV = 1; localStorage.setItem('ws-cfg', JSON.stringify(c)); } catch (e) {}
  location.replace(location.pathname + (location.hash || '#home'));
})();
/* preview only: a quiet test tone stands in for the microphone, so recording can be tried in a browser with no mic */
(function () {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
  const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async c => { try { return await real(c); } catch {}
    const ac = new (window.AudioContext || window.webkitAudioContext)(), o = ac.createOscillator(), g = ac.createGain(), d = ac.createMediaStreamDestination();
    o.frequency.value = 220; g.gain.value = .4; o.connect(g); g.connect(d); o.start();
    setInterval(() => { g.gain.value = .1 + Math.random() * .6; }, 120);
    return d.stream;
  };
})();
