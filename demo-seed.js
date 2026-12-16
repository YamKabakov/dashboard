/* demo only: fills this browser with made-up projects and five weeks of made-up workouts, then opens the app */
(function () {
  var q = new URLSearchParams(location.search), DAY = 864e5, t0 = new Date(); t0.setHours(0, 0, 0, 0);
  var monday = new Date(t0.getTime() - ((t0.getDay() + 6) % 7) * DAY);
  var id = function (p, i) { return p + i; };
  var R = {
    push: { name: 'Push', items: [['x-bench', 3, '6-8', 175, 2.5], ['x-ohp', 3, '8-10', 105, 1.25], ['x-incdb', 3, '10-12', 60, 1], ['x-latraise', 3, '12-15', 20, 0.3], ['x-pushdown', 3, '10-12', 55, 0.8]] },
    pull: { name: 'Pull', items: [['x-pullup', 3, '6-10', 0, 0], ['x-bbrow', 3, '8-10', 145, 2], ['x-latpd', 3, '10-12', 130, 1.5], ['x-facepull', 3, '15', 45, 0.5], ['x-hammer', 3, '10-12', 35, 0.4]] },
    legs: { name: 'Legs', items: [['x-squat', 3, '5-8', 225, 3.5], ['x-rdl', 3, '8-10', 185, 3], ['x-legpress', 3, '10-12', 320, 6], ['x-legcurl', 3, '10-12', 90, 1], ['x-calf', 4, '12-15', 140, 1.5]] }
  };
  var routines = [], workouts = [], order = 10;
  for (var k in R) { var r = R[k]; routines.push({ id: 'r-' + k, name: r.name, order: order, createdAt: monday.getTime() - 40 * DAY, updatedAt: monday.getTime() - 40 * DAY, items: r.items.map(function (i) { return { ex: i[0], sets: i[1], reps: i[2] }; }) }); order += 10; }
  /* five weeks back: push Mon, pull Tue, legs Thu, push Fri, then this week's Monday push */
  var plan = [['push', 0, 17], ['pull', 1, 18], ['legs', 3, 17], ['push', 4, 16]], n = 0;
  function session(key, day, hour, wk, live) {
    var r = R[key], start = day.getTime() + hour * 3600e3 + 12 * 60e3, items = [];
    r.items.forEach(function (i, ix) {
      var base = i[3] + i[4] * 4 * Math.floor((wk + ix % 2) / 2), top = +String(i[2]).split('-').pop(), lo = +String(i[2]).split('-')[0];
      base = Math.round(base / 5) * 5;
      var sets = [];
      for (var s = 0; s < i[1]; s++) {
        var reps = Math.max(lo, top - s - ((wk + ix) % 3 === 0 ? 1 : 0));
        if (i[0] === 'x-pullup') reps = 7 + Math.min(4, Math.floor(wk / 1.5)) - s;
        sets.push({ w: i[3] ? String(base) : (i[0] === 'x-pullup' && wk >= 3 && s === 0 ? '10' : ''), r: String(i[0] === 'x-pullup' && wk >= 3 && s === 0 ? 6 : reps), done: true });
      }
      items.push({ ex: i[0], target: i[2], sets: sets });
    });
    if (live) {
      items.forEach(function (it, ix) { it.sets.forEach(function (s, si) { if (ix > 1 || (ix === 1 && si > 0)) { s.done = false; s.w = ''; s.r = ''; } }); });
    }
    var dur = (52 + (n * 7) % 18) * 60e3; n++;
    return { id: id('w-', n), name: r.name, routine: 'r-' + key, start: start, end: live ? 0 : start + dur, items: items, notes: '', createdAt: start, updatedAt: start + dur };
  }
  for (var w = 0; w < 5; w++) {
    var wkStart = new Date(monday.getTime() - (5 - w) * 7 * DAY);
    plan.forEach(function (p) { if (w === 2 && p[0] === 'legs') return; workouts.push(session(p[0], new Date(wkStart.getTime() + p[1] * DAY), p[2], w)); });
  }
  if (t0.getDay() >= 1) workouts.push(session('legs', new Date(monday.getTime() - DAY), 11, 5));
  if (t0.getTime() > monday.getTime()) workouts.push(session('push', monday, 17, 5));
  if (q.get('live')) { var lw = session('pull', t0, 0, 5, true); lw.start = Date.now() - 24 * 60e3; lw.id = 'w-live'; workouts.push(lw); }
  fetch('demo.json').then(function (r) { return r.json(); }).then(function (d) {
    d.routines = routines; d.workouts = workouts; d.exercises = [];
    localStorage.setItem('ws-data', JSON.stringify(d));
    var cfg = { theme: 'light', themeV: 3 }; localStorage.setItem('ws-cfg', JSON.stringify(cfg));
    var ui = { collapsed: { done: true } }; if (q.get('ex')) ui.gyEx = q.get('ex'); if (q.get('rep')) ui.gyRep = q.get('rep') === 'bw' ? 'bw' : +q.get('rep');
    localStorage.setItem('ws-ui', JSON.stringify(ui));
    localStorage.removeItem('ws-rest');
    location.replace('index.html#' + (q.get('h') || 'gym'));
  });
})();
