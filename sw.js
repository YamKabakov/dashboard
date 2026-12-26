// Opens instantly and always from one matching set of files.
// The app's files are saved together, one set per VERSION, and served from that set only,
// so a page can never mix a new index.html with an old app.js (or the other way round).
// A new set is downloaded in the background (fresh from the network, all files or none),
// and the page switches to it the next time it is safe to reload.
// Bump VERSION with every change to any file in CORE.
const VERSION = 'v58';
const CACHE = 'dashboard-' + VERSION;
const FONTS = 'dashboard-fonts';
const CORE = ['./', 'index.html', 'style.css', 'app.js', 'look.js', 'desk.js', 'doto-900.woff2', 'logo-780.webp', 'boot.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.png', 'logo-mark.png', 'icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== FONTS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const net = req => fetch(req).then(r => { if (!r.ok && r.type !== 'opaqueredirect') throw new Error('HTTP ' + r.status); return r; });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.open(FONTS).then(c => c.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }))));
    return;
  }
  if (u.origin !== location.origin) return; // the Mac's sync and Google calls go straight to the network
  const scope = new URL(self.registration.scope).pathname;
  const name = u.pathname.startsWith(scope) ? u.pathname.slice(scope.length) : null;
  const core = req.mode === 'navigate' || (name !== null && CORE.includes(name || './'));
  if (!core) return;
  e.respondWith(caches.open(CACHE).then(c =>
    c.match(req.mode === 'navigate' ? 'index.html' : req, { ignoreSearch: true })
      .then(hit => hit || net(req))));
});
