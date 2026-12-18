/* demo branch only: sample data, never merge */
(() => {
  const q = new URLSearchParams(location.search); if (!q.has('demo')) return;
  const pad = n => String(n).padStart(2, '0'), d = n => { const x = new Date(); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
  const t0 = Date.now(), H = 36e5, u = t0;
  const P = (id, name, status, color, order) => ({ id, name, status, color, order, area: '', priority: '', mark: '', tags: [], pinned: false, links: [], createdAt: t0 - 400 * H, updatedAt: u });
  const S = (id, project, text, o = {}) => Object.assign({ id, project, text, done: false, due: '', notes: '', link: '', order: 0, createdAt: t0 - 100 * H, doneAt: 0, updatedAt: u }, o);
  const projects = [P('lm', 'Life Manager', 'doing', '#2f6feb', 10), P('sf', 'Storefront app', 'doing', '#1f9d55', 20), P('jh', 'Job hunt', 'doing', '#e8710a', 30), P('sb', 'Study bot', 'next', '#7c4dff', 40)];
  const steps = [
    S('a1', 'lm', 'Drag to reorder lists', { order: 10 }), S('a2', 'lm', 'Pick project colors', { order: 20 }),
    S('b1', 'sf', 'Write the checkout page', { order: 10, due: d(0) }), S('b2', 'sf', 'Test payments', { order: 20 }),
    S('c1', 'jh', 'Send 5 applications', { order: 10, due: d(-1) }), S('c2', 'jh', 'Update resume', { order: 20 }),
    S('d1', 'sb', 'Load course notes', { order: 10 }),
    S('i1', 'inbox', 'Renew parking permit', { order: 10, due: d(3), createdAt: t0 - 30 * H }),
    S('i2', 'inbox', 'Call the dentist', { order: 20, createdAt: t0 - 50 * H }),
    S('i3', 'inbox', 'Return library books', { order: 30, createdAt: t0 - 5 * H }),
    S('i4', 'inbox', 'Pick up dry cleaning', { order: 40, due: d(0), createdAt: t0 - 2 * H }),
    S('i5', 'inbox', 'Cancel old phone plan', { order: 50, done: true, doneAt: t0 - 20 * H })
  ];
  const ideas = [
    { id: 'x1', text: 'Podcast about building in public', createdAt: t0 - 3 * H, updatedAt: u },
    { id: 'x2', text: 'Water polo drills app for the youth team', createdAt: t0 - 26 * H, updatedAt: u },
    { id: 'x3', text: '', audio: 'audio/x3.m4a', atype: 'audio/mp4', dur: 42, wave: '2357864346787654323456787654345678', createdAt: t0 - 60 * H, updatedAt: u },
    { id: 'x4', text: 'Weekly review every Sunday night', createdAt: t0 - 200 * H, updatedAt: u }
  ];
  const data = { version: 2, projects, steps, ideas, log: [], events: [], exercises: [], routines: [], workouts: [] };
  localStorage.setItem('ws-data', JSON.stringify(data));
  localStorage.setItem('ws-cfg', JSON.stringify({ theme: q.get('theme') || 'light', themeV: 3 }));
  localStorage.setItem('ws-ui', JSON.stringify({ imix: q.get('o') || 'b', mixKind: q.get('k') || 'idea', flow: 'doing', showDone: {} }));
})();
