/* iYam: offline-first personal projects app. Data is saved on the device and syncs through a hidden folder in your Google Drive. */
'use strict';
(() => {
const COLLS = ['projects', 'steps', 'ideas', 'log', 'events', 'exercises', 'routines', 'workouts', 'finds', 'videos'];
const INBOX = 'inbox';
/* life to-dos: steps in a built-in list that is not a project */
const LIFE = 'life';
/* project colors: 12 calm tones that sit quietly on white */
const COLORS = ['#5b7bb5', '#3e5c8a', '#3e8e8a', '#6f9a6a', '#8f8a45', '#c19a3e', '#c7744d', '#b85450', '#c06c8a', '#8a5c9e', '#8b85c9', '#7d7a74'];
const OLD_COLORS = { '#2f6feb': '#5b7bb5', '#0b9aa5': '#3e8e8a', '#1f9d55': '#6f9a6a', '#c99700': '#c19a3e', '#e8710a': '#c7744d', '#d93025': '#b85450', '#d63384': '#c06c8a', '#7c4dff': '#8a5c9e', '#6b7280': '#7d7a74' };
const DAY = 864e5;
const TOMB_DAYS = 30;

const uid = () => Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 7);
const now = () => Date.now();
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};

/* ---------- dates ---------- */
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const parseDay = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const dayDiff = s => Math.round((parseDay(s) - parseDay(today())) / DAY);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDay = s => { if (!s) return ''; const d = parseDay(s); const y = d.getFullYear() !== new Date().getFullYear() ? ` ${d.getFullYear()}` : ''; return `${MON[d.getMonth()]} ${d.getDate()}${y}`; };
const ago = ms => { if (!ms) return ''; const s = (now() - ms) / 1000; if (s < 60) return 'just now'; if (s < 3600) return `${Math.floor(s / 60)}m ago`; if (s < 86400) return `${Math.floor(s / 3600)}h ago`; if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`; return fmtDay(ymd(new Date(ms))); };

/* ---------- data ---------- */
const emptyData = () => ({ version: 2, projects: {}, steps: {}, ideas: {}, log: {}, events: {}, exercises: {}, routines: {}, workouts: {}, finds: {}, videos: {}, extra: {} });
function fromFile(o) {
  const d = emptyData();
  if (!o || typeof o !== 'object') return d;
  for (const c of COLLS) for (const it of (Array.isArray(o[c]) ? o[c] : Object.values(o[c] || {}))) if (it && it.id) d[c][it.id] = it;
  /* lists a newer version of the app added are kept as they are, so an older copy never drops them */
  for (const k of Object.keys(o)) if (k !== 'version' && k !== 'extra' && !COLLS.includes(k) && Array.isArray(o[k])) d.extra[k] = o[k];
  return d;
}
function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map(k => [k, sortKeys(v[k])]));
  return v;
}
function toFile(d, each = sortKeys) {
  const o = { version: 2 };
  for (const c of COLLS) o[c] = Object.values(d[c]).sort((a, b) => a.id < b.id ? -1 : 1).map(each);
  for (const [k, v] of Object.entries(d.extra || {})) if (!(k in o)) o[k] = v;
  return o;
}
/* saving on this device happens on every change, so there the fields stay in the order they are in: sorting them takes far longer than the rest */
const plain = d => toFile(d, x => x);
/* the same data always gives the same text, on every device. The last answer is kept, because sync asks every 30 seconds and mostly nothing changed */
let stable0 = ['', ''];
const stable = d => { const k = JSON.stringify(plain(d)); if (k !== stable0[0]) stable0 = [k, JSON.stringify(toFile(d))]; return stable0[1]; };
function merge(a, b) {
  const out = emptyData(), cut = now() - TOMB_DAYS * DAY;
  for (const c of COLLS) {
    const ids = new Set([...Object.keys(a?.[c] || {}), ...Object.keys(b?.[c] || {})]);
    for (const id of ids) {
      const x = a?.[c]?.[id], y = b?.[c]?.[id];
      const w = !x ? y : !y ? x : ((y.updatedAt || 0) > (x.updatedAt || 0) ? y : x);
      if (w.deleted && (w.updatedAt || 0) < cut) continue;
      out[c][id] = w;
    }
  }
  out.extra = Object.assign({}, b?.extra, a?.extra);
  return out;
}

/* a device with nothing saved (new, or its storage was wiped) takes the synced copy first: on that first sync its
   version of every item wins, so an edit made on the empty device can't replace what is already there */
if (store.get('ws-data', null) === null) store.set('ws-fresh', 1);
let D = fromFile(store.get('ws-data', null));
const cfg = Object.assign({}, store.get('ws-cfg', {}));
const ui = store.get('ws-ui', {});
try { localStorage.removeItem('ws-repo'); } catch {}
const saveData = () => store.set('ws-data', plain(D));
const saveCfg = () => store.set('ws-cfg', cfg);
const saveUi = () => store.set('ws-ui', ui);

const live = c => Object.values(D[c]).filter(x => !x.deleted);
const get = (c, id) => { const x = D[c][id]; return x && !x.deleted ? x : null; };
function put(c, obj, opts = {}) {
  obj.updatedAt = now();
  D[c][obj.id] = obj;
  if (c === 'steps' || c === 'log') touchProject(obj.project);
  changed(opts);
  return obj;
}
function touchProject(pid) { const p = D.projects[pid]; if (p) p.updatedAt = now(); }
function patch(c, id, fields, opts) { const x = D[c][id]; if (!x) return; Object.assign(x, fields); put(c, x, opts); }
function changed() { saveData(); scheduleSync(); render(); }

const pColor = p => OLD_COLORS[String(p.color).toLowerCase()] || p.color || COLORS[[...(p.id || 'x')].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const safeUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };

/* what you see is drawn by glass.js. `changed` tells it that something is new, it picks a calm moment to show it by itself */
let LOOK = { changed() {}, toast() {}, busy: () => false, state: null };
const render = () => LOOK.changed(), toast = (msg, undo) => LOOK.toast(msg, undo);

/* ---------- sync: everything is saved here first, Google Drive is where your devices meet ---------- */
class Away extends Error {}
let syncTimer;
const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + '.' + s.length.toString(36); };
const syncAll = () => { driveSync().then(remSync).then(boxPull).then(findWork).then(socAll); };
function scheduleSync(ms = 2500) { clearTimeout(syncTimer); syncTimer = setTimeout(syncAll, ms); remSoon(); }
/* the first copy an empty device gets wins over what is on it. After that the usual rule applies */
function takeFirst(remote) {
  if (!store.get('ws-fresh', 0)) D = merge(D, remote);
  else {
    const out = emptyData();
    for (const c of COLLS) out[c] = Object.assign({}, D[c], remote[c]);
    out.extra = Object.assign({}, D.extra, remote.extra);
    D = out;
  }
  saveData(); store.set('ws-fresh', 0); render();
}
/* moving off GitHub: one last read of data.json from the old private repo, so nothing that was only there gets lost.
   After that the GitHub token is removed from this device and the app never talks to GitHub again. */
async function lastGithubRead() {
  const file = `/repos/${encodeURIComponent(cfg.owner || 'YamKabakov')}/${encodeURIComponent(cfg.repo || 'dashboard-data')}/contents/${String(cfg.path || 'data.json').split('/').map(encodeURIComponent).join('/')}`;
  try {
    const r = await fetch('https://api.github.com' + file, { cache: 'no-store', headers: { Accept: 'application/vnd.github.raw', 'X-GitHub-Api-Version': '2022-11-28', Authorization: 'Bearer ' + cfg.token } });
    if (r.ok) { const old = fromFile(await r.json()), merged = merge(D, old); if (stable(merged) !== stable(D)) { D = merged; saveData(); render(); } }
    else if (![401, 403, 404].includes(r.status)) return;
  } catch { return; }
  for (const k of ['token', 'actToken', 'owner', 'repo', 'path']) delete cfg[k];
  saveCfg();
}
window.addEventListener('online', () => syncAll());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' || syncTimer) syncAll(); });
setInterval(() => { if (document.visibilityState === 'visible') syncAll(); }, 30000);

/* ---------- sync through Google Drive: a hidden folder in your Drive that only this app can open ---------- */
/* Every device writes only its own file there, data-<device>-<name>.json, and reads everyone else's. So two devices saving
   at the same moment can never overwrite each other, and the newer updatedAt wins, as everywhere. Recordings sit beside them. */
const DSCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const DFILES = 'https://www.googleapis.com/drive/v3/files', DUP = 'https://www.googleapis.com/upload/drive/v3/files', DF = 'id,name,size,md5Checksum,createdTime,modifiedTime,quotaBytesUsed';
const DEV_RE = /^data-([a-z0-9]+)-(.+)\.json$/;
const devName = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Macintosh/.test(u) ? (navigator.maxTouchPoints > 1 ? 'iPad' : 'Mac') : 'Computer'; };
function devId() { let d = store.get('ws-dev', ''); if (!d) store.set('ws-dev', d = uid()); return d; }
const dScope = () => String(store.get('ws-gscope', '')).split(' ').includes(DSCOPE);
const dOn = () => gOn() && dScope() && !cfg.driveOff;
/* seen: the version of each device's file already merged in here. own: what this device's file holds now. Both start empty at every launch, so each file is read once */
const drv = { state: '', msg: '', at: store.get('ws-dlast', 0), files: store.get('ws-dfiles', []), seen: {}, own: null, ownId: '', busy: false, again: false, api: false };
const DRENEW = 7 * DAY, DSTALE = 25 * DAY; /* DSTALE has to stay under TOMB_DAYS */
function setDrv(state, msg = '', api = false) {
  const diff = drv.state !== state || drv.msg !== msg; Object.assign(drv, { state, msg, api });
  if (state === 'ok') store.set('ws-dlast', drv.at = now());
  if (diff) render();
}
async function dfetch(url, opt = {}, ms = 20000, again = false) {
  if (!gValid() && !(await gEnsure())) throw new Away();
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms), tok = G.tok.t;
  try {
    const r = await fetch(url, Object.assign({ cache: 'no-store' }, opt, { headers: Object.assign({ Authorization: 'Bearer ' + tok }, opt.headers), signal: ctl.signal }));
    if (r.ok) return { r, body: opt.as === 'blob' ? await r.blob() : await r.text() };
    if (r.status === 401) { if (G.tok && G.tok.t === tok) { G.tok = null; store.set('ws-gtok', null); } if (!again && gAuto()) return dfetch(url, opt, ms, true); throw new Away(); }
    let e = {}; try { e = (await r.json()).error || {}; } catch {}
    const why = [e.status, ...(e.errors || []).map(x => x.reason), ...(e.details || []).map(x => x.reason)].join(' ');
    if (r.status === 429 || r.status >= 500 || /rateLimit/i.test(why)) throw new Away();
    if (/accessNotConfigured|SERVICE_DISABLED/.test(why)) throw Object.assign(new Error('Google Drive isn\'t turned on for your Google project yet.'), { api: true });
    if (/insufficientPermissions|SCOPE_INSUFFICIENT/.test(why)) { store.set('ws-gscope', ''); throw new Error('Google Drive needs your permission again.'); }
    if (/storageQuotaExceeded/.test(why)) throw new Error('Your Google storage is full. Everything stays saved on this device.');
    throw Object.assign(new Error(e.message || 'Google Drive error ' + r.status), { status: r.status });
  } catch (e) { throw e instanceof TypeError || e.name === 'AbortError' ? new Away() : e; }
  finally { clearTimeout(t); }
}
async function dList() {
  const out = []; let pt = '';
  do {
    const j = JSON.parse((await dfetch(`${DFILES}?spaces=appDataFolder&pageSize=1000&fields=${encodeURIComponent(`nextPageToken,files(${DF})`)}${pt ? '&pageToken=' + encodeURIComponent(pt) : ''}`)).body);
    out.push(...(j.files || [])); pt = j.nextPageToken || '';
  } while (pt);
  return out;
}
const dDrop = id => dfetch(`${DFILES}/${id}`, { method: 'DELETE' }).catch(e => { if (e.status !== 404) throw e; });
/* a small change to an existing file goes in one request; a new or a big one is announced first and then sent, as Google asks above 5 MB */
async function dPut(id, name, blob) {
  if (id && blob.size < 4e6) return JSON.parse((await dfetch(`${DUP}/${id}?uploadType=media&fields=${DF}`, { method: 'PATCH', headers: { 'Content-Type': blob.type }, body: blob }, 60000)).body);
  const { r } = await dfetch(`${DUP}${id ? '/' + id : ''}?uploadType=resumable&fields=${DF}`, { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': blob.type }, body: JSON.stringify(id ? {} : { name, parents: ['appDataFolder'] }) });
  const to = r.headers.get('Location'); if (!to) throw new Away();
  return JSON.parse((await dfetch(to, { method: 'PUT', headers: { 'Content-Type': blob.type }, body: blob }, 180000)).body);
}
function dKeep(files) { drv.files = files.map(f => ({ id: f.id, name: f.name, size: Number(f.quotaBytesUsed || f.size) || 0, at: Date.parse(f.modifiedTime) || 0 })); store.set('ws-dfiles', drv.files); }
async function driveSync() {
  if (!dOn()) return;
  if (drv.busy) { drv.again = true; return; }
  if (!gValid() && !gAuto()) return setDrv('tap');
  drv.busy = true; let went = false;
  clearTimeout(syncTimer);
  try {
    if (cfg.token) await lastGithubRead();
    let files = await dList();
    const me = devId(), mineF = f => (f.name.match(DEV_RE) || [])[1] === me;
    /* read what the others changed. This device's own file counts too: another open tab may have written it */
    const got = [];
    for (const f of files.filter(f => DEV_RE.test(f.name) && drv.seen[f.id] !== f.md5Checksum)) {
      let text; try { text = (await dfetch(`${DFILES}/${f.id}?alt=media`, {}, 60000)).body; } catch (e) { if (e.status === 404) continue; throw e; }
      let o; try { o = JSON.parse(text); } catch { continue; } /* unreadable: left alone, never marked as read */
      got.push([f, fromFile(o)]);
    }
    if (!dOn()) return;
    if (got.length) {
      const remote = got.map(x => x[1]).reduce(merge), before = stable(D);
      if (store.get('ws-fresh', 0)) takeFirst(remote); else D = merge(D, remote);
      if (stable(D) !== before) { saveData(); render(); }
      if (migrateIdeas()) render();
      for (const [f, d] of got) { drv.seen[f.id] = f.md5Checksum; if (mineF(f)) { drv.own = stable(d); drv.ownId = f.id; } }
    }
    /* then write this device's file: when something is new, when it went missing, and once a week so it never looks abandoned */
    const own = files.filter(mineF), cur = own.find(f => f.id === drv.ownId) || own[0], text = stable(D);
    if (!cur || text !== drv.own || now() - Date.parse(cur.modifiedTime) > DRENEW) {
      const blob = new Blob([text], { type: 'application/json' }), name = `data-${me}-${devName()}.json`;
      let id = cur ? cur.id : drv.ownId, f;
      try { f = await dPut(id, name, blob); } catch (e) { if (e.status !== 404 || !id) throw e; f = await dPut(id = '', name, blob); }
      drv.own = text; drv.ownId = f.id; drv.seen[f.id] = f.md5Checksum;
      files = files.filter(x => x.id !== f.id).concat(f);
    }
    /* a device that has been away for weeks: all it had is in this device's file by now. Its own goes before it is old enough
       to bring back things deleted elsewhere, and it writes a new one when it returns */
    for (const f of files.filter(f => DEV_RE.test(f.name) && f.id !== drv.ownId && drv.seen[f.id] === f.md5Checksum && (mineF(f) || now() - Date.parse(f.modifiedTime) > DSTALE))) { await dDrop(f.id); files = files.filter(x => x !== f); }
    dKeep(files); went = true; setDrv('ok');
    if (cfg.mac) { for (const k of ['mac', 'code', 'rev']) delete cfg[k]; saveCfg(); for (const k of ['ws-sent', 'ws-last', 'ws-aq']) localStorage.removeItem(k); } /* left from Mac sync, which Drive replaced */
  } catch (e) {
    if (!dScope()) setDrv('');
    else if (e instanceof Away) setDrv(gAuto() || gValid() ? 'offline' : 'tap'); else setDrv('error', e.message, !!e.api);
  } finally {
    drv.busy = false;
    if (drv.again) { drv.again = false; clearTimeout(drv.t); drv.t = setTimeout(driveSync, went ? 500 : 5000); }
  }
  if (went) driveCopy().then(driveAudio);
}
/* a copy of everything, once a day, by whichever device syncs first that day. The newest COPIES of them stay, however far apart they are */
const COPIES = 14, COPY_RE = /^backup-(\d{4}-\d\d-\d\d)\.json$/;
const copyDay = f => (f.name.match(COPY_RE) || [])[1] || '';
async function driveCopy() {
  if (drv.copying || !dOn()) return;
  drv.copying = true;
  const out = f => { drv.files = drv.files.filter(x => x.id !== f.id); };
  try {
    const name = `backup-${today()}.json`, was = drv.files;
    if (!drv.files.some(f => f.name === name) && COLLS.some(c => live(c).length)) {
      const f = await dPut('', name, new Blob([stable(D)], { type: 'application/json' }));
      drv.files = drv.files.concat({ id: f.id, name, size: Number(f.quotaBytesUsed || f.size) || 0, at: now() });
    }
    /* two devices made one at the same moment: the same one of the two stays everywhere */
    const days = new Set();
    for (const f of drv.files.filter(copyDay).sort((a, b) => copyDay(a) < copyDay(b) ? 1 : copyDay(a) > copyDay(b) ? -1 : a.id < b.id ? -1 : 1)) {
      if (days.has(f.name) || days.size >= COPIES) { await dDrop(f.id); out(f); } else days.add(f.name);
    }
    if (drv.files !== was) { store.set('ws-dfiles', drv.files); render(); }
  } catch (e) { if (!(e instanceof Away)) setDrv('error', e.message, !!e.api); }
  finally { drv.copying = false; }
}
/* back to a day: what was deleted or changed since returns to how it was, what is new since stays. The old versions get a new
   updatedAt, so they win on every device. Gives back the way to undo it, or null when nothing differs */
async function goBack(day) {
  const f = drv.files.find(x => copyDay(x) === day); if (!f) throw new Error('That copy is gone');
  let old; try { old = fromFile(JSON.parse((await dfetch(`${DFILES}/${f.id}?alt=media`, {}, 60000)).body)); }
  catch (e) { throw new Error(e instanceof Away ? 'You need to be online for that' : 'Could not read that copy'); }
  const bare = x => { const { updatedAt, ...r } = x; return JSON.stringify(sortKeys(r)); }, set = (c, x) => { D[c][x.id] = Object.assign({}, x, { updatedAt: Math.max(now(), ((D[c][x.id] || {}).updatedAt || 0) + 1) }); }, was = [];
  for (const c of COLLS) for (const x of Object.values(old[c])) {
    const cur = D[c][x.id], gone = !cur || cur.deleted;
    if (x.deleted || (cur && bare(cur) === bare(x))) continue;
    if (c === 'events' && gOn()) continue; /* with Google connected, events live there */
    if (c === 'workouts' && !x.end) continue; /* a workout that was still going that day */
    if (c === 'ideas' && x.audio && gone && (!cur || now() - (cur.updatedAt || 0) > DAY)) continue; /* its recording is gone for good */
    was.push([c, cur || { id: x.id, deleted: true }]); set(c, x);
  }
  if (!was.length) return null;
  changed();
  return () => { for (const [c, x] of was) set(c, x); changed(); };
}
/* recordings: any that Drive doesn't have yet go up from this device's copy. A deleted idea's file goes a day later */
const dAudio = it => it.audio.replace('audio/', 'audio-');
async function driveAudio() {
  if (drv.audio || !dOn()) return;
  drv.audio = true;
  try {
    const have = new Map(); let files = drv.files.slice();
    const drop = async f => { await dDrop(f.id); files = files.filter(x => x !== f); };
    /* two devices sent the same recording at once: the same one of the two stays everywhere */
    for (const f of files.filter(f => f.name.startsWith('audio-')).sort((a, b) => a.id < b.id ? -1 : 1)) if (have.has(f.name)) await drop(f); else have.set(f.name, f);
    for (const it of Object.values(D.ideas)) {
      if (!it.audio) continue;
      const name = dAudio(it), f = have.get(name);
      if (it.deleted) { if (f && now() - (it.updatedAt || 0) > DAY) { await drop(f); aDrop(it.id); } continue; }
      if (f) continue;
      const blob = await aGet(it.id);
      if (!blob || !blob.size || !dOn()) continue;
      const n = await dPut('', name, new Blob([blob], { type: it.atype || blob.type || 'audio/mp4' }));
      files.push({ id: n.id, name, size: Number(n.quotaBytesUsed || n.size) || blob.size, at: now() });
    }
    if (files.length !== drv.files.length || files.some((f, i) => f !== drv.files[i])) { drv.files = files; store.set('ws-dfiles', files); render(); }
  } catch (e) { if (!(e instanceof Away)) setDrv('error', e.message, !!e.api); }
  finally { drv.audio = false; }
}
async function driveGetAudio(it) {
  const find = () => drv.files.find(f => f.name === dAudio(it));
  if (!find()) dKeep(await dList());
  const f = find(); if (!f) return null;
  return new Blob([(await dfetch(`${DFILES}/${f.id}?alt=media`, { as: 'blob' }, 120000)).body], { type: it.atype || 'audio/mp4' });
}

/* ---------- voice ideas: record, keep on this device, copy to Google Drive ---------- */
const AUDIO_MAX = 300;
const REC_TYPES = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
const audioExt = t => /webm/.test(t) ? 'webm' : /ogg/.test(t) ? 'ogg' : 'm4a';
let adb$;
const adb = () => adb$ || (adb$ = new Promise((res, rej) => { const r = indexedDB.open('ws-audio', 1); r.onupgradeneeded = () => r.result.createObjectStore('a'); r.onsuccess = () => res(r.result); r.onerror = () => { adb$ = null; rej(r.error); }; }));
async function aStore(mode, fn) { const db = await adb(); return new Promise((res, rej) => { const tx = db.transaction('a', mode), q = fn(tx.objectStore('a')); tx.oncomplete = () => res(q && q.result); tx.onerror = tx.onabort = () => rej(tx.error); }); }
const aGet = id => aStore('readonly', s => s.get(id)).catch(() => null);
const aPut = (id, blob) => aStore('readwrite', s => s.put(blob, id));
const aDrop = id => aStore('readwrite', s => s.delete(id)).catch(() => {});

/* recording */
let rec = null;
/* `to` gets the recording instead of the ideas, along with a way to save it as one after all. Talking like that ends by itself when it goes quiet.
   `auto` = the app opened the microphone itself, so it closes again when nothing is said. 'long' = Talk on a video's page: it is opened again after every pause, so it waits a minute for a word and says nothing about it */
async function recStart(to, auto) {
  if (rec) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('This browser can\'t record audio');
  const me = rec = { starting: true, auto };
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch (e) { if (rec !== me) return; rec = null; render(); return toast(e && e.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it for this site in your browser settings' : 'Could not start the microphone'); }
  if (rec !== me) { stream.getTracks().forEach(t => t.stop()); return; } /* stopped before the microphone was open */
  const type = REC_TYPES.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
  let mr; try { mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined); } catch { mr = new MediaRecorder(stream); }
  rec = { mr, stream, to, auto, low: .004, said: 0, quiet: 0, chunks: [], t0: now(), lv: [] };
  try {
    const AC = window.AudioContext || window.webkitAudioContext, ac = new AC(), an = ac.createAnalyser();
    an.fftSize = 512; rec.src = ac.createMediaStreamSource(stream); rec.src.connect(an); if (ac.state === 'suspended') ac.resume(); /* kept in rec: Chrome throws away a source nothing holds on to, and then it never gets quiet */
    rec.ac = ac; rec.an = an; rec.buf = new Uint8Array(an.fftSize);
  } catch {}
  mr.ondataavailable = e => { if (e.data && e.data.size) rec && rec.chunks.push(e.data); };
  mr.start(1000);
  rec.tick = setInterval(recTick, 100);
  render();
}
/* notices when you start and stop talking: 'end' after a pause, 'none' when nothing was said. shortcut: goes by loudness only, use a turn model if it cuts people off or a noisy room keeps it open */
function turn(r, v, ms) {
  const on = v > Math.max(.01, r.low * 3.2); r.t = (r.t || 0) + ms; if (!on) r.low += (Math.max(.0015, v) - r.low) * .1;
  if (on) { r.said += ms; r.quiet = 0; } else r.quiet += ms;
  if (v > Math.max(.006, r.low * 2)) { r.hush = 0; r.early = null; } else r.hush = (r.hush || 0) + ms;
  return r.said >= 300 && r.quiet >= (r.early && whole(r.early.text) ? 800 : 1300) ? 'end' : r.auto && r.said < 300 && r.t > (r.auto === 'long' ? 6e4 : 7000) ? 'none' : '';
}
/* a sentence that is finished, so the pause after it can be shorter: "Yes." but not "add milk and" */
const whole = t => /[.?!]["']?$/.test(t || '') && !/(?:\.\.|\b(?:and|or|but|so|to|the|an?|with|for|at|on|in|of|my|if|because|like|um+|uh+)[.?!])["']?$/i.test(t);
/* written down while the pause is still going, so the answer doesn't wait for it. Dropped as soon as there is any more sound */
function hearEarly(r) {
  const e = r.early = { text: '' };
  r.mr.addEventListener('dataavailable', () => { if (r.early === e) e.p = aiHear(new Blob(r.chunks, { type: r.mr.mimeType }), Math.max(.006, r.low * 2) * 1.5).then(x => { if (x.err === 'behind' && r.early === e) r.early = null; /* tried again at the next tick */ e.text = typeof x.text === 'string' ? x.text.trim() : ''; return e.text ? x : null; }); }, { once: true });
  try { r.mr.requestData(); } catch { r.early = null; }
}
function recTick() {
  if (!rec || !rec.mr) return;
  if (rec.an) { rec.an.getByteTimeDomainData(rec.buf); let m = 0; for (const x of rec.buf) m = Math.max(m, Math.abs(x - 128)); rec.lv.push(Math.min(1, m / 90)); }
  const s = (now() - rec.t0) / 1000;
  if (rec.to && rec.an) { const f = rec.fl ||= new Float32Array(rec.an.fftSize); rec.an.getFloatTimeDomainData(f); const m = now(), gap = m - (rec.at || rec.t0), ms = Math.min(400, gap); rec.at = m; if (gap > 1000) { rec.said = Math.max(rec.said, 1200); rec.early = null; } /* the page stood still: something may have been said, the recording has it and what was written down early doesn't */ const e = turn(rec, Math.sqrt(f.reduce((a, x) => a + x * x, 0) / f.length), ms); if (e) return e === 'none' ? recCancel() : recStop(true); if (rec.said >= 300 && rec.hush >= 400 && !rec.early && rec.auto !== 'long' && hub.busy !== 'ask') hearEarly(rec); /* not while a question is on its way: that would stop it */ }
  if (s >= (rec.to ? 120 : AUDIO_MAX)) { const ai = rec.to, long = rec.auto === 'long'; recStop(true); if (!long) toast(ai ? 'Sent. Two minutes is the most the AI takes at once' : 'Saved. Voice ideas stop at 5 minutes'); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && rec && rec.mr) recStop(); });
function recEnd() { clearInterval(rec.tick); try { rec.stream.getTracks().forEach(t => t.stop()); } catch {} try { rec.ac && rec.ac.close(); } catch {} }
function recCancel() { if (!rec || !rec.mr) return; const r = rec; r.mr.onstop = null; try { r.mr.stop(); } catch {} recEnd(); rec = null; render(); }
function recStop(silent) {
  if (rec && rec.auto === 'long' && (rec.starting || rec.an && rec.said < 300)) { if (rec.mr) return recCancel(); rec = null; return render(); }
  if (!rec || !rec.mr) return;
  const r = rec, early = r.early && now() - r.at < 1000 && r.early.p;
  r.mr.onstop = async () => {
    recEnd(); rec = null;
    const dur = Math.max(1, Math.round((now() - r.t0) / 1000)), type = (r.mr.mimeType || r.chunks[0]?.type || 'audio/mp4').split(';')[0];
    const blob = new Blob(r.chunks, { type });
    if (!blob.size) { render(); return toast('Nothing was recorded'); }
    const save = async () => {
      const id = uid(), path = `audio/${id}.${audioExt(type)}`;
      try { await aPut(id, blob); } catch { render(); return toast('Could not save the recording on this device'); }
      put('ideas', { id, text: '', audio: path, atype: type, dur, wave: waveOf(r.lv), createdAt: now() });
      if (!silent) toast('Voice idea saved');
    };
    if (r.to) r.to(blob, save, early); else await save();
  };
  try { r.mr.requestData && r.mr.requestData(); } catch {}
  r.mr.stop();
}
/* 32 bars, each a digit 1 to 9, so the waveform travels with the idea in data.json */
function waveOf(lv) {
  const n = 32, out = [];
  if (!lv.length) return '3'.repeat(n);
  const top = Math.max(0.05, ...lv);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * lv.length / n), b = Math.max(a + 1, Math.floor((i + 1) * lv.length / n));
    const v = Math.max(...lv.slice(a, b)) / top;
    out.push(Math.max(1, Math.min(9, Math.round(v * 9))));
  }
  return out.join('');
}

/* playback: this device's copy first, then Google Drive's */
const aUrls = {};
async function audioUrl(it) {
  if (aUrls[it.id]) return aUrls[it.id];
  let blob = await aGet(it.id);
  if (!blob) {
    if (!dOn()) throw new Error('Turn on Google Drive in Settings to play recordings from your other device');
    try { blob = await driveGetAudio(it); } catch (e) { throw new Error(e instanceof Away ? 'This recording is in Google Drive. It plays once you are online' : e.message); }
    if (!blob) throw new Error('That recording has not reached Google Drive yet');
    aPut(it.id, blob).catch(() => {});
  }
  return aUrls[it.id] = URL.createObjectURL(blob);
}
let player = null, playing = '';
async function togglePlay(id) {
  const it = D.ideas[id]; if (!it || !it.audio) return;
  if (playing === id && player) { if (player.paused) player.play(); else player.pause(); render(); return; }
  if (player) { player.pause(); player = null; }
  playing = id; render();
  try {
    const a = new Audio(await audioUrl(it));
    if (playing !== id) return;
    player = a; a.onended = () => { playing = ''; player = null; render(); }; a.onpause = a.onplay = render;
    await a.play(); render();
  } catch (e) { playing = ''; player = null; render(); toast(e.message || 'Could not play that recording'); }
}
/* ---------- events: local ones live in data.json, Google ones are read live and cached on this device ---------- */
const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return 'UTC'; } })();
const hm2m = s => { const [h, m] = String(s || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const m2hm = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return ymd(d); };
const atMs = (s, hm) => { const d = parseDay(s), m = hm2m(hm); d.setHours(Math.floor(m / 60), m % 60, 0, 0); return d.getTime(); };
const dayMs = s => parseDay(s).getTime();
const fmtT = ms => { const d = new Date(ms), h = d.getHours(), m = d.getMinutes(); return `${h % 12 || 12}${m ? ':' + pad(m) : ''} ${h < 12 ? 'AM' : 'PM'}`; };
const isoLocal = ms => { const d = new Date(ms), o = -d.getTimezoneOffset(), sg = o >= 0 ? '+' : '-', a = Math.abs(o); return `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:00${sg}${pad(Math.floor(a / 60))}:${pad(a % 60)}`; };
const DEF_COLOR = '#3d9ccf';
const okColor = c => /^#[0-9a-f]{3,8}$/i.test(String(c || '')) ? c : DEF_COLOR;

/* local events: { id, title, date, endDate, allDay, start, end, repeat, until: its last day, place, notes, toGoogle, skip: days a repeating event leaves out } */
function localOccs(from, to) {
  const out = [];
  for (const e of live('events')) {
    if (!e.date) continue;
    const len = e.allDay ? Math.max(0, Math.round((dayMs(e.endDate && e.endDate >= e.date ? e.endDate : e.date) - dayMs(e.date)) / DAY)) : 0;
    const starts = [];
    if (!e.repeat) starts.push(e.date);
    else {
      const base = parseDay(e.date);
      for (let i = 0; i < 2000; i++) {
        const d = new Date(base);
        if (e.repeat === 'daily') d.setDate(d.getDate() + i);
        else if (e.repeat === 'weekly') d.setDate(d.getDate() + 7 * i);
        else { d.setMonth(d.getMonth() + i); if (d.getDate() !== base.getDate()) continue; }
        const k = ymd(d); if (k > to || e.until && k > e.until) break; starts.push(k);
      }
    }
    for (const d of starts) {
      if (d > to || addDays(d, len) < from || (e.skip || []).includes(d)) continue;
      let s, en;
      if (e.allDay) { s = dayMs(d); en = dayMs(addDays(d, len + 1)); }
      else { s = atMs(d, e.start || '09:00'); en = atMs(d, e.end || e.start || '10:00'); if (en <= s) en = s + 3600e3; }
      out.push({ key: 'l|' + e.id + '|' + d, src: 'l', id: e.id, day: d, title: e.title || 'Untitled', allDay: !!e.allDay, s, e: en, d0: d, d1: e.allDay ? addDays(d, len) : ymd(new Date(en - 1)), color: DEF_COLOR, place: e.place || '', notes: e.notes || '', rep: e.repeat || '', until: e.until || '', first: e.date, pending: !!e.toGoogle });
    }
  }
  return out;
}

/* Google Calendar, both ways. Everything lives on this device only.
   Connecting once gives a long-lived refresh token, and a new hour-long access token is fetched quietly whenever one
   runs out, so everything keeps syncing with no tap. Google wants the Client secret for that. It is added by the Life
   connector (/google in connector/), whose address comes along with the synced data, or it is saved on this device.
   With neither, it falls back to the hour-long token and a tap to connect again. */
/* one sign-in for the calendar and for syncing through Drive */
const GSCOPE = 'https://www.googleapis.com/auth/calendar ' + DSCOPE;
const GTOKEN = 'https://oauth2.googleapis.com/token';
const G = { tok: store.get('ws-gtok', null), rt: store.get('ws-grt', ''), cache: store.get('ws-gcal', { cals: [], events: [], from: '', to: '', at: 0 }), colors: store.get('ws-gcolors', null), loading: false, err: '' };
const gOn = () => !!cfg.gClient && !!store.get('ws-gon', false);
const gValid = () => !!(G.tok && G.tok.exp > now() + 60e3);
/* where the connector is, when it does the renewing. Without the secret, what is sent there is worth nothing to anyone else */
const gVia = () => { if (cfg.gSecret) return ''; try { const u = new URL(boxAt()); return u.protocol === 'https:' ? u.origin : ''; } catch { return ''; } };
const gAuto = () => !!(G.rt && (cfg.gSecret || gVia()));
function gSetTok(r) { G.tok = { t: r.access_token, exp: now() + (Number(r.expires_in) || 3600) * 1000 }; store.set('ws-gtok', G.tok); if (r.scope) store.set('ws-gscope', r.scope); }
async function gPost({ youtube, ...body }) {
  const via = gVia(), r = via ? await fetch(via + '/google', { method: 'POST', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(20e3), headers: { 'Content-Type': 'application/json', ...(youtube && gValid() ? { Authorization: 'Bearer ' + G.tok.t } : {}) }, body: JSON.stringify(body.code ? { code: body.code, ...(youtube ? { youtube } : {}) } : { refresh: body.refresh_token }) }) : await fetch(GTOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(Object.assign({ client_id: cfg.gClient, client_secret: cfg.gSecret || '' }, body)) });
  let j = {}; try { j = await r.json(); } catch {}
  if (!r.ok) throw Object.assign(new Error(j.error_description || j.error || 'Google error ' + r.status), { code: j.error || '', status: r.status, via });
  return j;
}
/* a fresh access token from the refresh token, one request at a time; false when it can't get one now */
const VIA_ERR = 'Your Life connector didn\u2019t renew the sign-in. The app tries again by itself';
let gEnsuring = null;
function gEnsure() {
  if (gValid()) return Promise.resolve(true);
  if (!gOn() || !gAuto() || !navigator.onLine) return Promise.resolve(false);
  if (!gEnsuring) gEnsuring = gPost({ grant_type: 'refresh_token', refresh_token: G.rt })
    .then(j => { gSetTok(j); if (j.refresh_token) { G.rt = j.refresh_token; store.set('ws-grt', G.rt); } G.err = ''; return true; })
    .catch(e => {
      if (e.code === 'invalid_grant') { G.rt = ''; store.set('ws-grt', ''); G.err = ''; render(); }
      else if (e.code === 'invalid_client' || e.code === 'unauthorized_client') { G.err = 'Check the Client secret in Settings'; render(); }
      else if (e.via && e.status) { G.err = VIA_ERR; render(); }
      return false;
    })
    .finally(() => { gEnsuring = null; });
  return gEnsuring;
}
let gisLoading = null;
function loadGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!gisLoading) gisLoading = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = () => res(); s.onerror = () => { gisLoading = null; rej(new Error('Could not load Google sign-in')); }; document.head.appendChild(s); });
  return gisLoading;
}
function gAuth(first) {
  if (!cfg.gClient) { toast('Add your Google Client ID in Settings first'); return; }
  if (!window.google?.accounts?.oauth2) { loadGis().then(() => toast('Ready. Tap once more to connect Google')).catch(e => toast(e.message)); return; }
  if (cfg.gSecret || gVia() && !G.short) return gAuthCode();
  const tc = google.accounts.oauth2.initTokenClient({
    client_id: cfg.gClient, scope: GSCOPE,
    callback: r => {
      if (r.error) { G.err = r.error_description || r.error; render(); return toast('Google: ' + G.err); }
      gSetTok(r); gConnected('Google connected');
    },
    error_callback: e => toast(e && e.type === 'popup_closed' ? 'Google sign-in was closed' : 'Google sign-in did not finish')
  });
  tc.requestAccessToken({ prompt: first ? 'consent' : '' });
}
function gConnected(msg) {
  const wasOn = store.get('ws-gon', false); store.set('ws-gon', true); G.err = '';
  if (!wasOn) { for (const e of live('events')) if (!e.toGoogle) { e.toGoogle = 'primary'; e.updatedAt = now(); } saveData(); scheduleSync(); }
  const noDrive = !dScope(); if (!noDrive && cfg.driveOff) { cfg.driveOff = false; saveCfg(); }
  toast(noDrive ? 'Connected, but without Google Drive. Connect again and leave its box ticked' : msg); render(); gRefresh(true); driveSync();
}
/* the code flow always asks for offline access, so Google hands back a refresh token every time */
function gAuthCode() {
  const cc = google.accounts.oauth2.initCodeClient({
    client_id: cfg.gClient, scope: GSCOPE, ux_mode: 'popup',
    callback: async r => {
      if (r.error) { G.err = r.error_description || r.error; render(); return toast('Google: ' + G.err); }
      let j;
      try { j = await gPost({ grant_type: 'authorization_code', code: r.code, redirect_uri: 'postmessage' }); }
      catch (e) {
        if (gVia()) { /* the next press goes without the connector, so it can never lock you out */
          if (e.code === 'not_owner') G.err = 'That isn\u2019t the Google account this app belongs to'; else { G.short = true; G.err = 'Your Life connector didn\u2019t answer. Press Connect again to connect for an hour'; }
          render(); return toast(G.err);
        }
        if (e.code !== 'redirect_uri_mismatch') { G.err = e.code === 'invalid_client' ? 'Check the Client secret in Settings' : e.message; render(); return toast('Google: ' + G.err); }
        try { j = await gPost({ grant_type: 'authorization_code', code: r.code, redirect_uri: location.origin }); }
        catch (e2) { G.err = e2.message; render(); return toast('Google: ' + G.err); }
      }
      gSetTok(j);
      if (j.refresh_token) { G.rt = j.refresh_token; store.set('ws-grt', G.rt); }
      G.short = false; gConnected(G.rt ? 'Google connected. It syncs on its own now' : 'Google connected');
    },
    error_callback: e => toast(e && e.type === 'popup_closed' ? 'Google sign-in was closed' : 'Google sign-in did not finish')
  });
  cc.requestCode();
}
function gDisconnect() {
  /* no revoke: that would cut every other device off too */
  G.tok = null; G.rt = ''; store.set('ws-grt', ''); G.cache = { cals: [], events: [], from: '', to: '', at: 0 }; store.set('ws-gtok', null); store.set('ws-gcal', G.cache); store.set('ws-gon', false); store.set('ws-gscope', ''); setDrv('');
  rem.key = ''; rem.id = null; rem.err = ''; store.set('ws-remcal', null); store.set('ws-remset', []);
  render(); toast('Google disconnected on this device');
}
async function gapi(path, opt = {}, again) {
  if (!gValid() && !(await gEnsure())) throw Object.assign(new Error(gAuto() ? 'Google Calendar is out of reach right now' : 'Google needs a tap to reconnect'), { expired: !gAuto() });
  const h = { Authorization: 'Bearer ' + G.tok.t }; if (opt.body) h['Content-Type'] = 'application/json';
  const r = await fetch('https://www.googleapis.com/calendar/v3' + path, Object.assign({}, opt, { headers: h }));
  if (r.status === 401) { G.tok = null; store.set('ws-gtok', null); if (!again && gAuto()) return gapi(path, opt, true); throw Object.assign(new Error('Google needs a tap to reconnect'), { expired: true }); }
  if (!r.ok) { let m = 'Google error ' + r.status; try { m = (await r.json()).error.message || m; } catch {} throw Object.assign(new Error(m), { status: r.status }); }
  return r.status === 204 ? null : r.json();
}
const gCal = id => G.cache.cals.find(c => c.id === id);
/* what else Google knows about an event, for its details. Only what is there, because the list is kept on the device */
const webUrl = u => /^https:\/\//i.test(u || '') ? safeUrl(u) : '';
function gMore(e, c) {
  const m = {}, meet = webUrl(e.hangoutLink) || webUrl((e.conferenceData?.entryPoints || []).find(p => p.entryPointType === 'video')?.uri), link = webUrl(e.htmlLink);
  const all = (e.attendees || []).filter(a => !a.resource), who = all.slice(0, 30).map(a => [a.self ? 'You' : a.displayName || a.email || 'Guest', a.responseStatus || '', a.organizer ? 1 : 0]);
  const al = [...new Set((e.reminders ? e.reminders.useDefault ? c.rem || [] : e.reminders.overrides || [] : []).filter(r => r.method === 'popup').map(r => r.minutes))].sort((a, b) => a - b);
  if (link) m.link = link; if (meet) m.meet = meet; if (al.length) m.al = al; if (who.length) { m.who = who; if (all.length > who.length) m.rest = all.length - who.length; }
  return m;
}
function gNorm(e, c) {
  const allDay = !!e.start?.date; let s, en, d0, d1;
  if (allDay) { d0 = e.start.date; d1 = addDays(e.end?.date || addDays(d0, 1), -1); if (d1 < d0) d1 = d0; s = dayMs(d0); en = dayMs(addDays(d1, 1)); }
  else { s = Date.parse(e.start.dateTime); en = Date.parse(e.end?.dateTime || e.start.dateTime); if (!(en > s)) en = s + 1; d0 = ymd(new Date(s)); d1 = ymd(new Date(en - 1)); }
  const color = (e.colorId && G.colors?.[e.colorId]?.background) || c.color;
  return { key: 'g|' + c.id + '|' + e.id, src: 'g', cal: c.id, gid: e.id, title: e.summary || '(No title)', allDay, s, e: en, d0, d1, color: okColor(color), place: e.location || '', notes: e.description || '', ro: !c.write || e.eventType === 'fromGmail', gm: e.eventType === 'fromGmail', rec: e.recurringEventId || '', more: gMore(e, c) };
}
function gRange() {
  const a = calAnchor(), f = parseDay(a); f.setDate(1); f.setMonth(f.getMonth() - 1);
  const t = parseDay(a); t.setMonth(t.getMonth() + 3, 0);
  let from = ymd(f), to = ymd(t); const td = today();
  if (addDays(td, -7) < from) from = addDays(td, -7); if (addDays(td, 21) > to) to = addDays(td, 21);
  return [from, to];
}
/* a repeating event's rule, the way Google writes it. The last day counts */
const gLine = (rep, until, allDay) => 'RRULE:FREQ=' + rep.toUpperCase() + (/^\d{4}-\d\d-\d\d$/.test(until) && !isNaN(parseDay(until)) ? ';UNTIL=' + (allDay ? until.replace(/-/g, '') : new Date(atMs(until, '23:59')).toISOString().replace(/[-:]|\.\d+/g, '')) : '');
const gSeriesPath = o => `/calendars/${encodeURIComponent(o.cal)}/events/${encodeURIComponent(typeof o.rec === 'string' && o.rec || o.gid)}`, isRule = x => /^RRULE/i.test(x);
/* Google lists the days of a repeating event without its rule, so that is asked for when its details open */
async function gSeries(o) {
  const r = ((await gapi(gSeriesPath(o))).recurrence || []).find(isRule) || '', u = /UNTIL=(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)Z)?/i.exec(r), odd = /INTERVAL=(?!1\b)|BYDAY=[^;]*,|BYSETPOS/i.test(r);
  return { rep: odd ? '' : (/FREQ=(DAILY|WEEKLY|MONTHLY)/i.exec(r) || ['', ''])[1].toLowerCase(), times: +(/COUNT=(\d+)/i.exec(r) || [])[1] || 0, until: !u ? '' : u[4] ? ymd(new Date(Date.UTC(+u[1], u[2] - 1, +u[3], +u[4], +u[5], +u[6]))) : `${u[1]}-${u[2]}-${u[3]}` };
}
/* { rep, until } makes a Google event repeat, { until } changes the last day of one that does and leaves the rest of its rule alone, { rules } puts back what this gave */
async function gRepeat(o, { rep, until, rules }) {
  try {
    const path = gSeriesPath(o), j = await gapi(path), old = j.recurrence || [], allDay = !!j.start.date, was = old.find(isRule) || '', b = {}, first = j.start.date || ymd(new Date(j.start.dateTime));
    if (until && until < first) until = first;
    b.recurrence = rules || (rep === '' ? [] : [...old.filter(x => !isRule(x)), rep || !was ? gLine(rep || 'weekly', until, allDay) : was.replace(/;?(?:UNTIL|COUNT)=[^;]*/gi, '').replace(/:;/, ':') + (until ? gLine('x', until, allDay).slice(12) : '')]);
    if (!allDay && b.recurrence.length) for (const k of ['start', 'end']) b[k] = { ...j[k], timeZone: j[k].timeZone || TZ };
    await gapi(path, { method: 'PATCH', body: JSON.stringify(b) }); return old;
  } finally { gRefresh(true); }
}
const gid = localId => 'da' + [...String(localId)].map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');
function gBody(f, patching) {
  const b = { summary: f.title, location: f.place || '', description: f.notes || '' };
  if (f.allDay) { b.start = { date: f.date }; b.end = { date: addDays(f.endDate && f.endDate >= f.date ? f.endDate : f.date, 1) }; if (patching) { b.start.dateTime = null; b.end.dateTime = null; } }
  else { const s = atMs(f.date, f.start), e = evEnd(f); b.start = { dateTime: isoLocal(s), timeZone: TZ }; b.end = { dateTime: isoLocal(e), timeZone: TZ }; if (patching) { b.start.date = null; b.end.date = null; } }
  if (f.allDay && !patching) b.reminders = { useDefault: false, overrides: [] }; /* only things with a time remind you */
  if (f.repeat && !patching) {
    b.recurrence = [gLine(f.repeat, f.until, f.allDay)];
    if (f.skip && f.skip.length) b.recurrence.push(f.allDay ? 'EXDATE;VALUE=DATE:' + f.skip.map(d => d.replace(/-/g, '')).join(',') : `EXDATE;TZID=${TZ}:` + f.skip.map(d => d.replace(/-/g, '') + 'T' + f.start.replace(':', '') + '00').join(','));
  }
  return b;
}
const evEnd = f => { const s = atMs(f.date, f.start || '09:00'); let e = atMs(f.date, f.end || f.start || '10:00'); if (e <= s) e = s + 3600e3; return e; };
/* it stays an event of this app until Google's list has it, so nothing you change in those seconds is lost */
async function gPushPending() {
  const sent = [];
  for (const e of live('events').filter(x => x.toGoogle)) {
    const cal = gCal(e.toGoogle)?.write || e.toGoogle === 'primary' ? e.toGoogle : 'primary', path = `/calendars/${encodeURIComponent(cal)}/events`, q = { id: e.id, path, was: JSON.stringify(gBody(e)) };
    try { await gapi(path, { method: 'POST', body: JSON.stringify(Object.assign(gBody(e), { id: gid(e.id) })) }); }
    catch (err) {
      if (err.status !== 409) throw err;
      /* Google has it already, maybe from another device: only a newer copy here may change it */
      const there = await gapi(`${path}/${gid(e.id)}`).catch(x => { if (x.status !== 404 && x.status !== 410) throw x; });
      if (there && Date.parse(there.updated) < e.updatedAt) q.was = '';
    }
    sent.push(q);
  }
  return sent;
}
/* true = something changed or was deleted here on the way, so the list has to be read again */
async function gSettle(sent) {
  let again = false;
  for (const q of sent.slice()) {
    const e = D.events[q.id]; if (!e || (e.deleted && !e.toGoogle)) { sent.splice(sent.indexOf(q), 1); continue; } /* another device or an earlier round has moved it already: that is no delete */
    const b = JSON.stringify(gBody(e)); if (!e.deleted && b === q.was) continue; again = true;
    if (e.deleted) { sent.splice(sent.indexOf(q), 1); await gapi(`${q.path}/${gid(q.id)}`, { method: 'DELETE' }); } else { const x = JSON.parse(b); await gapi(`${q.path}/${gid(q.id)}`, { method: 'PATCH', body: JSON.stringify({ status: 'confirmed', recurrence: [], ...x, start: { date: null, dateTime: null, ...x.start }, end: { date: null, dateTime: null, ...x.end } }) }); q.was = b; }
  }
  if (!again) for (const q of sent) patch('events', q.id, { deleted: true, toGoogle: '' });
  return again;
}
/* ---------- reminders: Google Calendar sends them, REM_MIN minutes before anything with a time ---------- */
/* Events get theirs from their calendar's own standard alert, which the app sets once per calendar on each device.
   To-dos with a time are copied to a calendar of their own, which the app never shows: they are already on screen as to-dos.
   A copy carries its to-do's id (s), its updatedAt (u), what it was made from (h) and the time zone (tz). A device only
   touches a copy when its own to-do is at least as new, so one that has been away can't undo what another one did. */
const REM_MIN = 10, REM_TAG = 'dashboard:todo-reminders', REM_LEN = 15 * 60e3, REM_FULL = 10 * 60e3;
const rem = { id: store.get('ws-remcal', null), key: '', at: 0, wait: 0, busy: false, again: false, t: 0, err: '' };
const isRem = c => String(c.description || '').includes(REM_TAG) && c.accessRole === 'owner';
const remEid = sid => 'dt' + gid(sid).slice(2);
const liveTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return TZ; } };
const calPath = id => '/calendars/' + encodeURIComponent(id);
function remSoon(ms = 1000) { clearTimeout(rem.t); rem.t = setTimeout(remSync, ms); }
function remErr(m) { if (rem.err !== m) { rem.err = m; render(); } }
/* two devices can each make the calendar at the same moment: the lowest id is the one everywhere */
function remPick(cl) {
  const mine = cl.filter(isRem).map(c => c.id).sort();
  /* one made a moment ago may not be listed yet */
  if (mine.length || !rem.id || now() - rem.id.at > 5 * 60e3) rem.id = mine.length ? { id: mine[0], at: rem.id && rem.id.id === mine[0] ? rem.id.at : 0 } : null;
  store.set('ws-remcal', rem.id);
  return mine.slice(1);
}
async function remList(id, from) {
  const out = []; let pt = '';
  do {
    const j = await gapi(`${calPath(id)}/events?maxResults=2500${from ? '&timeMin=' + encodeURIComponent(new Date(from).toISOString()) : ''}${pt ? '&pageToken=' + encodeURIComponent(pt) : ''}`);
    out.push(...(j.items || []).filter(e => e.status !== 'cancelled')); pt = j.nextPageToken || '';
  } while (pt);
  return out;
}
const gone = e => { if (e.status !== 404 && e.status !== 410) throw e; };
function remWant() {
  const m = new Map();
  for (const s of live('steps')) if (!s.done && s.due && s.time && inList(s)) m.set(s.id, { s, at: atMs(s.due, s.time), h: fnv([s.text, s.due, s.time].join('|')) });
  return m;
}
function remBody(w) {
  const tz = liveTz();
  return {
    summary: w.s.text || 'To-do', start: { dateTime: isoLocal(w.at), timeZone: tz }, end: { dateTime: isoLocal(w.at + REM_LEN), timeZone: tz }, transparency: 'transparent',
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: REM_MIN }] },
    extendedProperties: { private: { s: w.s.id, u: String(w.s.updatedAt || 0), h: w.h, tz } }
  };
}
async function remSync() {
  if (!gOn() || !navigator.onLine || (!gValid() && !gAuto()) || now() < rem.wait) return;
  if (dOn() && !drv.state) return; /* hear from the other devices first */
  if (rem.busy) { rem.again = true; return; }
  const want = remWant(), tz = liveTz(), key = tz + [...want.values()].map(w => w.s.id + w.h).sort().join();
  if (key === rem.key && now() - rem.at < REM_FULL) return;
  rem.busy = true;
  try {
    const extra = remPick((await gapi('/users/me/calendarList?maxResults=250')).items || []);
    if (!rem.id && [...want.values()].some(w => w.at > now())) {
      const c = await gapi('/calendars', { method: 'POST', body: JSON.stringify({ summary: 'To-dos', description: `Reminders for the to-dos in your iYam app. The app looks after this calendar by itself. ${REM_TAG}`, timeZone: tz }) });
      rem.id = { id: c.id, at: now() }; store.set('ws-remcal', rem.id);
    }
    if (rem.id) {
      const cal = calPath(rem.id.id), send = (p, method, b) => gapi(cal + '/events' + p, { method, body: JSON.stringify(b) });
      const have = new Set(), phone = /iPhone/.test(devName());
      for (const e of await remList(rem.id.id, now() - 7 * DAY)) {
        const p = e.extendedProperties?.private || {}, s = D.steps[p.s]; have.add(p.s);
        if (!s || Number(p.u) > (s.updatedAt || 0)) continue;
        const w = want.get(p.s);
        if (!w) { await send('/' + e.id, 'PATCH', { extendedProperties: { private: { u: String(s.updatedAt || 0) } } }).catch(gone); await gapi(`${cal}/events/${e.id}`, { method: 'DELETE' }).catch(gone); }
        /* a time zone alone only counts on the phone: it travels with you and it is the one that rings */
        else if (p.h !== w.h || (phone && p.tz !== tz && w.at > now())) await send('/' + e.id, 'PATCH', remBody(w));
      }
      for (const w of want.values()) {
        if (have.has(w.s.id) || w.at <= now()) continue;
        const id = remEid(w.s.id);
        try { await send('', 'POST', Object.assign(remBody(w), { id })); }
        catch (e) {
          if (e.status !== 409) throw e;
          /* it was there before and was taken out: put it back, unless a newer change took it out */
          const old = await gapi(`${cal}/events/${id}`);
          if (Number(old.extendedProperties?.private?.u || 0) <= (w.s.updatedAt || 0)) await send('/' + id, 'PUT', Object.assign(remBody(w), { status: 'confirmed' }));
        }
      }
      /* a second calendar goes, but only when nothing but the app's own copies is in it */
      for (const x of extra) if ((await remList(x)).every(e => e.extendedProperties?.private?.s)) await gapi(calPath(x), { method: 'DELETE' }).catch(gone);
    }
    rem.key = key; rem.at = now(); remErr('');
  } catch (e) {
    rem.wait = now() + 60e3;
    if (e.status === 404 || e.status === 410) { rem.id = null; store.set('ws-remcal', null); }
    else if (e.status && e.status < 500 && e.status !== 429 && !/rate|quota/i.test(e.message)) remErr('To-do reminders could not be set: ' + e.message);
  } finally {
    rem.busy = false;
    if (rem.again) { rem.again = false; remSoon(); }
  }
}
/* each calendar you can add to gets the standard alert once per device, so a change you make in Google later stays */
async function remDefaults(cl) {
  const done = store.get('ws-remset', []), hide = ui.gHide || {};
  for (const c of cl) {
    if (isRem(c) || !['owner', 'writer'].includes(c.accessRole) || c.selected === false || hide[c.id] || done.includes(c.id)) continue;
    const was = c.defaultReminders || [], pop = was.filter(r => r.method === 'popup');
    if (pop.length !== 1 || pop[0].minutes !== REM_MIN) {
      try { await gapi('/users/me/calendarList/' + encodeURIComponent(c.id), { method: 'PATCH', body: JSON.stringify({ defaultReminders: was.filter(r => r.method !== 'popup').concat({ method: 'popup', minutes: REM_MIN }) }) }); } catch { continue; }
    }
    done.push(c.id); store.set('ws-remset', done);
  }
}
async function gRefresh(force) {
  if (!gOn() || G.loading) return;
  const [from, to] = gRange();
  if (!force && G.cache.from && G.cache.from <= from && G.cache.to >= to && now() - G.cache.at < 5 * 60e3) return;
  G.loading = true;
  try {
    if (!gValid() && !(await gEnsure())) return;
    if (!G.colors) { try { G.colors = (await gapi('/colors')).event || {}; store.set('ws-gcolors', G.colors); } catch { G.colors = {}; } }
    const cl = (await gapi('/users/me/calendarList?maxResults=250')).items || [];
    const cals = cl.filter(c => !isRem(c)).map(c => ({ id: c.id, name: c.summaryOverride || c.summary || c.id, color: okColor(c.backgroundColor), primary: !!c.primary, write: c.accessRole === 'owner' || c.accessRole === 'writer', selected: c.selected !== false, rem: (c.defaultReminders || []).map(r => ({ method: r.method, minutes: r.minutes })) }));
    G.cache.cals = cals;
    const sent = await gPushPending();
    const tmin = encodeURIComponent(new Date(dayMs(from)).toISOString()), tmax = encodeURIComponent(new Date(dayMs(addDays(to, 1))).toISOString());
    let evs;
    do { evs = []; await Promise.all(cals.filter(c => c.selected).map(async c => {
      let pt = '';
      for (let i = 0; i < 6; i++) {
        const j = await gapi(`/calendars/${encodeURIComponent(c.id)}/events?singleEvents=true&orderBy=startTime&maxResults=2500&timeMin=${tmin}&timeMax=${tmax}${pt ? '&pageToken=' + encodeURIComponent(pt) : ''}`);
        for (const e of j.items || []) {
          if (e.status === 'cancelled') continue;
          if ((e.attendees || []).some(a => a.self && a.responseStatus === 'declined')) continue;
          if (e.start) evs.push(gNorm(e, c));
        }
        if (!(pt = j.nextPageToken)) break;
      }
    })); } while (await gSettle(sent));
    G.cache = { cals, events: evs, from, to, at: now() }; store.set('ws-gcal', G.cache); G.err = '';
    await remDefaults(cl);
  } catch (e) { G.err = e.expired ? '' : e.message; }
  finally { G.loading = false; render(); }
  remSync();
}

/* every event, local and Google, that touches [from, to] */
function occs(from, to) {
  const hide = ui.gHide || {};
  const g = gOn() ? G.cache.events.filter(o => !hide[o.cal] && o.d1 >= from && o.d0 <= to) : [];
  return localOccs(from, to).concat(g).sort((a, b) => (b.allDay ? 1 : 0) - (a.allDay ? 1 : 0) || a.s - b.s || (b.e - b.s) - (a.e - a.s));
}
const findOcc = key => { const [src, , b] = key.split('|'); return src === 'l' ? localOccs(b, b).find(o => o.key === key) : G.cache.events.find(o => o.key === key); };
const inList = s => s.project === INBOX || s.project === LIFE || !!get('projects', s.project);

/* once per device: ideas that already had a date were really to-dos, so they move to To-dos (nothing is deleted) */
function migrateLife() {
  if (cfg.lifeV >= 1) return;
  let n = 0;
  for (const s of Object.values(D.steps)) if (!s.deleted && !s.done && s.project === INBOX && s.due) { s.project = LIFE; s.updatedAt = now(); n++; }
  cfg.lifeV = 1; saveCfg(); if (n) saveData();
}

/* the month you are looking at, so its events get loaded too */
const calAnchor = () => ui.calDay || today();
const wk0 = () => cfg.wk0 === 1 ? 1 : 0;

const voiceName = i => { const d = ymd(new Date(i.createdAt || now())), n = dayDiff(d); return `Voice idea · ${n === 0 ? 'Today' : n === -1 ? 'Yesterday' : fmtDay(d)} ${fmtT(i.createdAt || now())}`; };
/* Ideas is one list: written ideas and to-dos with no project are both steps in the inbox list (newest on top),
   voice ideas stay in the ideas list because their recordings belong to them. Every row can be ticked off. */
// An idea's place in the one Ideas list: its own drag order if it has one (kept above the rest, in that order), else newest first
const ideaKey = i => typeof i.order === 'number' ? i.order - 1e13 : -(i.createdAt || 0);
/* written ideas from before become inbox steps once, under a fixed id so two devices doing this at once make the same step */
function migrateIdeas() {
  let n = 0;
  for (const i of Object.values(D.ideas)) {
    if (i.deleted || i.audio) continue;
    const sid = 'i' + i.id, ex = D.steps[sid];
    if (!ex) D.steps[sid] = { id: sid, project: INBOX, text: i.text || '', done: !!i.done, due: i.due || '', notes: i.notes || '', link: '', order: ideaKey(i), createdAt: i.createdAt || now(), doneAt: i.doneAt || 0, updatedAt: i.updatedAt || i.createdAt || now() };
    else if ((i.updatedAt || 0) > (ex.updatedAt || 0)) Object.assign(ex, { text: i.text || '', notes: i.notes || '', updatedAt: i.updatedAt });
    Object.assign(i, { deleted: true, updatedAt: Math.max(now(), (i.updatedAt || 0) + 1) });
    n++;
  }
  if (n) saveData();
  return n;
}
/* ---------- settings ---------- */
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function stG() {
  const on = gOn(), cals = (G.cache.cals || []).filter(c => c.selected), n = cals.filter(c => !(ui.gHide || {})[c.id]).length;
  return { on, cals, tone: !on ? 'off' : G.err || rem.err ? 'err' : gValid() || gAuto() ? 'ok' : 'warn', line: !on ? (cfg.gClient ? 'Ready to connect' : 'Not set up') : G.err || rem.err ? 'Needs a look' : `${n} calendar${n === 1 ? '' : 's'}` };
}
/* the Drive row in Settings: how it is going, the space it takes, and every device that syncs through it */
function stDrive() {
  const on = dOn(), s = drv.state, me = store.get('ws-dev', ''), left = !on && !!cfg.mac; /* left: it used to sync with the Mac, and Drive isn't on yet */
  return {
    on, msg: s === 'error' ? drv.msg : '', api: drv.api, allowed: gOn() && dScope(), bytes: drv.files.reduce((n, f) => n + f.size, 0),
    copies: !on ? [] : drv.files.map(copyDay).filter((d, i, a) => d && a.indexOf(d) === i).sort().reverse().map(d => [d, d === today() ? 'Earlier today' : dayDiff(d) === -1 ? 'Yesterday' : fmtDay(d)]),
    project: (String(cfg.gClient || '').match(/^\d+/) || [''])[0],
    devices: drv.files.map(f => [f, f.name.match(DEV_RE)]).filter(x => x[1]).map(([f, m]) => ({ name: m[2], me: m[1] === me, at: f.at })).sort((a, b) => b.me - a.me || b.at - a.at),
    left, tone: left ? 'warn' : !on ? 'off' : s === 'error' ? 'err' : s === 'tap' ? 'warn' : 'ok',
    line: left ? 'Not syncing yet' : !on ? 'Not connected' : s === 'error' ? 'Needs a look' : s === 'tap' ? 'Connect again' : s === 'offline' ? 'Saved here, no connection' : drv.at ? 'Synced ' + ago(drv.at) : 'Syncing\u2026'
  };
}
function driveSet(on) { cfg.driveOff = !on; saveCfg(); if (on) driveSync(); else { drv.state = ''; toast('Drive sync is off on this device. Everything stays saved here'); } render(); }
const openTo = () => ['home', 'today', 'calendar', 'projects', 'gym'].includes(cfg.openTo) ? cfg.openTo : 'home';
/* the Client ID (left out when only the secret is being added) and the secret, both kept on this device. Gives back what is wrong, if anything */
function gKeys(id, secret) {
  const c = id === null ? cfg.gClient : id;
  if (!c) return 'Paste the Client ID first';
  if (!/^[\w.-]+\.apps\.googleusercontent\.com$/.test(c)) return 'That does not look like a Google Client ID';
  if (secret && !/^[\w-]{16,}$/.test(secret)) return 'That does not look like the Client secret';
  cfg.gClient = c; if (secret) cfg.gSecret = secret; saveCfg(); loadGis().catch(() => {}); return '';
}
/* the sign-in for the iPhone widget (widget.js, in the app Scriptable), copied by hand from Settings. The widget only reads. '' until Google keeps itself connected here and Drive is allowed */
function widgetKey(o) {
  if (!gAuto() || !dOn()) return '';
  const t = JSON.stringify({ id: cfg.gClient, secret: cfg.gSecret, rt: G.rt, hide: Object.keys(ui.gHide || {}).filter(k => ui.gHide[k]), wk0: wk0(), ...o });
  return 'LIFE1.' + btoa(String.fromCharCode(...new TextEncoder().encode(t)));
}
function gForget() { cfg.gClient = ''; cfg.gSecret = ''; saveCfg(); }

/* ---------- gym: routines, live workouts, history ---------- */
/* built-in exercises; custom ones live in D.exercises. kind: w = weight x reps, b = body weight reps (weight optional, added), t = cardio minutes + distance */
const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Legs', 'Arms', 'Core', 'Cardio'];
const LIB = [
  ['bench', 'Bench press', 'Chest', 'w'], ['incdb', 'Incline dumbbell press', 'Chest', 'w'], ['dbbench', 'Dumbbell bench press', 'Chest', 'w'], ['fly', 'Cable fly', 'Chest', 'w'], ['pushup', 'Push-up', 'Chest', 'b'], ['dip', 'Dip', 'Chest', 'b'],
  ['dead', 'Deadlift', 'Back', 'w'], ['pullup', 'Pull-up', 'Back', 'b'], ['chinup', 'Chin-up', 'Back', 'b'], ['latpd', 'Lat pulldown', 'Back', 'w'], ['bbrow', 'Barbell row', 'Back', 'w'], ['cablerow', 'Seated cable row', 'Back', 'w'], ['csrow', 'Chest-supported row', 'Back', 'w'], ['facepull', 'Face pull', 'Back', 'w'],
  ['ohp', 'Overhead press', 'Shoulders', 'w'], ['dbsp', 'Dumbbell shoulder press', 'Shoulders', 'w'], ['latraise', 'Lateral raise', 'Shoulders', 'w'], ['reardelt', 'Rear delt fly', 'Shoulders', 'w'],
  ['squat', 'Back squat', 'Legs', 'w'], ['fsquat', 'Front squat', 'Legs', 'w'], ['rdl', 'Romanian deadlift', 'Legs', 'w'], ['legpress', 'Leg press', 'Legs', 'w'], ['bss', 'Bulgarian split squat', 'Legs', 'w'], ['legcurl', 'Leg curl', 'Legs', 'w'], ['legext', 'Leg extension', 'Legs', 'w'], ['hipthrust', 'Hip thrust', 'Legs', 'w'], ['calf', 'Calf raise', 'Legs', 'w'], ['lunge', 'Walking lunge', 'Legs', 'w'],
  ['bbcurl', 'Barbell curl', 'Arms', 'w'], ['dbcurl', 'Dumbbell curl', 'Arms', 'w'], ['hammer', 'Hammer curl', 'Arms', 'w'], ['pushdown', 'Triceps pushdown', 'Arms', 'w'], ['ohtri', 'Overhead triceps extension', 'Arms', 'w'], ['skull', 'Skull crusher', 'Arms', 'w'],
  ['plank', 'Plank', 'Core', 't'], ['hlr', 'Hanging leg raise', 'Core', 'b'], ['crunch', 'Cable crunch', 'Core', 'w'], ['abwheel', 'Ab wheel', 'Core', 'b'],
  ['run', 'Run', 'Cardio', 't'], ['bike', 'Bike', 'Cardio', 't'], ['row', 'Rowing machine', 'Cardio', 't'], ['swim', 'Swim', 'Cardio', 't'], ['stairs', 'Stair climber', 'Cardio', 't']
].map(([id, name, muscle, kind]) => ({ id: 'x-' + id, name, muscle, kind }));
const LIBM = Object.fromEntries(LIB.map(x => [x.id, x]));
const exOf = id => LIBM[id] || get('exercises', id) || D.exercises[id] || { id, name: 'Exercise', muscle: '', kind: 'w' };
const allEx = () => LIB.concat(live('exercises').filter(x => x.kind !== 'meta')).sort((a, b) => a.name.localeCompare(b.name));
const unit = () => cfg.unit === 'kg' ? 'kg' : 'lb';
const dist = () => cfg.unit === 'kg' ? 'km' : 'mi';
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : 0; };
const fmtN = n => { n = Math.round(n * 100) / 100; return String(n); };
const workouts = () => live('workouts').sort((a, b) => (b.start || 0) - (a.start || 0));
const doneWorkouts = () => workouts().filter(w => w.end);
const liveWorkout = () => workouts().find(w => !w.end);
const routinesList = () => live('routines').sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.createdAt || 0) - (b.createdAt || 0));
const wDay = w => ymd(new Date(w.start || w.createdAt || now()));
const doneSets = it => (it.sets || []).filter(s => s.done);
/* the last finished session of a lift, for the grey "last time" numbers */
function lastOf(ex, before = Infinity) {
  for (const wo of doneWorkouts()) { if ((wo.start || 0) >= before) continue; const it = (wo.items || []).find(i => i.ex === ex && doneSets(i).length); if (it) return { wo, it }; }
  return null;
}
function lastDone(rid) { const w = doneWorkouts().find(x => x.routine === rid); return w ? w.start : 0; }
function startWorkout(rid) {
  if (liveWorkout()) return;
  const r = rid ? get('routines', rid) : null;
  const items = r ? (r.items || []).map(i => ({ ex: i.ex, target: i.reps || '', sets: Array.from({ length: Math.max(1, +i.sets || 3) }, () => ({ w: '', r: '', done: false })) })) : [];
  put('workouts', { id: uid(), name: r ? r.name : 'Workout', routine: r ? r.id : '', start: now(), end: 0, items, notes: '', createdAt: now() });
}

/* ---------- gym: week plan, body map ---------- */
/* the plan and muscle choices for built-in exercises are kept in the exercises list as kind 'meta' records, so they sync like everything else
   (older copies of the app skip them, since they have no muscle group) */
const PLAN_ID = 'gym-plan';
function gyPlan() {
  const p = D.exercises[PLAN_ID], d = { goal: 0, mode: 'any', days: [], updatedAt: 0 };
  const o = p && !p.deleted ? { ...d, ...p } : d;
  o.days = Array.from({ length: 7 }, (_, i) => { const r = (o.days || [])[i]; return r && get('routines', r) ? r : ''; });
  return o;
}
/* the plan keeps its past versions, so changing it never rewrites which past days were planned */
function savePlan(f) {
  const p = D.exercises[PLAN_ID], had = p && !p.deleted, base = had ? p : { createdAt: now(), goal: 0, mode: 'any', days: ['', '', '', '', '', '', ''] };
  const next = { ...base, ...f }, td = today(), hist = (had ? planVer(base) : []).filter(h => h.from < td).slice(-30);
  hist.push({ from: td, mode: next.mode, goal: +next.goal || 0, days: (next.days || []).slice(0, 7) });
  put('exercises', { ...next, hist, id: PLAN_ID, name: 'Gym plan', muscle: '', kind: 'meta', deleted: false });
}
const planVer = p => p.hist && p.hist.length ? p.hist : p.updatedAt ? [{ from: ymd(new Date(p.updatedAt)), mode: p.mode, goal: p.goal, days: p.days || [] }] : [];
function planAt(d, p = gyPlan()) { if (d >= today()) return p; let v = null; for (const h of planVer(p)) if (h.from <= d) v = h; return v; }
const plannedOn = (d, p = gyPlan()) => { const v = planAt(d, p); if (!v || v.mode !== 'days') return ''; const r = (v.days || [])[parseDay(d).getDay()]; return r && get('routines', r) ? r : ''; };
const GY_MN = { chest: 'Chest', shoulders: 'Shoulders', triceps: 'Triceps', biceps: 'Biceps', forearms: 'Forearms', abs: 'Abs', obliques: 'Obliques', traps: 'Traps', rhomb: 'Rhomboids', lats: 'Lats', lower: 'Lower back', glutes: 'Glutes', abductors: 'Abductors', adductors: 'Adductors', quads: 'Quads', hams: 'Hamstrings', calves: 'Calves' };
const GY_DEF = {
  bench: 'chest|shoulders triceps', incdb: 'chest shoulders|triceps', dbbench: 'chest|shoulders triceps', fly: 'chest|shoulders', pushup: 'chest|shoulders triceps abs', dip: 'chest triceps|shoulders',
  dead: 'hams glutes lower|traps lats forearms quads adductors', pullup: 'lats biceps|forearms traps rhomb', chinup: 'lats biceps|forearms rhomb', latpd: 'lats|biceps', bbrow: 'lats traps rhomb|biceps lower forearms', cablerow: 'lats traps rhomb|biceps', csrow: 'lats traps rhomb|biceps', facepull: 'shoulders traps|rhomb',
  ohp: 'shoulders|triceps traps abs', dbsp: 'shoulders|triceps', latraise: 'shoulders|traps', reardelt: 'shoulders|traps rhomb',
  squat: 'quads glutes|hams lower abs adductors', fsquat: 'quads|glutes abs', rdl: 'hams glutes|lower', legpress: 'quads glutes|hams adductors', bss: 'quads glutes|hams adductors abductors', legcurl: 'hams|', legext: 'quads|', hipthrust: 'glutes|hams abductors', calf: 'calves|', lunge: 'quads glutes|hams calves adductors',
  bbcurl: 'biceps|forearms', dbcurl: 'biceps|forearms', hammer: 'biceps forearms|', pushdown: 'triceps|', ohtri: 'triceps|', skull: 'triceps|',
  plank: 'abs|obliques', hlr: 'abs|obliques', crunch: 'abs|obliques', abwheel: 'abs|lats obliques',
  run: '|quads hams calves', bike: '|quads', row: '|lats quads', swim: '|lats shoulders', stairs: '|quads glutes calves'
};
const GY_GRP = { Chest: 'chest', Back: 'lats', Shoulders: 'shoulders', Legs: 'quads', Arms: 'biceps', Core: 'abs', Cardio: '' };
function musOf(id) {
  const o = D.exercises[id];
  if (o && !o.deleted && Array.isArray(o.main)) return { main: o.main.filter(m => GY_MN[m]), helps: (o.helps || []).filter(m => GY_MN[m]) };
  const d = LIBM[id] && GY_DEF[id.slice(2)];
  if (d) { const [a, b] = d.split('|'); return { main: a.split(' ').filter(Boolean), helps: b.split(' ').filter(Boolean) }; }
  const g = GY_GRP[exOf(id).muscle]; return { main: g ? [g] : [], helps: [] };
}

function addExTo(target, ex, isRoutine) {
  if (isRoutine) { const r = D.routines[target]; if (!r) return; r.items = [...(r.items || []), { ex, sets: 3, reps: exOf(ex).kind === 't' ? '' : '8-10' }]; put('routines', r); }
  else { const w = D.workouts[target]; if (!w) return; const prev = lastOf(ex, w.start), n = prev ? Math.max(1, doneSets(prev.it).length) : 3; w.items = [...(w.items || []), { ex, target: '', sets: Array.from({ length: n }, () => ({ w: '', r: '', done: false })) }]; put('workouts', w); }
}
function finishWorkout(id) {
  const w = D.workouts[id]; if (!w) return;
  w.items = (w.items || []).map(it => ({ ...it, sets: it.sets.filter(s => s.done) })).filter(it => it.sets.length);
  if (!w.items.length) { patch('workouts', id, { deleted: true }); toast('Nothing was ticked, so the workout was not saved'); return; }
  w.end = now(); put('workouts', w);
}
async function deleteEvent(key) {
  const o = findOcc(key); if (!o) return;
  if (o.src === 'l') { patch('events', o.id, { deleted: true }); toast('Event deleted', () => patch('events', o.id, { deleted: false })); return; }
  try { await gapi(`/calendars/${encodeURIComponent(o.cal)}/events/${encodeURIComponent(o.gid)}`, { method: 'DELETE' }); G.cache.events = G.cache.events.filter(x => x.key !== key); store.set('ws-gcal', G.cache); toast('Deleted from Google Calendar'); gRefresh(true); }
  catch (e) { toast(e.expired ? 'Connect Google again in Settings first' : 'Could not delete: ' + e.message); }
}

function exportFile() {
  const blob = new Blob([JSON.stringify(toFile(D), null, 1)], { type: 'application/json' });
  const u = URL.createObjectURL(blob);
  const l = document.createElement('a');
  l.href = u;
  l.download = `dashboard-${today()}.json`;
  document.body.appendChild(l);
  l.click();
  l.remove();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
async function importFile(file) {
  if (!file) return;
  try {
    const o = JSON.parse(await file.text()), inc = fromFile(o);
    const n = Object.keys(inc.projects).length;
    if (!n && !Object.keys(inc.ideas).length && !Object.keys(inc.videos).length) return toast('No projects found in that file');
    D = merge(D, inc); saveData(); scheduleSync(500); render(); toast(`Imported ${n} projects`);
  } catch { toast('That file is not valid JSON'); }
}
/* saves a changed Google event: `same` leaves its times alone. The saved copy on this device changes at once */
async function gSave(o, x, same) {
  const b = gBody(x, true); if (!same && o.allDay !== !!x.allDay) b.reminders = x.allDay ? { useDefault: false, overrides: [] } : { useDefault: true };
  if (same) { delete b.start; delete b.end; }
  Object.assign(o, { title: x.title, place: x.place, notes: x.notes });
  if (!same) Object.assign(o, x.allDay ? { allDay: true, d0: x.date, d1: x.endDate, s: dayMs(x.date), e: dayMs(addDays(x.endDate, 1)) } : { allDay: false, d0: x.date, d1: x.date, s: atMs(x.date, x.start), e: evEnd(x) });
  try { await gapi(`/calendars/${encodeURIComponent(o.cal)}/events/${encodeURIComponent(o.gid)}`, { method: 'PATCH', body: JSON.stringify(b) }); }
  finally { gRefresh(true); }
}
/* ---------- the AI on this Mac: questions go to the hub, a program on the same computer (hub/README.md says how). This page only ever talks to 127.0.0.1.
   The hub's own AI keeps everything on the computer. Claude, once chosen, gets the question and the app's data through the hub. Off on each device until it is turned on ---------- */
const hub = { state: '', claude: '', stop: null, busy: null };
const hubURL = p => `http://127.0.0.1:${+store.get('ws-ai-port', 0) || 8788}/api/app/${p}`;
const MACOS = /Mac/.test(navigator.platform || '') && !(navigator.maxTouchPoints > 1), SAFARI = /^((?!chrome|chromium|crios|fxios|firefox|edg).)*safari/i.test(navigator.userAgent);
const aiOn = () => MACOS && !!store.get('ws-ai', false);
/* Chrome asks once whether this page may reach programs on the computer. '' where the browser doesn't know that permission */
const hubAllowed = async () => { try { return (await navigator.permissions.query({ name: 'loopback-network' })).state; } catch { return ''; } };
const hubSet = s => { if (hub.state === s) return; hub.state = s; render(); };
/* one request. Gives back what the hub said, or { err: safari, blocked, off (not running), wait (the model isn't up), slow, stopped or failed } */
async function hubCall(path, body, ms) {
  if (SAFARI) { hubSet('safari'); return { err: 'safari' }; }
  const c = new AbortController(); let late = false; const t = setTimeout(() => { late = true; c.abort(); }, ms); if (body) { hub.stop = c; hub.busy = path; }
  try {
    const r = await fetch(hubURL(path), { signal: c.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', ...(body ? { method: 'POST', headers: { 'Content-Type': body instanceof ArrayBuffer ? 'audio/wav' : 'application/json' }, body: body instanceof ArrayBuffer ? body : JSON.stringify(body) } : {}) });
    const j = await r.json().catch(() => null);
    if (j && j.v === 1 && /^claude_/.test(j.error)) { if (/^claude_(?:login|missing)$/.test(j.error)) hub.claude = j.error.slice(7); hubSet('ok'); return { err: j.error, back: typeof j.back === 'string' ? j.back.slice(0, 40) : '' }; }
    if (!body && j && j.v === 1) { const c = ['ready', 'login', 'missing', 'checking'].includes(j.claude) ? j.claude : ''; const k = Array.isArray(j.knows) ? j.knows : null; if (c !== hub.claude || JSON.stringify(k) !== JSON.stringify(hub.knows ?? null)) { hub.claude = c; hub.knows = k; render(); } }
    if (r.status === 503 || j && j.ready === false) { hubSet('wait'); return { err: 'wait' }; }
    if (!r.ok || !j || j.v !== 1) { if (!body) hubSet('old'); return { err: 'failed' }; }
    hubSet('ok'); if (body && !hub.claude) aiPing(); /* the hub was closed until now: ask whether it knows Claude */ return j;
  } catch {
    if (late && body) return { err: 'slow' };
    if (c.signal.aborted && !late) return { err: 'stopped' };
    const s = await hubAllowed() === 'denied' ? 'blocked' : 'off'; hubSet(s); return { err: s };
  } finally { clearTimeout(t); if (hub.stop === c) hub.stop = hub.busy = null; }
}
const aiPing = () => hubCall('ping', null, 4000);
/* by itself only when that can't make Chrome ask; the question comes after a press */
const aiLook = async () => { if (!aiOn() || await hubAllowed() === 'prompt') return false; return !(await aiPing()).err; };
const aiStop = () => { if (hub.stop) hub.stop.abort(); };
const aiAsk = body => { aiStop(); return hubCall('ask', { v: 1, ...body }, body.brain === 'claude' ? 180e3 : 90e3); };
/* ---------- saved videos ("finds"). A link comes from this app or from the phone's Share button, which leaves it at the connector (connector/README.md).
   The hub reads what the post itself says as soon as it can. Claude looks into one only after a press on Check it: on the phone that press waits, in the find, for the computer ---------- */
const linkKey = u => u.replace(/^https?:\/\/(www\.|m\.)?/, '').replace(/[?&](igsh|igshid|si|utm_\w+|feature|is_from_webapp|sender_device|_r|_t)=[^&#]*/g, '').replace(/[/?&#]+$/, '');
const BOX = 'find-box', fnd = { busy: '', err: {}, here: {}, rest: 0, hold: 0, box: 0 };
const finds = () => live('finds').filter(f => f.id !== BOX), boxAt = () => (get('finds', BOX) || {}).url || '';
/* the reading key is kept with the finds, so every device has it. It opens nothing but this mailbox. The Google sign-in goes along only when it is set up, to the address typed then */
const boxCall = async (at, auth, method, body) => {
  const r = await fetch(new URL('/box', at), { method, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15e3), headers: { Authorization: 'Bearer ' + auth, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  if (!r.ok) throw new Error('box ' + r.status); return r.json();
};
/* fetches what the Share button left. A link stays there until this device's file in Drive has it: a phone that is closed or signed out of Google can't
   keep it from the others. Several devices may fetch the same one, so its id comes from the link and it is as old as the link, and whatever you did with it wins */
async function boxPull() {
  const B = get('finds', BOX); if (fnd.box > now() || !B || !B.read || document.visibilityState !== 'visible') return; fnd.box = now() + 55e3;
  try {
    const L = (await boxCall(B.url, B.read, 'GET')).links || [], done = [], up = dOn() ? fromFile(L.length && drv.own ? JSON.parse(drv.own) : null).finds : null;
    for (const l of L) {
      const u = safeUrl(l && l.url); if (!l || typeof l.id !== 'string') continue; if (!u) { done.push(l.id); continue; }
      const id = 'b' + l.id.replace(/\W/g, ''), at = +l.at || now(); let x = D.finds[id] || finds().find(f => linkKey(f.url) === linkKey(u));
      if (!x) { x = D.finds[id] = { id, text: '', url: u, notes: '', pick: '', createdAt: at, updatedAt: at }; changed(); }
      else if (x.id !== id && (x.at || x.createdAt || 0) < at) patch('finds', x.id, { pick: '', at });
      if (!up || up[x.id] && (up[x.id].at || 0) >= (x.at || 0)) done.push(l.id);
    }
    if (done.length) await boxCall(B.url, B.read, 'DELETE', { ids: done });
  } catch {}
}
/* a new key for the Share button. Only its fingerprint is kept, over there, so it is shown once */
async function boxKey(address) {
  let u; try { u = new URL(/^https?:/i.test(address) ? address : 'https://' + address); } catch { return ''; } if (u.protocol !== 'https:') return '';
  const mk = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), key = mk(), read = mk();
  try { if (!gValid() && !(gAuto() && await gEnsure())) return ''; await boxCall(u.origin, G.tok.t, 'POST', { key, read }); } catch { return ''; }
  put('finds', { ...(D.finds[BOX] || { createdAt: now() }), id: BOX, url: u.origin, read, deleted: false }); return key;
}
const S2 = (x, n) => typeof x === 'string' ? x.trim().slice(0, n) : '', links2 = L => (Array.isArray(L) ? L : []).map(l => ({ t: S2(l && l.t, 80), u: safeUrl(l && l.u), w: S2(l && l.w, 240) })).filter(l => l.u || l.t && l.w).slice(0, 8);
const hubFind = async (path, body, ms) => { try { const r = await fetch(hubURL(path), { method: 'POST', signal: AbortSignal.timeout(ms), cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ v: 1, ...body }) }), j = await r.json().catch(() => null); if (j && j.v === 1) hubSet('ok'); return !j || j.v !== 1 ? { error: r.status === 404 ? 'old' : 'failed' } : j; } catch (e) { return { error: e.name === 'TimeoutError' ? 'slow' : 'off' }; } };
const readOf = (f, j) => ({ text: j.check && S2(j.title, 120) || f.text || S2(j.title, 120), who: S2(j.who, 60) || f.who || '', cap: S2(j.cap, 1500) || f.cap || '', len: +j.len > 0 ? Math.round(+j.len) : f.len || 0 });
/* one at a time, what was pressed first. Reading posts by itself goes slowly, and rests for an hour when Instagram has had enough of it */
async function findWork() {
  if (fnd.busy || !aiOn() || SAFARI || document.visibilityState !== 'visible' && !finds().some(f => f.want)) return;
  const f = finds().filter(f => f.want && (fnd.here[f.id] || fnd.hold < now())).sort((a, b) => a.want - b.want)[0] || fnd.rest < now() && finds().find(f => !f.state && !f.pick && !f.check); if (!f) return;
  if (!f.want && hub.state !== 'ok' && await hubAllowed() === 'prompt') return; if (fnd.busy) return;
  const id = f.id, want = !!f.want, goal = f.goal || ''; fnd.busy = id; if (want) render();
  try {
    const about = { projects: live('projects').filter(p => p.status !== 'done').slice(0, 40).map(p => ({ id: p.id, name: p.name, about: S2(p.summary, 160) })) };
    const j = want ? await hubFind('check', { url: f.url, post: { title: f.text, who: f.who || '', cap: f.cap || '' }, about, ...(goal ? { goal } : {}) }, 400e3) : await hubFind('look', { url: f.url }, 40e3), x = get('finds', id); if (!x) return;
    if (j.error === 'busy') { fnd.busy2 = 1; return; } /* another tab is at it: this one waits its turn */
    if (j.error && want && !fnd.here[id]) { fnd.hold = now() + 10 * 6e4; return; } /* pressed on the phone, and it doesn't work here now: the press isn't lost */
    if (j.error) { if (want) { fnd.err[id] = [j.error, S2(j.back, 40)]; patch('finds', id, { want: 0 }); } else if (j.error === 'unread') patch('finds', id, { state: 'fail' }); else fnd.rest = now() + (j.error === 'later' ? 60 : 10) * 6e4; return; }
    if (!want) return patch('finds', id, { ...readOf(x, j), state: 'read' });
    const c = j.check || {}, v = ['good', 'mixed', 'bad', 'unsure'].includes(c.v) ? c.v : 'unsure', p = get('projects', S2(c.project, 60));
    patch('finds', id, { ...readOf(x, j), state: 'read', want: (x.goal || '') === goal ? 0 : now(), sum: S2(j.sum, 1800), kind: S2(j.kind, 12), about: x.about || (p ? p.id : ''), check: { v, t: S2(c.t, 1000), real: S2(c.real, 600), miss: S2(c.miss, 600), todo: S2(c.todo, 160), links: links2(c.links), at: now() } });
  } finally { fnd.busy = ''; if (want) render(); clearTimeout(fnd.t); fnd.t = setTimeout(findWork, fnd.busy2 || want && /instagram\.com/.test(f.url) ? 20e3 : want ? 300 : 5000); fnd.busy2 = 0; }
}
/* a press on Check it starts at once; the rest of a Check all waits 20 seconds after each Instagram one, because many in a row get the Mac refused. Where the AI isn't, the press is kept in the find and the computer does it when the app is open there */
function findCheck(id) { delete fnd.err[id]; fnd.here[id] = 1; patch('finds', id, { want: now() }); findWork(); }
/* a recording, turned into text by the hub. It goes over as the plain sound file the hub takes: 16 kHz, one channel, 16 bit */
/* the last 0.3 seconds are the pause that was noticed. When they aren't quiet, the recording is behind and the last word is still missing */
const atPause = (f, max) => { const t = f.subarray(-4800); return t.length === 4800 && [0, 1600, 3200].every(i => Math.sqrt(t.subarray(i, i + 1600).reduce((a, x) => a + x * x, 0) / 1600) <= max); };
async function aiHear(blob, max) {
  aiStop(); let wav;
  try {
    const f = (await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await blob.arrayBuffer())).getChannelData(0).subarray(0, 120 * 16000); if (max && !atPause(f, max)) return { err: 'behind' };
    const b = new DataView(wav = new ArrayBuffer(44 + f.length * 2)), t = (o, w) => [...w].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
    t(0, 'RIFF'); b.setUint32(4, 36 + f.length * 2, true); t(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 16000, true); b.setUint32(28, 32000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); t(36, 'data'); b.setUint32(40, f.length * 2, true);
    f.forEach((x, i) => b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true));
  } catch { return { err: 'failed' }; }
  return hubCall('hear', wav, 60e3);
}
/* out loud: the hub makes the sound, piece by piece, and it plays here without gaps. True once everything was said, false when it was stopped or didn't work */
const spk = { ac: null, job: null };
/* the computer's sound stays awake as long as this runs, so it is put to sleep when nothing is being said */
const spkRest = () => { clearTimeout(spk.t); spk.t = setTimeout(() => { if (!spk.job && spk.ac.state === 'running') spk.ac.suspend(); }, 2000); };
const aiReady = (voice, brain, more) => { spk.ac ||= new AudioContext(); if (spk.ac.state === 'suspended') spk.ac.resume(); spkRest(); hubPost('ready', { v: 1, voice, brain, ...more }).catch(() => {}); };
/* about to type: the AI loads and reads its instructions meanwhile. Never makes Chrome ask */
/* ---------- numbers of posted videos: straight from Instagram (ig) and YouTube (yt), and from Buffer (buf) for the rest. Instagram and Buffer go through the connector (/instagram, /buffer),
   YouTube is asked from here. Everything only reads. The sign-ins stay on this device, and the numbers are saved in the videos like typed ones ---------- */
const SOCP = { tiktok: 'tt', instagram: 'ig', youtube: 'yt' }, socBusy = {}, soc = q => store.get('ws-soc-' + q, null) || {}, socPut = (q, o) => store.set('ws-soc-' + q, o);
/* the part of a link that names the video, whatever else is around it */
const vidOf = (p, u) => (({ yt: /(?:shorts\/|[?&]v=|youtu\.be\/|embed\/)([\w-]{11})/, ig: /\/(?:reels?|p|tv)\/([\w-]+)/, tt: /\/video\/(\d+)/ })[p].exec(u || '') || [])[1] || '';
/* which video a post belongs to: the one with its link, or else the only video that went up that day when it was also that account's only post */
function socFill(posts, from) {
  const V = live('videos').filter(v => +v.step === 4), L = posts.map(x => { const p = SOCP[x.on]; return { x, p, id: p && vidOf(p, x.link), n: x.n || {}, d: x.at ? ymd(new Date(x.at)) : '' }; }).filter(o => o.p && !(from === 'buf' && soc(o.p).on && !soc(o.p).err)), files = [];
  for (const o of L) if (o.id) o.v = V.find(v => vidOf(o.p, (v.links || {})[o.p]) === o.id);
  const open = L.filter(o => !o.v && o.d), bare = p => V.filter(v => !vidOf(p, (v.links || {})[p]));
  for (const o of open) { const a = bare(o.p).filter(v => v.post === o.d); if (a.length === 1 && open.filter(q => q.p === o.p && q.d === o.d).length === 1) o.v = a[0]; }
  for (const { x, p, v, n } of L) {
    if (!v) continue; const l = { ...(v.links || {}) }, N = { ...(v.nums || {}) }, m = { ...(N[p] || {}) }; let is = false;
    if (!l[p] && safeUrl(x.link)) { l[p] = safeUrl(x.link); is = true; }
    /* Buffer stops looking after a month, so what was typed later stays. A 0 can also mean it wasn't told: that never replaces a number */
    if (n.v > 0 && x.seen > (m.at || 0)) { const was = JSON.stringify(m); for (const k of ['v', 'l', 'c', 's', 'b', 'f', 'avg', 'stay', 'pct', 'end', 'len']) if (Number.isFinite(n[k]) && n[k] >= 0 && (n[k] || !m[k])) m[k] = Math.round(n[k] * 10) / 10; if (from === 'buf' || JSON.stringify(m) !== was) { m.at = x.seen; N[p] = m; is = true; } }
    if (is) patch('videos', v.id, { links: l, nums: N }); if (socHow(v.id) && x.file) files.push([v.id, x.file]);
  }
  files.reduce((P, [id, u]) => P.then(async () => { const s = await lenOf(u), v = get('videos', id); if (s && v) { patch('videos', id, { nums: { ...v.nums, ig: { ...v.nums.ig, len: s } } }); socHow(id); } }), Promise.resolve());
}
/* how it was watched has one place for all three, so it comes from one: Instagram, else YouTube, else TikTok. What you typed yourself stays: `auto` says which were filled in here (1 length, 2 stayed, 4 watched, 8 to the end). True when only the length is missing */
function socHow(id) {
  const v = get('videos', id), N = { ...v.nums }, was = JSON.stringify(N), { ig = {}, yt = {}, tt = {} } = N, mine = (k, b, x) => { if (N[k] !== undefined && !(N.auto & b)) return; if (x === undefined) { if (N.auto & b) { delete N[k]; N.auto -= b; } } else { N[k] = Math.min(k === 'len' ? 36e3 : k === 'watch' ? 999 : 100, Math.round(x)); N.auto |= b; } };
  mine('len', 1, ig.len || yt.len || undefined); const share = m => m.avg && N.len ? m.avg / N.len * 100 : undefined, a = ig.stay !== undefined || ig.avg ? { stay: ig.stay, watch: share(ig) } : yt.pct ? { stay: yt.stay, watch: yt.pct, end: yt.end } : { watch: share(tt) };
  mine('stay', 2, a.stay); mine('watch', 4, a.watch); mine('end', 8, a.end); if (!N.auto) delete N.auto;
  if (JSON.stringify(N) !== was) patch('videos', id, { nums: N }); return !N.len && !!ig.avg;
}
/* Instagram doesn't say how long a reel is, but its file does */
const lenOf = u => new Promise(res => { const e = document.createElement('video'), end = s => { clearTimeout(t); e.removeAttribute('src'); e.load(); res(s); }, t = setTimeout(() => end(0), 15e3); e.preload = 'metadata'; e.muted = true; e.onloadedmetadata = () => end(Number.isFinite(e.duration) ? Math.round(e.duration) : 0); e.onerror = () => end(0); e.src = u; });
const socFail = w => Object.assign(new Error(w), { why: w });
async function socVia(path, key, body) {
  const r = await fetch(new URL(path, boxAt()), { method: 'POST', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(60e3), headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }), j = await r.json().catch(() => null);
  if (r.ok && j && Array.isArray(j.posts) && Array.isArray(j.accounts)) return j; throw socFail(r.status === 404 ? 'old' : j && j.error || 'site');
}
/* YouTube: the channel's newest 20, what people did with them, and how many were still watching after 3 seconds and at the end */
const YTS = 'https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly';
async function ytAll(S) {
  if (!(S.exp > now() + 6e4)) { let j; try { j = await gPost({ grant_type: 'refresh_token', refresh_token: S.key }); } catch (e) { throw socFail(e.code === 'invalid_grant' ? 'key' : 'site'); } S = { ...S, tok: j.access_token, exp: now() + (+j.expires_in || 3600) * 1000, key: j.refresh_token || S.key }; socPut('yt', S); }
  const ask = async (u, q) => { const r = await fetch(u + '?' + new URLSearchParams(q), { headers: { Authorization: 'Bearer ' + S.tok }, cache: 'no-store', signal: AbortSignal.timeout(20e3) }), j = await r.json().catch(() => ({})); if (r.ok) return j; const e = JSON.stringify(j.error || ''); throw socFail(r.status === 401 ? 'key' : /accessNotConfigured|SERVICE_DISABLED/.test(e) ? 'api' : /SCOPE_INSUFFICIENT|insufficientPermissions/.test(e) ? 'allow' : r.status === 429 || /quota/i.test(e) ? 'later' : 'site'); };
  const Y = 'https://www.googleapis.com/youtube/v3/', an = q => ask('https://youtubeanalytics.googleapis.com/v2/reports', { ids: 'channel==MINE', startDate: '2020-01-01', endDate: today(), ...q });
  const c = ((await ask(Y + 'channels', { part: 'snippet,contentDetails', mine: 'true' })).items || [])[0]; if (!c) throw socFail('none'); const accounts = [{ on: 'youtube', name: String(c.snippet.title || ''), ok: true }];
  const ids = ((await ask(Y + 'playlistItems', { part: 'contentDetails', playlistId: c.contentDetails.relatedPlaylists.uploads, maxResults: '20' }).catch(e => { if (e.why === 'site') return {}; throw e; })).items || []).map(i => i.contentDetails.videoId).filter(i => /^[\w-]{11}$/.test(i)); if (!ids.length) return { accounts, posts: [] };
  const [vs, rep] = await Promise.all([ask(Y + 'videos', { part: 'snippet,contentDetails,statistics', id: ids.join() }), an({ dimensions: 'video', metrics: 'views,shares,subscribersGained,averageViewPercentage', filters: 'video==' + ids.join(), sort: '-views', maxResults: '50' })]), R = Object.fromEntries((rep.rows || []).map(r => [r[0], r])), posts = [];
  for (const v of vs.items || []) {
    const t = v.statistics || {}, r = R[v.id], d = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(v.contentDetails.duration || ''), len = d ? (+d[1] || 0) * 86400 + (+d[2] || 0) * 3600 + (+d[3] || 0) * 60 + (+d[4] || 0) : 0, num = x => x === undefined ? undefined : +x, n = { v: num(t.viewCount), l: num(t.likeCount), c: num(t.commentCount), len: len || undefined };
    if (r) { Object.assign(n, { s: r[2], f: r[3], pct: r[4] || undefined });
      if (len > 3) { const w = (await an({ dimensions: 'elapsedVideoTimeRatio', metrics: 'audienceWatchRatio', filters: 'video==' + v.id }).catch(e => { if (e.why === 'site') return {}; throw e; })).rows || [], near = s => w.reduce((a, q) => Math.abs(q[0] - s) < Math.abs(a[0] - s) ? q : a, w[0])[1] * 100; /* people who watch twice count twice, so 100 or more says nothing */ if (w.length) for (const [k, s] of [['stay', 3 / len], ['end', 1]]) { const q = near(s); if (q < 100) n[k] = q; } } }
    posts.push({ on: 'youtube', at: Date.parse(v.snippet.publishedAt) || 0, link: 'https://www.youtube.com/shorts/' + v.id, seen: now(), n });
  }
  return { accounts, posts };
}
const socAsk = { ig: S => socVia('/instagram', S.key, { renew: now() - (S.made || 0) > 7 * DAY }), buf: S => socVia('/buffer', S.key), yt: ytAll }, socCan = q => q === 'yt' ? gOn() && !!(cfg.gSecret || gVia()) : !!boxAt();
async function socPull(q, force) {
  const S = soc(q); if (socBusy[q] || !S.key || !socCan(q) || !force && (S.next > now() || document.visibilityState !== 'visible' || !navigator.onLine || LOOK.busy())) return; socBusy[q] = true; if (force) render(); let j, bad = '';
  try { j = await socAsk[q](S); } catch (e) { bad = e.why || 'off'; } socBusy[q] = false; const T = soc(q); if (T.id !== S.id) return; /* disconnected or changed meanwhile */
  /* a sign-in that stopped working is not tried again by itself */
  socPut(q, bad ? { ...T, err: bad, next: now() + (/^(key|allow|api|none)$/.test(bad) ? 1e12 : 36e5) } : { ...T, ...(j.fresh ? { key: j.fresh.key, made: now() } : {}), on: 1, err: '', acc: j.accounts, at: now(), next: now() + 6 * 36e5 }); if (!bad) socFill(j.posts, q); render();
}
const socAll = async () => { for (const q of ['ig', 'yt', 'buf']) await socPull(q); };
function socSet(q, key, more) { socPut(q, key ? { key, id: uid(), made: now(), ...more } : null); if (key) socPull(q, true); render(); }
/* the channel can be another Google account than the calendar's, so it has a sign-in of its own */
function ytAuth() {
  if (!window.google?.accounts?.oauth2) { loadGis().then(() => toast('Ready. Tap once more to connect YouTube')).catch(e => toast(e.message)); return; }
  google.accounts.oauth2.initCodeClient({ client_id: cfg.gClient, scope: YTS, ux_mode: 'popup', include_granted_scopes: false, error_callback: () => toast('YouTube sign-in did not finish'),
    callback: async r => { try { if (r.error) throw 0; if (!gValid()) await gEnsure(); const j = await gPost({ grant_type: 'authorization_code', code: r.code, redirect_uri: 'postmessage', youtube: true }); if (!j.refresh_token) throw 0; socSet('yt', j.refresh_token, { tok: j.access_token, exp: now() + (+j.expires_in || 3600) * 1000 }); } catch { toast('YouTube didn\u2019t connect. Try once more'); } } }).requestCode();
}
const stSoc = q => { const S = soc(q); return { can: socCan(q), key: !!S.key, on: !!S.on, busy: !!socBusy[q], err: S.err || '', at: S.at || 0, acc: S.acc || [] }; };

let warmAt = ''; const aiWarm = async (brain, more) => { const k = brain + Math.floor(Date.now() / 6e4); if (!aiOn() || SAFARI || warmAt === k) return; warmAt = k; if (await hubAllowed() !== 'prompt') hubPost('ready', { v: 1, voice: false, typed: true, brain, ...more() }).catch(() => {}); };
const hubPost = (path, body, signal) => fetch(hubURL(path), { method: 'POST', signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
/* what the AI was told to remember. It is kept by the hub on this Mac: { add } or { forget }. Gives back the new one's id, or null when that didn't work */
const aiLearn = b => hubPost('learn', { v: 1, ...b }).then(async r => { if (!r.ok) throw 0; const j = await r.json(); hub.knows = Array.isArray(j.knows) ? j.knows : []; render(); return String(j.id || ''); }).catch(() => { toast('The AI on this Mac couldn\u2019t save that'); return null; });
function aiQuiet() { const j = spk.job; if (!j) return; spk.job = null; j.stop.abort(); j.g.gain.setTargetAtTime(0, spk.ac.currentTime, .015); j.src.forEach(n => n.stop(spk.ac.currentTime + .08)); if (j.end) j.end(); spkRest(); }
/* the hub takes 1500 letters at once, so a long answer goes over in parts that end with a sentence */
const parts = s => s.match(/[^]{1,1400}[.!?\n](?=\s|$)|[^]{1,1400}(?=\s|$)|[^]{1,1400}/g) || [];
async function aiSay(text, voice) {
  aiQuiet(); const ac = spk.ac ||= new AudioContext(), j = spk.job = { stop: new AbortController(), src: new Set(), at: 0, g: ac.createGain() }; j.g.connect(ac.destination); if (ac.state === 'suspended') ac.resume(); let ok = false;
  try {
    for (const part of parts(text)) { const r = await hubPost('say', { v: 1, text: part.trim(), voice }, j.stop.signal); if (!r.ok) throw 0; const rd = r.body.getReader(), d = new TextDecoder(); let buf = '';
    for (;;) { const { done, value } = await rd.read(); if (done) break; buf += d.decode(value, { stream: true }); let i;
      while ((i = buf.indexOf('\n')) >= 0) { const w = JSON.parse(buf.slice(0, i)).wav; buf = buf.slice(i + 1); const b = await ac.decodeAudioData(Uint8Array.from(atob(w), c => c.charCodeAt(0)).buffer); if (spk.job !== j) return false;
        const n = ac.createBufferSource(); n.buffer = b; n.connect(j.g); j.at = Math.max(ac.currentTime + .03, j.at); n.start(j.at); j.at += b.duration; j.src.add(n); n.onended = () => { j.src.delete(n); if (j.end) j.end(); }; ok = true; } } }
  } catch { ok = false; }
  while (spk.job === j && j.src.size) await new Promise(f => { j.end = f; });
  if (spk.job !== j) return false; spk.job = null; spkRest(); return ok;
}
function aiSet(on) { store.set('ws-ai', !!on); if (!on) { aiStop(); aiQuiet(); } hub.state = ''; if (on) aiPing(); render(); }
function stAI() {
  const on = aiOn(), s = hub.state;
  return { can: MACOS, on, claude: on ? hub.claude : '', knows: on && hub.knows || [], tone: !on ? 'off' : s === 'ok' || !s ? 'ok' : s === 'off' || s === 'wait' ? 'mid' : 'warn',
    line: !on ? 'Off' : { ok: 'Ready', off: 'Not running', wait: 'Starting', blocked: 'Chrome is blocking it', safari: 'Does not work in Safari', old: 'The hub needs an update' }[s] || 'On' };
}

/* everything glass.js may use */
const lookApi = {
  get D() { return D; }, store, cfg, saveCfg, ui, INBOX, LIFE, uid, now, today, ymd, parseDay, addDays, hm2m, m2hm, wk0,
  live, get, put, patch, changed, pColor, inList, ideaKey, voiceName, safeUrl,
  occs, gOn, gid, gSave, gSeries, gRepeat, deleteEvent, gRefresh, gDefault: () => ui.gDefault || 'primary',
  MUSCLES, GY_MN, exOf, allEx, unit, dist, num, fmtN, musOf, routinesList, doneWorkouts, liveWorkout, lastOf, doneSets, wDay, lastDone, gyPlan, savePlan, plannedOn, startWorkout, finishWorkout, addExTo,
  recStart, recStop, recCancel, recording: () => !!rec, levels: () => rec && rec.lv || [], togglePlay, playing: id => playing === id && !(player && player.paused),
  stG, stDrive, goBack, driveSet, driveNow() { drv.own = null; driveSync(); }, ago,
  widgetKey, gAuth, gAuto, gVia, gErr: () => G.err || rem.err, gKeys, gForget, gDisconnect, saveUi, installed, importFile, exportFile,
  aiOn, aiSet, aiAsk, aiLearn, aiHear, aiReady, aiWarm, aiSay, aiQuiet, aiTalking: () => !!spk.job, aiStop, aiLook, aiPing, stAI,
  socSet, socPull, stSoc, ytAuth, linkKey, findCheck, findWork, boxKey, boxAt, findNow: id => ({ on: fnd.busy === id, err: fnd.err[id] || null })
};

/* expose a tiny API for debugging from the console */
window.dashboard = { get data() { return toFile(D); }, sync: driveSync, busy: () => !!LOOK.busy() };
/* Open to: a fresh launch lands on the start page picked in Settings */
if (['', '#', '#home'].includes(location.hash) && openTo() !== 'home') history.replaceState(null, '', '#' + openTo());
migrateIdeas();
migrateLife();
LOOK = window.dashboardGlass(lookApi);
syncAll();
setInterval(() => { if (document.visibilityState === 'visible') render(); }, 30000);
setInterval(() => { if (document.visibilityState === 'visible') gRefresh(); }, 5 * 60e3);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { gRefresh(now() - G.cache.at > 60e3); render(); } });
window.addEventListener('online', () => gRefresh(true));
if (cfg.gClient) loadGis().catch(() => {});
gRefresh();
window.__dashOK = true;
})();
