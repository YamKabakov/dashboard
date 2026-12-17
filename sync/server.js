#!/usr/bin/env node
/*
  Dashboard sync for your Mac. No packages needed, only Node.

    node server.js setup    once: makes the certificate and the sync link, and starts syncing every time you log in
    node server.js link     shows the sync link again and copies it
    node server.js run      runs it in this window (setup already starts it in the background)
    node server.js stop     stops the background copy

  Your data stays in ~/dashboard-sync on this Mac: data.json, voice ideas in audio/, a daily copy in backups/.
  The phone and the computer talk to it over your Wi-Fi with https, and every request needs the sync code.
*/
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), https = require('https'), crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');

const HOME = process.env.DASH_SYNC_DIR || path.join(os.homedir(), 'dashboard-sync');
const F = n => path.join(HOME, n);
const PORT = Number(process.env.DASH_SYNC_PORT) || 8787;
const AGENT = 'com.dashboard.sync';
const PLIST = path.join(os.homedir(), 'Library', 'LaunchAgents', AGENT + '.plist');
const MAC = process.platform === 'darwin';
const DAY = 864e5, TOMB_DAYS = 30, KEEP_BACKUPS = 14, AUDIO_MAX = 40 * 1024 * 1024, DATA_MAX = 20 * 1024 * 1024;

/* ---------- data: the same rules as the app. Every item has id and updatedAt, the newer one wins ---------- */
const COLLS = ['projects', 'steps', 'ideas', 'log', 'events', 'exercises', 'routines', 'workouts'];
const emptyData = () => { const d = { extra: {} }; for (const c of COLLS) d[c] = {}; return d; };
function fromFile(o) {
  const d = emptyData();
  if (!o || typeof o !== 'object') return d;
  for (const c of COLLS) for (const it of (Array.isArray(o[c]) ? o[c] : Object.values(o[c] || {}))) if (it && it.id) d[c][it.id] = it;
  for (const k of Object.keys(o)) if (k !== 'version' && k !== 'extra' && !COLLS.includes(k) && Array.isArray(o[k])) d.extra[k] = o[k];
  return d;
}
function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map(k => [k, sortKeys(v[k])]));
  return v;
}
function toFile(d) {
  const o = { version: 2 };
  for (const c of COLLS) o[c] = Object.values(d[c]).sort((a, b) => a.id < b.id ? -1 : 1).map(sortKeys);
  for (const [k, v] of Object.entries(d.extra || {})) if (!(k in o)) o[k] = v;
  return o;
}
function merge(a, b) {
  const out = emptyData(), cut = Date.now() - TOMB_DAYS * DAY;
  for (const c of COLLS) {
    for (const id of new Set([...Object.keys(a[c] || {}), ...Object.keys(b[c] || {})])) {
      const x = a[c][id], y = b[c][id];
      const w = !x ? y : !y ? x : ((y.updatedAt || 0) > (x.updatedAt || 0) ? y : x);
      if (w.deleted && (w.updatedAt || 0) < cut) continue;
      out[c][id] = w;
    }
  }
  out.extra = Object.assign({}, b.extra, a.extra);
  return out;
}

/* ---------- small helpers ---------- */
const readJson = (p, d) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } };
function writeAtomic(p, buf, mode = 0o600) { const t = p + '.tmp-' + process.pid; fs.writeFileSync(t, buf, { mode }); fs.renameSync(t, p); }
const hash = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const log = (...a) => console.log(new Date().toISOString(), ...a);
function hostName() {
  if (MAC) { try { const n = execFileSync('scutil', ['--get', 'LocalHostName'], { encoding: 'utf8' }).trim(); if (n) return n.toLowerCase() + '.local'; } catch {} }
  const h = os.hostname().toLowerCase();
  return h.endsWith('.local') ? h : h.split('.')[0] + '.local';
}
const lanIps = () => Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
function newCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = crypto.randomBytes(12);
  return [...b].map(x => A[x % A.length]).join('').replace(/(.{4})(?=.)/g, '$1-');
}
const cfgPath = F('config.json');
const loadCfg = () => readJson(cfgPath, null);
const linkOf = c => `https://${c.host}:${c.port}/#${c.code}`;

