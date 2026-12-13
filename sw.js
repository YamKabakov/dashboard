// Opens fast on a weak connection: the app's own files come from the network when it answers
// within a moment, otherwise from the saved copy (and the network answer updates the copy for next time).
// Fonts come from the saved copy first.
const CACHE = 'dashboard-v15';
const CORE = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.png', 'logo-mark.png'];
const WAIT = 2500;
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const save = (req, r) => { if (r && r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return r; };
const saved = req => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : undefined));
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET') return;
  const same = u.origin === location.origin, font = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!same && !font) return; // leave GitHub API calls alone
  const net = fetch(req, same ? { cache: 'no-cache' } : undefined).then(r => save(req, r));
  e.waitUntil(net.catch(() => {}));
  if (font) { e.respondWith(caches.match(req).then(r => r || net)); return; }
  e.respondWith(new Promise(done => {
    let settled = false;
    const finish = r => { if (!settled && r) { settled = true; done(r); } };
    const fallback = () => saved(req).then(r => { if (r) finish(r); return r; });
    const timer = setTimeout(fallback, WAIT);
    net.then(r => { clearTimeout(timer); finish(r); })
      .catch(() => { clearTimeout(timer); fallback().then(r => { if (!r) finish(Response.error()); }); });
  }));
});
