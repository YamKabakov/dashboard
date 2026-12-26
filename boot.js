/* boot-up, once per app launch: hairlines and corner brackets calibrate, a wireframe sphere builds itself,
   a counter runs to 100, then LIFE/OS decodes in and the screen opens. About 1.9 seconds; tap to skip. */
(function () {
  var b = document.getElementById('boot');
  if (!b) return;
  try { if (!/[?&]boot\b/.test(location.search) && sessionStorage.getItem('dash-boot') || matchMedia('(prefers-reduced-motion: reduce)').matches) { b.remove(); return; } sessionStorage.setItem('dash-boot', '1'); } catch (e) { b.remove(); return; }
  /* the new look for phones has its own opening (the logo's y running into the orb), played by look.js: only the dark page waits here */
  try { if (JSON.parse(localStorage.getItem('ws-look') || '0') && matchMedia('(max-width: 820px)').matches) { b.dataset.look = '1'; b.style.background = '#050607'; setTimeout(function () { b.remove(); }, 6000); return; } } catch (e) {}
  var W = innerWidth, H = innerHeight, ys = [H * .18, H * .82], xs = [W * .12, W * .88], h = '';
  ys.forEach(function (y) { h += '<div class="hl" style="top:' + y + 'px"></div>'; });
  xs.forEach(function (x) { h += '<div class="vl" style="left:' + x + 'px"></div>'; });
  [[14, 14, '2px 0 0 2px'], [W - 36, 14, '2px 2px 0 0'], [14, H - 36, '0 0 2px 2px'], [W - 36, H - 36, '0 2px 2px 0']].forEach(function (c, i) {
    h += '<div class="br" style="left:' + (c[0] + (i % 2 ? 14 : -14)) + 'px;top:' + (c[1] + (i > 1 ? 14 : -14)) + 'px;border-width:' + c[2] + '" data-x="' + c[0] + '" data-y="' + c[1] + '"></div>';
  });
  ys.forEach(function (y) { xs.forEach(function (x) { h += '<div class="xh" style="left:' + (x - 5) + 'px;top:' + (y - 5) + 'px"></div>'; }); });
  var d = new Date(), dt = ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + String(d.getFullYear()).slice(-2);
  h += '<div class="coord" style="left:' + (xs[0] + 6) + 'px;top:' + (ys[0] - 14) + 'px">LIFE/OS</div><div class="coord" style="right:' + (xs[0] + 6) + 'px;top:' + (ys[1] + 5) + 'px;text-align:right">' + dt + ' · 7F-03</div>' +
    '<canvas width="320" height="320"></canvas><div class="scan" style="left:' + xs[0] + 'px;right:' + xs[0] + 'px;top:' + ys[0] + 'px"></div><div class="nm">&nbsp;</div><div class="ct">00</div>';
  b.innerHTML = h;
  var done = false;
  function end() { if (done) return; done = true; b.classList.add('out'); setTimeout(function () { b.remove(); }, 380); }
  b.addEventListener('click', end);
  setTimeout(end, 3200); /* never hold the app if something stalls */
  /* geodesic sphere: icosahedron split once */
  var t = (1 + Math.sqrt(5)) / 2, nr = function (p) { var l = Math.hypot(p[0], p[1], p[2]); return [p[0] / l, p[1] / l, p[2] / l]; };
  var v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(nr);
  var f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  var mm = {}, mid = function (a, c) { var k = a < c ? a + '_' + c : c + '_' + a; if (mm[k] != null) return mm[k]; v.push(nr([(v[a][0] + v[c][0]) / 2, (v[a][1] + v[c][1]) / 2, (v[a][2] + v[c][2]) / 2])); return mm[k] = v.length - 1; };
  var es = {}, E = [];
  f.forEach(function (q) { var a = q[0], c = q[1], e = q[2], ab = mid(a, c), bc = mid(c, e), ca = mid(e, a);
    [[a, ab], [ab, c], [c, bc], [bc, e], [e, ca], [ca, a], [ab, bc], [bc, ca], [ca, ab]].forEach(function (p) { var k = p[0] < p[1] ? p[0] + '_' + p[1] : p[1] + '_' + p[0]; if (!es[k]) { es[k] = 1; E.push([p[0], p[1], Math.random()]); } }); });
  E.sort(function (a, c) { return a[2] - c[2]; });
  requestAnimationFrame(function () {
    b.querySelectorAll('.hl').forEach(function (x, i) { setTimeout(function () { x.style.width = '100%'; }, i * 80); });
    b.querySelectorAll('.vl').forEach(function (x, i) { setTimeout(function () { x.style.height = '100%'; }, 100 + i * 80); });
    setTimeout(function () { b.querySelectorAll('.br').forEach(function (x) { x.style.opacity = 1; x.style.left = x.dataset.x + 'px'; x.style.top = x.dataset.y + 'px'; });
      b.querySelectorAll('.xh').forEach(function (x, i) { setTimeout(function () { x.style.opacity = 1; }, i * 60); }); }, 240);
    var cv = b.querySelector('canvas'), g = cv.getContext('2d'), sc = b.querySelector('.scan'), ct = b.querySelector('.ct'), nm = b.querySelector('.nm'), t0 = performance.now(), D = 1050;
    function fr(now) {
      if (done) return;
      var p = Math.max(0, Math.min(1, (now - t0) / D)), an = now / 1400, ca = Math.cos(an), sa = Math.sin(an), cb = Math.cos(.5), sb = Math.sin(.5);
      g.clearRect(0, 0, 320, 320);
      var P = v.map(function (q) { var x1 = q[0] * ca - q[2] * sa, z1 = q[0] * sa + q[2] * ca, y1 = q[1] * cb - z1 * sb, z2 = q[1] * sb + z1 * cb; return [160 + x1 * 134, 160 + y1 * 134, z2]; });
      var n = Math.floor(E.length * Math.min(1, p * 1.12));
      g.lineWidth = 1.3;
      for (var i = 0; i < n; i++) { var A = P[E[i][0]], B = P[E[i][1]]; g.strokeStyle = 'rgba(127,211,238,' + (.25 + .55 * ((A[2] + B[2]) / 4 + .5)).toFixed(2) + ')'; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke(); }
      if (p > .9) { g.fillStyle = '#f5b83d'; g.fillRect(P[0][0] - 3, P[0][1] - 3, 6, 6); }
      sc.style.top = (ys[0] + p * (ys[1] - ys[0])) + 'px';
      ct.textContent = ('0' + Math.round(p * 100)).slice(-2) + ' · CALIBRATING';
      if (p < 1) return requestAnimationFrame(fr);
      sc.style.opacity = 0; ct.textContent = '100 · READY'; ct.classList.add('on');
      var fin = 'LIFE/OS', CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#', k = 0;
      (function dec() { if (done) return; var s = ''; for (var j = 0; j < fin.length; j++) s += j < k / 2 ? fin[j] : CH[Math.floor(Math.random() * CH.length)]; nm.textContent = s;
        if (k++ < fin.length * 2) setTimeout(dec, 22); else setTimeout(end, 320); })();
      (function spin(now2) { if (done) return; var a2 = now2 / 1400, c2 = Math.cos(a2), s2 = Math.sin(a2); g.clearRect(0, 0, 320, 320);
        var Q = v.map(function (q) { var x1 = q[0] * c2 - q[2] * s2, z1 = q[0] * s2 + q[2] * c2, y1 = q[1] * cb - z1 * sb, z2 = q[1] * sb + z1 * cb; return [160 + x1 * 134, 160 + y1 * 134, z2]; });
        for (var i = 0; i < E.length; i++) { var A = Q[E[i][0]], B = Q[E[i][1]]; g.strokeStyle = 'rgba(127,211,238,' + (.25 + .55 * ((A[2] + B[2]) / 4 + .5)).toFixed(2) + ')'; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke(); }
        g.fillStyle = '#f5b83d'; g.fillRect(Q[0][0] - 3, Q[0][1] - 3, 6, 6); requestAnimationFrame(spin); })(now);
    }
    requestAnimationFrame(fr);
  });
})();
