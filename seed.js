/* demo only: sample Flow data for the reorder and color demos (never merge) */
(function () {
  if (!/[?&]seed/.test(location.search)) return;
  var t = Date.now(), n = 0, at = function (d) { return t - d * 864e5; };
  var P = [
    ['lm', 'Life Manager', 'doing', 0], ['nn', 'nerdnapkin videos', 'doing', 1], ['vm', 'Vensim MCP', 'doing', 2],
    ['cs', 'chat-shop', 'next', 3], ['rg', 'RAG study assistant', 'next', 4], ['rd', 'Redis in Go', 'next', 5],
    ['pm', 'Polometrics', 'someday', 6], ['tw', 'Tripwire', 'someday', 7]
  ];
  var projects = P.map(function (p, i) { return { id: p[0], name: p[1], status: p[2], ci: p[3], color: '', area: '', priority: '', mark: '', tags: [], pinned: false, order: (i + 1) * 10, summary: '', now: '', links: [], notes: '', start: '', target: '', createdAt: at(30 - i), updatedAt: at(1) }; });
  var S = {
    lm: ['Make body weight exercises track reps rather then weight', 'Move the todo without a project into ideas and combine them', 'Ability to reorder any list with drag and drop', 'Ability to change colors of projects', 'Syncing with Callander automatically and not with a button', 'The todos shouldn\u2019t show in home unless they have a due date', 'UI fix for until date when adding event'],
    nn: ['Script the hook test video', 'Record voice for batch 3', 'Pick the end card look'],
    vm: ['Reply to Professor Gralla', 'Write the setup guide'],
    cs: ['Sketch the order page'], rg: ['Index the EMSE notes'], rd: ['Finish the parser']
  };
  var steps = [];
  Object.keys(S).forEach(function (pid) { S[pid].forEach(function (x, k) { steps.push({ id: pid + 's' + k, project: pid, text: x, done: pid !== 'lm' && k === 0 && pid === 'nn', due: '', notes: '', link: '', order: (k + 1) * 10, createdAt: at(5), updatedAt: at(1), doneAt: 0 }); }); });
  var I = ['A widget that shows today\u2019s workout', 'Stickman video about the Nobel jar', 'Study playlist that follows the calendar', 'Weekly review page on Sundays'];
  var ideas = I.map(function (x, k) { return { id: 'i' + k, text: x, createdAt: at(k + 1), updatedAt: at(k + 1) }; });
  localStorage.setItem('ws-data', JSON.stringify({ version: 2, projects: projects, steps: steps, ideas: ideas, log: [], events: [], exercises: [], routines: [], workouts: [] }));
  localStorage.setItem('ws-ui', JSON.stringify({ collapsed: { done: true }, flow: 'doing', showDone: {} }));
  localStorage.setItem('ws-cfg', JSON.stringify({ theme: 'light', themeV: 3, openTo: 'home' }));
  var demo = (location.search.match(/[?&]demo=([a-z-]+)/) || [])[1];
  if (!demo) return;
  addEventListener('load', function () {
    setTimeout(function () {
      if (demo === 'task') window.__drDemo('[data-sort^="step|"]', 3, 1.35);
      if (demo === 'card') window.__drDemo('[data-sort="proj|doing"]', 2, 1.3);
      if (demo === 'ro') { window.__reorder('step|lm'); setTimeout(function () { window.__drDemo('[data-sort^="step|"]', 3, 1.35); }, 60); }
      if (demo === 'open') window.__cpOpen('lm');
    }, 350);
  });
})();
