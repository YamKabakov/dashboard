/* demo only: each frame gets its own pretend storage, and ?on=1 fakes a connected Mac and Google Calendar */
(function () {
  var q = new URLSearchParams(location.search); if (!q.get('demo')) return;
  var on = q.get('on') === '1', mem = {}, T = Date.now(), MAC = 'https://yams-macbook.local:8787';
  mem['ws-cfg'] = JSON.stringify(on ? { theme: 'light', themeV: 3, unit: 'lb', mac: MAC, code: 'ABCD-EFGH-JKLM', gClient: '123-abc.apps.googleusercontent.com' } : { theme: 'light', themeV: 3, unit: 'lb' });
  if (q.get('wk')) { var c = JSON.parse(mem['ws-cfg']); c.wk0 = +q.get('wk'); c.openTo = q.get('open') || 'home'; mem['ws-cfg'] = JSON.stringify(c); }
  if (on) {
    mem['ws-gon'] = 'true'; mem['ws-last'] = String(T - 120000);
    mem['ws-gtok'] = JSON.stringify({ t: 'x', exp: T + 864e5 });
    mem['ws-gcal'] = JSON.stringify({ cals: [{ id: 'p', name: 'Yam', color: '#2f6feb', selected: true, primary: true, write: true }, { id: 's', name: 'GW classes', color: '#1f9d55', selected: true, write: true }, { id: 'w', name: 'Water polo', color: '#e8710a', selected: true, write: true }], events: [], from: '', to: '', at: T });
  }
  var S = Storage.prototype;
  S.getItem = function (k) { return k in mem ? mem[k] : null; };
  S.setItem = function (k, v) { mem[k] = String(v); };
  S.removeItem = function (k) { delete mem[k]; };
  var f = window.fetch;
  window.fetch = function (u, o) {
    u = String(u);
    if (u.indexOf(MAC) === 0) return Promise.resolve(o && o.method === 'POST' ? new Response(o.body, { status: 200, headers: { ETag: '"d1"' } }) : new Response(null, { status: 304 }));
    if (u.indexOf('calendarList') >= 0) return Promise.resolve(new Response(JSON.stringify({ items: [{ id: 'p', summary: 'Yam', backgroundColor: '#2f6feb', primary: true, accessRole: 'owner' }, { id: 's', summary: 'GW classes', backgroundColor: '#1f9d55', accessRole: 'owner' }, { id: 'w', summary: 'Water polo', backgroundColor: '#e8710a', accessRole: 'owner' }] }), { status: 200 }));
    if (u.indexOf('googleapis.com') >= 0) return Promise.resolve(new Response('{"items":[]}', { status: 200 }));
    return f.apply(this, arguments);
  };
  if (navigator.serviceWorker) navigator.serviceWorker.register = function () { return Promise.reject(new Error('demo')); };
})();
(function () { var q = new URLSearchParams(location.search), k = q.get('sheet'); if (!k) return; addEventListener('load', function () { setTimeout(function () { var b = document.querySelector('[data-k="' + k + '"]'); if (b) b.click(); }, 400); }); })();
