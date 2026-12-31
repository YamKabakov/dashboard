// Opens instantly and always from one matching set of files.
// The app's files are saved together, one set per VERSION, and served from that set only,
// so a page can never mix a new index.html with an old app.js (or the other way round).
// A new set is downloaded in the background (fresh from the network, all files or none),
// and the page switches to it the next time it is safe to reload.
// The two big icons are left out: only installing the app needs them, and they would be downloaded again with every version.
// Bump VERSION with every change to any file in CORE: 1.0, 1.1 and so on, 1.10 after 1.9. Never use a number twice.
// The opening shows it. The versions before 1.0 were v1 to v97.
const VERSION = '1.11';
const CACHE = 'dashboard-' + VERSION;
const CORE = ['./', 'index.html', 'glass.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'apple-touch-icon.png', 'favicon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('dashboard-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const net = req => fetch(req).then(r => { if (!r.ok && r.type !== 'opaqueredirect') throw new Error('HTTP ' + r.status); return r; });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== location.origin) return; // Google calls and the AI on this Mac go straight to the network
  const scope = new URL(self.registration.scope).pathname;
  const name = u.pathname.startsWith(scope) ? u.pathname.slice(scope.length) : null;
  const core = req.mode === 'navigate' || (name !== null && CORE.includes(name || './'));
  if (!core) return;
  e.respondWith(caches.open(CACHE).then(c =>
    c.match(req.mode === 'navigate' ? 'index.html' : req, { ignoreSearch: true })
      .then(hit => hit || net(req))));
});