/* ---------- setup ---------- */
function openssl(args, opts = {}) { return execFileSync('openssl', args, Object.assign({ stdio: ['ignore', 'pipe', 'pipe'] }, opts)); }
function makeCerts(host) {
  const dir = F('tls'); fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const p = n => path.join(dir, n);
  const name = `Dashboard Sync (${os.userInfo().username}, ${new Date().toISOString().slice(0, 10)})`;
  fs.writeFileSync(p('ca.cnf'), `[req]\ndistinguished_name=dn\nprompt=no\n[dn]\nCN=${name}\n[v3_ca]\nbasicConstraints=critical,CA:TRUE,pathlen:0\nkeyUsage=critical,keyCertSign,cRLSign\nsubjectKeyIdentifier=hash\n`);
  openssl(['req', '-x509', '-new', '-nodes', '-newkey', 'rsa:2048', '-sha256', '-days', '3650', '-keyout', p('ca.key'), '-out', p('ca.crt'), '-config', p('ca.cnf'), '-extensions', 'v3_ca']);
  const sans = ['DNS:' + host, 'DNS:localhost', 'IP:127.0.0.1', ...lanIps().map(ip => 'IP:' + ip)].join(',');
  fs.writeFileSync(p('server.ext'), `basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=${sans}\nsubjectKeyIdentifier=hash\nauthorityKeyIdentifier=keyid\n`);
  openssl(['req', '-new', '-nodes', '-newkey', 'rsa:2048', '-sha256', '-keyout', p('server.key'), '-out', p('server.csr'), '-subj', '/CN=' + host]);
  openssl(['x509', '-req', '-in', p('server.csr'), '-CA', p('ca.crt'), '-CAkey', p('ca.key'), '-set_serial', '0x' + crypto.randomBytes(8).toString('hex'), '-days', '825', '-sha256', '-out', p('server.crt'), '-extfile', p('server.ext')]);
  /* the certificate authority signs this one server and is then thrown away, so nothing can ever sign another certificate with it */
  for (const n of ['ca.key', 'ca.cnf', 'server.csr', 'server.ext']) try { fs.unlinkSync(p(n)); } catch {}
  for (const n of ['server.key']) fs.chmodSync(p(n), 0o600);
  const phone = F('Dashboard-Sync.crt');
  fs.copyFileSync(p('ca.crt'), phone);
  return phone;
}
function startAgent() {
  if (!MAC) return false;
  const node = process.execPath, me = F('server.js');
  if (path.resolve(__filename) !== path.resolve(me)) fs.copyFileSync(__filename, me);
  fs.mkdirSync(path.dirname(PLIST), { recursive: true });
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  fs.writeFileSync(PLIST, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${AGENT}</string>
  <key>ProgramArguments</key><array><string>${esc(node)}</string><string>${esc(me)}</string><string>run</string></array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>${esc(F('server.log'))}</string>
  <key>StandardErrorPath</key><string>${esc(F('server.log'))}</string>
</dict></plist>
`);
  const uid = String(process.getuid());
  spawnSync('launchctl', ['bootout', `gui/${uid}/${AGENT}`], { stdio: 'ignore' });
  const r = spawnSync('launchctl', ['bootstrap', `gui/${uid}`, PLIST], { stdio: 'inherit' });
  return r.status === 0;
}
function copy(text) { if (MAC) try { spawnSync('pbcopy', [], { input: text }); return true; } catch {} return false; }
function setup() {
  fs.mkdirSync(HOME, { recursive: true, mode: 0o700 });
  fs.mkdirSync(F('audio'), { recursive: true }); fs.mkdirSync(F('backups'), { recursive: true });
  const old = loadCfg() || {};
  const c = { host: hostName(), port: PORT, code: old.code || newCode() };
  writeAtomic(cfgPath, JSON.stringify(c, null, 1) + '\n');
  let phone = F('Dashboard-Sync.crt'), fresh = false;
  const still = () => { try { openssl(['x509', '-checkend', String(60 * 86400), '-noout', '-in', F('tls/server.crt')]); return true; } catch { return false; } };
  if (old.host === c.host && fs.existsSync(phone) && fs.existsSync(F('tls/server.key')) && still()) console.log('\nKeeping the certificate your devices already trust.');
  else { console.log('\nMaking the certificate for ' + c.host + ' …'); phone = makeCerts(c.host); fresh = true; }
  if (MAC && fresh) {
    console.log('\nYour Mac will ask for your password once, to trust the certificate in your browser.');
    const kc = path.join(os.homedir(), 'Library', 'Keychains', 'login.keychain-db');
    const r = spawnSync('security', ['add-trusted-cert', '-r', 'trustRoot', '-k', kc, F('tls/ca.crt')], { stdio: 'inherit' });
    if (r.status !== 0) console.log('That did not go through. Run setup again, or double-click ' + phone + ' and set it to Always Trust.');
  }
  const bg = startAgent();
  const copied = copy(linkOf(c));
  console.log(`
Done. ${bg ? 'Sync is running, and starts by itself whenever you log in.' : 'Start it with: node ' + __filename + ' run'}

${fresh ? '' : 'Your iPhone already trusts this certificate, so step 1 is only for a new phone.\n\n'}1. iPhone: AirDrop this file to your phone (Finder just opened it):
   ${phone}
   Then Settings > Profile Downloaded > Install,
   and Settings > General > About > Certificate Trust Settings > turn on "Dashboard Sync".

2. In the app on each device: Settings > Sync with your Mac, paste this link, Connect.
   ${linkOf(c)}
   ${copied ? '(It is on your clipboard now. With the same Apple ID, you can paste it on your iPhone too.)' : ''}
`);
  if (MAC) spawnSync('open', ['-R', phone], { stdio: 'ignore' });
}

/* ---------- server ---------- */
function run() {
  const c = loadCfg();
  if (!c || !fs.existsSync(F('tls/server.crt'))) { console.error('Run "node server.js setup" first.'); process.exit(1); }
  fs.mkdirSync(F('audio'), { recursive: true }); fs.mkdirSync(F('backups'), { recursive: true });
  const want = Buffer.from(c.code);
  let D = fromFile(readJson(F('data.json'), null)), body = JSON.stringify(toFile(D)), rev = hash(body);
  const misses = new Map();

  function save(next) {
    const nb = JSON.stringify(toFile(next));
    if (nb === body) return false;
    D = next; body = nb; rev = hash(nb);
    writeAtomic(F('data.json'), JSON.stringify(toFile(D), null, 1) + '\n');
    const day = new Date().toISOString().slice(0, 10), bk = F(`backups/data-${day}.json`);
    try { fs.copyFileSync(F('data.json'), bk); } catch {}
    try { const old = fs.readdirSync(F('backups')).filter(n => /^data-\d{4}-\d\d-\d\d\.json$/.test(n)).sort(); for (const n of old.slice(0, -KEEP_BACKUPS)) fs.unlinkSync(F('backups/' + n)); } catch {}
    return true;
  }
  function allowed(req) {
    const ip = req.socket.remoteAddress || '', m = misses.get(ip);
    if (m && m.n >= 10 && Date.now() - m.at < 10 * 60e3) return 'wait';
    const got = Buffer.from(String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim().toUpperCase());
    const ok = got.length === want.length && crypto.timingSafeEqual(got, want);
    if (ok) { misses.delete(ip); return 'ok'; }
    misses.set(ip, { n: (m && Date.now() - m.at < 10 * 60e3 ? m.n : 0) + 1, at: Date.now() });
    return 'no';
  }
  function readBody(req, max) {
    return new Promise((res, rej) => {
      const parts = []; let n = 0;
      req.on('data', ch => { n += ch.length; if (n > max) { rej(Object.assign(new Error('Too big'), { code: 413 })); req.destroy(); } else parts.push(ch); });
      req.on('end', () => res(Buffer.concat(parts))); req.on('error', rej);
    });
  }
  const AUD = /^\/api\/audio\/([a-z0-9]{4,40}\.(m4a|webm|ogg))$/;
  const TYPES = { m4a: 'audio/mp4', webm: 'audio/webm', ogg: 'audio/ogg' };

  const srv = https.createServer({ key: fs.readFileSync(F('tls/server.key')), cert: fs.readFileSync(F('tls/server.crt')) }, async (req, res) => {
    const origin = req.headers.origin;
    const h = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
    if (origin) Object.assign(h, { 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Access-Control-Expose-Headers': 'ETag' });
    const send = (code, data, type = 'application/json') => { res.writeHead(code, Object.assign({ 'Content-Type': type }, h)); res.end(data); };
    const url = new URL(req.url, 'https://x');
    try {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, Object.assign(h, { 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE', 'Access-Control-Allow-Headers': 'Authorization, Content-Type, If-None-Match', 'Access-Control-Allow-Private-Network': 'true', 'Access-Control-Max-Age': '600' }));
        return res.end();
      }
      if (url.pathname === '/' && req.method === 'GET') return send(200, '<!doctype html><meta name="viewport" content="width=device-width"><title>Dashboard sync</title><body style="font:16px -apple-system,system-ui,sans-serif;padding:32px;color:#222"><b>Dashboard sync is running on this Mac.</b><p style="color:#666">If you can read this without a warning, this device trusts it and the app can sync.</p>', 'text/html; charset=utf-8');
      if (!url.pathname.startsWith('/api/')) return send(404, '{"error":"not found"}');
      const a = allowed(req);
      if (a === 'wait') return send(429, '{"error":"Too many wrong codes. Try again in 10 minutes."}');
      if (a !== 'ok') return send(401, '{"error":"Wrong sync code"}');
      h.ETag = '"' + rev + '"';

      if (url.pathname === '/api/data') {
        if (req.method === 'GET') {
          if (String(req.headers['if-none-match'] || '').replace(/"/g, '') === rev) { res.writeHead(304, h); return res.end(); }
          return send(200, body);
        }
        if (req.method === 'POST') {
          let inc; try { inc = JSON.parse((await readBody(req, DATA_MAX)).toString('utf8')); } catch (e) { return send(e.code === 413 ? 413 : 400, '{"error":"Bad data"}'); }
          if (save(merge(D, fromFile(inc)))) log('saved, rev', rev);
          h.ETag = '"' + rev + '"';
          return send(200, body);
        }
      }
      const m = url.pathname.match(AUD);
      if (m) {
        const p = F('audio/' + m[1]);
        if (req.method === 'GET') {
          if (!fs.existsSync(p)) return send(404, '{"error":"not here yet"}');
          res.writeHead(200, Object.assign({ 'Content-Type': TYPES[m[2]] }, h)); return fs.createReadStream(p).pipe(res);
        }
        if (req.method === 'PUT') {
          let b; try { b = await readBody(req, AUDIO_MAX); } catch { return send(413, '{"error":"Too big"}'); }
          if (!b.length) return send(400, '{"error":"Empty"}');
          writeAtomic(p, b, 0o600); log('audio saved', m[1]); return send(200, '{"ok":true}');
        }
        if (req.method === 'DELETE') { try { fs.unlinkSync(p); } catch {} log('audio removed', m[1]); return send(200, '{"ok":true}'); }
      }
      send(404, '{"error":"not found"}');
    } catch (e) { log('error', e.message); if (!res.headersSent) send(500, '{"error":"Server problem"}'); else res.destroy(); }
  });
  srv.listen(c.port, () => log(`Dashboard sync on ${linkOf(c).split('#')[0]} with ${Object.values(D).reduce((n, x) => n + Object.keys(x).length, 0)} items`));
  srv.on('error', e => { log(e.code === 'EADDRINUSE' ? `Port ${c.port} is already in use. Sync may already be running.` : e.message); process.exit(1); });
}

const cmd = process.argv[2] || 'run';
if (cmd === 'setup') setup();
else if (cmd === 'run') run();
else if (cmd === 'link') { const c = loadCfg(); if (!c) console.log('Run "node server.js setup" first.'); else { console.log(linkOf(c)); if (copy(linkOf(c))) console.log('(copied)'); } }
else if (cmd === 'stop') { if (MAC) spawnSync('launchctl', ['bootout', `gui/${process.getuid()}/${AGENT}`], { stdio: 'inherit' }); try { fs.unlinkSync(PLIST); } catch {} console.log('Stopped. Your data stays in ' + HOME + '. Run setup to start again.'); }
else console.log('Use: node server.js setup | link | run | stop');
