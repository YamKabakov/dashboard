/* demo only: fills this browser with made-up data, then opens the app */
(function () {
  var q = new URLSearchParams(location.search);
  fetch('demo.json').then(function (r) { return r.json(); }).then(function (d) {
    var t = new Date(); t.setHours(0, 0, 0, 0);
    var ymd = function (x) { return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    var day = function (n) { return ymd(new Date(t.getTime() + n * 864e5)); };
    var ev = [['Data structures exam', 0, '10:00', '12:00', '#d93025'], ['Lunch with Dana', 0, '12:30', '13:30', '#1f9d55'], ['Water polo practice', 0, '16:00', '18:00', '#2f6feb'], ['Study group', 1, '14:00', '15:30', '#7c4dff'], ['Flight to San Diego', 2, '09:15', '12:40', '#e8710a'], ['Dentist', 4, '11:00', '11:45', '#6b7280']];
    d.events = ev.map(function (e, i) { return { id: 'ev' + i, title: e[0], date: day(e[1]), endDate: day(e[1]), start: e[2], end: e[3], allDay: false, color: e[4], createdAt: 1, updatedAt: 1 }; });
    d.ideas = ['Podcast about building in public', 'App that turns lecture slides into flashcards', 'Stickman video on compound interest', 'Weekly review ritual every Sunday', 'Sell water polo drills as a PDF'].map(function (x, i) { return { id: 'di' + i, text: x, createdAt: Date.now() - i * 9e7, updatedAt: 1 }; });
    d.steps.forEach(function (s, i) { if (i % 5 === 0) s.due = day(-1); else if (i % 5 === 1) s.due = day(0); else if (i % 5 === 2) s.due = day(3); });
    localStorage.setItem('ws-data', JSON.stringify(d));
    localStorage.setItem('ws-cfg', JSON.stringify({ themeV: 3, theme: 'light' }));
    location.replace((q.get('to') || '../index.html') + '#' + (q.get('h') || 'home'));
  });
})();
