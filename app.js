/* Dashboard: offline-first personal projects app. Data is saved on the device and syncs with a small program on your Mac over Wi-Fi. */
'use strict';
(() => {
const COLLS = ['projects', 'steps', 'ideas', 'log', 'events', 'exercises', 'routines', 'workouts'];
const INBOX = 'inbox';
/* life to-dos: steps in a built-in list that is not a project */
const LIFE = 'life';
const STATUSES = [['doing', 'Now'], ['next', 'Next'], ['someday', 'Someday'], ['done', 'Done']];
const ST = Object.fromEntries(STATUSES);
const PRIOS = [['urgent', 'Urgent'], ['high', 'High'], ['med', 'Medium'], ['low', 'Low']];
const PR = Object.fromEntries(PRIOS);
const PRANK = { urgent: 0, high: 1, med: 2, low: 3 };
const MARKS = ['Waiting', 'Blocked', 'Needs check'];
const AREAS = ['Build', 'Content', 'Startup', 'Career', 'School', 'Personal'];
/* project colors: 12 calm tones that sit quietly on white */
const COLORS = ['#5b7bb5', '#3e5c8a', '#3e8e8a', '#6f9a6a', '#8f8a45', '#c19a3e', '#c7744d', '#b85450', '#c06c8a', '#8a5c9e', '#8b85c9', '#7d7a74'];
/* projects made before the calm set keep a bright color in their data; show its calm match until a new one is picked */
const TONES = ['#7fd3ee', '#f5b83d', '#4fd1b5', '#bfe9f5', '#ff9f43', '#8aa4b3'];
const OLD_COLORS = { '#2f6feb': '#5b7bb5', '#0b9aa5': '#3e8e8a', '#1f9d55': '#6f9a6a', '#c99700': '#c19a3e', '#e8710a': '#c7744d', '#d93025': '#b85450', '#d63384': '#c06c8a', '#7c4dff': '#8a5c9e', '#6b7280': '#7d7a74' };
const DAY = 864e5;
const TOMB_DAYS = 30;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 7);
const now = () => Date.now();
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};

/* ---------- dates ---------- */
const pad = n => String(n).padStart(2, '0');
const isoWeek = dt => { const d = new Date(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate())), n = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - n); return Math.ceil(((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7); };
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const parseDay = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const dayDiff = s => Math.round((parseDay(s) - parseDay(today())) / DAY);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDay = s => { if (!s) return ''; const d = parseDay(s); const y = d.getFullYear() !== new Date().getFullYear() ? ` ${d.getFullYear()}` : ''; return `${MON[d.getMonth()]} ${d.getDate()}${y}`; };
const relDay = s => { const n = dayDiff(s); if (n === 0) return 'Today'; if (n === 1) return 'Tomorrow'; if (n === -1) return 'Yesterday'; if (n < 0) return `${-n}d late`; if (n < 7) return `in ${n}d`; return fmtDay(s); };
const ago = ms => { if (!ms) return ''; const s = (now() - ms) / 1000; if (s < 60) return 'just now'; if (s < 3600) return `${Math.floor(s / 60)}m ago`; if (s < 86400) return `${Math.floor(s / 3600)}h ago`; if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`; return fmtDay(ymd(new Date(ms))); };

/* ---------- data ---------- */
const emptyData = () => ({ version: 2, projects: {}, steps: {}, ideas: {}, log: {}, events: {}, exercises: {}, routines: {}, workouts: {}, extra: {} });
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
function toFile(d) {
  const o = { version: 2 };
  for (const c of COLLS) o[c] = Object.values(d[c]).sort((a, b) => a.id < b.id ? -1 : 1).map(sortKeys);
  for (const [k, v] of Object.entries(d.extra || {})) if (!(k in o)) o[k] = v;
  return o;
}
const stable = d => JSON.stringify(toFile(d));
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

/* a device with nothing saved (new, or its storage was wiped) takes your Mac's copy first: on that first sync the Mac's
   version of every item wins, so an edit made on the empty device can't replace what the Mac already has */
if (store.get('ws-data', null) === null) store.set('ws-fresh', 1);
let D = fromFile(store.get('ws-data', null));
const cfg = Object.assign({ mac: '', code: '', theme: 'light' }, store.get('ws-cfg', {}));
if ((cfg.themeV || 0) < 3) { cfg.theme = 'light'; cfg.themeV = 3; store.set('ws-cfg', cfg); }
const ui = Object.assign({ collapsed: { done: true }, pf: { status: '', area: '', prio: '', tag: '', sort: 'priority', q: '', group: 'status' }, boardArea: '', showDone: {} }, store.get('ws-ui', {}));
try { localStorage.removeItem('ws-repo'); } catch {}
const saveData = () => store.set('ws-data', toFile(D));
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
function changed({ view = false } = {}) { saveData(); scheduleSync(); renderSide(); if (view) renderView(); }

const projSteps = pid => live('steps').filter(s => s.project === pid).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.createdAt || 0) - (b.createdAt || 0));
function progress(pid) { const s = projSteps(pid); const done = s.filter(x => x.done).length; return { done, total: s.length, pct: s.length ? Math.round(done / s.length * 100) : 0 }; }
const nextStep = pid => projSteps(pid).find(s => !s.done);
const pColor = p => OLD_COLORS[String(p.color).toLowerCase()] || p.color || COLORS[[...(p.id || 'x')].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const initial = p => { const n = (p.name || '?').trim(); const ch = [...n][0] || '?'; return /\p{L}|\p{N}/u.test(ch) ? ch.toUpperCase() : ch; };
const av = (p, cls = '') => `<span class="av ${cls}" style="background:${pTone(p)}" aria-hidden="true">${esc(initial(p))}</span>`;
const byOrder = (a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (a.order ?? 0) - (b.order ?? 0) || (a.name || '').localeCompare(b.name || '');
const allAreas = () => [...new Set([...AREAS, ...live('projects').map(p => p.area).filter(Boolean)])];
const allTags = () => [...new Set(live('projects').flatMap(p => p.tags || []))].sort();
const safeUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };

function newProject(fields = {}) {
  const inStatus = live('projects').filter(p => p.status === (fields.status || 'next'));
  return put('projects', Object.assign({ id: uid(), name: '', status: 'next', area: '', priority: '', mark: '', tags: [], color: COLORS[Math.floor(Math.random() * 8)], pinned: false, order: Math.max(0, ...inStatus.map(p => p.order || 0)) + 10, summary: '', now: '', links: [], notes: '', start: '', target: '', createdAt: now() }, fields));
}
function addStep(pid, text, due = '') {
  const s = projSteps(pid), o = s.map(x => x.order || 0);
  return put('steps', { id: uid(), project: pid, text, done: false, due, notes: '', link: '', order: pid === INBOX ? Math.min(0, ...o) - 10 : Math.max(0, ...o) + 10, createdAt: now(), doneAt: 0 });
}

/* the new look for phones (look.js) draws its own pages. While it is on, this is what draws them and the pages below stay quiet */
let LOOK = null;

/* ---------- toast / undo ---------- */
let toastTimer, undoFn;
function toast(msg, undo) {
  if (LOOK) return LOOK.toast(msg, undo);
  const t = $('#toast'); $('#toast-msg').textContent = msg; undoFn = undo;
  $('#toast-undo').style.display = undo ? '' : 'none';
  t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 5000);
}
$('#toast-undo').addEventListener('click', () => { if (undoFn) undoFn(); undoFn = null; $('#toast').classList.remove('on'); });

/* ---------- sync with your Mac over Wi-Fi: everything is saved here first, the Mac is where your devices meet ---------- */
/* the sync link the Mac gives you looks like https://name.local:8787/#ABCD-EFGH-JKLM */
function parseLink(raw) {
  const m = String(raw || '').trim().match(/^(?:https:\/\/)?([a-z0-9][a-z0-9.-]*(?::\d{2,5})?)\/?\s*#?\s*([a-z0-9]{4}-?[a-z0-9]{4}-?[a-z0-9]{4})$/i);
  if (!m) return null;
  const host = m[1].toLowerCase(), code = m[2].toUpperCase().replace(/-/g, '');
  return { mac: 'https://' + (/:\d+$/.test(host) ? host : host + ':8787'), code: code.replace(/(.{4})(?=.)/g, '$1-') };
}
const macName = () => { try { return new URL(cfg.mac).hostname.replace(/\.local$/, ''); } catch { return 'your Mac'; } };
class Away extends Error {}
async function mac(path, opt = {}, ms = 12000) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(cfg.mac + path, Object.assign({ cache: 'no-store' }, opt, { headers: Object.assign({ Authorization: 'Bearer ' + cfg.code }, opt.headers), signal: ctl.signal }));
    if (r.status === 401) throw new Error('Your Mac did not accept the sync link. Paste it again in Settings.');
    if (r.status === 429) throw new Error('Too many wrong codes. Your Mac lets this device try again in 10 minutes.');
    return r;
  } catch (e) { throw e instanceof TypeError || e.name === 'AbortError' ? new Away() : e; }
  finally { clearTimeout(t); }
}
const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + '.' + s.length.toString(36); };

let sync$ = { state: 'local', at: store.get('ws-last', 0), msg: '' }, syncing = false, again = false, syncTimer;
const SYNC_TEXT = () => ({ local: 'Saved on this device', syncing: 'Syncing…', ok: 'Synced ' + ago(sync$.at), error: 'Sync problem', offline: 'Saved here, Mac not in reach' });
function setSync(state, msg = '') {
  sync$ = { state, at: state === 'ok' ? now() : sync$.at, msg };
  if (state === 'ok') store.set('ws-last', sync$.at);
  const text = SYNC_TEXT()[state];
  for (const el of [$('#sync-side'), $('#sync-top')]) { el.className = 'sync ' + state; el.textContent = text; el.title = msg || text; }
  const st = stSync(); for (const e of $$('.js-sst')) e.textContent = st.line; for (const e of $$('.js-sdot')) e.className = 'sdot js-sdot ' + st.tone;
  const n = $('#set-msg'); if (n) { n.textContent = state === 'error' || state === 'offline' ? msg : ''; n.hidden = !n.textContent; n.className = 'small ' + (state === 'error' ? 'late' : 'muted'); }
}
for (const el of [$('#sync-side'), $('#sync-top')]) el.addEventListener('click', () => { if (!cfg.mac) location.hash = '#settings'; else { store.set('ws-sent', ''); sync(); } });
function scheduleSync(ms = 2500) { clearTimeout(syncTimer); syncTimer = setTimeout(sync, ms); }
/* one round: send what this device has, the Mac keeps the newer copy of every item and sends back the whole set.
   When nothing changed here, it only asks whether the Mac has anything new. */
async function sync() {
  clearTimeout(syncTimer);
  if (!cfg.mac || !cfg.code) return setSync('local');
  if (syncing) { again = true; return; }
  syncing = true; setSync('syncing');
  try {
    if (cfg.token) await lastGithubRead();
    if (store.get('ws-fresh', 0)) {
      const g = await mac('/api/data', {}, 30000);
      if (!g.ok) throw new Error(`Your Mac answered with an error (${g.status}).`);
      const remote = fromFile(JSON.parse(await g.text())), out = emptyData();
      for (const c of COLLS) out[c] = Object.assign({}, D[c], remote[c]);
      out.extra = Object.assign({}, D.extra, remote.extra);
      D = out; saveData(); store.set('ws-fresh', 0); render();
    }
    const mine = stable(D);
    const r = fnv(mine) === store.get('ws-sent', '') && cfg.rev
      ? await mac('/api/data', { headers: { 'If-None-Match': '"' + cfg.rev + '"' } })
      : await mac('/api/data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: mine }, 30000);
    if (r.status !== 304) {
      if (!r.ok) throw new Error(`Your Mac answered with an error (${r.status}).`);
      const remote = fromFile(JSON.parse(await r.text())), rs = stable(remote), merged = merge(D, remote);
      if (stable(merged) !== stable(D)) { D = merged; saveData(); render(); }
      if (migrateIdeas()) { again = true; render(); }
      store.set('ws-sent', fnv(rs)); cfg.rev = (r.headers.get('ETag') || '').replace(/"/g, ''); saveCfg();
      if (stable(D) !== rs) again = true;
    }
    setSync('ok');
    flushAudio(); sweepAudio();
  } catch (e) {
    if (e instanceof Away) setSync('offline', `Can't reach ${macName()} right now. Everything stays saved on this device and syncs when both are on the same Wi-Fi. If they are, open the sync link in Safari or Chrome here: a warning there means this device doesn't trust the certificate yet.`);
    else setSync('error', e.message === 'Unexpected end of JSON input' ? 'Your Mac sent back something unreadable. It will retry.' : e.message);
  } finally {
    syncing = false;
    if (again) { again = false; scheduleSync(500); }
  }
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
window.addEventListener('online', () => sync());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); else if (syncTimer) sync(); });
setInterval(() => { if (document.visibilityState === 'visible') sync(); }, 30000);

/* ---------- voice ideas: record, keep on this device, copy to the Mac ---------- */
const AUDIO_MAX = 300;
const REC_TYPES = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
const audioExt = t => /webm/.test(t) ? 'webm' : /ogg/.test(t) ? 'ogg' : 'm4a';
let adb$;
const adb = () => adb$ || (adb$ = new Promise((res, rej) => { const r = indexedDB.open('ws-audio', 1); r.onupgradeneeded = () => r.result.createObjectStore('a'); r.onsuccess = () => res(r.result); r.onerror = () => { adb$ = null; rej(r.error); }; }));
async function aStore(mode, fn) { const db = await adb(); return new Promise((res, rej) => { const tx = db.transaction('a', mode), q = fn(tx.objectStore('a')); tx.oncomplete = () => res(q && q.result); tx.onerror = tx.onabort = () => rej(tx.error); }); }
const aGet = id => aStore('readonly', s => s.get(id)).catch(() => null);
const aPut = (id, blob) => aStore('readwrite', s => s.put(blob, id));
const aDrop = id => aStore('readwrite', s => s.delete(id)).catch(() => {});
const audioPath = it => '/api/' + it.audio;

/* recording */
let rec = null, recSheet = false;
async function recStart() {
  if (rec) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('This browser can\'t record audio');
  rec = { starting: true };
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch (e) { rec = null; recSheet = false; renderRec(); return toast(e && e.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it for this site in your browser settings' : 'Could not start the microphone'); }
  const type = REC_TYPES.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
  let mr; try { mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined); } catch { mr = new MediaRecorder(stream); }
  rec = { mr, stream, chunks: [], t0: now(), lv: [], peak: 0 };
  try {
    const AC = window.AudioContext || window.webkitAudioContext, ac = new AC(), an = ac.createAnalyser();
    an.fftSize = 512; ac.createMediaStreamSource(stream).connect(an);
    rec.ac = ac; rec.an = an; rec.buf = new Uint8Array(an.fftSize);
  } catch {}
  mr.ondataavailable = e => { if (e.data && e.data.size) rec && rec.chunks.push(e.data); };
  mr.start(1000);
  rec.tick = setInterval(recTick, 100);
  renderRec();
}
function recTick() {
  if (!rec || !rec.mr) return;
  if (rec.an) { rec.an.getByteTimeDomainData(rec.buf); let m = 0; for (const x of rec.buf) m = Math.max(m, Math.abs(x - 128)); rec.lv.push(Math.min(1, m / 90)); }
  const s = (now() - rec.t0) / 1000;
  if (s >= AUDIO_MAX) { recStop(true); toast('Saved. Voice ideas stop at 5 minutes'); return; }
  paintRec();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && rec && rec.mr) recStop(); });
function recEnd() { clearInterval(rec.tick); try { rec.stream.getTracks().forEach(t => t.stop()); } catch {} try { rec.ac && rec.ac.close(); } catch {} }
function recCancel() { if (!rec || !rec.mr) return; const r = rec; recSheet = false; r.mr.onstop = null; try { r.mr.stop(); } catch {} recEnd(); rec = null; renderRec(); }
function recStop(silent) {
  if (!rec || !rec.mr) return;
  const r = rec;
  r.mr.onstop = async () => {
    recEnd(); rec = null;
    if (recSheet) { recSheet = false; closeSheet(); }
    const dur = Math.max(1, Math.round((now() - r.t0) / 1000)), type = (r.mr.mimeType || r.chunks[0]?.type || 'audio/mp4').split(';')[0];
    const blob = new Blob(r.chunks, { type });
    if (!blob.size) { renderRec(); return toast('Nothing was recorded'); }
    const id = uid(), path = `audio/${id}.${audioExt(type)}`;
    try { await aPut(id, blob); } catch { renderRec(); return toast('Could not save the recording on this device'); }
    put('ideas', { id, text: '', audio: path, atype: type, dur, wave: waveOf(r.lv), createdAt: now() }, { view: true });
    queueAudio(id);
    if (!silent) toast('Voice idea saved');
  };
  try { r.mr.requestData && r.mr.requestData(); } catch {}
  r.mr.stop();
}
/* the recorder's look lives in the view; these keep its timer and live waveform moving */
function renderRec() {
  renderView();
  const w = $('#sheet .idea-rec-w'); if (w) w.innerHTML = rec ? recLine() : ideaMic();
}
const ideaMic = () => `<div class="idea-rec"><button type="button" class="go" data-act="rec-from-sheet" aria-label="Record an idea">${icon('mic')}</button><span>Or say it out loud</span></div>`;
function paintRec() {
  if (!rec || !rec.mr) return;
  document.querySelectorAll('.rec').forEach(el => {
    const t = el.querySelector('.tm'); if (t) t.textContent = fmtClock((now() - rec.t0) / 1000);
    const w = el.querySelector('.wave'); if (!w) return;
    const n = w.childElementCount || 0, h = w.clientHeight || 26, lv = rec.lv.slice(-n);
    [...w.children].forEach((x, k) => { const v = lv[k - (n - lv.length)]; x.style.height = (v == null ? 3 : 3 + v * (h - 3)).toFixed(1) + 'px'; });
  });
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
const fmtClock = s => `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`;

/* upload queue: recordings wait on this device until the Mac has them */
const aq = () => store.get('ws-aq', []);
function queueAudio(id) { const q = aq(); if (!q.includes(id)) q.push(id); store.set('ws-aq', q); scheduleSync(800); flushAudio(); }
let flushing = false;
async function flushAudio() {
  if (flushing || !cfg.mac || !cfg.code) return;
  flushing = true;
  try {
    for (const id of aq()) {
      const it = D.ideas[id];
      const done = () => store.set('ws-aq', aq().filter(x => x !== id));
      if (!it || !it.audio) { done(); continue; }
      const blob = await aGet(id); if (!blob) { done(); continue; }
      const w = await mac(audioPath(it), { method: 'PUT', headers: { 'Content-Type': it.atype || blob.type || 'application/octet-stream' }, body: blob }, 120000);
      if (w.ok) { done(); continue; }
      break;
    }
  } catch {} finally { flushing = false; }
}

/* playback: this device's copy first, then the copy on the Mac */
const aUrls = {};
async function audioUrl(it) {
  if (aUrls[it.id]) return aUrls[it.id];
  let blob = await aGet(it.id);
  if (!blob) {
    if (!cfg.mac) throw new Error('Connect your Mac in Settings to play recordings from your other device');
    let r;
    try { r = await mac(audioPath(it), {}, 60000); } catch (e) { throw new Error(e instanceof Away ? 'This recording is on your Mac. It plays once you are on the same Wi-Fi' : e.message); }
    if (!r.ok) throw new Error(r.status === 404 ? 'That recording has not reached your Mac yet' : 'Could not load that recording');
    blob = new Blob([await r.arrayBuffer()], { type: it.atype || 'audio/mp4' });
    aPut(it.id, blob).catch(() => {});
  }
  return aUrls[it.id] = URL.createObjectURL(blob);
}
let player = null, playing = '';
async function togglePlay(id) {
  const it = D.ideas[id]; if (!it || !it.audio) return;
  if (playing === id && player) { if (player.paused) player.play(); else player.pause(); paintPlay(); return; }
  if (player) { player.pause(); player = null; }
  playing = id; paintPlay();
  try {
    const a = new Audio(await audioUrl(it));
    if (playing !== id) return;
    player = a; a.onended = () => { playing = ''; player = null; paintPlay(); }; a.ontimeupdate = paintPlay; a.onpause = paintPlay;
    a.onplay = paintPlay;
    await a.play(); paintPlay();
  } catch (e) { playing = ''; player = null; paintPlay(); toast(e.message || 'Could not play that recording'); }
}
/* once a deleted voice idea is a day old, remove its file from the Mac too */
async function sweepAudio() {
  if (!cfg.mac || !cfg.code) return;
  for (const it of Object.values(D.ideas)) {
    if (!it.deleted || !it.audio || it.audioGone || now() - (it.updatedAt || 0) < DAY) continue;
    try { const r = await mac(audioPath(it), { method: 'DELETE' }); if (!r.ok) continue; patch('ideas', it.id, { audioGone: true }); aDrop(it.id); } catch { return; }
  }
}


/* ---------- events: local ones live in data.json, Google ones are read live and cached on this device ---------- */
const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return 'UTC'; } })();
const hm2m = s => { const [h, m] = String(s || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const m2hm = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;

/* adding right on the calendar */
const slotAttrs = (d, h0, ph, pop) => ` data-slots${pop ? ' data-pop' : ''} data-d="${d}" data-h0="${h0}" data-ph="${ph}"`;
function openEventSheet(d, s, e) { if (!s) { s = d === today() ? nextHalfHour() : '09:00'; e = m2hm(Math.min(hm2m(s) + 60, 1439)); } addPreset = { title: '', date: d, endDate: d, allDay: false, start: s, end: e, repeat: '', place: '', notes: '' }; ui.addKind = 'event'; saveUi(); openSheet('add'); }
function calAddLine(d) {
  const n = dayDiff(d), name = n === 0 ? 'today' : n === 1 ? 'tomorrow' : WDAY[parseDay(d).getDay()];
  return `<button type="button" class="line-add cal-add" data-act="cal-add-open" data-d="${d}"><span aria-hidden="true">+</span><em>Add to ${name}</em></button>`;
}
const fmtHM = hm => { const m = hm2m(hm), h = Math.floor(m / 60) % 24, mm = m % 60; return `${h % 12 || 12}${mm ? ':' + pad(mm) : ''} ${h < 12 ? 'AM' : 'PM'}`; };
/* tap an empty time in a timeline: a dashed block appears there with a name box */
let ghost = null;
function openGhost(col, clientY) {
  closeGhost();
  const r = col.getBoundingClientRect(), ph = +col.dataset.ph, h0 = +col.dataset.h0;
  const m = Math.max(0, Math.min(1410, Math.floor((h0 * 60 + (clientY - r.top) / ph * 60) / 30) * 30));
  const g = { d: col.dataset.d, s: m2hm(m), e: m2hm(Math.min(m + 60, 1439)) };
  if (col.hasAttribute('data-pop') || col.clientWidth < 150) { openEventSheet(g.d, g.s, g.e); return; }
  const el = document.createElement('form');
  el.className = 'ghost'; el.dataset.form = 'ghost';
  el.style.top = ((m / 60 - h0) * ph).toFixed(1) + 'px'; el.style.height = Math.max(ph - 2, 30) + 'px';
  el.innerHTML = `<input type="text" name="t" placeholder="New event" aria-label="New event" autocomplete="off" enterkeyhint="done"><span class="t">${esc(fmtHM(g.s))} to ${esc(fmtHM(g.e))}</span><button type="button" class="txt" data-act="ghost-more">More</button>`;
  col.appendChild(el); g.el = el; ghost = g;
  el.querySelector('input').focus({ preventScroll: true });
  if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function closeGhost() { if (ghost) { ghost.el.remove(); ghost = null; } }
const submitForm = f => f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
document.addEventListener('click', e => {
  if (ghost && !e.target.closest('.ghost')) {
    if (ghost.el.querySelector('input').value.trim()) { e.preventDefault(); e.stopPropagation(); submitForm(ghost.el); return; }
    closeGhost();
    if (e.target.closest('[data-slots]')) { e.stopPropagation(); return; }
  }
  const col = e.target.closest('[data-slots]');
  if (!col || e.target.closest('.blk,.ghost,button,input,a,label')) return;
  openGhost(col, e.clientY);
}, true);

/* type under a day: "Coffee with Sam 3pm" or "Gym 6-7:30pm" makes an event, no time makes a to-do */
function parseQuick(raw) {
  const s = String(raw || '').trim();
  const re = /(^|\s)(at\s+|@\s*)?(\d{1,2})(?::([0-5]\d))?\s*(am|pm|a\.m\.|p\.m\.|a|p)?(?:\s*(?:-|–|to|until|till)\s*(\d{1,2})(?::([0-5]\d))?\s*(am|pm|a\.m\.|p\.m\.|a|p)?)?(?=$|[\s,.!?])/i;
  const m = s.match(re);
  if (!m) return { title: s };
  const [all, lead, at, h1, mi1, ap1, h2, mi2, ap2] = m;
  if (!(ap1 || ap2 || mi1 || at)) return { title: s };
  const ap = x => x ? x[0].toLowerCase() : '';
  const to24 = (h, a, fallback) => { h = +h; if (h > 23) return -1; if (a === 'p') return h % 12 + 12; if (a === 'a') return h % 12; if (h >= 13 || h === 0) return h; return fallback(h); };
  let sa = ap(ap1), ea = ap(ap2);
  let eh = h2 != null ? to24(h2, ea, h => h < 8 ? h + 12 : h) : -1;
  let sh = to24(h1, sa || (ea && !mi1 && h2 != null ? ea : ''), h => h < 8 ? h + 12 : h);
  if (h2 != null && !sa && ea && sh > eh && eh >= 0) sh = to24(h1, ea === 'p' ? 'a' : 'p', h => h);
  if (sh < 0) return { title: s };
  const start = sh * 60 + (+mi1 || 0);
  let end = h2 != null && eh >= 0 ? eh * 60 + (+mi2 || 0) : Math.min(start + 60, 1439);
  end = Math.min(end, 1439); if (end <= start) end = Math.min(start + 60, 1439);
  const title = (s.slice(0, m.index) + lead + s.slice(m.index + all.length)).replace(/\s+(at|@|from)\s*$/i, '').replace(/\s{2,}/g, ' ').replace(/^[\s,.-]+|[\s,.-]+$/g, '');
  return { title: title || s, start: m2hm(start), end: m2hm(end) };
}
const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return ymd(d); };
const atMs = (s, hm) => { const d = parseDay(s), m = hm2m(hm); d.setHours(Math.floor(m / 60), m % 60, 0, 0); return d.getTime(); };
const dayMs = s => parseDay(s).getTime();
const fmtT = ms => { const d = new Date(ms), h = d.getHours(), m = d.getMinutes(); return `${h % 12 || 12}${m ? ':' + pad(m) : ''} ${h < 12 ? 'AM' : 'PM'}`; };
const fmtT2 = (a, b) => { const x = fmtT(a), y = fmtT(b); return x.slice(-2) === y.slice(-2) ? `${x.slice(0, -3)} to ${y}` : `${x} to ${y}`; };
const fmtDur = mins => { mins = Math.max(1, Math.round(mins)); if (mins < 60) return `${mins} min`; const h = Math.floor(mins / 60), m = mins % 60; return m ? `${h} h ${m} min` : `${h} h`; };
const WDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDay = s => { const d = parseDay(s); return `${WDAY[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`; };
const isoLocal = ms => { const d = new Date(ms), o = -d.getTimezoneOffset(), sg = o >= 0 ? '+' : '-', a = Math.abs(o); return `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:00${sg}${pad(Math.floor(a / 60))}:${pad(a % 60)}`; };
const DEF_COLOR = '#3d9ccf';
const okColor = c => /^#[0-9a-f]{3,8}$/i.test(String(c || '')) ? c : DEF_COLOR;
const REPEATS = [['', 'Does not repeat'], ['daily', 'Every day'], ['weekly', 'Every week'], ['monthly', 'Every month']];

/* local events: { id, title, date, endDate, allDay, start, end, repeat, place, notes, toGoogle, skip: days a repeating event leaves out } */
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
        const k = ymd(d); if (k > to) break; starts.push(k);
      }
    }
    for (const d of starts) {
      if (d > to || addDays(d, len) < from || (e.skip || []).includes(d)) continue;
      let s, en;
      if (e.allDay) { s = dayMs(d); en = dayMs(addDays(d, len + 1)); }
      else { s = atMs(d, e.start || '09:00'); en = atMs(d, e.end || e.start || '10:00'); if (en <= s) en = s + 3600e3; }
      out.push({ key: 'l|' + e.id + '|' + d, src: 'l', id: e.id, day: d, title: e.title || 'Untitled', allDay: !!e.allDay, s, e: en, d0: d, d1: e.allDay ? addDays(d, len) : ymd(new Date(en - 1)), color: DEF_COLOR, place: e.place || '', notes: e.notes || '', rep: e.repeat || '', pending: !!e.toGoogle });
    }
  }
  return out;
}

/* Google Calendar, both ways. Everything lives on this device only.
   With the Client secret saved, connecting once gives a long-lived refresh token, and a new hour-long
   access token is fetched quietly whenever one runs out, so the calendar keeps syncing with no tap.
   Without the secret it falls back to the hour-long token and the "Tap to update" bar. */
const GSCOPE = 'https://www.googleapis.com/auth/calendar';
const GTOKEN = 'https://oauth2.googleapis.com/token';
const G = { tok: store.get('ws-gtok', null), rt: store.get('ws-grt', ''), cache: store.get('ws-gcal', { cals: [], events: [], from: '', to: '', at: 0 }), colors: store.get('ws-gcolors', null), loading: false, err: '' };
const gOn = () => !!cfg.gClient && !!store.get('ws-gon', false);
const gValid = () => !!(G.tok && G.tok.exp > now() + 60e3);
const gNeedsTap = () => gOn() && !gValid() && !G.rt;
const gAuto = () => !!(cfg.gSecret && G.rt);
function gSetTok(r) { G.tok = { t: r.access_token, exp: now() + (Number(r.expires_in) || 3600) * 1000 }; store.set('ws-gtok', G.tok); }
async function gPost(body) {
  const r = await fetch(GTOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(Object.assign({ client_id: cfg.gClient, client_secret: cfg.gSecret || '' }, body)) });
  let j = {}; try { j = await r.json(); } catch {}
  if (!r.ok) throw Object.assign(new Error(j.error_description || j.error || 'Google error ' + r.status), { code: j.error || '', status: r.status });
  return j;
}
/* a fresh access token from the refresh token, one request at a time; false when it can't get one now */
let gEnsuring = null;
function gEnsure() {
  if (gValid()) return Promise.resolve(true);
  if (!gOn() || !gAuto() || !navigator.onLine) return Promise.resolve(false);
  if (!gEnsuring) gEnsuring = gPost({ grant_type: 'refresh_token', refresh_token: G.rt })
    .then(j => { gSetTok(j); if (j.refresh_token) { G.rt = j.refresh_token; store.set('ws-grt', G.rt); } G.err = ''; return true; })
    .catch(e => {
      if (e.code === 'invalid_grant') { G.rt = ''; store.set('ws-grt', ''); G.err = ''; renderIfIdle(); }
      else if (e.code === 'invalid_client' || e.code === 'unauthorized_client') { G.err = 'Check the Client secret in Settings'; renderIfIdle(); }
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
  if (!cfg.gClient) { toast('Add your Google Client ID in Settings first'); go('#settings'); return; }
  if (!window.google?.accounts?.oauth2) { loadGis().then(() => toast('Ready. Tap once more to connect Google')).catch(e => toast(e.message)); return; }
  if (cfg.gSecret) return gAuthCode();
  const tc = google.accounts.oauth2.initTokenClient({
    client_id: cfg.gClient, scope: GSCOPE,
    callback: r => {
      if (r.error) { G.err = r.error_description || r.error; renderIfIdle(); return toast('Google: ' + G.err); }
      gSetTok(r); gConnected('Google Calendar connected');
    },
    error_callback: e => toast(e && e.type === 'popup_closed' ? 'Google sign-in was closed' : 'Google sign-in did not finish')
  });
  tc.requestAccessToken({ prompt: first ? 'consent' : '' });
}
function gConnected(msg) {
  const wasOn = store.get('ws-gon', false); store.set('ws-gon', true); G.err = '';
  if (!wasOn) { for (const e of live('events')) if (!e.toGoogle) { e.toGoogle = 'primary'; e.updatedAt = now(); } saveData(); scheduleSync(); }
  toast(msg); if (sheet) renderSheet(); gRefresh(true);
}
/* the code flow always asks for offline access, so Google hands back a refresh token every time */
function gAuthCode() {
  const cc = google.accounts.oauth2.initCodeClient({
    client_id: cfg.gClient, scope: GSCOPE, ux_mode: 'popup',
    callback: async r => {
      if (r.error) { G.err = r.error_description || r.error; renderIfIdle(); return toast('Google: ' + G.err); }
      let j;
      try { j = await gPost({ grant_type: 'authorization_code', code: r.code, redirect_uri: 'postmessage' }); }
      catch (e) {
        if (e.code !== 'redirect_uri_mismatch') { G.err = e.code === 'invalid_client' ? 'Check the Client secret in Settings' : e.message; renderIfIdle(); return toast('Google: ' + G.err); }
        try { j = await gPost({ grant_type: 'authorization_code', code: r.code, redirect_uri: location.origin }); }
        catch (e2) { G.err = e2.message; renderIfIdle(); return toast('Google: ' + G.err); }
      }
      gSetTok(j);
      if (j.refresh_token) { G.rt = j.refresh_token; store.set('ws-grt', G.rt); }
      gConnected(G.rt ? 'Google Calendar connected. It syncs on its own now' : 'Google Calendar connected');
    },
    error_callback: e => toast(e && e.type === 'popup_closed' ? 'Google sign-in was closed' : 'Google sign-in did not finish')
  });
  cc.requestCode();
}
function gDisconnect() {
  /* no revoke: that would cut every other device off too */
  G.tok = null; G.rt = ''; store.set('ws-grt', ''); G.cache = { cals: [], events: [], from: '', to: '', at: 0 }; store.set('ws-gtok', null); store.set('ws-gcal', G.cache); store.set('ws-gon', false);
  render(true); toast('Google Calendar disconnected on this device');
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
function gNorm(e, c) {
  const allDay = !!e.start?.date; let s, en, d0, d1;
  if (allDay) { d0 = e.start.date; d1 = addDays(e.end?.date || addDays(d0, 1), -1); if (d1 < d0) d1 = d0; s = dayMs(d0); en = dayMs(addDays(d1, 1)); }
  else { s = Date.parse(e.start.dateTime); en = Date.parse(e.end?.dateTime || e.start.dateTime); if (!(en > s)) en = s + 1; d0 = ymd(new Date(s)); d1 = ymd(new Date(en - 1)); }
  const color = (e.colorId && G.colors?.[e.colorId]?.background) || c.color;
  return { key: 'g|' + c.id + '|' + e.id, src: 'g', cal: c.id, gid: e.id, title: e.summary || '(No title)', allDay, s, e: en, d0, d1, color: okColor(color), place: e.location || '', notes: e.description || '', ro: !c.write || e.eventType === 'fromGmail', gm: e.eventType === 'fromGmail', rec: !!e.recurringEventId };
}
function gRange() {
  const a = calAnchor(), f = parseDay(a); f.setDate(1); f.setMonth(f.getMonth() - 1);
  const t = parseDay(a); t.setMonth(t.getMonth() + 3, 0);
  let from = ymd(f), to = ymd(t); const td = today();
  if (addDays(td, -7) < from) from = addDays(td, -7); if (addDays(td, 21) > to) to = addDays(td, 21);
  return [from, to];
}
const gid = localId => 'da' + [...String(localId)].map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');
function gBody(f, patching) {
  const b = { summary: f.title, location: f.place || '', description: f.notes || '' };
  if (f.allDay) { b.start = { date: f.date }; b.end = { date: addDays(f.endDate && f.endDate >= f.date ? f.endDate : f.date, 1) }; if (patching) { b.start.dateTime = null; b.end.dateTime = null; } }
  else { const s = atMs(f.date, f.start), e = evEnd(f); b.start = { dateTime: isoLocal(s), timeZone: TZ }; b.end = { dateTime: isoLocal(e), timeZone: TZ }; if (patching) { b.start.date = null; b.end.date = null; } }
  if (f.repeat && !patching) {
    b.recurrence = ['RRULE:FREQ=' + { daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY' }[f.repeat]];
    if (f.skip && f.skip.length) b.recurrence.push(f.allDay ? 'EXDATE;VALUE=DATE:' + f.skip.map(d => d.replace(/-/g, '')).join(',') : `EXDATE;TZID=${TZ}:` + f.skip.map(d => d.replace(/-/g, '') + 'T' + f.start.replace(':', '') + '00').join(','));
  }
  return b;
}
const evEnd = f => { const s = atMs(f.date, f.start || '09:00'); let e = atMs(f.date, f.end || f.start || '10:00'); if (e <= s) e = s + 3600e3; return e; };
async function gPushPending() {
  for (const e of live('events').filter(x => x.toGoogle)) {
    const cal = gCal(e.toGoogle)?.write || e.toGoogle === 'primary' ? e.toGoogle : 'primary';
    try {
      const made = await gapi(`/calendars/${encodeURIComponent(cal)}/events`, { method: 'POST', body: JSON.stringify(Object.assign(gBody(e), { id: gid(e.id) })) });
      /* it stays on screen while the fresh list loads */
      const c = cal === 'primary' ? G.cache.cals.find(x => x.primary) : gCal(cal);
      if (c && made && made.start && !e.repeat) G.cache.events = G.cache.events.concat(gNorm(made, c));
    } catch (err) { if (err.status !== 409) throw err; }
    patch('events', e.id, { deleted: true, toGoogle: '' });
  }
}
let gTimer;
async function gRefresh(force) {
  if (!gOn() || G.loading) return;
  const [from, to] = gRange();
  if (!force && G.cache.from && G.cache.from <= from && G.cache.to >= to && now() - G.cache.at < 5 * 60e3) return;
  G.loading = true;
  try {
    if (!gValid() && !(await gEnsure())) return;
    if (!G.colors) { try { G.colors = (await gapi('/colors')).event || {}; store.set('ws-gcolors', G.colors); } catch { G.colors = {}; } }
    const cl = (await gapi('/users/me/calendarList?maxResults=250')).items || [];
    const cals = cl.map(c => ({ id: c.id, name: c.summaryOverride || c.summary || c.id, color: okColor(c.backgroundColor), primary: !!c.primary, write: c.accessRole === 'owner' || c.accessRole === 'writer', selected: c.selected !== false }));
    G.cache.cals = cals;
    await gPushPending();
    const tmin = encodeURIComponent(new Date(dayMs(from)).toISOString()), tmax = encodeURIComponent(new Date(dayMs(addDays(to, 1))).toISOString());
    const evs = [];
    await Promise.all(cals.filter(c => c.selected).map(async c => {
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
    }));
    G.cache = { cals, events: evs, from, to, at: now() }; store.set('ws-gcal', G.cache); G.err = '';
  } catch (e) { G.err = e.expired ? '' : e.message; }
  finally { G.loading = false; renderIfIdle(); }
}
function renderIfIdle() { if (!sheet) render(); }

/* every event, local and Google, that touches [from, to] */
function occs(from, to) {
  const hide = ui.gHide || {};
  const g = gOn() ? G.cache.events.filter(o => !hide[o.cal] && o.d1 >= from && o.d0 <= to) : [];
  return localOccs(from, to).concat(g).sort((a, b) => (b.allDay ? 1 : 0) - (a.allDay ? 1 : 0) || a.s - b.s || (b.e - b.s) - (a.e - a.s));
}
const occsOn = d => occs(d, d);
const findOcc = key => { const [src, a, b] = key.split('|'); return src === 'l' ? localOccs(b, b).find(o => o.key === key) : G.cache.events.find(o => o.key === key); };
const tasksDue = d => openSteps().filter(s => s.due === d).sort((a, b) => (a.time ? hm2m(a.time) : 9999) - (b.time ? hm2m(b.time) : 9999));
const evStyle = o => `--ec:${esc(o.color)}`;

/* side-by-side layout for overlapping timed blocks */
function layoutBlocks(items) {
  items.sort((a, b) => a.s - b.s || b.e - a.e);
  let cluster = [], cols = [], end = 0;
  const flush = () => { for (const it of cluster) it.n = cols.length; cluster = []; cols = []; };
  for (const it of items) {
    if (it.s >= end && cluster.length) flush();
    let c = cols.findIndex(x => x <= it.s); if (c < 0) { c = cols.length; cols.push(0); }
    cols[c] = it.e; it.c = c; cluster.push(it); end = Math.max(end, it.e);
  }
  flush(); return items;
}

/* ---------- icons ---------- */
const IC = {
  gym: '<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  play: '<path d="M7 4l13 8-13 8z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M7 4h3.5v16H7zM13.5 4H17v16h-3.5z" fill="currentColor" stroke="none"/>',
  flow: '<circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/><path d="M7.2 12h2.6M14.2 12h2.6"/>',
  up: '<path d="M12 19V6M6 11l6-6 6 6"/>',
  right: '<path d="M5 12h13M13 6l6 6-6 6"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  projects: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  ideas: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>',
  listplus: '<path d="M4 6h11M4 12h11M4 18h7M18 15v6M15 18h6"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  gh: '<path d="M9 19c-4 1.3-4-2-6-2.5m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1-.3-3.4 1.3a11.6 11.6 0 0 0-6 0C6.8 2.3 5.8 2.6 5.8 2.6a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4.4 9c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2v3.5"/>',
  folder: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'
};
const icon = (k, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
const VIEWS = [['home', 'Today'], ['projects', 'Lists'], ['calendar', 'Calendar'], ['gym', 'Gym']];
const ALIAS = { upcoming: 'calendar', board: 'projects' };

/* ---------- routing ---------- */
const route = () => {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h === 'p/' + INBOX || h === 'ideas') return { v: 'projects', seg: 'idea', raw: h };
  if (h === 'p/' + LIFE || h === 'todos') return { v: 'projects', seg: 'todo', raw: h };
  if (h.startsWith('p/')) return { v: 'project', id: h.slice(2) };
  { const m = h.match(/^gym\/([wrfx])\/(.+)$/); if (m) return { v: 'gym', sub: m[1], id: m[2], raw: h }; }
  if (h === 'gym/data' || h === 'gym/plan' || h === 'gym/book') return { v: 'gym', sub: h.slice(4), raw: h };
  const v = ALIAS[h] || h;
  return { v: VIEWS.some(x => x[0] === v) || v === 'settings' ? v : 'home', raw: h };
};
const view = $('#view');
let pendingRender = false;
function render(force) {
  if (LOOK) return LOOK.changed();
  renderSide();
  const a = document.activeElement;
  if (!force && a && view.contains(a) && a.matches('input:not([type=checkbox]),textarea,select')) { pendingRender = true; return; }
  renderView();
}
view.addEventListener('focusout', e => { if (pendingRender && !view.contains(e.relatedTarget)) { pendingRender = false; setTimeout(renderView, 0); } });

const inList = s => s.project === INBOX || s.project === LIFE || !!get('projects', s.project);
const openSteps = () => live('steps').filter(s => !s.done && inList(s));
const projName = pid => pid === INBOX ? 'Ideas' : pid === LIFE ? 'To-dos' : (get('projects', pid)?.name || 'Untitled');
function renderSide() {
  if (LOOK) return LOOK.changed();
  const r = route(), q = $('#q').value.trim().toLowerCase();
  const late = openSteps().filter(s => s.due && s.due < today()).length;
  $('#nav').innerHTML = VIEWS.map(([k, l]) => `<a class="navi${r.v === k ? ' on' : ''}" href="#${k}">${l}${k === 'calendar' && late ? `<span class="n late">${late} late</span>` : k === 'gym' && liveWorkout() ? '<span class="n">Now</span>' : ''}</a>`).join('');
  $('.side-foot a[data-v=settings]').classList.toggle('on', r.v === 'settings');
  let ps = live('projects');
  if (q) ps = ps.filter(p => [p.name, p.area].join(' ').toLowerCase().includes(q));
  const inboxN = looseOpen();
  $('#folders').innerHTML = (q ? '' : `<div class="grp"><a class="folder${r.v === 'projects' && lseg() === 'idea' ? ' on' : ''}" href="#ideas"><span class="name">Ideas</span><span class="muted small">${inboxN || ''}</span></a><a class="folder${r.v === 'projects' && lseg() === 'todo' ? ' on' : ''}" href="#todos"><span class="name">To-dos</span><span class="muted small">${projSteps(LIFE).filter(s => !s.done).length || ''}</span></a></div>`) + (() => {
    const list = ps.slice().sort(byOrder);
    if (!list.length) return q ? '' : '';
    const col = !q && ui.collapsed.proj;
    return `<div class="grp"><button class="grp-h" data-act="toggle-grp" data-k="proj" aria-expanded="${!col}">Projects<span>${list.length}</span></button>${col ? '' : list.map(p => `<a class="folder${r.v === 'project' && r.id === p.id ? ' on' : ''}" href="#p/${p.id}"><span class="name">${esc(p.name || 'Untitled')}</span>${ring(p.id, true)}</a>`).join('')}</div>`;
  })() || (q ? '<div class="sync">No matches</div>' : '');
  const on = k => r.v === k || (k === 'projects' && r.v === 'project');
  const lw = liveWorkout(), tab = k => `<a href="#${k}" class="${on(k) ? 'on' : ''}" aria-label="${VIEWS.find(x => x[0] === k)[1]}">${icon(k)}<span>${VIEWS.find(x => x[0] === k)[1]}</span>${k === 'calendar' && late ? '<i class="dot"></i>' : k === 'gym' && lw ? '<i class="dot live"></i>' : ''}</a>`, plus = `<button type="button" class="add" data-act="quick-add" aria-label="Add">${icon('plus')}</button>`;
  $('#tabs').innerHTML = tab('home') + tab('projects') + plus + tab('calendar') + tab('gym');
}

function renderView() {
  if (LOOK) return LOOK.changed();
  if (dr && dr.on) { dr.redraw = true; return; }
  pendingRender = false;
  const r = route();
  if (r.raw === 'board' && ui.pview !== 'board') { ui.pview = 'board'; saveUi(); }
  if (r.seg && ui.lseg !== r.seg) { ui.lseg = r.seg; ui.sortId = null; }
  const fn = { home: vHome, projects: vLists, calendar: vCalendar, ideas: vIdeas, gym: vGym, settings: vSettings, project: vProject }[r.v];
  const title = r.v === 'project' ? (r.id === INBOX ? 'Inbox' : get('projects', r.id)?.name || 'Project') : (VIEWS.find(x => x[0] === r.v)?.[1] || 'Settings');
  $('#top-title').textContent = title;
  document.title = title + ' · Dashboard';
  view.innerHTML = fn(r);
  { const vk = r.v + '|' + (r.v === 'projects' ? lseg() : r.id || r.sub || ''); if (vk !== lastViewKey) { lastViewKey = vk; decodeIn(view); revealIn(view); } }
  wireStart();
  closeMenu(); enhanceSelects(view);
  if (r.v === 'gym' && !r.sub) wireCarousel();
  if (sheet && String(sheet.kind).startsWith('set-')) renderSheet();
  $$('textarea.ta', view).forEach(grow);
  const cv = r.v === 'calendar' ? 'month' : '';
  if (cv === 'week' || cv === 'day') {
    const key = cv + '|' + calAnchor();
    if (key !== lastCalScroll) { lastCalScroll = key; $('#main').scrollTop = 0; scrollTo(0, 0); }
  } else lastCalScroll = '';
}
var lastCalScroll = '', lastViewKey = '';
/* rows fade up a little as they scroll into view */
const revealObs = 'IntersectionObserver' in window ? new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('rv-in'); revealObs.unobserve(e.target); } }, { rootMargin: '0px 0px -4% 0px' }) : null;
function revealIn(root) { if (!revealObs || stillMotion.matches) return; for (const el of root.querySelectorAll('.tasks > li, .lbl2, .slot, .wait, .agenda > *')) { el.classList.add('rv'); revealObs.observe(el); } }

/* ---------- small pieces ---------- */
const opts = (list, sel, empty) => (empty !== undefined ? `<option value="">${esc(empty)}</option>` : '') + list.map(o => { const [v, l, c] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${v === sel ? ' selected' : ''}${c ? ` data-c="${esc(c)}"` : ''}>${esc(l)}</option>`; }).join('');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const dueLabel = (s, time) => { const n = dayDiff(s), t = time ? fmtT(atMs(s, time)) : ''; return n === 0 ? (t || 'Today') : n === 1 ? 'Tomorrow' + (t ? ' ' + t : '') : n > 1 && n < 7 ? WDAY[parseDay(s).getDay()].slice(0, 3) + (t ? ' ' + t : '') : fmtDay(s); };
const isLate = s => !s.done && s.due && s.due < today();
function ring(pid, bare) {
  const { done, total } = progress(pid); if (!total) return '';
  const c = 2 * Math.PI * 7.5, f = (done / total) * c;
  const svg = `<svg class="ring" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/>${done ? `<circle class="f" cx="10" cy="10" r="7.5" stroke-dasharray="${f.toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 10 10)"/>` : ''}</svg>`;
  return bare ? svg : `<span class="pm" title="${done} of ${total} done">${done} of ${total}${svg}</span>`;
}
function projLine(p) {
  const open = projSteps(p.id).filter(s => !s.done);
  const late = open.filter(isLate).sort((a, b) => a.due.localeCompare(b.due))[0];
  if (late) { const n = -dayDiff(late.due); return { t: `${late.text}, ${plural(n, 'day')} late`, late: true }; }
  const nx = open[0];
  if (nx) return { t: nx.text + (nx.due && dayDiff(nx.due) <= 1 ? `, due ${dueLabel(nx.due).toLowerCase()}` : ''), late: false };
  return { t: projSteps(p.id).length ? 'All tasks done' : 'No tasks yet', late: false, muted: true };
}
function prow(p) {
  const l = projLine(p);
  return `<a class="prow" href="#p/${p.id}"><div class="pn"><span class="nm">${esc(p.name || 'Untitled')}</span>${ring(p.id)}</div><div class="ps${l.late ? ' late' : ''}${l.muted ? ' muted' : ''}">${esc(l.t)}</div></a>`;
}
function taskRow(s, showProject, o = {}) {
  const p = showProject && s.project !== INBOX && s.project !== LIFE ? get('projects', s.project) : null;
  const sub = [];
  if (p) sub.push(`<i style="background:${pTone(p)}"></i>${esc(p.name || 'Untitled')}`);
  if (s.notes) sub.push('Notes');
  if (safeUrl(s.link)) sub.push('Link');
  const tm = s.due ? (isLate(s) ? lateTxt(s) : dueLabel(s.due, s.time)) : '';
  return `<li class="task${s.done ? ' done' : ''}${o.cur ? ' cur' : ''}" data-id="${s.id}"${showProject || s.done ? '' : ` data-rid="${s.id}"`} data-sdel="step|${s.id}" data-pin="steps|${s.id}"${p ? ` style="--c:${pTone(p)}"` : ''}><input type="checkbox" class="ck" data-act="step-done" data-id="${s.id}"${s.done ? ' checked' : ''} aria-label="Done"><button type="button" class="tt" data-act="open-task" data-id="${s.id}"><span>${esc(s.text || 'Untitled task')}${s.home ? '<i class="pinm" title="Pinned to Home"></i>' : ''}</span>${sub.length ? `<small>${sub.join(' · ')}</small>` : ''}</button>${tm ? `<span class="due${isLate(s) ? ' late' : ''}">${esc(tm)}</span>` : ''}${showProject || s.done ? '' : GRIP}</li>`;
}
const linkIcon = u => /github\.com/.test(u) ? 'gh' : /drive\.google\.com|dropbox\.com|onedrive|sharepoint/.test(u) ? 'folder' : 'link';
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const syncLabel = () => !cfg.mac ? 'Not set up' : SYNC_TEXT()[sync$.state];

/* ---------- views ---------- */
const fmtS = ms => { const d = new Date(ms); return `${d.getHours() % 12 || 12}:${pad(d.getMinutes())}`; };
const lateTxt = s => `${-dayDiff(s.due)}d late`;
const greet = () => { const h = new Date().getHours(); return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
function vHome() {
  const t = today(), n = now(), evs = occsOn(t), dayEnd = dayMs(addDays(t, 1));
  const timed = evs.filter(o => !o.allDay && o.e > n && o.s < dayEnd).sort((a, b) => a.s - b.s);
  const allDay = evs.filter(o => o.allDay);
  const cur = timed.filter(o => o.s <= n).sort((a, b) => a.e - b.e)[0];
  const later = timed.filter(o => o.s > n);
  const pins = pinnedItems(), pinIds = new Set(pins.map(x => x[1].id));
  const open = openSteps().filter(s => s.project !== INBOX), late = open.filter(s => s.due && s.due < t).sort(byDue);
  const due = open.filter(s => s.due === t).sort(byDue);
  const doneToday = live('steps').filter(s => s.done && s.due === t && inList(s)).sort((a, b) => (a.doneAt || 0) - (b.doneAt || 0));
  const tmr = occsOn(addDays(t, 1)).filter(o => !o.allDay).sort((a, b) => a.s - b.s);
  const first = late[0] || due[0];
  /* the hero cell: what is on now, else what is next, else where to start */
  let k, title, line, cd = '', act = '';
  if (cur) { k = 'NOW'; title = cur.title; line = [fmtT2(cur.s, cur.e), cur.place].filter(Boolean).join(' · '); cd = `<span class="hx-cd" data-cd="${cur.e}" data-cdm="left"></span>`; act = `data-act="open-event" data-k="${esc(cur.key)}"`; }
  else if (later[0]) { const x = later[0]; k = 'NEXT'; title = x.title; line = [fmtT2(x.s, x.e), x.place].filter(Boolean).join(' · '); cd = `<span class="hx-cd" data-cd="${x.s}"></span>`; act = `data-act="open-event" data-k="${esc(x.key)}"`; }
  else if (first) { k = 'START WITH'; title = first.text || 'Untitled task'; line = [first.due ? (isLate(first) ? lateTxt(first) : dueLabel(first.due, first.time)) : '', first.project === LIFE ? 'To-do' : projName(first.project)].filter(Boolean).join(' · '); cd = `<span class="hx-cd" data-clock></span>`; act = `data-act="open-task" data-id="${first.id}"`; }
  else { k = 'TODAY'; title = 'Day is clear'; line = tmr[0] ? `Tomorrow · ${fmtT(tmr[0].s)} ${tmr[0].title}` : 'Nothing planned'; cd = `<span class="hx-cd" data-clock></span>`; }
  const after = (cur || later[0]) ? later.slice(cur ? 0 : 1, cur ? 3 : 4) : [];
  const d = new Date(), lateN = late.length;
  const sec = (ix, l, list, red) => list.length ? `<div class="lbl2${red ? ' red' : ''}"><i class="ix">${n2(ix)}</i>${l}<span>${n2(list.length)}</span></div><ul class="tasks">${list.join('')}</ul>` : '';
  let ix = 2;
  const pinH = sec(ix, 'PINNED', pins.map(([c, x]) => pinRow(c, x))); if (pinH) ix++;
  const lateH = sec(ix, 'LATE', late.filter(s => !pinIds.has(s.id)).map(s => taskRow(s, true)), true); if (lateH) ix++;
  const todayList = due.filter(s => !pinIds.has(s.id)).map(s => taskRow(s, true)).concat(doneToday.map(s => taskRow(s, true)));
  return `<div class="home cx">
  <div class="hx-top"><span>${WDAY[d.getDay()].slice(0, 3).toUpperCase()} · ${d.getDate()} ${MON[d.getMonth()].toUpperCase()}</span><button class="hx-set" data-act="go-settings" aria-label="Settings">${icon('settings')}</button></div>
  ${allDay.length ? `<div class="alld">${allDay.map(o => `<button data-act="open-event" data-k="${esc(o.key)}" style="${evStyle(o)}"><i></i>${esc(o.title)}</button>`).join('')}</div>` : ''}
  ${gBanner()}
  <div class="hx">${act ? `<button class="hx-l" ${act}>` : '<div class="hx-l">'}<span class="hx-k"><i></i>01 · ${k}</span><span class="hx-t">${esc(title)}</span>${cd}<span class="hx-w">${esc(line)}</span>${act ? '</button>' : '</div>'}<div class="hx-r brk"><canvas data-obj="ico" width="264" height="264"></canvas></div></div>
  ${after.length ? `<div class="hx-aft">${after.map(o => `<button data-act="open-event" data-k="${esc(o.key)}" style="${evStyle(o)}"><time>${fmtT(o.s)}</time><i></i><span>${esc(o.title)}</span></button>`).join('')}</div>` : ''}
  <div class="hx-stat"><div><span>OPEN</span><b>${n2(due.length + lateN)}</b></div><div><span>LATE</span><b class="${lateN ? 'red' : ''}">${n2(lateN)}</b></div><div><span>DONE TODAY</span><b>${n2(doneToday.length)}</b></div></div>
  ${pinH}${lateH}
  <div class="lbl2"><i class="ix">${n2(ix)}</i>TODAY<span>${n2(due.length)}</span></div>${todayList.length ? `<ul class="tasks">${todayList.join('')}</ul>` : '<p class="empty">Nothing due today.</p>'}
  </div>`;
}
const n2 = n => String(n).padStart(2, '0');
const byDue = (a, b) => (a.due || '9').localeCompare(b.due || '9') || (a.time ? hm2m(a.time) : 9999) - (b.time ? hm2m(b.time) : 9999) || (a.createdAt || 0) - (b.createdAt || 0);

/* ---------- pin anything to Home: `home` holds when it was pinned (0 = not pinned) ---------- */
function pinnedItems() {
  return [...live('projects').filter(p => p.home).map(p => ['projects', p]),
    ...live('steps').filter(s => s.home && !s.done && inList(s)).map(s => ['steps', s]),
    ...live('ideas').filter(i => i.home && !i.done).map(i => ['ideas', i])].sort((a, b) => a[1].home - b[1].home);
}
function pinToggle(c, id) {
  const x = D[c][id]; if (!x) return;
  const was = x.home || 0;
  patch(c, id, { home: was ? 0 : now() }, { view: true });
  toast(was ? 'Unpinned from Home' : 'Pinned to Home', () => patch(c, id, { home: was }, { view: true }));
}
function pinRow(c, x) {
  if (c === 'projects') { const nx = nextStep(x.id), pr = progress(x.id); return `<li class="task pinr" data-pin="projects|${x.id}"><i class="pchip" style="--c:${pTone(x)}" aria-hidden="true">${esc(pCode(x))}</i><a class="tt" href="#p/${x.id}"><span>${esc(x.name || 'Untitled')}</span><small>${nx ? 'Next · ' + esc(nx.text || 'Untitled task') : 'No open tasks'}</small></a>${pr.total ? `<span class="due">${pr.done}/${pr.total}</span>` : ''}</li>`; }
  if (c === 'ideas') return `<li class="task pinr" data-pin="ideas|${x.id}"><span class="tg">IDEA</span><i class="idot"></i><a class="tt" href="#ideas"><span>${esc(x.text || voiceName(x))}</span></a></li>`;
  const tag = x.project === INBOX ? 'IDEA' : x.project === LIFE ? 'TODO' : 'TASK', p = tag === 'TASK' ? get('projects', x.project) : null;
  const tm = x.due ? (isLate(x) ? lateTxt(x) : dueLabel(x.due, x.time)) : '';
  return `<li class="task pinr" data-id="${x.id}" data-pin="steps|${x.id}"><span class="tg">${tag}</span>${tag === 'IDEA' ? '<i class="idot"></i>' : `<input type="checkbox" class="ck" data-act="step-done" data-id="${x.id}" aria-label="Done">`}<button type="button" class="tt" data-act="open-task" data-id="${x.id}"><span>${esc(x.text || 'Untitled')}</span>${p ? `<small>${esc(p.name || 'Untitled')}</small>` : ''}</button>${tm ? `<span class="due${isLate(x) ? ' late' : ''}">${esc(tm)}</span>` : ''}</li>`;
}

/* ---------- lists: ideas (quick thoughts to sort later), to-dos (life), projects ---------- */
const LSEG = [['idea', 'Ideas'], ['todo', 'To-dos'], ['proj', 'Projects']];
const lseg = () => LSEG.some(x => x[0] === ui.lseg) ? ui.lseg : 'todo';
function vLists() {
  const k = lseg(), n = { idea: looseOpen(), todo: projSteps(LIFE).filter(s => !s.done).length, proj: live('projects').length };
  const late = projSteps(LIFE).filter(isLate).length;
  const h = `<div class="lhd"><h1>Lists</h1><span class="k">${n2(n.todo)} to-dos · ${late ? `<em>${n2(late)} late</em>` : '00 late'}</span><button class="ibtn" data-act="psearch" aria-label="Search">${icon('search')}</button></div>
  <nav class="lseg" aria-label="Lists">${LSEG.map(([v, l], i) => `<button class="${k === v ? 'on' : ''}" data-act="lseg" data-v="${v}"${k === v ? ' aria-current="page"' : ''}><i>${n2(i + 1)}</i><span>${l}</span><b>${n2(n[v])}</b></button>`).join('')}</nav>`;
  if (ui.psearch || (ui.pq || '').trim()) return h + projPage();
  return h + (k === 'idea' ? ideasPage() : k === 'todo' ? todoPage() : projPage());
}
/* the project stages, without the old Flow title (search sits in the Lists header) */
/* projects are one list: no stages. Search reuses the old Flow search results */
function projPage() {
  const q = (ui.pq || '').trim();
  if (q) return vFlow('doing').replace(/^<div class="ftop">[\s\S]*?<\/div>/, '');
  const srch = ui.psearch ? `<input type="search" class="search" placeholder="Search projects, tasks and ideas" value="" data-pq autocomplete="off">` : '';
  const all = live('projects').sort(byOrder);
  return srch + (all.length ? `<div data-sort="proj|all">${all.map(slot).join('')}</div>` : '<p class="empty">No projects yet.</p>') + `<button class="addl" data-act="new-project"><b>+</b>New project</button>`;
}
function todoPage() {
  const all = projSteps(LIFE), o = all.filter(s => !s.done), t = today(), wk = addDays(t, 7), show = ui.showDone[LIFE];
  const g = [['LATE', o.filter(isLate).sort(byDue), 1], ['TODAY', o.filter(s => s.due === t).sort(byDue)], ['THIS WEEK', o.filter(s => s.due > t && s.due < wk).sort(byDue)], ['LATER', o.filter(s => s.due >= wk).sort(byDue)], ['ANYTIME', o.filter(s => !s.due)]];
  const done = all.filter(s => s.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  return `<form class="line-add" data-form="todo"><span aria-hidden="true">+</span><input type="text" name="t" placeholder="Add a to-do…" autocomplete="off"></form>`
    + g.filter(x => x[1].length).map(([l, list, red]) => `<div class="lbl2${red ? ' red' : ''}">${l}<span>${n2(list.length)}</span></div><ul class="tasks"${l === 'ANYTIME' ? ` data-steps="${LIFE}" data-sort="step|${LIFE}"` : ''}>${list.map(s => taskRow(s)).join('')}</ul>`).join('')
    + (o.length ? '' : '<p class="empty">Nothing to do. Add a to-do above.</p>')
    + (done.length ? `<button class="lbl2 fold" data-act="toggle-done" data-id="${LIFE}">DONE<span>${n2(done.length)} · ${show ? 'hide' : 'show'}</span></button>${show ? `<ul class="tasks">${done.map(s => taskRow(s)).join('')}</ul>` : ''}` : '');
}
/* an idea row: tap to open it, Sort to turn it into a to-do, a task in a project, or a new project */
function ideaStepRow(s) {
  const op = ui.sortId === s.id, ps = live('projects').sort((a, b) => byOrder(a, b));
  return `<li class="task idea-s${s.done ? ' done' : ''}" data-id="${s.id}"${s.done ? '' : ` data-rid="${s.id}"`} data-sdel="step|${s.id}" data-pin="steps|${s.id}"><i class="idot" aria-hidden="true"></i><button type="button" class="tt" data-act="open-task" data-id="${s.id}"><span>${esc(s.text || 'Untitled idea')}${s.home ? '<i class="pinm" title="Pinned to Home"></i>' : ''}</span>${s.about && get('projects', s.about) ? `<small>${esc(projName(s.about))}</small>` : s.notes ? '<small>Notes</small>' : ''}</button>${s.done ? '' : `<button type="button" class="sortb${op ? ' on' : ''}" data-act="sort" data-id="${s.id}" aria-expanded="${op}">${op ? 'Close' : 'Sort'}</button>${GRIP}`}</li>`
    + (op ? `<li class="sortp">${ui.sortP ? `<span>Task in which project</span><div>${ps.map(p => `<button type="button" data-act="sort-task" data-id="${s.id}" data-p="${p.id}"><i style="background:${pTone(p)}"></i>${esc(p.name || 'Untitled')}</button>`).join('') || '<em>No projects yet</em>'}</div>` : `<span>Sort into</span><div><button type="button" data-act="sort-todo" data-id="${s.id}">To-do</button><button type="button" data-act="sort-pick" data-id="${s.id}">Task in a project</button><button type="button" data-act="step-next" data-id="${s.id}">New project</button></div>`}</li>` : '');
}
function moveStep(id, pid) {
  const s = D.steps[id]; if (!s) return;
  const was = { project: s.project, order: s.order }, o = projSteps(pid).map(x => x.order || 0);
  ui.sortId = null;
  patch('steps', id, { project: pid, order: Math.max(0, ...o) + 10 }); touchProject(pid); changed({ view: true });
  toast(pid === LIFE ? 'Moved to To-dos' : `Added to ${projName(pid)}`, () => { patch('steps', id, was, { view: true }); });
}
/* once per device: ideas that already had a date were really to-dos, so they move to To-dos (nothing is deleted) */
function migrateLife() {
  if (cfg.lifeV >= 1) return;
  let n = 0;
  for (const s of Object.values(D.steps)) if (!s.deleted && !s.done && s.project === INBOX && s.due) { s.project = LIFE; s.updatedAt = now(); n++; }
  cfg.lifeV = 1; saveCfg(); if (n) saveData();
}

/* ---------- Home's countdown and the wireframe: one small loop, only while they are on screen ---------- */
const hms = ms => { const r = Math.max(0, Math.floor(ms / 1000)); return `${n2(Math.floor(r / 3600))}:${n2(Math.floor(r % 3600 / 60))}:${n2(r % 60)}`; };
function cdTick() {
  for (const e of document.querySelectorAll('[data-cd]')) { const t = +e.dataset.cd - now(); e.textContent = e.dataset.cdm === 'left' ? `${hms(t)} LEFT` : `T-${hms(t)}`; }
  for (const e of document.querySelectorAll('[data-clock]')) { const d = new Date(); e.textContent = `${n2(d.getHours())}:${n2(d.getMinutes())}:${n2(d.getSeconds())}`; }
}
setInterval(cdTick, 1000);
const WIRE = (() => { const t = (1 + Math.sqrt(5)) / 2, nr = p => { const l = Math.hypot(...p); return p.map(c => c / l); };
  let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(nr);
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const m = {}, nf = [], mid = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (m[k] != null) return m[k]; v.push(nr(v[a].map((c, i) => (c + v[b][i]) / 2))); return m[k] = v.length - 1; };
  for (const [a, b, c] of f) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); } f = nf;
  const e = new Set(); for (const [a, b, c] of f) for (const [p, r] of [[a, b], [b, c], [c, a]]) e.add(p < r ? p + '_' + r : r + '_' + p);
  return { v, e: [...e].map(x => x.split('_').map(Number)) }; })();
const stillMotion = matchMedia('(prefers-reduced-motion: reduce)');
let wireOn = false;
function wireFrame(tm) {
  const cvs = document.querySelectorAll('canvas[data-obj]');
  if (!cvs.length) { wireOn = false; return; }
  const scr = $('#main').scrollTop;
  for (const cv of cvs) {
    const g = cv.getContext('2d'); if (!g) continue;
    const W = cv.width, H = cv.height, R = Math.min(W, H) * .4, cx = W / 2, cy = H / 2, a = (stillMotion.matches ? 0 : tm * .00018) + .6 + scr * .004, b = .42;
    g.clearRect(0, 0, W, H);
    const P = WIRE.v.map(([x, y, z]) => { const X = x * Math.cos(a) + z * Math.sin(a), Z = -x * Math.sin(a) + z * Math.cos(a), Y2 = y * Math.cos(b) - Z * Math.sin(b), Z2 = y * Math.sin(b) + Z * Math.cos(b), s = 3.2 / (3.2 + Z2); return [cx + X * R * s, cy + Y2 * R * s, Z2]; });
    g.lineWidth = 1.4;
    for (const [i, j] of WIRE.e) { const z = (P[i][2] + P[j][2]) / 2; g.strokeStyle = `rgba(120,210,240,${(.5 - z * .38).toFixed(3)})`; g.beginPath(); g.moveTo(P[i][0], P[i][1]); g.lineTo(P[j][0], P[j][1]); g.stroke(); }
    let k = 0, best = 1e9; P.forEach((p, i) => { if (p[2] < best) { best = p[2]; k = i; } });
    g.fillStyle = '#f5b83d'; g.fillRect(P[k][0] - 2.5, P[k][1] - 2.5, 5, 5);
  }
  requestAnimationFrame(wireFrame);
}
function wireStart() { cdTick(); if (!wireOn && document.querySelector('canvas[data-obj]')) { wireOn = true; requestAnimationFrame(wireFrame); } }
/* wide titles type themselves in: random letters settle left to right */
function decodeIn(root) {
  if (stillMotion.matches) return;
  const CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#';
  for (const el of root.querySelectorAll('.cx-dec, .lhd h1, .hx-t, #view > .ch h1, .gy-h1')) {
    if (el.children.length) continue;
    const fin = el.textContent; let t = 0;
    el.style.height = el.offsetHeight + 'px'; el.style.overflow = 'hidden'; el.style.whiteSpace = 'nowrap';
    const done = () => { el.textContent = fin; el.style.height = el.style.overflow = el.style.whiteSpace = ''; };
    const id = setInterval(() => { t++; if (!el.isConnected) return clearInterval(id); el.textContent = [...fin].map((c, i) => c === ' ' || i < t / 1.6 ? c : CH[Math.floor(Math.random() * CH.length)]).join(''); if (t / 1.6 > fin.length) { clearInterval(id); done(); } }, 28);
  }
}
const upDay = d => dayDiff(d) === 1 ? 'Tmrw' : `${WDAY[parseDay(d).getDay()].slice(0, 3)} ${parseDay(d).getDate()}`;
function gBanner() {
  if (gNeedsTap()) return `<button class="gbar" data-act="g-auth">Tap to update Google Calendar</button>`;
  if (gOn() && G.err) return `<button class="gbar err" data-act="go-settings">Google Calendar: ${esc(G.err)}</button>`;
  return '';
}


/* big titles that switch between two pages, like Projects and Ideas */
const tsw = (items, on) => `<nav class="tsw" aria-label="Pages">${items.map(([h, l]) => h === on ? `<h1>${l}</h1>` : `<a href="#${h}">${l}</a>`).join('')}</nav>`;
/* ---------- flow: ideas, next, now, done ---------- */
const FL = { someday: 'Later', next: 'Next', doing: 'Now', done: 'Done' };
const PDOT = { someday: '', next: 'next', doing: 'now', done: 'done' };
const stDot = (k, c) => `<span class="st${k ? ' ' + k : ''}"${c ? ` style="color:${esc(c)}"` : ''} aria-hidden="true"></span>`;
const ageOf = ms => { const d = Math.floor((now() - (ms || now())) / 864e5); return d < 1 ? 'Today' : d === 1 ? 'Yesterday' : d < 7 ? `${d} days ago` : d < 14 ? 'Last week' : d < 30 ? `${Math.floor(d / 7)} weeks ago` : d < 60 ? 'A month ago' : `${Math.floor(d / 30)} months ago`; };
const flowStage = () => ['next', 'doing', 'done'].includes(ui.flow) ? ui.flow : 'doing';
function flowHead(stage, q) {
  const ps = live('projects'), c = k => ps.filter(p => p.status === k).length;
  const n = { ideas: looseOpen(), next: c('next') + c('someday'), doing: c('doing'), done: c('done') };
  const st = [['doing', 'Now', 'now'], ['next', 'Next', 'next'], ['done', 'Done', 'done']];
  return `<div class="ftop"><h1>Flow</h1><button class="ibtn" data-act="psearch" aria-label="Search">${icon('search')}</button></div>
  ${ui.psearch || q ? `<input type="search" class="search" placeholder="Search projects, tasks and ideas" value="${esc(ui.pq || '')}" data-pq autocomplete="off">` : ''}
  ${q ? '' : `<nav class="track" aria-label="Stages">${st.map(([k, l, d]) => `<button class="${k === stage ? 'on' : ''}" data-act="flow" data-v="${k}"${k === stage ? ' aria-current="page"' : ''}>${stDot(d)}<span>${l}<b>${n[k]}</b></span></button>`).join('')}</nav>`}`;
}
/* a project's code: the first letters of its first two words, or its first two letters */
const pCode = p => { const w = String(p.name || 'Untitled').replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).filter(Boolean); return ((w.length > 1 ? w[0][0] + w[1][0] : (w[0] || 'XX').slice(0, 2)) || 'XX').toUpperCase(); };
/* project tones: six that belong to the theme, picked from the project's own color so it stays the same */
const pTone = p => { const c = String(pColor(p)).toLowerCase(); if (TONES.includes(c)) return c; const i = COLORS.indexOf(c); return TONES[(i >= 0 ? i : [...(p.id || 'x')].reduce((a, ch) => a + ch.charCodeAt(0), 0)) % TONES.length]; };
function slot(p) {
  const st = projSteps(p.id), done = st.filter(s => s.done).length, cur = st.find(s => !s.done);
  const due = cur && cur.due ? `<time${isLate(cur) ? ' class="late"' : ''}>${esc(isLate(cur) ? lateTxt(cur) : dueLabel(cur.due, cur.time))}</time>` : '';
  return `<a class="slot ctile" href="#p/${p.id}" data-rid="${p.id}" data-pin="projects|${p.id}" style="--c:${pTone(p)}"><span class="cd">${esc(pCode(p))}</span><span class="nm"><b>${esc(p.name || 'Untitled')}</b><span class="nx">${cur ? `<span>${esc(cur.text || 'Untitled task')}</span>${due}` : `<span class="mu">${st.length ? 'All tasks done' : 'No tasks yet'}</span>`}</span></span><span class="ct">${st.length ? `<b>${done}<i>/${st.length}</i></b>` : ''}</span>${GRIP}</a>`;
}
function waitRow(p, to) {
  const st = projSteps(p.id), open = st.filter(s => !s.done).length;
  const sub = open ? plural(open, 'task') : st.length ? 'All done' : 'No tasks yet';
  return `<div class="wait" data-rid="${p.id}" data-pin="projects|${p.id}" style="--c:${pTone(p)}"><a href="#p/${p.id}"><i class="pmk"></i><span>${esc(p.name || 'Untitled')}</span><small>${sub}</small></a>${to ? `<button class="up" data-act="p-move" data-id="${p.id}" data-v="${to}" aria-label="Move to ${FL[to]}">${icon('up')}</button>` : ''}${GRIP}</div>`;
}
function vFlow(stage) {
  const q = (ui.pq || '').trim().toLowerCase(), ps = live('projects');
  let h = flowHead(stage, q);
  if (q) {
    const hit = ps.filter(p => [p.name, p.area, ...projSteps(p.id).map(s => s.text)].join(' ').toLowerCase().includes(q)).sort((a, b) => STATUSES.findIndex(x => x[0] === a.status) - STATUSES.findIndex(x => x[0] === b.status) || byOrder(a, b));
    const ih = projSteps(INBOX).filter(s => !s.done && [s.text, s.notes].join(' ').toLowerCase().includes(q)).map(s => taskRow(s)).concat(voiceOpen().filter(i => [i.text, i.notes].join(' ').toLowerCase().includes(q)).map(ideaRow));
    return h + (hit.length ? `<div class="lbl2">PROJECTS<span>${hit.length}</span></div>${hit.map(p => waitRow(p)).join('')}` : '') + (ih.length ? `<div class="lbl2">IDEAS<span>${ih.length}</span></div><ul class="tasks ideas mix">${ih.join('')}</ul>` : '') + (hit.length || ih.length ? '' : '<p class="empty">No matches.</p>');
  }
  const of = k => ps.filter(p => p.status === k).sort(byOrder);
  if (stage === 'ideas') {
    return h + ideasPage();
  }
  if (stage === 'doing') {
    const nx = of('next');
    h += of('doing').length ? `${sortHead('', 'proj|doing')}<div data-sort="proj|doing">${of('doing').map(slot).join('')}</div>` : `<div class="slot empty">${stDot('')}<span><b>Nothing in Now.</b> ${nx.length ? 'Start a project from Up next.' : 'Move a project here to start it.'}</span></div>`;
    if (nx.length) h += `${sortHead('UP NEXT', 'proj|next')}<div data-sort="proj|next">${nx.map(p => waitRow(p, 'doing')).join('')}</div>`;
    return h;
  }
  if (stage === 'next') {
    const nx = of('next'), sd = of('someday');
    h += nx.length ? `${sortHead('', 'proj|next')}<div data-sort="proj|next">${nx.map(p => waitRow(p, 'doing')).join('')}</div>` : '<p class="empty">Nothing lined up. Move an idea here with Next.</p>';
    if (sd.length) h += `${sortHead(`LATER<span>${sd.length}</span>`, 'proj|someday')}<div data-sort="proj|someday">${sd.map(p => waitRow(p, 'next')).join('')}</div>`;
    return h + `<button class="addl" data-act="new-project" data-status="next"><b>+</b>New project</button>`;
  }
  const dn = of('done');
  return h + (dn.length ? `${sortHead('', 'proj|done')}<div data-sort="proj|done">${dn.map(p => waitRow(p)).join('')}</div>` : '<p class="empty">Finished projects land here.</p>');
}
const vProjects = () => vFlow(flowStage());
const vIdeas = () => vFlow('ideas');

/* ---------- calendar: month, week, day ---------- */
const calAnchor = () => ui.calDay || today();
const wk0 = () => cfg.wk0 === 1 ? 1 : 0;
const weekStart = d => addDays(d, -((parseDay(d).getDay() - wk0() + 7) % 7));
function calHead(title, yr) {
  const v = 'month', a = calAnchor(), t = today();
  const atToday = v === 'month' ? a === t : v === 'week' ? weekStart(a) === weekStart(t) : a === t;
  return `<div class="ch"><h1>${esc(title)}${yr ? ` <span class="yr">${esc(yr)}</span>` : ''}</h1><span class="cnav"><button class="ibtn" data-act="cal-prev" aria-label="Previous">${icon('back')}</button><button class="ibtn flip" data-act="cal-next" aria-label="Next">${icon('back')}</button></span>${atToday ? '' : '<button class="txt ctoday" data-act="cal-today">Today</button>'}</div>
  ${G.loading ? '<p class="cload">Updating…</p>' : ''}${gBanner()}`;
}
function vCalendar() {
  const v = 'month';
  return `<div class="calv" data-swipe>${v === 'week' ? vWeek() : v === 'day' ? vDay() : vMonth()}</div>`;
}
function agendaRows(d) {
  const ev = occsOn(d), tasks = tasksDue(d);
  const rows = ev.map(o => `${o.ro ? '<div class="swrow">' : `<div class="swrow" data-sdel="event|${esc(o.key)}">`}<button class="arow" data-act="open-event" data-k="${esc(o.key)}" style="${evStyle(o)}"><span class="at">${o.allDay ? 'All day' : o.d0 < d ? 'Cont.' : fmtT(o.s)}</span><i class="ab"></i><span class="ax">${esc(o.title)}<small>${o.allDay ? (o.d0 !== o.d1 ? `${esc(fmtDay(o.d0))} to ${esc(fmtDay(o.d1))}` : '') : `until ${fmtT(o.e)}`}${o.place ? ` · ${esc(o.place)}` : ''}</small></span></button></div>`).join('');
  return (rows ? `<div class="agenda">${rows}</div>` : '') + (tasks.length ? `<ul class="tasks${rows ? ' after' : ''}">${tasks.map(s => taskRow(s, true)).join('')}</ul>` : '') + (!rows && !tasks.length ? '<p class="empty">Nothing on this day.</p>' : '');
}
/* the month view's day: a log of events and tasks in time order, with a NOW line on today */
const hm24 = ms => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const durTxt = ms => { const m = Math.round(ms / 60e3); return m >= 120 && m % 60 === 0 ? `${m / 60}H` : `${m}M`; };
function dayLog(d) {
  const ev = occsOn(d), tasks = tasksDue(d).slice().sort((x, y) => (x.time || '99').localeCompare(y.time || '99')), t = today(), nowMs = now();
  const allDay = ev.filter(o => o.allDay || o.d0 < d), timed = ev.filter(o => !o.allDay && o.d0 >= d).sort((x, y) => x.s - y.s);
  const ad = allDay.map(o => `<button class="adl" data-act="open-event" data-k="${esc(o.key)}"><span>ALL DAY</span><b>${esc(o.title)}</b>${o.d1 > o.d0 ? `<small>TO ${esc(fmtDay(o.d1).toUpperCase())}</small>` : ''}</button>`).join('');
  const evH = timed.map(o => `<div class="swrow"${o.ro ? '' : ` data-sdel="event|${esc(o.key)}"`}><button class="lr${d === t && o.e < nowMs ? ' past' : ''}" data-act="open-event" data-k="${esc(o.key)}"><span class="t">${hm24(o.s)}</span><span class="n"><b>${esc(o.title)}</b>${o.place ? `<small>${esc(o.place)}</small>` : ''}</span><span class="du">${durTxt(o.e - o.s)}</span></button></div>`).join('');
  const tkH = tasks.map(s => { const late = isLate(s); return `<div class="lr tk${s.done ? ' done' : ''}" data-sdel="step|${s.id}"><span class="n"><input type="checkbox" class="ck" data-act="step-done" data-id="${s.id}" aria-label="Done"${s.done ? ' checked' : ''}><button class="tt" data-act="open-task" data-id="${s.id}">${esc(s.text)}</button></span><span class="du${late ? ' late' : ''}">${late ? 'LATE' : s.time ? s.time : ''}</span></div>`; }).join('');
  const nE = timed.length + allDay.length;
  return `<div class="lh"><span class="dl">${esc(longDay(d).toUpperCase())}</span></div>
  <div class="sh"><span>SCHEDULE</span><b>${pad(nE)}</b></div>${ad}${evH || (ad ? '' : '<p class="free">NOTHING SCHEDULED</p>')}
  <div class="sh tks"><span>TASKS</span><b>${pad(tasks.length)}</b></div>${tkH ? `<div class="tkl">${tkH}</div>` : '<p class="free">NO TASKS</p>'}`;
}
function vMonth() {
  const t = today(), a = calAnchor(), [y, m] = a.split('-').map(Number), first = new Date(y, m - 1, 1), days = new Date(y, m, 0).getDate();
  const lead = (first.getDay() - wk0() + 7) % 7, weeks = Math.ceil((lead + days) / 7), start = addDays(ymd(first), -lead), end = addDays(start, weeks * 7 - 1);
  const list = occs(start, end), byDay = {}, bars = {};
  for (const o of list) {
    const multi = o.allDay && o.d1 > o.d0;
    for (let d = o.d0 < start ? start : o.d0; d <= o.d1 && d <= end; d = addDays(d, 1)) {
      if (multi) { if (!bars[d]) bars[d] = o; } else (byDay[d] ||= []).push(o.color);
    }
  }
  const due = {}; for (const s of openSteps()) if (s.due && s.due >= start && s.due <= end) (due[s.due] ||= []).push(s);
  let cells = '';
  for (let i = 0; i < weeks * 7; i++) {
    const d = addDays(start, i), out = d.slice(0, 7) !== a.slice(0, 7), dow = i % 7;
    const items = (byDay[d] || []).map(() => '<u></u>').concat((due[d] || []).map(s => `<u class="${isLate(s) ? 'tk late' : 'tk'}"></u>`));
    const dots = items.slice(0, 4).join('');
    const b = bars[d], bs = b && (d === b.d0 || dow === 0), be = b && (d === b.d1 || dow === 6);
    cells += `<button class="mc${out ? ' out' : ''}${d === t ? ' today' : ''}${d === a ? ' sday' : ''}" data-act="cal-day" data-d="${d}" aria-label="${esc(longDay(d))}"><span class="dn">${pad(parseDay(d).getDate())}</span><span class="dots">${dots}</span>${b ? `<span class="mbar${bs ? ' s' : ''}${be ? ' e' : ''}"></span>` : ''}</button>`;
  }
  const late = openSteps().filter(s => s.due && s.due < t).sort((x, z) => x.due.localeCompare(z.due));
  return calHead(MONTHS[m - 1], y === new Date().getFullYear() ? '' : String(y)) + `<div class="mgrid-wrap mx2"><div class="wd">${(wk0() ? ['M', 'T', 'W', 'T', 'F', 'S', 'S'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S']).map(x => `<span>${x}</span>`).join('')}</div><div class="mgrid">${cells}</div></div>
  <section class="day-sec log2">${dayLog(a)}${calAddLine(a)}</section>
  ${late.length ? `<div class="lbl2 red">LATE<span>${late.length}</span></div><ul class="tasks">${late.map(s => taskRow(s, true)).join('')}</ul>` : ''}`;
}
function hourRange(list) {
  let h0 = 7, h1 = 22;
  for (const o of list) { const s = new Date(o.s), e = new Date(o.e); h0 = Math.min(h0, s.getHours()); h1 = Math.max(h1, e.getHours() + (e.getMinutes() ? 1 : 0) || 24); }
  return [Math.max(0, h0), Math.min(24, Math.max(h1, h0 + 6))];
}
function timedItems(d) {
  const ds = dayMs(d), de = dayMs(addDays(d, 1));
  const ev = occsOn(d).filter(o => !o.allDay).map(o => ({ o, s: Math.max(o.s, ds), e: Math.min(o.e, de) })).filter(x => x.e > x.s);
  const tk = tasksDue(d).filter(s => s.time).map(s => ({ task: s, s: atMs(d, s.time), e: atMs(d, s.time) + 30 * 60e3 }));
  return layoutBlocks(ev.concat(tk));
}
function blockHtml(it, top, h, big) {
  const st = `top:${top.toFixed(1)}px;height:${Math.max(h - 2, 16).toFixed(1)}px;left:calc(${(it.c / it.n * 100).toFixed(2)}% + 1px);width:calc(${(100 / it.n).toFixed(2)}% - 2px)`;
  if (it.task) return `<div class="blk tkb${it.task.done ? ' done' : ''}" style="${st}"><input type="checkbox" class="ck" data-act="step-done" data-id="${it.task.id}" aria-label="Done"><button class="tt" data-act="open-task" data-id="${it.task.id}">${esc(it.task.text)}</button></div>`;
  const o = it.o;
  return `<button class="blk" data-act="open-event" data-k="${esc(o.key)}" style="${st};${evStyle(o)}"><b>${esc(o.title)}</b>${big && h > 34 ? `<small>${fmtT2(o.s, o.e)}${o.place ? ' · ' + esc(o.place) : ''}</small>` : ''}</button>`;
}
function vWeek() {
  const a = calAnchor(), ws = weekStart(a), t = today(), days = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(ws, i));
  const per = days.map(timedItems), [h0, h1] = hourRange(per.flat()), PH = 44, n = now();
  const px = (d, ms) => (ms - atMs(d, m2hm(h0 * 60))) / 3600e3 * PH;
  const alld = days.map(d => occsOn(d).filter(o => o.allDay));
  const we = parseDay(days[6]), wsD = parseDay(ws);
  const title = wsD.getMonth() === we.getMonth() ? `${MON[wsD.getMonth()]} ${wsD.getDate()}` : `${MON[wsD.getMonth()]} ${wsD.getDate()}`;
  const yr = `to ${wsD.getMonth() === we.getMonth() ? '' : MON[we.getMonth()] + ' '}${we.getDate()}`;
  let h = calHead(title, yr);
  h += `<div class="wk"><div class="wkh"><span></span>${days.map((d, i) => `<button class="${d === t ? 'today' : ''}${d === a ? ' sday' : ''}" data-act="cal-open-day" data-d="${d}">${(wk0() ? 'MTWTFSS' : 'SMTWTFS')[i]}<b>${parseDay(d).getDate()}</b></button>`).join('')}</div>`;
  if (alld.some(x => x.length)) h += `<div class="wka"><span></span>${alld.map(l => `<div>${l.map(o => `<button data-act="open-event" data-k="${esc(o.key)}" style="${evStyle(o)}">${esc(o.title)}</button>`).join('')}</div>`).join('')}</div>`;
  h += `<div class="wkb" style="height:${(h1 - h0) * PH}px"><div class="hrs">${Array.from({ length: h1 - h0 }, (_, i) => h0 + i).map(x => `<span style="top:${(x - h0) * PH}px">${x === 0 ? '' : `${x % 12 || 12}${x < 12 ? 'a' : 'p'}`}</span>`).join('')}</div>`;
  h += days.map((d, i) => `<div class="col${d === t ? ' today' : ''}"${slotAttrs(d, h0, PH, 1)}>${per[i].map(it => blockHtml(it, px(d, it.s), (it.e - it.s) / 3600e3 * PH, false)).join('')}${d === t && n > atMs(d, m2hm(h0 * 60)) && n < atMs(d, m2hm(Math.min(h1 * 60, 1439))) ? `<span class="nowl" style="top:${px(d, n).toFixed(1)}px"></span>` : ''}</div>`).join('');
  return h + `</div></div>`;
}
function vDay() {
  const a = calAnchor(), t = today(), ws = weekStart(a), n = now();
  const items = timedItems(a), [h0, h1] = hourRange(items), PH = 56;
  const px = ms => (ms - atMs(a, m2hm(h0 * 60))) / 3600e3 * PH;
  const d = parseDay(a);
  let h = calHead(`${MON[d.getMonth()]} ${d.getDate()}`, a === t ? 'Today' : WDAY[d.getDay()].slice(0, 3));
  h += `<div class="dstrip">${[0, 1, 2, 3, 4, 5, 6].map(i => { const x = addDays(ws, i), cs = occsOn(x).map(o => o.color).concat(tasksDue(x).map(() => '')).slice(0, 3); return `<button class="${x === t ? 'today' : ''}${x === a ? ' sday' : ''}" data-act="cal-pick-day" data-d="${x}">${(wk0() ? 'MTWTFSS' : 'SMTWTFS')[i]}<b>${parseDay(x).getDate()}</b><span class="ds">${cs.map(c => `<u${c ? ` style="background:${esc(c)}"` : ''}></u>`).join('')}</span></button>`; }).join('')}</div>`;
  const alld = occsOn(a).filter(o => o.allDay), untimed = tasksDue(a).filter(s => !s.time);
  if (alld.length || untimed.length) h += `<div class="dtop">${alld.map(o => `<button class="arow" data-act="open-event" data-k="${esc(o.key)}" style="${evStyle(o)}"><span class="at">All day</span><i class="ab"></i><span class="ax">${esc(o.title)}</span></button>`).join('')}${untimed.length ? `<ul class="tasks">${untimed.map(s => taskRow(s, true)).join('')}</ul>` : ''}</div>`;
  h += calAddLine(a);
  h += `<div class="dtl" style="height:${(h1 - h0) * PH}px">${Array.from({ length: h1 - h0 }, (_, i) => h0 + i).map(x => `<div class="hl" style="top:${(x - h0) * PH}px"><span>${x === 0 ? '12 AM' : `${x % 12 || 12} ${x < 12 ? 'AM' : 'PM'}`}</span></div>`).join('')}<div class="dcol"${slotAttrs(a, h0, PH, 1)}>${items.map(it => blockHtml(it, px(it.s), (it.e - it.s) / 3600e3 * PH, true)).join('')}</div>${a === t && n > atMs(a, m2hm(h0 * 60)) && n < atMs(a, m2hm(Math.min(h1 * 60, 1439))) ? `<span class="nowl" style="top:${px(n).toFixed(1)}px"></span>` : ''}</div>`;
  if (!items.length && !alld.length && !untimed.length) h += '<p class="empty">Nothing on this day.</p>';
  return h;
}

const ideaAddLine = () => rec ? recLine() : `<form class="line-add cap" data-form="idea"><input type="text" name="t" placeholder="Add an idea…" autocomplete="off" aria-label="New idea"><button type="button" class="mic" data-act="rec-start" aria-label="Record an idea">${icon('mic')}</button></form>`;
const recLine = () => `<div class="rec"><span class="rd"></span><span class="tm">${rec && rec.t0 ? fmtClock((now() - rec.t0) / 1000) : '0:00'}</span><span class="wave live">${'<i></i>'.repeat(40)}</span><button type="button" class="cx" data-act="rec-cancel">Cancel</button><button type="button" class="stop" data-act="rec-stop" aria-label="Stop and save"><b></b></button></div>`;
const voiceName = i => { const d = ymd(new Date(i.createdAt || now())), n = dayDiff(d); return `Voice idea · ${n === 0 ? 'Today' : n === -1 ? 'Yesterday' : fmtDay(d)} ${fmtT(i.createdAt || now())}`; };
function ideaRow(i) {
  const acts = `<span class="acts">${i.audio ? '' : `<button class="go" data-act="idea-next" data-id="${i.id}" aria-label="Move to Next">Next${icon('right')}</button>`}<button class="ibtn sm idel" data-act="del-idea" data-id="${i.id}" aria-label="Delete idea">✕</button></span>`;
  const age = `<small class="age">${esc(ageOf(i.createdAt))}</small>`;
  if (!i.audio) return `<li data-idea="${i.id}" data-rid="${i.id}" data-sdel="idea|${i.id}" data-pin="ideas|${i.id}">${stDot('')}<span class="ib"><textarea class="bare ta one" rows="1" data-bind="ideas|${i.id}|text" aria-label="Idea">${esc(i.text)}</textarea>${i.notes ? `<textarea class="bare inote ta" rows="1" data-bind="ideas|${i.id}|notes" aria-label="More about the idea">${esc(i.notes)}</textarea>` : ''}${age}</span>${acts}${GRIP}</li>`;
  const on = playing === i.id && player && !player.paused;
  return `<li class="vi${i.done ? ' done' : ''}" data-idea="${i.id}"${i.done ? '' : ` data-rid="${i.id}"`} data-sdel="idea|${i.id}" data-pin="ideas|${i.id}"><input type="checkbox" class="ck" data-act="idea-done" data-id="${i.id}"${i.done ? ' checked' : ''} aria-label="Done"><button class="play" data-act="play-idea" data-id="${i.id}" aria-label="${on ? 'Pause' : 'Play'}">${icon(on ? 'pause' : 'play')}</button><span class="vb"><textarea class="bare ta one" rows="1" placeholder="${esc(voiceName(i))}" data-bind="ideas|${i.id}|text" aria-label="Name this voice idea">${esc(i.text)}</textarea><span class="vm">${waveHtml(i.wave)}<span class="d">${fmtClock(i.dur || 0)}</span></span>${age}</span>${acts}${i.done ? '' : GRIP}</li>`;
}
/* Ideas is one list: written ideas and to-dos with no project are both steps in the inbox list (newest on top),
   voice ideas stay in the ideas list because their recordings belong to them. Every row can be ticked off. */
// An idea's place in the one Ideas list: its own drag order if it has one (kept above the rest, in that order), else newest first
const ideaKey = i => typeof i.order === 'number' ? i.order - 1e13 : -(i.createdAt || 0);
const voiceOpen = () => live('ideas').filter(i => i.audio && !i.done);
const looseOpen = () => projSteps(INBOX).filter(s => !s.done).length + voiceOpen().length;
function ideasPage() {
  const all = projSteps(INBOX), open = all.filter(s => !s.done), show = ui.showDone[INBOX];
  const rows = open.map(s => [s.order ?? 0, s.createdAt || 0, ideaStepRow(s)]).concat(voiceOpen().map(i => [ideaKey(i), i.createdAt || 0, ideaRow(i)])).sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const done = all.filter(s => s.done).map(s => [s.doneAt || 0, taskRow(s)]).concat(live('ideas').filter(i => i.audio && i.done).map(i => [i.doneAt || 0, ideaRow(i)])).sort((a, b) => b[0] - a[0]);
  const fold = done.length ? `<button class="lbl2 fold" data-act="toggle-done" data-id="${INBOX}">DONE<span>${done.length} · ${show ? 'hide' : 'show'}</span></button>${show ? `<ul class="tasks ideas mix">${done.map(r => r[1]).join('')}</ul>` : ''}` : '';
  return `<div class="flow-ideas">${ideaAddLine()}<ul class="tasks ideas mix" data-steps="${INBOX}" data-sort="inbox|">${rows.map(r => r[2]).join('') || '<li class="empty">Type an idea above, or tap the mic and say it.</li>'}</ul>${fold}</div>`;
}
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
const waveHtml = (w, cls = '') => `<span class="wave ${cls}">${String(w || '3'.repeat(32)).split('').map(c => `<i style="height:${(2 + (+c || 1) * 1.55).toFixed(1)}px"></i>`).join('')}</span>`;
/* keep play buttons and the played part of each waveform up to date without redrawing the page */
function paintPlay() {
  for (const li of $$('.vi[data-idea]')) {
    const id = li.dataset.idea, me = playing === id, on = me && player && !player.paused, b = li.querySelector('.play');
    if (b) { b.innerHTML = icon(on ? 'pause' : 'play'); b.setAttribute('aria-label', on ? 'Pause' : 'Play'); b.classList.toggle('busy', me && !player); }
    const bars = li.querySelectorAll('.wave i'), f = me && player && player.duration && isFinite(player.duration) ? player.currentTime / player.duration : me && player ? player.currentTime / Math.max(1, D.ideas[id]?.dur || 1) : 0;
    bars.forEach((x, k) => x.classList.toggle('p', me && k < Math.round(f * bars.length)));
    const d = li.querySelector('.d'); if (d) d.textContent = me && player && player.currentTime > 0 ? fmtClock(player.currentTime) : fmtClock(D.ideas[id]?.dur || 0);
  }
}

function vProject({ id }) {
  const p = id === INBOX ? { id: INBOX, name: 'Inbox', links: [] } : get('projects', id);
  if (!p) return `<div class="empty">This project doesn't exist or was deleted. <a href="#projects">Back to Lists</a></div>`;
  const steps = projSteps(id), open = steps.filter(s => !s.done), done = steps.filter(s => s.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  const links = (p.links || []).map(l => { const u = safeUrl(l.u); return u ? `<a class="lk" href="${esc(u)}" target="_blank" rel="noopener">${icon(linkIcon(u), 'li')}${esc(l.t || hostOf(u))}</a>` : ''; }).join('');
  const inbox = id === INBOX, c = inbox ? '' : pTone(p), show = ui.showDone[id];
  return `<div class="pbar"><a class="backlink" href="#projects">${icon('back')}Lists</a>${inbox ? '' : `<button class="ibtn" data-act="p-more" data-id="${id}" aria-label="Project details">${icon('more')}</button>`}</div>
  ${inbox ? '<h1 class="ptitle">Inbox</h1><p class="psub">To-dos that are not part of a project.</p>' : `<div class="pt"><button type="button" class="pmark${cpOpen === id ? ' on' : ''}" data-act="p-mark" data-id="${id}" style="--c:${esc(c)}" aria-label="Project color" aria-expanded="${cpOpen === id}">${esc(pCode(p))}</button><input id="p-name" class="ptitle" type="text" value="${esc(p.name)}" placeholder="Untitled" data-bind="projects|${id}|name" aria-label="Project name" autocomplete="off"></div>
  ${cpOpen === id ? colorRow(p) : ''}
  ${links ? `<div class="links">${links}</div>` : ''}
  `}
  ${sortHead(`TO DO<span>${open.length || ''}</span>`, 'step|' + id, true)}
  <ul class="tasks" data-steps="${id}" data-sort="step|${id}" style="--c:${esc(c || 'var(--ink)')}">${open.map(s => taskRow(s)).join('')}</ul>
  <form class="line-add" data-form="step" data-id="${id}"><span aria-hidden="true">+</span><input type="text" name="t" placeholder="Add a task" autocomplete="off"></form>
  ${done.length ? `<button class="lbl2 fold" data-act="toggle-done" data-id="${id}">DONE<span>${done.length} · ${show ? 'hide' : 'show'}</span></button>${show ? `<ul class="tasks">${done.map(s => taskRow(s)).join('')}</ul>` : ''}` : ''}`;
}
/* ---------- sheet: task details, project details, quick add, add link ---------- */
let sheet = null;
let addPreset = null;
const ADD_KINDS = [['task', 'To-do'], ['event', 'Event'], ['idea', 'Idea'], ['project', 'Project']];
/* switching tabs in the + window: no redraw, so what you typed stays and the height never moves */
function showAddKind() {
  const k = ui.addKind || 'task';
  $$('#sheet .kinds [data-act=add-kind]').forEach(b => b.classList.toggle('on', b.dataset.v === k));
  $$('#sheet .kpane').forEach(p => { const on = p.dataset.pane === k; p.classList.toggle('on', on); if (on) p.removeAttribute('inert'); else p.setAttribute('inert', ''); });
  setTimeout(() => { const f = $('#sheet .kpane.on [data-autofocus]'); if (f) f.focus(); }, 0);
}
function openSheet(kind, id) { sheet = { kind, id }; renderSheet(); $('#sheet-wrap').hidden = false; document.body.classList.add('sheet-on'); setTimeout(() => { const f = $('#sheet .kpane.on [data-autofocus]') || $('#sheet [data-autofocus]'); if (f) f.focus(); }, 30); }
function closeSheet() { if (!sheet) return; if (recSheet && rec && rec.mr) { recSheet = false; recStop(); } sheet = null; addPreset = null; $('#sheet-wrap').hidden = true; document.body.classList.remove('sheet-on'); renderView(); renderSide(); }
function renderSheet() {
  if (!sheet) return;
  const el = $('#sheet'), { kind, id } = sheet;
  if (kind.startsWith('set-')) { el.innerHTML = setSheet(kind); enhanceSelects(el); return; }
  if (kind === 'task') {
    const s = get('steps', id); if (!s) return closeSheet();
    const u = safeUrl(s.link);
    el.innerHTML = `<div class="grab"></div><a class="small muted" href="${s.project === INBOX ? '#ideas' : s.project === LIFE ? '#todos' : '#p/' + esc(s.project)}" data-act="close-sheet">${esc(projName(s.project))}</a>
    <textarea class="sh-title ta" rows="1" data-bind="steps|${id}|text" aria-label="Task">${esc(s.text)}</textarea>
    <label class="fld"><span>List</span><select data-bind="steps|${id}|project">${listOpts(s.project)}</select></label>
    <label class="fld"><span>Due</span><input type="date" value="${esc(s.due)}" data-bind="steps|${id}|due"></label>
    <label class="fld"><span>Time</span><input type="time" value="${esc(s.time || '')}" data-bind="steps|${id}|time">${s.time ? `<button type="button" class="txt" data-act="clear-time" data-id="${id}">Clear</button>` : ''}</label>
    <label class="fld"><span>Link</span><input type="url" value="${esc(s.link || '')}" data-bind="steps|${id}|link" placeholder="Paste a link" autocomplete="off">${u ? `<a class="ibtn" href="${esc(u)}" target="_blank" rel="noopener" aria-label="Open link">${icon('ext')}</a>` : ''}</label>
    <div class="fld"><span>Home</span><button type="button" class="txt" data-act="home-pin" data-c="steps" data-id="${id}">${s.home ? 'Pinned · unpin' : 'Pin to Home'}</button></div>
    <textarea class="sh-notes ta" rows="3" data-bind="steps|${id}|notes" placeholder="Notes" aria-label="Notes">${esc(s.notes || '')}</textarea>
    <div class="sh-acts"><button class="txt danger" data-act="del-step" data-id="${id}">Delete</button>${s.project === INBOX && !s.done ? `<button class="txt nx" data-act="step-next" data-id="${id}">Make it a project</button>` : ''}<button class="txt strong" data-act="step-toggle" data-id="${id}">${s.done ? 'Mark not done' : 'Mark done'}</button></div>`;
  } else if (kind === 'project') {
    const p = get('projects', id); if (!p) return closeSheet();
    const b = f => `data-bind="projects|${id}|${f}"`;
    el.innerHTML = `<div class="grab"></div><h3>Project details</h3>
    <label class="fld"><span>Area</span><input type="text" list="areas" ${b('area')} value="${esc(p.area)}" placeholder="Optional"><datalist id="areas">${allAreas().map(a => `<option value="${esc(a)}">`).join('')}</datalist></label>
    <div class="fld"><span>Links</span><button class="txt" data-act="add-link" data-id="${id}">Add a link</button></div>
    <div class="fld"><span>Home</span><button class="txt" data-act="home-pin" data-c="projects" data-id="${id}">${p.home ? 'Pinned · unpin' : 'Pin to Home'}</button></div>
    <div class="fld"><span>Top of list</span><button class="txt" data-act="pin" data-id="${id}">${p.pinned ? 'On · turn off' : 'Off · put it first'}</button></div>
    ${(p.links || []).length ? `<div class="fld top"><span>Links</span><ul class="plain">${p.links.map((l, i) => `<li><span class="grow">${esc(l.t || hostOf(l.u))}</span><button class="ibtn sm" data-act="del-link" data-id="${id}" data-i="${i}" aria-label="Remove link">✕</button></li>`).join('')}</ul></div>` : ''}
    <textarea class="sh-notes ta" rows="2" ${b('notes')} placeholder="Notes about the project" aria-label="Project notes">${esc(p.notes)}</textarea>
    <div class="sh-acts"><button class="txt danger" data-act="del-project" data-id="${id}">Delete project</button><button class="txt" data-act="dup" data-id="${id}">Duplicate</button></div>`;
  } else if (kind === 'event') {
    const o = id ? findOcc(id) : null; if (id && !o) return closeSheet();
    el.innerHTML = `<div class="grab"></div>` + eventForm(o);
  } else if (kind === 'link') {
    el.innerHTML = `<div class="grab"></div><h3>Add a link</h3><form class="sh-form" data-form="link" data-id="${id}">
    <label class="fld"><span>Link</span><input type="url" name="u" placeholder="https://…" autocomplete="off" data-autofocus required></label>
    <label class="fld"><span>Name</span><input type="text" name="t" placeholder="Optional, like Drive folder" autocomplete="off"></label>
    <div class="sh-acts"><button type="button" class="txt" data-act="close-sheet">Cancel</button><button class="txt strong">Add link</button></div></form>`;
  } else if (kind === 'gy-pick') { el.innerHTML = exPickSheet(id, sheet.r);
  } else if (kind === 'gy-ex') { el.innerHTML = exSheet(id);
  } else if (kind === 'gy-rl') { el.innerHTML = routineSheet(id);
  } else if (kind === 'gy-menu') { el.innerHTML = menuSheet(sheet.m, id, sheet.i);
  } else if (kind === 'add') {
    /* every tab is drawn at once in one grid cell, so the window is always as tall as the tallest tab */
    const k = ui.addKind || 'task', r = route();
    const day = r.v === 'calendar' ? calAnchor() : '';
    const cur = r.v === 'project' ? r.id : LIFE;
    const pane = (v, html) => `<div class="kpane${k === v ? ' on' : ''}" data-pane="${v}"${k === v ? '' : ' inert'}>${html}</div>`;
    el.innerHTML = `<div class="grab"></div><div class="kinds">${ADD_KINDS.map(([v, l]) => `<button class="txt${k === v ? ' on' : ''}" data-act="add-kind" data-v="${v}">${l}</button>`).join('')}</div>
    <div class="kpanes">
    ${pane('task', `<form class="sh-form" data-form="qa-task"><input type="text" name="t" class="big" placeholder="What needs doing?" autocomplete="off" data-autofocus required>
      <label class="fld"><span>List</span><select name="p">${listOpts(cur)}</select></label>
      <label class="fld"><span>When</span><span class="tin${day ? ' has' : ''}"><input type="date" name="d" value="${esc(day)}"><i class="tph" aria-hidden="true">No date</i><button type="button" class="tclr" data-act="tin-clear" aria-label="Clear the date">✕</button></span></label>
      <label class="fld"><span>Time</span><span class="tin"><input type="time" name="tm"><i class="tph" aria-hidden="true">Optional</i><button type="button" class="tclr" data-act="tin-clear" aria-label="Clear the time">✕</button></span></label>
      <textarea class="fillta" name="n" placeholder="Notes" aria-label="Notes"></textarea>
      <div class="sh-acts"><span></span><button class="txt strong">Add task</button></div></form>`)}
    ${pane('event', eventForm(null, addPreset || { title: '', date: day || today(), endDate: day || today(), allDay: false, start: nextHalfHour(), end: m2hm(Math.min(hm2m(nextHalfHour()) + 60, 1439)), repeat: '', place: '', notes: '' }).replace('class="sh-notes ta" rows="2"', 'class="fillta"'))}
    ${pane('idea', `<form class="sh-form" data-form="qa-idea"><textarea name="t" class="fillta big1" placeholder="The idea" aria-label="The idea" data-autofocus required></textarea>
      <div class="idea-rec-w">${rec && recSheet ? recLine() : ideaMic()}</div>
      <div class="sh-acts"><span></span><button class="txt strong">Save idea</button></div></form>`)}
    ${pane('project', `<form class="sh-form" data-form="qa-project"><input type="text" name="t" class="big" placeholder="Project or list name" autocomplete="off" data-autofocus required>
      <textarea class="fillta" name="f" placeholder="First tasks, one per line" aria-label="First tasks, one per line"></textarea>
      <div class="sh-acts"><span></span><button class="txt strong">Create</button></div></form>`)}
    </div>`;
  }
  $$('textarea.ta', el).forEach(grow);
  closeMenu(); enhanceSelects(el);
}

/* the event window's Date row: "Fri, Dec 18", and for all-day events "to Sun, Dec 20" and the number of days */
const evDay = s => { if (!s) return ''; const d = parseDay(s); return `${WDAY[d.getDay()].slice(0, 3)}, ${fmtDay(s)}`; };
const evLen = (a, b) => { const n = b && b > a ? Math.round((dayMs(b) - dayMs(a)) / DAY) + 1 : 1; return `${n} day${n === 1 ? '' : 's'}`; };
function evDates(f, moved) {
  const d = f.elements.d, ed = f.elements.ed; if (!d || !ed) return;
  if (moved === d && d.value) { const len = Math.max(0, Math.round((dayMs(ed.dataset.prev) - dayMs(d.dataset.prev)) / DAY)); ed.value = addDays(d.value, len); }
  if (!d.value) d.value = d.dataset.prev || today();
  if (!ed.value || ed.value < d.value) ed.value = d.value;
  d.dataset.prev = d.value; ed.dataset.prev = ed.value;
  f.querySelector('.js-d').textContent = evDay(d.value); f.querySelector('.js-ed').textContent = evDay(ed.value); f.querySelector('.js-dlen').textContent = evLen(d.value, ed.value);
}
function eventForm(o, preset) {
  const isNew = !o, ro = o && o.ro, loc = o && o.src === 'l' ? get('events', o.id) : null;
  const f = loc ? { title: loc.title, date: loc.date, endDate: loc.endDate || loc.date, allDay: !!loc.allDay, start: loc.start || '09:00', end: loc.end || '10:00', repeat: loc.repeat || '', place: loc.place || '', notes: loc.notes || '' }
    : o ? { title: o.title, date: o.d0, endDate: o.d1, allDay: o.allDay, start: o.allDay ? '09:00' : m2hm(new Date(o.s).getHours() * 60 + new Date(o.s).getMinutes()), end: o.allDay ? '10:00' : m2hm(new Date(o.e).getHours() * 60 + new Date(o.e).getMinutes()), repeat: '', place: o.place, notes: o.notes }
    : preset;
  const cals = gOn() ? G.cache.cals.filter(c => c.write && c.selected && !(ui.gHide || {})[c.id]) : [];
  const calName = o && o.src === 'g' ? gCal(o.cal)?.name : '';
  const dis = ro ? ' disabled' : '';
  return `<form class="sh-form evf${f.allDay ? ' allday' : ''}" data-form="event" data-k="${esc(o ? o.key : '')}">
    <input type="text" name="t" class="big" placeholder="Event" value="${esc(f.title)}" autocomplete="off"${isNew ? ' data-autofocus' : ''} required${dis}>
    <label class="fld"><span>All day</span><input type="checkbox" class="ck" name="ad"${f.allDay ? ' checked' : ''} data-act-change="ev-allday"${dis}></label>
    <div class="fld evdate"><span>Date</span><span class="drng"><span class="dbx"><b class="js-d">${esc(evDay(f.date))}</b><input type="date" name="d" value="${esc(f.date)}" data-prev="${esc(f.date)}" aria-label="Date" data-act-change="ev-date" required${dis}></span><span class="ad-only muted">to</span><span class="dbx ad-only"><b class="js-ed">${esc(evDay(f.endDate && f.endDate >= f.date ? f.endDate : f.date))}</b><input type="date" name="ed" value="${esc(f.endDate && f.endDate >= f.date ? f.endDate : f.date)}" data-prev="${esc(f.endDate && f.endDate >= f.date ? f.endDate : f.date)}" aria-label="Until" data-act-change="ev-date"${dis}></span></span><em class="dlen ad-only js-dlen">${esc(evLen(f.date, f.endDate))}</em></div>
    <label class="fld timed"><span>Time</span><input type="time" name="s" value="${esc(f.start)}"${dis}><span class="muted">to</span><input type="time" name="e" value="${esc(f.end)}"${dis}></label>
    ${!o || o.src === 'l' ? `<label class="fld"><span>Repeat</span><select name="r">${opts(REPEATS, f.repeat)}</select></label>` : ''}
    <label class="fld"><span>Where</span><input type="text" name="w" value="${esc(f.place)}" placeholder="Optional" autocomplete="off"${dis}></label>
    ${isNew && cals.length ? `<label class="fld"><span>Calendar</span><select name="c">${opts(cals.map(c => [c.id, c.name, c.color]), (cals.find(c => c.id === ui.gDefault) || cals.find(c => c.primary) || cals[0]).id)}</select></label>` : ''}
    <textarea class="sh-notes ta" rows="2" name="n" placeholder="Notes" aria-label="Notes"${dis}>${esc(f.notes)}</textarea>
    ${o && o.src === 'g' ? `<p class="small muted">${esc(calName || 'Google Calendar')}${o.rec ? ' · repeats, changes apply to this day only' : ''}${o.gm ? ' · added from Gmail, edit it in Google Calendar' : ro ? ' · read only' : ''}</p>` : ''}
    ${loc && loc.toGoogle ? '<p class="small muted">Goes to Google Calendar next time it connects.</p>' : ''}
    ${o && o.src === 'l' && o.rep ? '<p class="small muted">Repeats. Changes apply to every day it repeats.</p>' : ''}
    <div class="sh-acts">${o && !ro ? `<button type="button" class="txt danger" data-act="del-event" data-k="${esc(o.key)}">Delete</button>` : '<span></span>'}${ro ? '' : `<button class="txt strong">${isNew ? 'Add event' : 'Save'}</button>`}</div></form>`;
}

/* the current time written the way a time box shows it on this device (13:05 or 1:05 PM) */
const nowClock = () => { const d = new Date(), h23 = /h2[34]/.test(new Intl.DateTimeFormat([], { hour: 'numeric' }).resolvedOptions().hourCycle || ''); return h23 ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
const nextHalfHour = () => { const d = new Date(); return m2hm(Math.min(Math.ceil((d.getHours() * 60 + d.getMinutes() + 1) / 30) * 30, 23 * 60)); };
function listOpts(sel) {
  const ps = live('projects').sort((a, b) => byOrder(a, b));
  return opts([[LIFE, 'To-dos'], [INBOX, 'Ideas'], ...ps.map(p => [p.id, p.name || 'Untitled'])], sel || LIFE);
}
/* ---------- settings, phone first ---------- */
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const SYNC_CMD = 'git clone https://github.com/YamKabakov/dashboard.git ~/dashboard && node ~/dashboard/sync/server.js setup';
function stSync() {
  const on = !!(cfg.mac && cfg.code), s = sync$.state;
  return { on, tone: !on ? 'off' : s === 'ok' ? 'ok' : s === 'error' ? 'err' : s === 'offline' ? 'warn' : 'mid', line: on ? SYNC_TEXT()[s] : 'Not set up' };
}
function stG() {
  const on = gOn(), cals = (G.cache.cals || []).filter(c => c.selected), n = cals.filter(c => !(ui.gHide || {})[c.id]).length;
  return { on, cals, tone: !on ? 'off' : G.err ? 'err' : gValid() || gAuto() ? 'ok' : 'warn', line: !on ? (cfg.gClient ? 'Ready to connect' : 'Not set up') : G.err ? 'Needs a look' : `${n} calendar${n === 1 ? '' : 's'}` };
}
const sdot = (t, live) => `<i class="sdot${live ? ' js-sdot' : ''} ${t}" aria-hidden="true"></i>`;
const chv = () => icon('back', 'ic chv');
const choice = (act, key, list, cur) => `<span class="choice" role="group">${list.map(([k, l]) => `<button type="button" class="${k === cur ? 'on' : ''}" data-act="${act}" data-${key}="${k}" aria-pressed="${k === cur}">${l}</button>`).join('')}</span>`;
/* phones and computers each have a new look; it is kept on this device only, and off until someone turns it on */
const isPhone = () => matchMedia('(max-width: 820px)').matches;
const unitChoice = () => choice('gy-unit', 'u', [['lb', 'lb'], ['kg', 'kg']], unit());
const wkChoice = () => choice('wk0', 'w', [['0', 'Sunday'], ['1', 'Monday']], String(wk0()));
const OPEN_TO = [['home', 'Today'], ['projects', 'Lists'], ['calendar', 'Calendar'], ['gym', 'Gym']];
const openTo = () => OPEN_TO.some(x => x[0] === cfg.openTo) ? cfg.openTo : 'home';
const openChoice = () => choice('open-to', 'v', OPEN_TO, openTo());
const themeChoice = () => choice('theme', 't', [['light', 'Light'], ['dark', 'Dark'], ['system', 'Auto']], cfg.theme);
const copyBox = t => `<span class="cmd"><code>${esc(t).replace(/(\/+)/g, "$1<wbr>")}</code><button type="button" class="cpy" data-act="copy" data-copy="${esc(t)}">Copy</button></span>`;
const backupBtns = () => `<span class="sacts"><button type="button" data-act="export">Export</button><label>Import<input type="file" accept="application/json,.json" data-act-change="import" hidden></label></span>`;
const installLine = () => installed() ? '' : `<p class="shint">${icon('plus', 'ic')}<span>Install: in Safari tap <b>Share</b>, then <b>Add to Home Screen</b>.</span></p>`;
const keysLine = () => `<p class="skeys"><b>/</b> search <b>a</b> add <b>n</b> new project <b>g</b> then <b>h p c i y</b> to jump <b>m w d</b> calendar view <b>Esc</b> close</p>`;
const setHead = () => `<div class="pbar"><a class="backlink" href="#home">${icon('back')}Today</a></div><div class="head"><h1>Settings</h1></div>`;

const SYNC_STEPS = () => [
  ['On your Mac, in Terminal', copyBox(SYNC_CMD)],
  ['Trust your Mac', 'AirDrop the certificate it shows to this phone and install it. Then turn it on in General › About › Certificate Trust Settings.'],
  ['Paste the sync link', `<form class="pastef" data-form="mac"><input type="text" name="l" placeholder="Sync link from your Mac" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="url" enterkeyhint="go" aria-label="Sync link"><button type="button" data-act="paste-link">Paste</button></form>`]];
const G_STEPS = () => [
  ['Make a Google Cloud project', `Then turn on the <a href="https://console.cloud.google.com/apis/library/calendar-json.googleapis.com" target="_blank" rel="noopener">Calendar API</a> for it. <a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noopener">Open Google Cloud</a>`],
  ['Set up the consent screen', 'External, then Publish app under Audience, so the connection never runs out. Google calls the app unverified once: tap Advanced and go on.'],
  ['Create a Web client', `With this origin ${copyBox(location.origin)}`],
  cfg.gClient ? ['Connect', `<span class="sacts"><button type="button" class="strong" data-act="g-auth" data-first="1">Connect Google</button><button type="button" data-act="g-forget">Change Client ID</button></span>`]
    : ['Paste the Client ID and secret', gCfgForm(true)]];
/* the secret stays on this device; with it the calendar syncs on its own */
const gCfgForm = withId => `<form class="pastef gcf" data-form="gcfg">${withId ? '<input type="text" name="gc" placeholder="Client ID" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="next" aria-label="Client ID">' : ''}<input type="text" name="gs" placeholder="Client secret" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-label="Client secret"><button>Save</button></form>`;
const steps = list => `<ol class="steps">${list.map(([h, b]) => `<li><b>${h}</b><div>${b}</div></li>`).join('')}</ol>`;

function syncBody() {
  const s = stSync();
  if (!s.on) return steps(SYNC_STEPS());
  return `<p class="sbig">${sdot(s.tone, 1)}<span class="js-sst">${esc(s.line)}</span></p>
    <p class="small muted">With ${esc(macName())}, whenever you're both on the same Wi-Fi.</p>
    <p class="small ${sync$.state === 'error' ? 'late' : 'muted'}" id="set-msg"${sync$.msg && s.tone !== 'ok' ? '' : ' hidden'}>${esc(sync$.msg)}</p>
    <div class="sacts"><button type="button" class="strong" data-act="sync-now">Sync now</button><button type="button" class="danger" data-act="mac-off">Disconnect</button></div>`;
}
function gSetBody() {
  const g = stG();
  if (!g.on) return steps(G_STEPS());
  return `${G.err ? `<p class="small late">${esc(G.err)}</p>` : ''}
    <div class="scals">${g.cals.map(c => `<label class="calrow"><input type="checkbox" class="ck" data-act-change="g-cal" data-c="${esc(c.id)}"${(ui.gHide || {})[c.id] ? '' : ' checked'}><i style="background:${esc(c.color)}"></i>${esc(c.name)}</label>`).join('')}</div>
    <label class="fld"><span>New events</span><select data-act-change="g-default">${opts(g.cals.filter(c => c.write).map(c => [c.id, c.name, c.color]), ui.gDefault || (g.cals.find(c => c.primary) || {}).id)}</select></label>
    ${gAuto() ? '<p class="small muted">Syncs on its own, whenever the app is open.</p>' : cfg.gSecret ? '<p class="small muted">Connect once more so it syncs on its own from now on.</p>' : `<p class="small muted">Syncs after a tap every hour. Paste the Client secret from Google Cloud to make it sync on its own.</p>${gCfgForm(false)}`}
    <div class="sacts">${gAuto() ? '' : `<button type="button" class="strong" data-act="g-auth"${cfg.gSecret ? ' data-first="1"' : ''}>${cfg.gSecret ? 'Connect once more' : 'Reconnect'}</button>`}<button type="button" class="danger" data-act="g-off">Disconnect</button></div>`;
}
function setSheet(kind) {
  if (kind === 'set-sync') { const s = stSync(); return `<div class="grab"></div><h3>Mac sync</h3>${s.on ? '' : '<p class="small muted ssub">One-time setup on your Mac. Nothing goes to the cloud.</p>'}${syncBody()}`; }
  if (kind === 'set-g') { const g = stG(); return `<div class="grab"></div><h3>Google Calendar</h3>${g.on ? '' : '<p class="small muted ssub">One-time setup. Your calendar stays between this device and Google.</p>'}${gSetBody()}`; }
  return '';
}

/* one list: every setting is a row, Mac sync and Google open a sheet */
function vSettings() {
  const s = stSync(), g = stG();
  return `${setHead()}<div class="settings"><div class="scard"><div class="sk">CONNECTED</div>
    <button type="button" class="srow" data-act="set-open" data-k="set-sync"><span class="sl">Mac sync</span><span class="sv2">${sdot(s.tone, 1)}<span class="js-sst">${esc(s.line)}</span></span>${chv()}</button>
    <button type="button" class="srow" data-act="set-open" data-k="set-g"><span class="sl">Google Calendar</span><span class="sv2">${sdot(g.tone)}${esc(g.line)}</span>${chv()}</button>
  </div><div class="lbl2">THE APP</div><div class="srows">
    <div class="srow"><span class="sl">Open to</span>${openChoice()}</div>
    <div class="srow"><span class="sl">Week starts</span>${wkChoice()}</div>
    <div class="srow"><span class="sl">Weights</span>${unitChoice()}</div>
    <div class="srow"><span class="sl">New look</span>${choice('look', 'l', [['0', 'Off'], ['1', 'On']], '0')}</div>
  </div><div class="lbl2">YOUR DATA</div><div class="srows">
    <div class="srow"><span class="sl">Backup file</span>${backupBtns()}</div>
  </div>${installLine()}${keysLine()}</div>`;
}
/* ---------- custom dropdowns: the native select stays hidden and keeps the value ---------- */
const CHEV = '<svg class="chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3"/></svg>';
const TICK = '<svg class="tick" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>';
function selLabel(s) {
  const b = s._btn; if (!b) return;
  const o = s.options[s.selectedIndex];
  b.querySelector('.sv').innerHTML = (o && o.dataset.c ? `<i class="cdot" style="background:${esc(okColor(o.dataset.c))}"></i>` : '') + esc(o ? o.textContent : '');
}
function enhanceSelects(root = document) {
  for (const s of $$('select', root)) {
    if (s._btn && s._btn.isConnected) { selLabel(s); continue; }
    const b = document.createElement('button');
    b.type = 'button'; b.className = ('sel ' + s.className).trim();
    b.setAttribute('aria-haspopup', 'listbox'); b.setAttribute('aria-expanded', 'false');
    const lab = s.getAttribute('aria-label') || s.closest('label')?.querySelector('span')?.textContent;
    if (lab) b.setAttribute('aria-label', lab);
    b.innerHTML = `<span class="sv"></span>${CHEV}`;
    b._sel = s; s._btn = b; s.classList.add('nsel'); s.tabIndex = -1; s.setAttribute('aria-hidden', 'true');
    s.after(b); selLabel(s);
  }
}
let menuEl = null, menuBtn = null;
function closeMenu(refocus) {
  if (!menuEl) return;
  menuEl.remove(); menuEl = null;
  const b = menuBtn; menuBtn = null;
  if (b) { b.setAttribute('aria-expanded', 'false'); if (refocus && b.isConnected) b.focus(); }
}
function openMenu(b) {
  closeMenu();
  const s = b._sel; menuBtn = b;
  const m = document.createElement('div');
  m.className = 'menu' + (s.classList.contains('gy-sel') ? ' gy-menu' : '') + (s.dataset.actChange === 'gy-pick-r' ? ' gy-mc' : ''); m.setAttribute('role', 'listbox');
  m.innerHTML = [...s.options].map((o, i) => `<button type="button" class="opt" role="option" data-i="${i}" aria-selected="${o.selected}"${o.disabled ? ' disabled' : ''}>${o.dataset.c ? `<i class="cdot" style="background:${esc(okColor(o.dataset.c))}"></i>` : ''}<span>${esc(o.textContent)}</span>${TICK}</button>`).join('');
  if (s.dataset.search) {
    m.insertAdjacentHTML('afterbegin', `<div class="msearch"><input type="search" placeholder="${esc(s.dataset.search)}" aria-label="${esc(s.dataset.search)}" autocomplete="off" enterkeyhint="go"></div>`);
    m.insertAdjacentHTML('beforeend', '<p class="mnone" hidden>No matches</p>');
    const q = m.querySelector('.msearch input');
    q.addEventListener('input', () => {
      const t = q.value.trim().toLowerCase(); let n = 0;
      for (const o of m.querySelectorAll('.opt')) { const hit = !t || o.textContent.toLowerCase().includes(t); o.hidden = !hit; if (hit) n++; }
      m.querySelector('.mnone').hidden = n > 0;
    });
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const f = m.querySelector('.opt:not([hidden]):not([disabled])'); if (f) pickOpt(+f.dataset.i); } });
  }
  document.body.append(m); menuEl = m;
  b.setAttribute('aria-expanded', 'true');
  const r = b.getBoundingClientRect(), W = innerWidth, H = innerHeight;
  m.style.minWidth = Math.max(r.width, 190) + 'px';
  const mw = m.offsetWidth, mh = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(r.left - 6, W - mw - 8)) + 'px';
  const below = H - r.bottom - 8, above = r.top - 8;
  if (mh <= below || below >= above) { m.style.top = (r.bottom + 4) + 'px'; m.style.maxHeight = Math.max(120, below - 4) + 'px'; }
  else { m.style.maxHeight = Math.max(120, above - 4) + 'px'; m.style.top = Math.max(8, r.top - 4 - Math.min(mh, above - 4)) + 'px'; }
  const on = m.querySelector('[aria-selected=true]') || m.querySelector('.opt:not([disabled])');
  if (on) { on.focus({ preventScroll: true }); if (on.scrollIntoView) on.scrollIntoView({ block: 'nearest' }); }
  /* on a computer the search box takes the typing; on a phone it waits for a tap so the keyboard doesn't cover the list */
  if (s.dataset.search && matchMedia('(hover: hover)').matches) m.querySelector('.msearch input').focus({ preventScroll: true });
}
function pickOpt(i) {
  const b = menuBtn, s = b && b._sel; if (!s) return;
  const moved = s.selectedIndex !== i;
  s.selectedIndex = i; selLabel(s); closeMenu(true);
  if (moved) s.dispatchEvent(new Event('change', { bubbles: true }));
}
document.addEventListener('click', e => {
  const o = e.target.closest('.menu .opt');
  if (o) { e.preventDefault(); e.stopPropagation(); pickOpt(+o.dataset.i); return; }
  const b = e.target.closest('button.sel');
  if (b && b._sel) { e.preventDefault(); e.stopPropagation(); if (menuBtn === b) closeMenu(true); else openMenu(b); return; }
  if (menuEl && !e.target.closest('.menu')) closeMenu();
}, true);
document.addEventListener('keydown', e => {
  if (menuEl && menuEl.contains(document.activeElement)) {
    const os = $$('.opt:not([disabled]):not([hidden])', menuEl), i = os.indexOf(document.activeElement), inQ = document.activeElement.matches('.msearch input');
    const to = k => { e.preventDefault(); e.stopPropagation(); if (os[k]) os[k].focus(); };
    if (e.key === 'ArrowDown') to(Math.min(i + 1, os.length - 1));
    else if (e.key === 'ArrowUp') to(Math.max(i - 1, 0));
    else if (e.key === 'Home' && !inQ) to(0);
    else if (e.key === 'End' && !inQ) to(os.length - 1);
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(true); }
    else if (e.key === 'Tab') closeMenu(true);
    return;
  }
  const b = e.target.closest ? e.target.closest('button.sel') : null;
  if (b && b._sel && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); openMenu(b); }
}, true);
let growW = innerWidth;
addEventListener('resize', () => { closeMenu(); if (innerWidth !== growW) { growW = innerWidth; $$('textarea.ta').forEach(grow); } });
matchMedia('(max-width: 820px)').addEventListener('change', () => { const r = route(); if (r.v === 'gym' && r.sub === 'data') renderView(); });
document.addEventListener('scroll', e => { if (menuEl && !menuEl.contains(e.target)) closeMenu(); }, true);
new MutationObserver(() => { if ($('select:not(.nsel)')) enhanceSelects(); }).observe(document.body, { childList: true, subtree: true });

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
const gyClock = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600); return h ? `${h}:${pad(Math.floor(s % 3600 / 60))}:${pad(s % 60)}` : fmtClock(s); };
const repTop = s => { const m = String(s || '').match(/(\d+)\D*(\d+)?/); return m ? +(m[2] || m[1]) : 0; };
const workouts = () => live('workouts').sort((a, b) => (b.start || 0) - (a.start || 0));
const doneWorkouts = () => workouts().filter(w => w.end);
const liveWorkout = () => workouts().find(w => !w.end);
const routinesList = () => live('routines').sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.createdAt || 0) - (b.createdAt || 0));
const wDay = w => ymd(new Date(w.start || w.createdAt || now()));
const doneSets = it => (it.sets || []).filter(s => s.done);
function wStats(w) {
  let sets = 0, all = 0;
  for (const it of w.items || []) for (const s of it.sets || []) { all++; if (s.done) sets++; }
  return { sets, all, mins: Math.max(1, Math.round(((w.end || now()) - (w.start || now())) / 60e3)) };
}
/* the last finished session of a lift, for the grey "last time" numbers */
function lastOf(ex, before = Infinity) {
  for (const wo of doneWorkouts()) { if ((wo.start || 0) >= before) continue; const it = (wo.items || []).find(i => i.ex === ex && doneSets(i).length); if (it) return { wo, it }; }
  return null;
}
const setTxt = (k, s) => k === 't' ? [s.t ? `${fmtN(num(s.t))} min` : '', s.d ? `${fmtN(num(s.d))} ${dist()}` : ''].filter(Boolean).join(' · ')
  : k === 'b' ? `${fmtN(num(s.r))} reps${num(s.w) > 0 ? ` +${fmtN(num(s.w))}` : ''}`
  : (num(s.w) ? `${fmtN(num(s.w))} × ${fmtN(num(s.r))}` : `${fmtN(num(s.r))} reps`);
/* the boxes a set row shows: weight and reps (body weight: weight added, optional), minutes and distance for cardio */
const setFields = k => k === 't' ? ['t', 'd'] : ['w', 'r'];
function lastDone(rid) { const w = doneWorkouts().find(x => x.routine === rid); return w ? w.start : 0; }
const agoDay = ms => { if (!ms) return 'Not done yet'; const d = ymd(new Date(ms)), n = -dayDiff(d); return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : n < 7 ? WDAY[parseDay(d).getDay()] : fmtDay(d); };
const lastLow = ms => { if (!ms) return 'Not done yet'; const a = agoDay(ms); return 'Last done ' + (/^(Today|Yesterday)$/.test(a) ? a.toLowerCase() : a); };
const routineLine = r => (r.items || []).map(i => exOf(i.ex).name).join(', ') || 'No exercises yet';
function startWorkout(rid) {
  const cur = liveWorkout(); if (cur) { go('#gym/w/' + cur.id); return; }
  const r = rid ? get('routines', rid) : null;
  const items = r ? (r.items || []).map(i => ({ ex: i.ex, target: i.reps || '', sets: Array.from({ length: Math.max(1, +i.sets || 3) }, () => ({ w: '', r: '', done: false })) })) : [];
  const w = put('workouts', { id: uid(), name: r ? r.name : 'Workout', routine: r ? r.id : '', start: now(), end: 0, items, notes: '', createdAt: now() });
  go('#gym/w/' + w.id);
}
const newRoutine = () => { const r = put('routines', { id: uid(), name: '', items: [], order: Math.max(0, ...routinesList().map(x => x.order || 0)) + 10, createdAt: now() }); go('#gym/r/' + r.id); setTimeout(() => $('#r-name')?.focus(), 40); };

function histRow(w) {
  const st = wStats(w), names = (w.items || []).map(it => exOf(it.ex).name);
  return `<a class="gy-h" href="#gym/w/${w.id}" data-sdel="workout|${w.id}"><span class="gy-hd"><b>${parseDay(wDay(w)).getDate()}</b>${WDAY[parseDay(wDay(w)).getDay()].slice(0, 3)}</span><span class="gy-ht"><span class="nm">${esc(w.name || 'Workout')}</span><span class="ps">${fmtDur(st.mins)} · ${plural(st.sets, 'set')}${names.length ? ' · ' + esc(names.join(', ')) : ''}</span></span></a>`;
}
function historyBlock(list) {
  let out = '', last = '';
  for (const w of list) { const d = parseDay(wDay(w)), m = `${MONTHS[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`; if (m !== last) { out += `<div class="gl gy-mo">${m}</div>`; last = m; } out += histRow(w); }
  return out || '<p class="empty">Finished workouts show up here.</p>';
}

/* the routine shown in the picker: the one picked, else the one done longest ago */
function gyPicked() {
  const rs = routinesList();
  if (ui.gyPick === 'custom') return 'custom';
  if (ui.gyPick && rs.some(r => r.id === ui.gyPick)) return ui.gyPick;
  if (!rs.length) return 'custom';
  return rs.slice().sort((a, b) => lastDone(a.id) - lastDone(b.id))[0].id;
}
const topSet = it => doneSets(it).reduce((m, s) => (num(s.w) > num(m.w) || (num(s.w) === num(m.w) && num(s.r) > num(m.r)) ? s : m), doneSets(it)[0]);
function vGym(r) {
  if (r.sub === 'w') return vWorkout(r.id);
  if (r.sub === 'r') return vRoutine(r.id);
  if (r.sub === 'f') return vGymFinish(r.id);
  if (r.sub === 'data') return vGymData();
  if (r.sub === 'plan') return vGymPlan();
  if (r.sub === 'book') return vGymBook();
  return vGymHome();
}
/* weight graphs per lift */
const svgE = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const GY_RANGES = { '3M': 91, '6M': 182, '1Y': 365, All: Infinity };
function liftLog(ex) {
  /* every finished session of a lift: its heaviest set (most reps on a tie); for body weight lifts, the set with the most reps. v is what the graph plots */
  const out = [], bw = exOf(ex).kind === 'b';
  for (const w of doneWorkouts().slice().reverse()) for (const it of w.items || []) {
    if (it.ex !== ex) continue;
    let b = null;
    for (const s of doneSets(it)) {
      const kg = Math.max(num(s.w), 0), r = Math.round(num(s.r)); if (r <= 0) continue;
      if (!b || (bw ? r > b.r || (r === b.r && kg > b.w) : kg > b.w || (kg === b.w && r > b.r))) b = { w: kg, r };
    }
    if (b) out.push({ t: w.start, d: wDay(w), w: b.w, r: b.r, v: bw ? b.r : b.w });
  }
  return out;
}
function liftChart(log, k = 'w') {
  const W = matchMedia('(max-width: 820px)').matches ? 380 : 640, H = 200, L = 38, R = 16, T = 14, B = 26;
  let lo = Math.min(...log.map(e => e.v)), hi = Math.max(...log.map(e => e.v));
  const raw = Math.max(hi - lo, 4) / 3, mag = Math.pow(10, Math.floor(Math.log10(raw)));
  /* reps are whole numbers, so their grid skips 2.5 steps */
  const st = (k === 'b' ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10]).map(m => m * mag).find(v => v >= raw);
  lo = Math.floor((lo - st * 0.4) / st) * st; hi = Math.ceil((hi + st * 0.4) / st) * st; if (lo < 0) lo = 0; if (hi === lo) hi = lo + st;
  const t0 = log[0].t, t1 = log[log.length - 1].t, span = Math.max(t1 - t0, 1);
  const x = t => log.length === 1 ? L + (W - L - R) / 2 : L + (t - t0) / span * (W - L - R), y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  let g = '';
  for (let v = lo; v <= hi + 1e-9; v += st) g += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text class="yl" x="${L - 8}" y="${(y(v) + 4).toFixed(1)}">${fmtN(v)}</text>`;
  const ticks = log.length === 1 ? [log[0]] : [log[0], log[Math.floor((log.length - 1) / 2)], log[log.length - 1]];
  const seenT = new Set();
  for (const e of ticks) { if (seenT.has(e.d)) continue; seenT.add(e.d); const a = e === log[0] && log.length > 1 ? 'start' : e === log[log.length - 1] && log.length > 1 ? 'end' : 'middle'; g += `<text class="xl" x="${x(e.t).toFixed(1)}" y="${H - 6}" text-anchor="${a}">${svgE(fmtDay(e.d))}</text>`; }
  /* each point: x, y, the set, the day; read back by the drag readout */
  const pts = log.map(e => [+x(e.t).toFixed(1), +y(e.v).toFixed(1), setTxt(k, e), fmtDay(e.d)]);
  if (pts.length > 1) g += `<polyline class="ml" points="${pts.map(p => p[0] + ',' + p[1]).join(' ')}"/>`;
  const last = pts[pts.length - 1];
  g += `<line class="cx" x1="${last[0]}" x2="${last[0]}" y1="${T}" y2="${H - B}" opacity="0"/><circle class="cd" cx="${last[0]}" cy="${last[1]}" r="4.6"/>`;
  return `<div class="gy-rdo"><b>${esc(last[2])}</b><span>${esc(last[3])}</span></div>
    <svg class="gy-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${k === 'b' ? 'Most reps' : 'Heaviest set'} each session, latest ${svgE(last[2])}" data-pts="${esc(JSON.stringify(pts))}">${g}</svg>`;
}
/* drag or hover across a lift graph to read any session; letting go goes back to the latest */
function gyScrub(svg, cx) {
  const pts = svg._pts || (svg._pts = JSON.parse(svg.dataset.pts)), r = svg.getBoundingClientRect(), vx = cx == null ? Infinity : (cx - r.left) / r.width * svg.viewBox.baseVal.width;
  const p = cx == null ? pts[pts.length - 1] : pts.reduce((a, b) => Math.abs(b[0] - vx) < Math.abs(a[0] - vx) ? b : a);
  const ln = svg.querySelector('.cx'), dot = svg.querySelector('.cd'), ro = svg.previousElementSibling;
  ln.setAttribute('x1', p[0]); ln.setAttribute('x2', p[0]); ln.setAttribute('opacity', cx == null ? 0 : 1);
  dot.setAttribute('cx', p[0]); dot.setAttribute('cy', p[1]);
  ro.firstElementChild.textContent = p[2]; ro.lastElementChild.textContent = p[3];
}
let gyScrubbing = null;
document.addEventListener('pointerdown', e => { const c = e.target.closest && e.target.closest('.gy-chart'); if (c) { gyScrubbing = c; gyScrub(c, e.clientX); } });
document.addEventListener('pointermove', e => {
  const c = e.target.closest && e.target.closest('.gy-chart');
  if (c && (e.pointerType === 'mouse' || gyScrubbing === c)) { gyScrubbing = c; gyScrub(c, e.clientX); }
  else if (gyScrubbing && e.pointerType === 'mouse') { if (gyScrubbing.isConnected) gyScrub(gyScrubbing); gyScrubbing = null; }
});
for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, e => { if (gyScrubbing && e.pointerType !== 'mouse') { if (gyScrubbing.isConnected) gyScrub(gyScrubbing); gyScrubbing = null; } });
/* a workout, live or finished: each set is weight and reps, with last time's numbers in grey */
function setRow(w, ii, si, rec = -1) {
  const it = w.items[ii], s = it.sets[si], k = exOf(it.ex).kind, prev = lastOf(it.ex, w.start), ps = prev ? doneSets(prev.it)[si] || null : null;
  const beat = s.done && ps && k !== 't' && gyScore(k, s) > gyScore(k, ps) + 1e-9, key = `${w.id}|${ii}|${si}|${s.w}|${s.r}`;
  const isRec = rec === si, recH = isRec && !w.end ? `<span class="g-rec${gyRecSeen.has(key) ? '' : ' slam'}" aria-label="New record">RECORD<b>${esc(setTxt(k, s))}</b></span>` : '';
  if (recH) gyRecSeen.add(key);
  const b = f => `data-gy="${w.id}|${ii}|${si}|${f}"`, fs = setFields(k);
  const ph = { t: ps ? fmtN(num(ps.t)) : 'min', d: ps ? fmtN(num(ps.d)) : dist(), w: k === 'b' ? (ps && num(ps.w) ? fmtN(num(ps.w)) : '+0') : ps ? fmtN(num(ps.w)) : unit(), r: ps ? fmtN(num(ps.r)) : (repTop(it.target) || 'reps') };
  const lbl = { t: 'Minutes', d: dist(), w: unit(), r: 'Reps' };
  const ins = fs.map((f, i) => `<input class="gy-in" inputmode="${f === 'r' ? 'numeric' : 'decimal'}" enterkeyhint="${i < fs.length - 1 ? 'next' : 'done'}" value="${esc(s[f] ?? '')}" placeholder="${esc(ph[f])}" ${b(f)} aria-label="${lbl[f]}">`).join('');
  return `<div class="gy-set${s.done ? ' on' : ''}${beat ? ' beat' : ''}${isRec && w.end ? ' rec' : ''}" data-sdel="set|${w.id}|${ii}|${si}">${recH}<span class="gy-sn"${beat ? ' title="Beat last time"' : ''}>${si + 1}</span><span class="gy-prev">${isRec && w.end ? '<em class="rtag">Record</em>' : ps ? esc(setTxt(k, ps)) : '—'}</span>${ins}<span class="gy-ck"><input type="checkbox" class="ck" data-act="gy-done" ${b('done')}${s.done ? ' checked' : ''} aria-label="Set done"></span></div>`;
}
const gyRecSeen = new Set();
function exBlock(w, ii) {
  const it = w.items[ii], x = exOf(it.ex), k = x.kind, prev = k === 't' ? null : lastOf(it.ex, w.start), pd = prev ? doneSets(prev.it) : [];
  /* what to beat: last time's best set, plus one rep or one plate step */
  let aim = '', meter = '', rec = -1;
  if (prev && pd.length) {
    const t = topOf(k, prev.it) || pd[0], inc = unit() === 'kg' ? 2.5 : 5, tw = num(t.w), tr = num(t.r);
    if (!w.end && tr > 0) aim = `<p class="g-aim">Beat <b>${esc(setTxt(k, t))}</b>: ${k === 'b' || !tw ? `aim for ${fmtN(tr + 1)} reps` : `aim for ${fmtN(tw)} × ${fmtN(tr + 1)} or ${fmtN(tw + inc)} × ${fmtN(tr)}`}</p>`;
    const n = Math.min(pd.length, it.sets.length), b = it.sets.slice(0, n).filter((s, i) => s.done && gyScore(k, s) > gyScore(k, pd[i]) + 1e-9).length;
    meter = `<span class="g-meter" title="Sets that beat last time">${Array.from({ length: n }, (_, i) => `<i class="${i < b ? 'on' : ''}"></i>`).join('')}<span>${b} of ${n}</span></span>`;
  }
  if (k !== 't') {
    const hb = histBest(it.ex, w.start);
    if (hb > 0) { let bs = hb; it.sets.forEach((s, i) => { if (s.done && gyScore(k, s) > bs + 1e-9) { bs = gyScore(k, s); rec = i; } }); }
  }
  return `<section class="gy-ex" data-ii="${ii}"><div class="gy-exh"><button class="gy-exn" data-act="gy-ex" data-id="${esc(it.ex)}">${esc(x.name)}</button>${it.target && !meter ? `<span class="muted small">${it.sets.length} × ${esc(it.target)}</span>` : ''}${meter}<button class="ibtn sm gy-exm" data-act="gy-ex-menu" data-id="${w.id}" data-i="${ii}" aria-label="Exercise options">${icon('more')}</button></div>${aim}
  <div class="gy-sets"><div class="gy-cols-h"><span>Set</span><span>Last time</span><span>${k === 't' ? 'Min' : k === 'b' ? '+' + unit() : unit()}</span><span>${k === 't' ? dist() : 'Reps'}</span><span></span></div>${it.sets.map((_, si) => setRow(w, ii, si, rec)).join('')}</div>
  <button class="txt gy-add" data-act="gy-add-set" data-id="${w.id}" data-i="${ii}">+ Add set</button></section>`;
}
function vWorkout(id) {
  const w = get('workouts', id);
  if (!w) return `<div class="empty">This workout was deleted. <a href="#gym">Back to Gym</a></div>`;
  const st = wStats(w);
  const sub = w.end ? `${longDay(wDay(w))} · ${fmtT(w.start)} · ${fmtDur(st.mins)}` : `Started ${fmtT(w.start)}`;
  return `<div class="gym gy-w">
  <div class="pbar"><a class="backlink" href="#gym">${icon('back')}Gym</a>${w.end ? `<button class="ibtn" data-act="gy-w-menu" data-id="${w.id}" aria-label="Workout options">${icon('more')}</button>` : `<button class="txt strong gy-fin" data-act="gy-finish" data-id="${w.id}">Finish</button>`}</div>
  <input class="ptitle" type="text" value="${esc(w.name)}" placeholder="Workout" data-bind="workouts|${w.id}|name" aria-label="Workout name" autocomplete="off">
  <div class="gy-stat">${w.end ? '' : `<span class="gy-clock gy-bigc" data-since="${w.start}">${gyClock((now() - w.start) / 1000)}</span>`}<span>${sub}</span><span>${w.end ? plural(st.sets, 'set') : `${st.sets} of ${st.all} sets`}</span></div>
  ${(w.items || []).map((_, ii) => exBlock(w, ii)).join('')}
  <button class="line-add gy-addex" data-act="gy-pick" data-id="${w.id}"><span aria-hidden="true">+</span>Add exercise</button>
  <textarea class="bare ta gy-notes" rows="1" data-bind="workouts|${w.id}|notes" placeholder="Notes about this workout" aria-label="Workout notes">${esc(w.notes || '')}</textarea>
  ${w.end ? '' : `<div class="gy-foot"><button class="txt danger" data-act="gy-discard" data-id="${w.id}">Discard workout</button><button class="txt strong" data-act="gy-finish" data-id="${w.id}">Finish workout</button></div>`}
  </div>`;
}

/* a routine: which exercises, how many sets, and the reps you aim for */
function vRoutine(id) {
  const r = get('routines', id);
  if (!r) return `<div class="empty">This routine was deleted. <a href="#gym">Back to Gym</a></div>`;
  return `<div class="gym gy-ro"><div class="pbar"><a class="backlink" href="#gym">${icon('back')}Gym</a><button class="ibtn" data-act="gy-r-menu" data-id="${id}" aria-label="Routine options">${icon('more')}</button></div>
  <input id="r-name" class="ptitle" type="text" value="${esc(r.name)}" placeholder="Routine name" data-bind="routines|${id}|name" aria-label="Routine name" autocomplete="off">
  <div class="gy-stat"><span>${plural((r.items || []).length, 'exercise')}</span><span>${lastLow(lastDone(id))}</span></div>
  ${(r.items || []).length ? `<div class="gy-ri-h"><span>Exercise</span><span>Sets</span><span>Reps</span><span></span></div>` : ''}
  <div data-sort="ritem|${id}">${(r.items || []).map((i, k) => `<div class="gy-ri" data-rid="${k}" data-sdel="ritem|${id}|${k}"><button class="gy-exn" data-act="gy-ri-menu" data-id="${id}" data-i="${k}">${esc(exOf(i.ex).name)}<small>${esc(exOf(i.ex).muscle)}</small></button><input class="gy-in" inputmode="numeric" value="${esc(i.sets ?? 3)}" data-gyr="${id}|${k}|sets" aria-label="Sets"><input class="gy-in" inputmode="text" value="${esc(i.reps ?? '')}" placeholder="8-10" data-gyr="${id}|${k}|reps" aria-label="Reps"><button class="ibtn sm" data-act="gy-ri-del" data-id="${id}" data-i="${k}" aria-label="Remove">✕</button>${GRIP}</div>`).join('')}</div>
  <button class="line-add gy-addex" data-act="gy-pick" data-id="${id}" data-r="1"><span aria-hidden="true">+</span>Add exercise</button>
  <div class="gy-foot"><span></span><button class="txt strong" data-act="gy-start" data-id="${id}"${(r.items || []).length ? '' : ' disabled'}>Start this routine</button></div></div>`;
}

/* sheets: pick an exercise, an exercise's past sessions, options */
function exPickSheet(target, isRoutine) {
  const q = (ui.gyq || '').toLowerCase(), list = allEx().filter(x => !q || x.name.toLowerCase().includes(q) || x.muscle.toLowerCase().includes(q));
  const grp = MUSCLES.map(m => { const xs = list.filter(x => x.muscle === m); return xs.length ? `<div class="gl">${m}</div>${xs.map(x => `<button class="gy-pk" data-act="gy-pick-ex" data-id="${esc(target)}" data-x="${esc(x.id)}" data-r="${isRoutine ? 1 : ''}"><span>${esc(x.name)}</span>${lastOf(x.id) ? `<small>${agoDay(lastOf(x.id).wo.start)}</small>` : ''}</button>`).join('')}` : ''; }).join('');
  return `<div class="grab"></div><h3>Add exercise</h3><input type="search" class="search gy-q" placeholder="Search exercises" value="${esc(ui.gyq || '')}" data-gyq autocomplete="off" data-autofocus>
  <div class="gy-pklist">${grp || ''}${q ? `<form class="gy-new" data-form="gy-new-ex" data-id="${esc(target)}" data-r="${isRoutine ? 1 : ''}"><span>Add <b>${esc(ui.gyq)}</b> as</span><select name="m">${opts(MUSCLES, 'Chest')}</select><select name="k">${opts([['w', 'Weight × reps'], ['b', 'Body weight'], ['t', 'Time and distance']], 'w')}</select><button class="txt strong">Add</button></form>` : ''}</div>`;
}
function exSheet(id) {
  const x = exOf(id), k = x.kind, sess = [];
  for (const w of doneWorkouts()) for (const it of w.items || []) if (it.ex === id && doneSets(it).length) sess.push({ w, it });
  return `<div class="grab"></div><h3>${esc(x.name)}</h3><p class="muted small gy-sm">${esc(x.muscle)}${sess.length ? ` · ${plural(sess.length, 'session')}` : ''}</p>
  ${sess.length ? `<div class="gy-sess">${sess.slice(0, 12).map(s => `<div><span class="um">${fmtDay(wDay(s.w))}</span><span>${doneSets(s.it).map(z => esc(setTxt(k, z))).join(', ')}</span></div>`).join('')}</div>` : '<p class="empty">No sessions yet.</p>'}`;
}
function menuSheet(kind, id, i) {
  if (kind === 'ex' || kind === 'ri') {
    const o = kind === 'ex' ? get('workouts', id) : get('routines', id), it = o && o.items[i]; if (!it) return '';
    return `<div class="grab"></div><h3>${esc(exOf(it.ex).name)}</h3>
    <div class="sh-acts gy-acts"><button class="txt" data-act="gy-move" data-m="${kind}" data-id="${id}" data-i="${i}" data-d="-1"${i ? '' : ' disabled'}>Move up</button><button class="txt" data-act="gy-move" data-m="${kind}" data-id="${id}" data-i="${i}" data-d="1"${i < o.items.length - 1 ? '' : ' disabled'}>Move down</button><button class="txt" data-act="gy-ex" data-id="${esc(it.ex)}">Past sessions</button><button class="txt danger" data-act="${kind === 'ex' ? 'gy-ex-del' : 'gy-ri-del'}" data-id="${id}" data-i="${i}">Remove</button></div>`;
  }
  if (kind === 'w') return `<div class="grab"></div><h3>Workout</h3><div class="sh-acts"><button class="txt danger" data-act="gy-w-del" data-id="${id}">Delete workout</button><button class="txt" data-act="gy-save-routine" data-id="${id}">Save as routine</button></div>`;
  if (kind === 'r') return `<div class="grab"></div><h3>Routine</h3><div class="sh-acts"><button class="txt danger" data-act="gy-r-del" data-id="${id}">Delete routine</button><button class="txt" data-act="gy-r-dup" data-id="${id}">Duplicate</button></div>`;
  return '';
}

/* ---------- gym: week plan, stamps, body map ---------- */
/* the plan and muscle choices for built-in exercises are kept in the exercises list as kind 'meta' records, so they sync with the Mac like everything else
   (older copies of the app skip them, since they have no muscle group) */
const PLAN_ID = 'gym-plan';
const isMeta = x => x && x.kind === 'meta';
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
  put('exercises', { ...next, hist, id: PLAN_ID, name: 'Gym plan', muscle: '', kind: 'meta', deleted: false }, { view: true });
}
const planVer = p => p.hist && p.hist.length ? p.hist : p.updatedAt ? [{ from: ymd(new Date(p.updatedAt)), mode: p.mode, goal: p.goal, days: p.days || [] }] : [];
function planAt(d, p = gyPlan()) { if (d >= today()) return p; let v = null; for (const h of planVer(p)) if (h.from <= d) v = h; return v; }
const goalAt = (d, p = gyPlan()) => { const v = planAt(d, p); return v ? planGoal({ ...v, days: (v.days || []).map(r => r && get('routines', r) ? r : '') }) : 0; };
const planGoal = p => p.mode === 'days' ? p.days.filter(Boolean).length : +p.goal || 0;
const plannedOn = (d, p = gyPlan()) => { const v = planAt(d, p); if (!v || v.mode !== 'days') return ''; const r = (v.days || [])[parseDay(d).getDay()]; return r && get('routines', r) ? r : ''; };
const planSince = p => { const v = planVer(p); return v.length ? v[0].from : today(); };

/* muscles each exercise works: main, then helps */
const GY_MK = ['chest', 'shoulders', 'triceps', 'biceps', 'forearms', 'abs', 'obliques', 'traps', 'rhomb', 'lats', 'lower', 'glutes', 'abductors', 'adductors', 'quads', 'hams', 'calves'];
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
function cycleMus(id, m) {
  const cur = musOf(id), was = cur.main.includes(m) ? 2 : cur.helps.includes(m) ? 1 : 0;
  const main = cur.main.filter(x => x !== m), helps = cur.helps.filter(x => x !== m);
  if (was === 0) helps.push(m); else if (was === 1) main.push(m);
  const o = D.exercises[id];
  if (LIBM[id]) put('exercises', { ...(o || { createdAt: now() }), id, name: LIBM[id].name, muscle: '', kind: 'meta', main, helps, deleted: false }, { view: true });
  else if (o) { o.main = main; o.helps = helps; put('exercises', o, { view: true }); }
}

/* how good a set is: weight sets by estimated one-rep max, body weight sets by reps (2.5 added counts as a rep), cardio not scored */
const gyScore = (k, s) => { const w = num(s.w), r = num(s.r); if (k === 't' || r <= 0) return 0; if (k === 'b') return r + Math.max(w, 0) / 2.5; return w > 0 ? w * (1 + r / 30) : 0; };
const topOf = (k, it) => doneSets(it).reduce((m, s) => gyScore(k, s) > (m ? gyScore(k, m) : 0) ? s : m, null);
const gyHash = s => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const TIER_RANK = { ink: 0, red: 1, silver: 2, gold: 3, holo: 4 };
const TIER_NAME = { ink: 'Ink', red: 'Red', silver: 'Silver', gold: 'Gold', holo: 'Holo' };
function histBest(ex, before) {
  let b = 0; const k = exOf(ex).kind;
  for (const w of doneWorkouts()) { if ((w.start || 0) >= before) continue; for (const it of w.items || []) if (it.ex === ex) for (const s of doneSets(it)) b = Math.max(b, gyScore(k, s)); }
  return b;
}
/* one pass over every finished workout: its stamp, its records, which weeks were sealed */
let gyC = null;
function gyStats() {
  const ws = doneWorkouts(), p = gyPlan();
  const key = ws.length + ':' + ws.reduce((m, w) => Math.max(m, w.updatedAt || 0), 0) + ':' + p.updatedAt + ':' + wk0() + ':' + live('exercises').length;
  if (gyC && gyC.key === key) return gyC;
  const sealFrom = weekStart(planSince(p)), goal = planGoal(p), best = {}, last = {}, per = {}, weekN = {}, sealed = {};
  let n = 0;
  for (const w of ws.slice().reverse()) {
    let recs = 0, beat = 0, had = 0, skip = 0; const rx = [];
    for (const it of w.items || []) {
      const k = exOf(it.ex).kind; if (k === 't') continue;
      const t = topOf(k, it); if (!t) { skip++; continue; } const sc = gyScore(k, t);
      if (best[it.ex] && sc > best[it.ex] + 1e-9) { recs++; rx.push({ ex: it.ex, s: t }); }
      if (last[it.ex]) { had++; if (sc > last[it.ex] + 1e-9) beat++; }
      best[it.ex] = Math.max(best[it.ex] || 0, sc); last[it.ex] = sc;
    }
    const wk = weekStart(wDay(w)); weekN[wk] = (weekN[wk] || 0) + 1; n++;
    const wg = goalAt(addDays(wk, 6) < today() ? addDays(wk, 6) : today(), p), seal = w.stamp ? !!w.sealed : wg > 0 && wk >= sealFrom && weekN[wk] === wg;
    const tier = TIER_RANK[w.stamp] != null ? w.stamp : gyHash(w.id) % 50 === 0 ? 'holo' : seal ? 'gold' : had && beat === had && !skip ? 'silver' : recs ? 'red' : 'ink';
    if (seal) sealed[wk] = w;
    per[w.id] = { tier, recs, rx, seal, n, beat, had };
  }
  return (gyC = { key, per, sealed, weekN, goal, plan: p, best });
}
const tierOf = w => (gyStats().per[w.id] || {}).tier || 'ink';
const topTier = list => list.map(tierOf).sort((a, b) => TIER_RANK[b] - TIER_RANK[a])[0] || 'ink';

/* stamps: reticles. ink = workout (cyan dot), red = record (diamond), silver = beat last (triangle),
   gold = week sealed (filled ring), holo = the rare one (gold ring with a cyan core) */
const f1 = n => n.toFixed(1);
const polar = (r, a) => [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
let ringId = 0;
const ringTxt = (txt, r, fill) => { const id = 'grt' + (++ringId); return `<defs><path id="${id}" d="M50 50m-${r} 0a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1-${2 * r} 0"/></defs><text class="g-rt" fill="${fill}"><textPath href="#${id}" textLength="${(2 * Math.PI * r - 3).toFixed(1)}" lengthAdjust="spacing">${svgE(txt)}</textPath></text>`; };
const ticks = (n, r1, r2, st, w) => `<path stroke="${st}" stroke-width="${w}" stroke-linecap="round" fill="none" d="${Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, p = polar(r1, a), q = polar(r2, a); return `M${p.map(f1)}L${q.map(f1)}`; }).join('')}"/>`;
const gdots = (n, r, rr, fill) => Array.from({ length: n }, (_, i) => { const p = polar(r, i / n * Math.PI * 2); return `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${rr}" fill="${fill}"/>`; }).join('');
const STC = { ink: '#7fd3ee', red: '#ff4a3d', silver: '#e9f6fb', gold: '#f5b83d', holo: '#f5b83d' };
const RET = (() => { let g = ''; for (let q = 0; q < 4; q++) { const a = polar(44, q * Math.PI / 2 + .2), b = polar(44, (q + 1) * Math.PI / 2 - .2); g += `<path d="M${a.map(f1)}A44 44 0 0 1 ${b.map(f1)}" fill="none" stroke="C" stroke-width="3"/>`; }
  for (let i = 0; i < 24; i++) { const k = i % 6 === 0, a = polar(k ? 28 : 33, Math.PI * 2 * i / 24), b = polar(37, Math.PI * 2 * i / 24); g += `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="C" stroke-width="${k ? 2.5 : 1.2}" opacity="${k ? 1 : .55}"/>`; } return g; })();
const STG = { ink: c => `<circle cx="50" cy="50" r="7" fill="${c}"/>`, red: c => `<polygon points="50,36 60,50 50,64 40,50" fill="${c}"/>`, silver: c => `<polygon points="50,37 63,59 37,59" fill="${c}"/>`,
  gold: c => `<circle cx="50" cy="50" r="17" fill="${c}" fill-opacity=".22" stroke="${c}" stroke-width="2"/><circle cx="50" cy="50" r="7" fill="${c}"/>`,
  holo: c => `<circle cx="50" cy="50" r="17" fill="#7fd3ee" fill-opacity=".2" stroke="#7fd3ee" stroke-width="2"/><polygon points="50,40 57,50 50,60 43,50" fill="${c}"/>` };
const stamp = (k, s = 36, t = 0, extra = '', txt = '') => { const c = STC[k] || STC.ink, big = s >= 60;
  const back = k === 'gold' || k === 'holo' ? `<circle cx="50" cy="50" r="44" fill="${c}" fill-opacity=".1"/>` : '';
  return `<span class="g-stp ${k} ${extra}" style="--s:${s}px"><svg viewBox="0 0 100 100" aria-hidden="true">${back}${RET.replace(/C/g, c)}${(STG[k] || STG.ink)(c)}${big && txt ? ringTxt(txt, 51, c) : ''}</svg></span>`; };
const TILT = [0, 0, 0, 0, 0, 0, 0];

/* body figure: one connected mesh of flat panels, drawn as the left half and mirrored around x = 100.
   Neighbouring muscles share their corner points, so there are no gaps; a thin dark seam keeps them apart. */
/* Figure v3: one connected mesh. Muscles are polygons over shared named points, so neighbours meet exactly with no gaps.
   200 x 440 grid, center x = 100, left half only (mirrored for the right). Athletic, about 8 heads tall. */
const BV = {
  // head and neck
  H0: [100, 6], H1: [89, 9], H2: [83, 20], H3: [82, 34], H4: [85, 47], H5: [91, 56], H6: [100, 59],
  N1: [90, 61], N2: [89, 71], N3: [100, 73], NB: [100, 65],
  // shoulders, chest
  T0: [77, 70], T1: [67, 77], C1: [82, 77], D1: [58, 84], D2: [73, 85], D3: [70, 104], D4: [53, 100], DA: [57, 121], X1: [66, 111],
  P1: [76, 119], P2: [88, 124], P3: [100, 122], S0: [68, 118], S1: [71, 135],
  // arms
  BO: [50, 141], E1: [53, 165], E2: [63, 167], BI: [67, 141], F0: [47, 185], F1: [67, 182], W1: [53, 225], W2: [63, 224],
  HA: [65, 238], HB: [59, 257], HC: [51, 257], HD: [47, 239],
  // abs and waist
  A10: [88, 146], A11: [100, 145], A20: [88, 166], A21: [100, 166], A30: [89, 185], A31: [100, 186], A40: [94, 210], A41: [100, 214],
  O1: [84, 199], O2: [76, 193], O3: [73, 170],
  // hips and thighs
  H7: [70, 207], Q0: [80, 215], Q2: [88, 232], CR: [98, 226], AD1: [98, 262], TO1: [65, 240], TO2: [67, 280],
  RM: [81, 252], RX: [90, 270], RB: [84, 297], VM: [97, 292], K0: [73, 305], K1: [85, 307], K2: [93, 313],
  // lower legs
  KB0: [74, 331], KB1: [83, 330], KB2: [92, 329], L1: [67, 352], L2: [71, 382], L3: [96, 351], L4: [92, 384], SH: [84, 370],
  AK0: [80, 405], AK1: [86, 405], AK2: [91, 405], FT0: [74, 431], FT1: [85, 435], FT2: [93, 429],
  // back only
  TS: [80, 91], TB: [100, 95], TL: [100, 133], TM: [90, 111], R1: [70, 106], R2: [84, 119], TX: [64, 119],
  LB: [100, 161], LW: [86, 181], EB: [88, 199], GB: [100, 201], GM: [80, 212], GL: [100, 245], GLB: [81, 249], GO: [66, 233],
  HCt: [85, 292], HI: [98, 252], HV: [96, 292], KC: [84, 333], KM: [84, 371], HE: [89, 432], FB: [79, 434], FA: [72, 427]
};
const B_FRONT = [
  ['head', '', 'H0 H1 H2 H3 H4 H5 H6'], ['neck', '', 'H5 H6 N3 N2 N1'],
  ['traps', 'traps', 'N1 T0 T1 C1 N2'], ['chest', 'chest', 'N3 N2 C1 D2 D3 P1 P2 P3'],
  ['delt', 'shoulders', 'C1 T1 D1 D4 DA X1 D3 D2'], ['bicep', 'biceps', 'DA BO E1 E2 BI X1'],
  ['fore', 'forearms', 'E1 E2 F1 W2 W1 F0'], ['hand', '', 'W1 W2 HA HB HC HD'],
  ['serr', 'lats', 'D3 P1 S1 S0'], ['pitF', 'lats', 'X1 BI S0 D3'],
  ['abs1', 'abs', 'P2 P3 A11 A10'], ['abs2', 'abs', 'A10 A11 A21 A20'], ['abs3', 'abs', 'A20 A21 A31 A30'], ['abs4', 'abs', 'A30 A31 A41 A40 O1'],
  ['obl', 'obliques', 'P1 P2 A10 A20 A30 O1 O2 O3 S1'],
  ['abd', 'abductors', 'O2 O1 Q0 H7'], ['add', 'adductors', 'O1 A40 A41 CR AD1 Q2 Q0'],
  ['vl', 'quads', 'H7 Q0 RM RB K0 TO2 TO1'], ['rf', 'quads', 'Q0 Q2 RX RB RM'], ['vm', 'quads', 'Q2 AD1 VM K2 K1 RB RX'],
  ['knee', '', 'K0 RB K1 K2 KB2 KB1 KB0'],
  ['gastro', 'calves', 'KB0 KB1 SH L2 L1'], ['shin', 'calves', 'KB1 KB2 L3 L4 AK2 AK1 SH'], ['soleus', 'calves', 'L2 SH AK1 AK0'],
  ['foot', '', 'AK0 AK1 AK2 FT2 FT1 FT0']
];
const B_BACK = [
  ['head', '', 'H0 H1 H2 H3 H4 H5 H6'], ['neck', '', 'H5 H6 NB N1'],
  ['trapU', 'traps', 'N1 NB TB TS T1 T0'], ['trapL', 'traps', 'TB TL TM TS'],
  ['delt', 'shoulders', 'T1 TS R1 DA D4 D1'], ['rhomb', 'rhomb', 'TS TM R2 R1'],
  ['lats', 'lats', 'R1 R2 TM TL LB LW O3 S1 S0'], ['teres', 'lats', 'R1 S0 TX DA'],
  ['tri', 'triceps', 'DA BO E1 E2 BI TX'], ['fore', 'forearms', 'E1 E2 F1 W2 W1 F0'], ['hand', '', 'W1 W2 HA HB HC HD'],
  ['lower', 'lower', 'LB GB EB LW'], ['obl', 'obliques', 'O3 LW EB O2'],
  ['abd', 'abductors', 'O2 EB GM H7'], ['glute', 'glutes', 'GM EB GB GL GLB GO H7'],
  ['bf', 'hams', 'GO GLB HCt K0 TO2 TO1'], ['st', 'hams', 'GLB GL HI HV K2 HCt'],
  ['knee', '', 'K0 HCt K2 KB2 KC KB0'],
  ['gasL', 'calves', 'KB0 KC KM L2 L1'], ['gasM', 'calves', 'KC KB2 L3 L4 KM'], ['ach', 'calves', 'L2 KM L4 AK2 AK0'],
  ['foot', '', 'AK0 AK2 HE FB FA']
];
const B_UP = new Set('T1 C1 D1 D2 D3 D4 DA X1 BO E1 E2 BI F0 F1 W1 W2 HA HB HC HD TS R1 TX S0'.split(' ')), B_UP2 = new Set('T0 P1 P2 S1 R2 TM'.split(' '));
for (const k in BV) { const f = /^H[0-6]$/.test(k) ? 1.05 : B_UP.has(k) ? 1.43 : B_UP2.has(k) ? 1.36 : 1.28; BV[k] = [+(100 + (BV[k][0] - 100) * f).toFixed(1), BV[k][1]]; }
const bMk = list => list.map(([k, m, s]) => [k, m, s.split(' ').map(n => { if (!BV[n]) throw new Error('no point ' + n); return BV[n]; })]);
const B_MODEL = { f: bMk(B_FRONT), b: bMk(B_BACK) };

const BP = q => q.map(v => v.join(',')).join(' ');
const bShade = (l, k) => l >= .9 ? ['rgba(245,184,61,.8)', 'rgba(245,184,61,.55)'][k] : l > 0 ? `rgba(127,211,238,${((k ? .2 : .32) + l * .3).toFixed(2)})` : ['rgba(127,211,238,.22)', 'rgba(127,211,238,.13)'][k];
const B_HEAD = { f: `<polygon points="84,27 100,30 100,35 85,34" fill="#7fd3ee"/>`, b: `<polyline points="100,6 100,59" fill="none" stroke="#07090c" stroke-width=".9"/><polyline points="82,34 100,31" fill="none" stroke="#07090c" stroke-width=".7"/>` }
  ;
for (const s of ['f', 'b']) B_HEAD[s] = B_HEAD[s].replace(/(\d+(?:\.\d+)?),(\d+)/g, (_, x, y) => `${+(100 + (x - 100) * 1.05).toFixed(1)},${y}`);
function bodyHalf(side, lv, act, sel) {
  let g = '';
  for (const [, m, p] of B_MODEL[side]) {
    const l = m ? lv[m] || 0 : 0, n = p.length, h = Math.floor(n / 2), edge = m && m === sel ? '#ff4a3d' : l >= .9 ? '#ffd27a' : l > 0 ? '#a8e6f7' : '';
    g += `<g${m ? ` class="m${l ? ' on' : ''}" data-m="${m}"${act ? ` data-act="${act}"` : ''}` : ''}><polygon points="${BP(p.slice(0, h + 1))}" fill="${bShade(l, 0)}"/><polygon points="${BP(p.slice(h).concat([p[0]]))}" fill="${bShade(l, 1)}"/><polygon class="sm" points="${BP(p)}"/>${edge ? `<polygon class="ed" points="${BP(p)}" stroke="${edge}"/>` : ''}</g>`;
  }
  return g + B_HEAD[side];
}
const bodyOne = (side, lv, act, sel) => { const g = bodyHalf(side, lv, act, sel); return `<g>${g}</g><g transform="matrix(-1 0 0 1 200 0)">${g}</g>`; };
/* labels on lines for the working muscles: main in gold, helps in cyan */
function bodyTags(side, lv) {
  const list = [], seen = {};
  for (const [, m, p] of B_MODEL[side]) { if (!m || !lv[m] || seen[m]) continue; seen[m] = 1; list.push({ m, x: p.reduce((a, q) => a + q[0], 0) / p.length, y: p.reduce((a, q) => a + q[1], 0) / p.length, l: lv[m] }); }
  list.sort((a, b) => b.l - a.l || a.y - b.y); const sides = [[], []]; list.forEach((t, i) => { t.s = i % 2; sides[t.s].push(t); });
  let out = '';
  for (const S of sides) { S.sort((a, b) => a.y - b.y); let last = -99;
    for (const t of S) { t.ty = Math.max(t.y, last + 24); last = t.ty; const x = t.s ? 200 - t.x : t.x, ex = t.s ? 194 : 6, main = t.l >= .9;
      out += `<g class="bt ${main ? 'g' : 'c'}"><polyline points="${f1(x)},${f1(t.y)} ${f1(t.s ? x + 8 : x - 8)},${f1(t.ty)} ${t.s ? ex - 2 : ex + 2},${f1(t.ty)}"/><rect x="${f1(x - 2.6)}" y="${f1(t.y - 2.6)}" width="5.2" height="5.2" transform="rotate(45 ${f1(x)} ${f1(t.y)})"/><text x="${t.s ? ex + 2 : ex - 2}" y="${f1(t.ty - 2.4)}" text-anchor="${t.s ? 'start' : 'end'}">${GY_MN[t.m].toUpperCase()}</text><text x="${t.s ? ex + 2 : ex - 2}" y="${f1(t.ty + 7)}" text-anchor="${t.s ? 'start' : 'end'}" class="tk">${main ? 'MAIN' : 'HELPS'}</text></g>`; } }
  return out;
}
/* lv: muscle -> level (0 off, up to 1; .9 and up is a main muscle); act: tap action for each muscle; sel: muscle edged in red;
   side: 'f', 'b' or both; tags: labels on lines with a grid behind */
function bodySvg(lv, { cls = 'g-body', act = '', sel = '', side = 'fb', tags = false } = {}) {
  if (tags) {
    const grid = Array.from({ length: 12 }, (_, i) => `<line x1="-60" x2="260" y1="${i * 40}" y2="${i * 40}" class="gl"/>`).join('') + '<line x1="100" x2="100" y1="0" y2="440" class="gl c"/>';
    return `<svg class="${cls} tg" viewBox="-60 0 320 440">${grid}${bodyOne(side, lv, act, sel)}${bodyTags(side, lv)}<text x="-58" y="436" class="gt">${side === 'f' ? 'VIEW A · FRONT' : 'VIEW B · BACK'}</text></svg>`;
  }
  const two = side.length > 1;
  return `<svg class="${cls}" viewBox="${two ? '28 0 318 440' : '28 0 144 440'}"${act ? '' : ' aria-hidden="true"'}>${side.includes('f') ? bodyOne('f', lv, act, sel) : ''}${side.includes('b') ? `<g${two ? ' transform="translate(174 0)"' : ''}>${bodyOne('b', lv, act, sel)}</g>` : ''}</svg>`;
}
/* the Data page: every muscle by name beside one side of the figure; a tap on either goes off, helps, main */
const GY_LIST = ['chest', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs', 'obliques', 'traps', 'rhomb', 'lats', 'lower', 'glutes', 'abductors', 'adductors', 'quads', 'hams', 'calves'];
const GY_BACKISH = ['traps', 'rhomb', 'lats', 'lower', 'glutes', 'hams', 'triceps'];
function musPick(ex, mus) {
  const st = m => mus.main.includes(m) ? 2 : mus.helps.includes(m) ? 1 : 0, lv = {};
  for (const m of GY_LIST) lv[m] = [0, .32, .95][st(m)];
  const nb = mus.main.filter(m => GY_BACKISH.includes(m)).length, side = ui.gyBodyFor === ex && ui.gyBody ? ui.gyBody : nb > mus.main.length - nb ? 'b' : 'f';
  const sw = [['f', 'Front'], ['b', 'Back']].map(([k, t]) => `<button type="button" role="tab" aria-selected="${k === side}" class="${k === side ? 'on' : ''}" data-act="gy-body-side" data-id="${esc(ex)}" data-s="${k}">${t}</button>`).join('');
  return `<div class="g-mp"><div class="g-fb" role="tablist" aria-label="Side">${sw}</div>${bodySvg(lv, { act: 'gy-ex-mus', side, tags: true }).replace(/data-act="gy-ex-mus"/g, `data-act="gy-ex-mus" data-id="${esc(ex)}"`)}</div>`;
}
function routineLv(r) {
  const v = {};
  for (const i of r.items || []) { const n = +i.sets || 3, m = musOf(i.ex); m.main.forEach(k => v[k] = (v[k] || 0) + n); m.helps.forEach(k => v[k] = (v[k] || 0) + n / 2); }
  const mx = Math.max(0, ...Object.values(v)), o = {};
  for (const k in v) o[k] = .22 + .73 * v[k] / mx;
  return o;
}
/* a missed day stops counting as missed once that routine is done later the same week */
const madeUp = (d, rid, done) => { const end = addDays(weekStart(d), 7), td = today(); return done.some(w => w.routine === rid && wDay(w) > d && wDay(w) < end && wDay(w) <= td); };
/* this week as a row of stamps, planned days and misses */
function weekStrip(skip) {
  const td = today(), ws = weekStart(td), p = gyPlan(), since = planSince(p), done = doneWorkouts();
  return `<div class="g-days">${Array.from({ length: 7 }, (_, i) => {
    const d = addDays(ws, i), on = done.filter(w => wDay(w) === d && w.id !== skip), dd = parseDay(d), rid = plannedOn(d, p), ini = rid ? esc((get('routines', rid).name || '?').trim().charAt(0).toUpperCase() || '?') : '';
    const cell = on.length ? `<a href="#gym/w/${on[0].id}" aria-label="${esc(on.map(w => w.name || 'Workout').join(' + '))}, ${WDAY[dd.getDay()]}">${stamp(topTier(on), 36, TILT[dd.getDay()])}</a>`
      : d === td ? `<span class="g-slot td" data-today>${ini}</span>`
      : d < td ? (rid && d >= since ? (madeUp(d, rid, done) ? `<span class="g-slot moved" title="Done later">${ini}</span>` : `<span class="g-slot miss" title="Missed">${ini}</span>`) : '<span class="g-slot rest"></span>')
      : rid ? `<span class="g-slot">${ini}</span>` : `<span class="g-slot${p.mode === 'days' ? ' rest' : ''}"></span>`;
    return `<div class="g-day${d === td ? ' td' : ''}">${cell}<span>${WDAY[dd.getDay()].slice(0, 3)} ${dd.getDate()}</span></div>`;
  }).join('')}</div>`;
}
function weekCount() {
  const td = today(), ws = weekStart(td), n = doneWorkouts().filter(w => { const d = wDay(w); return d >= ws && d < addDays(ws, 7); }).length, g = planGoal(gyPlan());
  return { n, g, html: g ? `<b>${n}</b> of ${g} planned` : `<b>${n}</b> this week` };
}
/* never miss twice: yesterday's planned workout, if nothing was done yesterday or today */
function gyMissed() {
  const p = gyPlan(), td = today(), y = addDays(td, -1), rid = plannedOn(y, p);
  if (!rid || y < planSince(p) || plannedOn(td, p) === rid) return '';
  return doneWorkouts().some(w => wDay(w) === y || wDay(w) === td) ? '' : rid;
}

/* the Gym page: swipe between routines, start, this week */
let gyCarI = 0;
const GLYPH_FR = '<path d="M4 14V4h10M44 4h10v10M54 44v10H44M14 54H4V44" stroke="#f5b83d" stroke-width="1.5"/>';
const GLYPH_BOLT = `<svg class="gg" width="58" height="58" viewBox="0 0 58 58" fill="none" stroke="#7fd3ee" stroke-width="1.3" aria-hidden="true">${GLYPH_FR}<path d="M32 13L19 31h9l-2 14 13-18h-9z"/></svg>`;
const GLYPH_NEW = `<svg class="gg" width="58" height="58" viewBox="0 0 58 58" fill="none" stroke="#7fd3ee" stroke-width="1.3" aria-hidden="true">${GLYPH_FR}<rect x="17" y="17" width="24" height="24"/><path d="M29 22v14M22 29h14"/></svg>`;
function gyCard(r, isToday, moved) {
  const its = r.items || [], n = its.length;
  const list = n ? its.slice(0, 3).map(i => `<span>${esc(exOf(i.ex).name)}</span>`).join('') + `<span class="more">${n > 3 ? `+${n - 3} more` : 'See all'}${icon('chev')}</span>` : `<span class="more">Add exercises${icon('chev')}</span>`;
  return `<div class="g-rc" data-rid="${r.id}" data-name="${esc(r.name || 'Untitled routine')}"><div class="rh"><h3>${esc(r.name || 'Untitled routine')}${isToday ? '<i class="g-tdot" title="Planned today"></i>' : ''}</h3><p>${moved ? 'Moved from yesterday' : plural(n, 'exercise')}</p></div>
  <button type="button" class="rx" data-act="${n ? 'gy-rl' : 'gy-open-r'}" data-id="${r.id}">${list}</button>${bodySvg(routineLv(r), { cls: 'g-mini' })}</div>`;
}
function vGymHome() {
  const cur = liveWorkout(), p = gyPlan(), tdR = plannedOn(today(), p), miss = gyMissed();
  let rs = routinesList();
  if (!tdR && !miss) rs = rs.slice().sort((a, b) => lastDone(a.id) - lastDone(b.id));
  const front = [miss, tdR].filter(Boolean);
  rs = [...front.map(id => rs.find(r => r.id === id)).filter(Boolean), ...rs.filter(r => !front.includes(r.id))];
  const cards = rs.map(r => gyCard(r, r.id === tdR, r.id === miss)).join('') + `<div class="g-rc nw gl" data-rid="custom"><button type="button" data-act="gy-start-empty"><i>01</i>${GLYPH_BOLT}<b>Custom</b></button><button type="button" data-act="gy-new-routine"><i>02</i>${GLYPH_NEW}<b>New routine</b></button></div>`;
  const total = rs.length + 1; gyCarI = Math.min(gyCarI, total - 1);
  const first = rs[gyCarI];
  const now_ = cur ? `<a class="nowc gy-now" href="#gym/w/${cur.id}"><span class="lab"><i></i>Now · ${esc(cur.name)}</span><span class="ti">Back to your workout</span><span class="left gy-clock" data-since="${cur.start}">${gyClock((now() - cur.start) / 1000)}</span><span class="nxt">${wStats(cur).sets} of ${wStats(cur).all} sets done</span></a>` : '';
  const missLine = miss && !cur ? `<p class="g-miss">You missed ${esc(get('routines', miss).name || 'a workout')} yesterday. Doing it today keeps your week on track.</p>` : '';
  const go = cur ? `<a class="g-btn" href="#gym/w/${cur.id}">Back to your workout</a>` : `<button class="g-btn" data-act="gy-go" data-rid="${first ? first.id : 'custom'}">${first ? 'Start ' + esc(first.name || 'workout') : 'Start a custom workout'}</button>`;
  const wc = weekCount();
  return `<div class="gym gy-main g-home">
  <div class="head gy-head">${tsw([['gym', 'Gym'], ['gym/data', 'Data']], 'gym')}<div class="hright"><a class="g-planb" href="#gym/plan" aria-label="Plan your week">Plan · W${pad(isoWeek(new Date()))}</a></div></div>
  ${now_}${missLine}
  <div class="g-car" data-car>${cards}</div>
  <div class="g-dots" data-cardots>${Array.from({ length: total }, (_, i) => `<i class="${i === gyCarI ? 'on' : ''}" data-i="${i}"></i>`).join('')}</div>
  ${go}
  <div class="g-hr"></div>
  <div class="g-rowh"><b>This week</b><span>${wc.html}</span></div>
  ${weekStrip()}
  </div>`;
}
/* swipe: dots and the Start button follow the card in the middle; a mouse can drag too */
function wireCarousel() {
  const car = $('[data-car]', view); if (!car) return;
  const dots = $('[data-cardots]', view), btn = $('[data-act="gy-go"]', view);
  const step = () => car.children[0].offsetWidth + 8, curI = () => Math.max(0, Math.min(car.children.length - 1, Math.round(car.scrollLeft / step())));
  car.scrollLeft = gyCarI * step();
  const sync = () => {
    const i = curI(); gyCarI = i;
    $$('i', dots).forEach((x, k) => x.classList.toggle('on', k === i));
    const c = car.children[i]; if (!btn || !c) return;
    btn.dataset.rid = c.dataset.rid; btn.textContent = c.dataset.rid === 'custom' ? 'Start a custom workout' : 'Start ' + c.dataset.name;
  };
  car.addEventListener('scroll', sync, { passive: true });
  let gx = null, sl = 0; car._moved = false;
  car.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; gx = e.clientX; sl = car.scrollLeft; car._moved = false; });
  car.addEventListener('pointermove', e => { if (gx === null) return; const d = e.clientX - gx; if (Math.abs(d) > 4 && !car._moved) { car._moved = true; car.style.scrollSnapType = 'none'; car.setPointerCapture(e.pointerId); } if (car._moved) car.scrollLeft = sl - d; });
  const end = () => { if (gx === null) return; gx = null; if (!car._moved) return; car.style.scrollSnapType = ''; car.scrollTo({ left: curI() * step(), behavior: 'smooth' }); setTimeout(() => { car._moved = false; }, 0); };
  car.addEventListener('pointerup', end); car.addEventListener('pointercancel', end);
  car.addEventListener('click', e => { if (car._moved) { e.stopPropagation(); e.preventDefault(); } }, true);
  dots.addEventListener('click', e => { const k = e.target.dataset.i; if (k != null) car.scrollTo({ left: +k * step(), behavior: 'smooth' }); });
}
function routineSheet(id) {
  const r = get('routines', id); if (!r) return '';
  const its = r.items || [], sets = its.reduce((n, i) => n + (+i.sets || 3), 0);
  return `<div class="grab"></div><div class="g-shh"><div><h3>${esc(r.name || 'Untitled routine')}</h3><span>${plural(its.length, 'exercise')} · ${plural(sets, 'set')}</span></div></div>
  <div class="g-exr-l">${its.map((i, k) => `<div class="g-exr"><i>${k + 1}</i><b>${esc(exOf(i.ex).name)}</b><span>${i.sets || 3} × ${esc(i.reps || '—')}</span></div>`).join('')}</div>
  <div class="sh-acts"><button class="txt" data-act="gy-open-r" data-id="${id}">Edit routine</button><button class="txt strong" data-act="gy-start" data-id="${id}">Start ${esc(r.name || 'routine')}</button></div>`;
}

/* plan the week */
function vGymPlan() {
  const p = gyPlan(), rs = routinesList(), w0 = wk0(), g = planGoal(p);
  const rows = Array.from({ length: 7 }, (_, k) => { const i = (k + w0) % 7; return `<div class="g-pl"><span class="dn">${WDAY[i].slice(0, 3)}</span><select class="g-plsel" data-act-change="gy-plan-day" data-d="${i}" aria-label="${WDAY[i]}">${opts([['', 'Rest'], ...rs.map(r => [r.id, r.name || 'Untitled routine'])], p.days[i])}</select></div>`; }).join('');
  return `<div class="gym g-plan"><div class="pbar"><a class="backlink" href="#gym">${icon('back')}Gym</a><a class="txt strong" href="#gym">Done</a></div>
  <h1 class="g-wt">Your week</h1>
  <div class="g-goal"><div><b>${g ? plural(g, 'workout') + ' a week' : 'No weekly goal'}</b>${p.mode === 'days' ? 'One for each day with a routine' : 'Your weekly goal'}</div>${p.mode === 'days' ? '' : `<div class="g-step"><button type="button" data-act="gy-goal" data-d="-1" aria-label="Fewer"${g ? '' : ' disabled'}>−</button><b>${g}</b><button type="button" data-act="gy-goal" data-d="1" aria-label="More"${g >= 7 ? ' disabled' : ''}>+</button></div>`}</div>
  <div class="g-seg" role="group" aria-label="Plan"><button type="button" class="${p.mode === 'days' ? 'on' : ''}" data-act="gy-mode" data-m="days">Set days</button><button type="button" class="${p.mode === 'days' ? '' : 'on'}" data-act="gy-mode" data-m="any">Any days</button></div>
  ${p.mode === 'days'
    ? `<p class="g-segd">Each day gets a routine, and you can still switch on the day.</p>${rs.length ? rows : '<p class="empty">Make a routine first, then give it a day.</p>'}`
    : `<p class="g-segd">Train on any days you like. The Gym page shows the routine you did longest ago first.</p>`}
  ${g ? `<p class="g-segd g-gnote">Do all ${g} and the workout that finishes the week gets a gold stamp.</p>` : ''}
  </div>`;
}

/* after Finish: tap the circle to stamp today */
const gyStamped = new Set(); let gyJust = '';
function bigStampTxt(w, st) {
  const nm = (w.name || 'Workout').toUpperCase(), dt = fmtDay(wDay(w)).toUpperCase();
  if (st.tier === 'gold') return `WEEK ${Object.keys(gyStats().sealed).length} SEALED · ${nm} · ${dt} · `;
  if (st.tier === 'ink') return `WORKOUT ${st.n} · ${nm} · ${dt} · `;
  return '';
}
const TIER_LINE = { ink: 'Workout stamp', red: 'Red · a new record', silver: 'Silver · beat last time on every lift', gold: 'Gold · week finished', holo: 'Holo · about 1 in 50' };
function finishNote(w, st) {
  const wc = weekCount(), p = gyPlan(), left = wc.g - wc.n;
  if (!wc.g) return `${plural(wc.n, 'workout')} this week.`;
  if (st.seal) { const d = Array.from({ length: 7 }, (_, i) => addDays(today(), i + 1)).find(d => plannedOn(d, p)); return `<b>Week sealed.</b>${d ? ` Next: ${esc(get('routines', plannedOn(d, p)).name || 'workout')} on ${WDAY[parseDay(d).getDay()]}.` : ''}`; }
  if (left > 0) return `${left === 1 ? 'One workout' : plural(left, 'workout')} left this week.`;
  return 'An extra one this week.';
}
function vGymFinish(id) {
  const w = get('workouts', id); if (!w || !w.end) return vWorkout(id);
  const st = gyStats().per[id] || { tier: 'ink', recs: 0, n: 0 }, ws = wStats(w), done = gyStamped.has(id) || now() - w.end > 6e5;
  return `<div class="gym g-fin"><div class="g-fin0">${done ? stamp(st.tier, 132, -7, gyJust === id ? 'slam' : '', bigStampTxt(w, st)) : `<button class="g-big" data-act="gy-stamp" data-id="${id}" aria-label="Stamp today">Tap to stamp</button>`}
  <span class="g-tier ${st.tier}"${done ? '' : ' hidden'}>${TIER_LINE[st.tier]}</span><h2>${esc(w.name || 'Workout')} done</h2><p>${longDay(wDay(w))} · workout ${st.n}</p></div>
  <div class="g-finl"><div><b>${gyClock((w.end - w.start) / 1000)}</b>time</div><div><b>${ws.sets}</b>${ws.sets === 1 ? 'set' : 'sets'}</div><div><b class="${st.recs ? 'r' : ''}">${st.recs}</b>${st.recs === 1 ? 'record' : 'records'}</div></div>
  ${st.rx && st.rx.length ? `<div class="g-recl">${st.rx.map(r => `<span><b>${esc(exOf(r.ex).name)}</b>${esc(setTxt(exOf(r.ex).kind, r.s))}</span>`).join('')}</div>` : ''}
  <div class="g-hr"></div>
  <div class="g-rowh"><b>This week</b><span>${weekCount().html}</span></div>
  ${weekStrip(done ? '' : id)}
  <p class="g-last">${finishNote(w, st)}</p>
  <a class="g-btn" href="#gym">Done</a></div>`;
}

/* the Data page: month of stamps, stamp book, lift graphs with the body map of the chosen lift, history */
function monthGrid(off) {
  const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + off);
  const y = base.getFullYear(), mo = base.getMonth(), first = ymd(new Date(y, mo, 1)), days = new Date(y, mo + 1, 0).getDate(), td = today();
  const p = gyPlan(), since = planSince(p), done = doneWorkouts(), st = gyStats();
  const lead = (new Date(y, mo, 1).getDay() - wk0() + 7) % 7;
  let h = Array.from({ length: 7 }, (_, i) => `<span class="h">${'SMTWTFS'[(i + wk0()) % 7]}</span>`).join('') + '<span class="d"></span>'.repeat(lead);
  let n = 0, recs = 0;
  for (let i = 1; i <= days; i++) {
    const d = ymd(new Date(y, mo, i)), on = done.filter(w => wDay(w) === d);
    n += on.length; recs += on.reduce((t, w) => t + ((st.per[w.id] || {}).recs || 0), 0);
    if (on.length) h += `<a class="d" href="#gym/w/${on[0].id}" aria-label="${esc(on.map(w => w.name || 'Workout').join(' + '))}, ${fmtDay(d)}">${stamp(topTier(on), 34, TILT[i % 7])}</a>`;
    else { const rid = d < td && d >= since && plannedOn(d, p), miss = rid && !madeUp(d, rid, done); h += `<span class="d${d === td ? ' td' : d > td ? ' fut' : miss ? ' miss' : ''}">${i}</span>`; }
  }
  const seals = Object.values(st.sealed).filter(w => wDay(w).slice(0, 7) === first.slice(0, 7)).length;
  return { title: MONTHS[mo] + (y !== new Date().getFullYear() ? ' ' + y : ''), grid: h, n, recs, seals };
}
function sessionsOf(ex) {
  const k = exOf(ex).kind, out = [];
  for (const w of doneWorkouts().slice().reverse()) for (const it of w.items || []) if (it.ex === ex) { const t = topOf(k, it); if (t) out.push({ w, t, sc: gyScore(k, t), d: wDay(w) }); }
  return out;
}
function vGymData() {
  const hist = doneWorkouts(), off = Math.min(0, +ui.gyMon || 0), mg = monthGrid(off);
  const counts = { ink: 0, red: 0, silver: 0, gold: 0, holo: 0 }; for (const w of hist) counts[tierOf(w)]++;
  /* lifts done with weight, newest first, for the dropdown */
  const exs = [];
  for (const w of hist) for (const it of w.items || []) if (!exs.includes(it.ex) && doneSets(it).some(s => num(s.r) > 0)) exs.push(it.ex);
  const ex = exs.includes(ui.gyEx) ? ui.gyEx : exs[0];
  let prog = '<p class="empty">Log a set and its graph shows up here.</p>';
  if (ex) {
    const all = liftLog(ex), mus = musOf(ex), lv = {}, rg = GY_RANGES[ui.gyRange] ? ui.gyRange : '3M', log = all.filter(e => e.t >= now() - GY_RANGES[rg] * 864e5);
    for (const q of mus.helps) lv[q] = .38; for (const q of mus.main) lv[q] = .95;
    const opt = exs.slice().sort((a, b) => exOf(a).name.localeCompare(exOf(b).name)).map(id => `<option value="${esc(id)}"${id === ex ? ' selected' : ''}>${esc(exOf(id).name)}</option>`).join('');
    prog = `<select class="gy-sel" data-act-change="gy-ex-pick" data-search="Search exercises" aria-label="Exercise">${opt}</select>
    <div class="gy-rng" role="tablist" aria-label="Time range">${Object.keys(GY_RANGES).map(k => `<button type="button" role="tab" aria-selected="${k === rg}" class="${k === rg ? 'on' : ''}" data-act="gy-range" data-r="${k}">${k}</button>`).join('')}</div>
    ${log.length ? liftChart(log, exOf(ex).kind) : `<p class="empty">No ${esc(exOf(ex).name)} in the last ${{ '3M': '3 months', '6M': '6 months', '1Y': 'year' }[rg]}.</p>`}
    <div class="g-rowh" style="margin-top:16px"><b>Works</b><span>tap to change</span></div>
    ${musPick(ex, mus)}`;
  }
  const open = !!ui.gyHist;
  return `<div class="gym gy-data g-data">
  <div class="head gy-head">${tsw([['gym', 'Gym'], ['gym/data', 'Data']], 'gym/data')}</div>
  <section class="g-sec"><div class="g-mh"><h2>${mg.title}</h2><span class="g-nav"><button class="ibtn" data-act="gy-mon" data-d="-1" aria-label="Previous month">${icon('back')}</button><button class="ibtn flip" data-act="gy-mon" data-d="1" aria-label="Next month"${off >= 0 ? ' disabled' : ''}>${icon('back')}</button></span></div>
  <p class="g-dt">${plural(mg.n, 'workout')} · ${plural(mg.seals, 'week')} sealed · ${plural(mg.recs, 'record')}</p>
  <div class="g-mg">${mg.grid}</div>
  <div class="g-lg"><span>${stamp('ink', 14)}Workout</span><span>${stamp('red', 14)}Record</span><span>${stamp('silver', 14)}Beat last</span><span>${stamp('gold', 14)}Sealed</span><span><i></i>Missed</span></div></section>
  <a class="g-bookl" href="#gym/book"><span class="g-bkst">${['gold', 'silver', 'red', 'ink'].map((k, i) => stamp(k, 34, [-8, 5, -4, 7][i])).join('')}</span><span class="t"><b>Stamp book</b><span>${plural(hist.length, 'stamp')}</span></span>${icon('chev')}</a>
  <section class="gy-prog"><h2 class="lbl">Progress</h2>${prog}</section>
  <button class="sect fold gy-hfold" data-act="gy-hist" aria-expanded="${open}"><span><b>History</b> ${hist.length ? plural(hist.length, 'workout') : ''}</span><span>${open ? 'Hide' : 'Show'}</span></button>
  ${open ? `<div class="gy-hl">${historyBlock(hist)}</div>` : ''}
  </div>`;
}

/* the stamp book: tiers, earned badges, facts */
const lockP = (p, lbl) => `<span class="g-lock"><svg viewBox="0 0 68 68" aria-hidden="true"><circle cx="34" cy="34" r="33" class="lt"/>${p > 0 ? `<circle cx="34" cy="34" r="33" class="lp" stroke-dasharray="${(Math.min(p, 100) * 2.073).toFixed(1)} 300"/>` : ''}</svg>${esc(lbl)}</span>`;
const badge = (t, inner) => `<span class="g-bdg" style="--t:${t}deg"><svg viewBox="0 0 100 100" aria-hidden="true">${inner}</svg></span>`;
function bookItems() {
  const hist = doneWorkouts(), st = gyStats(), p = gyPlan(), since = planSince(p), out = [], n = hist.length;
  /* week sealed */
  const seals = Object.values(st.sealed).sort((a, b) => b.start - a.start), wc = weekCount();
  out.push(seals.length ? [stamp('gold', 76, -6), 'Week sealed', `× ${seals.length}, last ${fmtDay(wDay(seals[0]))}`, 1] : [lockP(wc.g ? wc.n / wc.g * 100 : 0, wc.g ? `${wc.n}/${wc.g}` : '0'), 'Week sealed', wc.g ? 'Finish this week\'s plan' : 'Plan your week first', 0]);
  /* season: sealed weeks in a row */
  let run = 0, bestRun = 0, w = weekStart(today());
  if (!st.sealed[w]) w = addDays(w, -7);
  for (let k = 0; k < 104 && st.sealed[w]; k++) { run++; w = addDays(w, -7); }
  { let r = 0; const keys = Object.keys(st.sealed).sort(); for (let i = 0; i < keys.length; i++) { r = i && addDays(keys[i - 1], 7) === keys[i] ? r + 1 : 1; bestRun = Math.max(bestRun, r); } }
  out.push(bestRun >= 10 ? [badge(-5, `<circle cx="50" cy="50" r="48" fill="var(--ink)"/>${gdots(10, 40, 3.2, 'var(--bg)')}<text x="50" y="57" text-anchor="middle" class="g-bn" fill="var(--bg)">10</text>${ringTxt('SEASON · TEN WEEKS · ', 30, 'var(--bg)')}`), 'Season', '10 sealed weeks in a row', 1] : [lockP(run * 10, `${run}/10`), 'Season', '10 sealed weeks in a row', 0]);
  /* comeback: a workout the day after a missed planned day */
  const days = new Set(hist.map(wDay));
  const cb = hist.filter(x => { const y = addDays(wDay(x), -1); return y >= since && plannedOn(y, p) && !days.has(y); }).length;
  out.push(cb ? [badge(-8, `<circle cx="50" cy="50" r="46" fill="none" stroke="var(--ink)" stroke-width="2.6"/><circle cx="50" cy="50" r="40" fill="none" stroke="var(--ink)" stroke-width="1.2"/>${ringTxt('COMEBACK · MADE IT UP · ', 33, 'var(--ink)')}<g transform="translate(35 35) scale(1.25)" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M1 4v6h6"/><path d="M3.5 15a9 9 0 1 0 2.1-9.4L1 10"/></g>`), 'Comeback', `× ${cb}, made up a missed day`, 1] : [lockP(0, '↺'), 'Comeback', 'Train the day after a miss', 0]);
  /* workout milestones */
  const MS = [10, 25, 50, 100, 150, 200, 300, 500, 750, 1000], got = MS.filter(x => n >= x), nx = MS.find(x => n < x);
  if (got.length) { const m = got[got.length - 1], at = hist[n - m]; out.push([badge(4, `<circle cx="50" cy="50" r="48" fill="var(--ink)"/><circle cx="50" cy="50" r="39.5" fill="none" stroke="var(--bg)" stroke-width="1.4"/>${ringTxt('WORKOUTS · WORKOUTS · ', 32, 'var(--bg)')}<text x="50" y="58.5" text-anchor="middle" class="g-bn" fill="var(--bg)"${m >= 100 ? '' : ' style="font-size:30px"'}>${m}</text>`), plural(m, 'workout'), fmtDay(wDay(at)), 1]); }
  if (nx) out.push([lockP(n / nx * 100, String(n)), plural(nx, 'workout'), `${nx - n} to go`, 0]);
  /* two-plate bench: 225 lb or 100 kg */
  const goalW = unit() === 'kg' ? 100 : 225, bs = sessionsOf('x-bench'), hit = bs.find(s => num(s.t.w) >= goalW), bb = Math.max(0, ...bs.map(s => num(s.t.w)));
  out.push(hit ? [badge(3, `<circle cx="50" cy="50" r="48" fill="var(--red2)"/>${gdots(30, 49.6, 2.4, 'var(--bg)')}<circle cx="50" cy="50" r="41.5" fill="none" stroke="#fff" stroke-width="1.3"/>${ringTxt('TWO PLATES · BENCH · ', 33.5, '#fff')}<path d="M37 34v12M41.5 31v18M58.5 31v18M63 34v12M41.5 40h17" stroke="#fff" stroke-width="2.8" stroke-linecap="round" fill="none"/><text x="50" y="68" text-anchor="middle" class="g-bn" fill="#fff" style="font-size:21px">${goalW}</text>`), 'Two-plate bench', `${goalW} ${unit()}, ${fmtDay(hit.d)}`, 1] : [lockP(bb / goalW * 100, String(goalW)), 'Two-plate bench', bb ? `Best ${fmtN(bb)} ${unit()}` : `Bench ${goalW} ${unit()}`, 0]);
  /* early bird: started before 7 AM */
  const eb = hist.filter(x => new Date(x.start).getHours() < 7), ebl = eb[0];
  out.push(ebl ? [badge(-4, `<circle cx="50" cy="50" r="47" fill="none" stroke="var(--ink)" stroke-width="2.6"/><circle cx="50" cy="50" r="42.5" fill="none" stroke="var(--ink)" stroke-width="1"/>${ticks(28, 31, 38.5, 'var(--ink)', 2.4)}<text x="50" y="53" text-anchor="middle" class="g-bn" fill="var(--ink)" style="font-size:17px">${fmtT(ebl.start).replace(/ ?[AP]M$/, '')}</text><text x="50" y="65" text-anchor="middle" class="g-rt" fill="var(--ink)">AM</text>`), 'Early bird', eb.length > 1 ? `× ${eb.length}, before 7 AM` : 'Before 7 AM', 1] : [lockP(0, '?'), 'Hidden', 'Keep showing up', 0]);
  /* hidden: night owl, double day */
  const no = hist.filter(x => new Date(x.start).getHours() >= 22);
  out.push(no.length ? [badge(6, `<circle cx="50" cy="50" r="48" fill="var(--ink)"/><circle cx="50" cy="50" r="41" fill="none" stroke="var(--bg)" stroke-width="1.2" stroke-dasharray="1.2 2.6"/><path d="M58 30a20 20 0 1 0 12 30A16 16 0 0 1 58 30z" fill="var(--bg)"/>${gdots(3, 0, 0, 'none')}<circle cx="36" cy="34" r="1.8" fill="var(--bg)"/><circle cx="30" cy="46" r="1.3" fill="var(--bg)"/>`), 'Night owl', `× ${no.length}, after 10 PM`, 1] : [lockP(0, '?'), 'Hidden', 'Keep showing up', 0]);
  const byDay = {}; for (const x of hist) byDay[wDay(x)] = (byDay[wDay(x)] || 0) + 1;
  const dd = Object.keys(byDay).filter(d => byDay[d] > 1);
  out.push(dd.length ? [badge(-3, `<circle cx="50" cy="50" r="46" fill="none" stroke="var(--ink)" stroke-width="2.6"/>${gdots(36, 41, 1.3, 'var(--ink)')}<text x="50" y="60" text-anchor="middle" class="g-bn" fill="var(--ink)">2×</text>`), 'Double day', `× ${dd.length}, two in one day`, 1] : [lockP(0, '?'), 'Hidden', 'Keep showing up', 0]);
  return out;
}
function vGymBook() {
  const hist = doneWorkouts(), counts = { ink: 0, red: 0, silver: 0, gold: 0, holo: 0 }; for (const w of hist) counts[tierOf(w)]++;
  const items = bookItems(), earned = items.filter(x => x[3]).sort((a, b) => b[3] - a[3]);
  const all = [...earned, ...items.filter(x => !x[3])];
  /* facts from the last 12 weeks */
  const cut = addDays(weekStart(today()), -84), recent = hist.filter(w => wDay(w) >= cut), wd = Array(7).fill(0);
  for (const w of recent) wd[parseDay(wDay(w)).getDay()]++;
  const p = gyPlan(), g = planGoal(p), wkN = gyStats().weekN;
  let planned = 0, did = 0; for (let k = 1; k <= 12; k++) { const w = addDays(weekStart(today()), -7 * k); if (w < planSince(p)) break; const wg = goalAt(addDays(w, 6), p); planned += wg; did += Math.min(wkN[w] || 0, wg); }
  const order = Array.from({ length: 7 }, (_, i) => (i + wk0()) % 7), most = order.slice().sort((a, b) => wd[b] - wd[a])[0], cands = p.mode === 'days' ? order.filter(i => p.days[i]) : order, least = cands.slice().sort((a, b) => wd[a] - wd[b])[0];
  const facts = [
    g && planned ? ['Planned workouts done', `${did} of ${planned}`] : null,
    recent.length ? ['Day you train most', WDAY[most]] : null,
    recent.length && least != null && least !== most ? [p.mode === 'days' ? 'Planned day you skip most' : 'Day you train least', WDAY[least]] : null,
    recent.length ? ['Workouts a week', fmtN(Math.round(recent.length / 12 * 10) / 10)] : null
  ].filter(Boolean);
  return `<div class="gym g-book"><div class="pbar"><a class="backlink" href="#gym/data">${icon('back')}Data</a></div>
  <h1 class="g-wt">Stamp book</h1>
  <div class="gy-stat"><span>${plural(hist.length, 'workout stamp')}</span><span>${counts.gold} gold</span>${counts.holo ? `<span>${counts.holo} holo</span>` : ''}</div>
  <div class="g-tiers">${['ink', 'red', 'silver', 'gold', 'holo'].map((k, i) => `<div>${stamp(k, 40, [-6, 5, -4, 7, -5][i])}<b>${TIER_NAME[k]}</b>${counts[k]}</div>`).join('')}</div>
  <p class="g-why"><b>Red</b> a record. <b>Silver</b> beat last time on every lift. <b>Gold</b> the workout that finishes your week's plan. <b>Holo</b> about 1 in 50 workouts, pure luck.</p>
  <div class="g-hr"></div>
  <div class="g-rowh"><b>Earned</b><span>${earned.length} of ${items.length}</span></div>
  <div class="g-bk">${all.map(b => `<div class="bi${b[3] ? '' : ' g-lk'}">${b[0]}<span class="nm">${esc(b[1])}</span><span class="pg">${esc(b[2])}</span></div>`).join('')}</div>
  ${facts.length ? `<div class="g-hr"></div><div class="g-rowh"><b>Facts</b><span>last 12 weeks</span></div><div class="g-facts">${facts.map(f => `<div><b>${f[0]}</b><span>${esc(f[1])}</span></div>`).join('')}</div>` : ''}
  </div>`;
}

/* the workout clock ticks every second while it's on screen */
setInterval(() => {
  if (document.visibilityState !== 'visible') return;
  for (const c of $$('.gy-clock[data-since]')) c.textContent = gyClock((now() - +c.dataset.since) / 1000);
}, 1000);

function gySetWrite(t) {
  const [wid, ii, si, f] = t.dataset.gy.split('|'), w = D.workouts[wid]; if (!w) return;
  const s = w.items[+ii] && w.items[+ii].sets[+si]; if (!s) return;
  s[f] = t.value.trim(); w.updatedAt = now(); saveData(); scheduleSync();
}
function gyDone(t) {
  const [wid, ii, si] = t.dataset.gy.split('|'), w = D.workouts[wid], it = w && w.items[+ii], s = it && it.sets[+si]; if (!s) return;
  const row = t.closest('.gy-set'), k = exOf(it.ex).kind, box = f => row && row.querySelector(`input.gy-in[data-gy$="|${f}"]`);
  if (t.checked) {
    /* empty boxes take last time's numbers shown in grey */
    for (const f of setFields(k)) { const el = box(f); if ((s[f] === '' || s[f] == null) && el && /^[\d.]+$/.test(el.placeholder)) s[f] = el.placeholder; }
    if (k !== 't' && !num(s.r)) { t.checked = false; toast('Add the reps first'); box('r') && box('r').focus(); return; }
  }
  s.done = t.checked; put('workouts', w, { view: true });
}
function addExTo(target, ex, isRoutine) {
  if (isRoutine) { const r = D.routines[target]; if (!r) return; r.items = [...(r.items || []), { ex, sets: 3, reps: exOf(ex).kind === 't' ? '' : '8-10' }]; put('routines', r, { view: true }); }
  else { const w = D.workouts[target]; if (!w) return; const prev = lastOf(ex, w.start), n = prev ? Math.max(1, doneSets(prev.it).length) : 3; w.items = [...(w.items || []), { ex, target: '', sets: Array.from({ length: n }, () => ({ w: '', r: '', done: false })) }]; put('workouts', w, { view: true }); }
  ui.gyq = ''; saveUi(); closeSheet();
}
function finishWorkout(id) {
  const w = D.workouts[id]; if (!w) return;
  w.items = (w.items || []).map(it => ({ ...it, sets: it.sets.filter(s => s.done) })).filter(it => it.sets.length);
  if (!w.items.length) { patch('workouts', id, { deleted: true }); go('#gym'); toast('Nothing was ticked, so the workout was not saved'); return; }
  w.end = now(); ui.gyPick = ''; saveUi(); put('workouts', w);
  /* the stamp is decided now and kept, so it never changes later */
  const st = gyStats().per[id] || { tier: 'ink', seal: false };
  w.stamp = st.tier; w.sealed = !!st.seal; put('workouts', w); go('#gym/f/' + id);
}
function moveItem(list, i, d) { const j = i + d; if (j < 0 || j >= list.length) return false; [list[i], list[j]] = [list[j], list[i]]; return true; }
function gymClick(a) {
  const id = a.dataset.id, i = +a.dataset.i;
  switch (a.dataset.act) {
    case 'gy-start': closeSheet(); startWorkout(id); return true;
    case 'gy-start-empty': startWorkout(''); return true;
    case 'gy-go': { const rid = a.dataset.rid; startWorkout(!rid || rid === 'custom' || !get('routines', rid) ? '' : rid); return true; }
    case 'gy-rl': openSheet('gy-rl', id); return true;
    case 'gy-open-r': closeSheet(); go('#gym/r/' + id); return true;
    case 'gy-goal': { const p = gyPlan(); savePlan({ goal: Math.max(0, Math.min(7, (+p.goal || 0) + +a.dataset.d)) }); return true; }
    case 'gy-mode': { const p = gyPlan(); if (p.mode !== a.dataset.m) savePlan({ mode: a.dataset.m, goal: a.dataset.m === 'any' && !+p.goal ? planGoal(p) : p.goal }); return true; }
    case 'gy-stamp': gyStamped.add(id); gyJust = id; renderView(); gyJust = ''; return true;
    case 'gy-range': ui.gyRange = a.dataset.r; saveUi(); renderView(); return true;
    case 'gy-mon': ui.gyMon = Math.min(0, (+ui.gyMon || 0) + +a.dataset.d); saveUi(); renderView(); return true;
    case 'gy-ex-mus': cycleMus(id, a.dataset.m); return true;
    case 'gy-body-side': ui.gyBody = a.dataset.s; ui.gyBodyFor = id; saveUi(); renderView(); return true;
    case 'gy-new-routine': newRoutine(); return true;
    case 'gy-all': ui.gyAll = true; saveUi(); renderView(); return true;
    case 'gy-hist': ui.gyHist = !ui.gyHist; saveUi(); renderView(); return true;
    case 'gy-done': gyDone(a); return true;
    case 'gy-add-set': { const w = D.workouts[id], it = w && w.items[i]; if (!it) return true; const last = it.sets[it.sets.length - 1]; it.sets.push({ w: last ? last.w : '', r: '', done: false }); put('workouts', w, { view: true }); return true; }
    case 'gy-pick': ui.gyq = ''; saveUi(); openSheet('gy-pick', id); sheet.r = !!a.dataset.r; renderSheet(); return true;
    case 'gy-pick-ex': addExTo(id, a.dataset.x, !!a.dataset.r); return true;
    case 'gy-ex': openSheet('gy-ex', id); return true;
    case 'gy-ex-menu': openSheet('gy-menu', id); sheet.m = 'ex'; sheet.i = i; renderSheet(); return true;
    case 'gy-ri-menu': openSheet('gy-menu', id); sheet.m = 'ri'; sheet.i = i; renderSheet(); return true;
    case 'gy-w-menu': openSheet('gy-menu', id); sheet.m = 'w'; renderSheet(); return true;
    case 'gy-r-menu': openSheet('gy-menu', id); sheet.m = 'r'; renderSheet(); return true;
    case 'gy-move': { const isW = a.dataset.m === 'ex', o = isW ? D.workouts[id] : D.routines[id]; if (o && moveItem(o.items, i, +a.dataset.d)) put(isW ? 'workouts' : 'routines', o); closeSheet(); return true; }
    case 'gy-ex-del': { const w = D.workouts[id], old = w.items.slice(); w.items.splice(i, 1); put('workouts', w); closeSheet(); toast('Exercise removed', () => { w.items = old; put('workouts', w, { view: true }); }); return true; }
    case 'gy-finish': { const w = D.workouts[id], st = wStats(w); if (st.sets < st.all && st.sets && !a.dataset.sure) { a.dataset.sure = '1'; a.textContent = `Finish, ${plural(st.all - st.sets, 'set')} not ticked`; return true; } finishWorkout(id); return true; }
    case 'gy-discard': { if (!a.dataset.sure) { a.dataset.sure = '1'; a.textContent = 'Tap again to discard'; return true; } patch('workouts', id, { deleted: true }); go('#gym'); toast('Workout discarded', () => patch('workouts', id, { deleted: false }, { view: true })); return true; }
    case 'gy-w-del': patch('workouts', id, { deleted: true }); closeSheet(); go('#gym'); toast('Workout deleted', () => patch('workouts', id, { deleted: false }, { view: true })); return true;
    case 'gy-save-routine': { const w = D.workouts[id]; const r = put('routines', { id: uid(), name: w.name || 'Routine', items: w.items.map(it => ({ ex: it.ex, sets: it.sets.length || 3, reps: it.target || String(Math.max(...it.sets.map(s => num(s.r)))) || '' })), order: Math.max(0, ...routinesList().map(x => x.order || 0)) + 10, createdAt: now() }); patch('workouts', id, { routine: r.id }); closeSheet(); go('#gym/r/' + r.id); toast('Saved as a routine'); return true; }
    case 'gy-r-del': { patch('routines', id, { deleted: true }); closeSheet(); go('#gym'); toast('Routine deleted', () => patch('routines', id, { deleted: false }, { view: true })); return true; }
    case 'gy-r-dup': { const r = D.routines[id]; const c = put('routines', { ...r, id: uid(), name: (r.name || 'Routine') + ' copy', items: (r.items || []).map(x => ({ ...x })), createdAt: now() }); closeSheet(); go('#gym/r/' + c.id); return true; }
    case 'gy-ri-del': { const r = D.routines[id], old = r.items.slice(); r.items.splice(i, 1); put('routines', r, { view: true }); closeSheet(); toast('Removed', () => { r.items = old; put('routines', r, { view: true }); }); return true; }
    case 'gy-unit': cfg.unit = a.dataset.u; saveCfg(); renderView(); return true;
  }
  return false;
}

/* ---------- events ---------- */
const go = h => { if (!LOOK) location.hash = h; };
function createAndOpen(fields) { const p = newProject(fields); go('#p/' + p.id); setTimeout(() => { const n = $('#p-name'); if (n && !n.value) n.focus(); }, 30); return p; }
function deleteProject(id) {
  const p = D.projects[id]; if (!p) return;
  const kids = Object.values(D.steps).filter(s => s.project === id && !s.deleted).concat(Object.values(D.log).filter(l => l.project === id && !l.deleted));
  for (const k of kids) { k.deleted = true; k.updatedAt = now(); }
  patch('projects', id, { deleted: true });
  closeSheet(); go('#projects');
  toast(`Deleted "${p.name || 'Untitled'}"`, () => { for (const k of kids) { k.deleted = false; k.updatedAt = now(); } patch('projects', id, { deleted: false }, { view: true }); go('#p/' + id); });
}
function setDone(id, done) { patch('steps', id, { done, doneAt: done ? now() : 0 }); touchProject(D.steps[id].project); }
function setTheme() {
  /* one look now: the dark console */
  document.documentElement.dataset.theme = 'dark';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = '#07090c';
}

document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a || a.tagName === 'SELECT' || a.tagName === 'INPUT' && a.type !== 'checkbox') return;
  const id = a.dataset.id, act = a.dataset.act;
  if (act.startsWith('gy-') && gymClick(a)) return;
  switch (act) {
    case 'new-project': createAndOpen(a.dataset.status ? { status: a.dataset.status } : {}); break;
    case 'go-settings': go('#settings'); break;
    case 'lseg': ui.lseg = a.dataset.v; ui.sortId = null; ui.psearch = false; ui.pq = ''; saveUi(); if (location.hash !== '#projects') history.replaceState(null, '', '#projects'); renderView(); renderSide(); break;
    case 'sort': ui.sortId = ui.sortId === id ? null : id; ui.sortP = false; renderView(); break;
    case 'sort-pick': ui.sortP = true; renderView(); break;
    case 'sort-todo': moveStep(id, LIFE); break;
    case 'sort-task': moveStep(id, a.dataset.p); break;
    case 'home-pin': pinToggle(a.dataset.c, id); renderSheet(); break;
    case 'day-view': ui.calDay = ''; ui.calView = 'month'; saveUi(); go('#calendar'); break;
    case 'toggle-grp': ui.collapsed[a.dataset.k] = !ui.collapsed[a.dataset.k]; saveUi(); renderSide(); break;
    case 'step-done': { setDone(id, a.checked); const li = a.closest('.task'); if (li) li.classList.toggle('done', a.checked); setTimeout(() => { renderView(); renderSide(); }, a.checked ? 300 : 0); break; }
    case 'step-toggle': { const s = D.steps[id]; setDone(id, !s.done); toast(s.done ? 'Done' : 'Back on the list'); closeSheet(); break; }
    case 'open-task': openSheet('task', id); break;
    case 'del-step': { const s = D.steps[id]; patch('steps', id, { deleted: true }); touchProject(s.project); closeSheet(); toast('Task deleted', () => patch('steps', id, { deleted: false }, { view: true })); break; }
    case 'play-idea': togglePlay(id); break;
    case 'swipe-del': swipeDelete(a.closest('[data-sdel]')); break;
    case 'rec-start': recStart(); break;
    case 'rec-from-sheet': recSheet = true; recStart(); break;
    case 'tin-clear': { const t = a.parentElement, i = t.querySelector('input'); i.value = ''; t.classList.remove('has'); break; }
    case 'rec-stop': recStop(); break;
    case 'rec-cancel': recCancel(); break;
    case 'idea-done': { patch('ideas', id, { done: a.checked, doneAt: a.checked ? now() : 0 }); const li = a.closest('li'); if (li) li.classList.toggle('done', a.checked); setTimeout(() => { renderView(); renderSide(); }, a.checked ? 300 : 0); break; }
    case 'step-next': { const s = D.steps[id]; ui.sortId = null; patch('steps', id, { deleted: true }); closeSheet(); const p = newProject({ name: s.text || '', notes: s.notes || '', status: 'next' }); renderView(); toast('Moved to Next', () => { patch('projects', p.id, { deleted: true }); patch('steps', id, { deleted: false }, { view: true }); }); break; }
    case 'del-idea': patch('ideas', id, { deleted: true }, { view: true }); toast('Idea deleted', () => patch('ideas', id, { deleted: false }, { view: true })); break;
    case 'flow': ui.flow = a.dataset.v === 'ideas' ? ui.flow : a.dataset.v; ui.pq = ''; saveUi(); if (a.dataset.v === 'ideas') go('#ideas'); else if (route().v !== 'projects') go('#projects'); else renderView(); break;
    case 'p-move': { const p = D.projects[id], was = p.status, wo = p.order, v = a.dataset.v; if (was === v) break; const col = live('projects').filter(x => x.status === v); patch('projects', id, { status: v, order: Math.max(0, ...col.map(x => x.order || 0)) + 10 }, { view: true }); toast(`Moved to ${FL[v]}`, () => patch('projects', id, { status: was, order: wo }, { view: true })); break; }
    case 'idea-next': { const i = D.ideas[id]; patch('ideas', id, { deleted: true }); const p = newProject({ name: i.text || (i.audio ? voiceName(i) : ''), notes: i.notes || '', status: 'next' }); renderView(); toast('Moved to Next', () => { patch('projects', p.id, { deleted: true }); patch('ideas', id, { deleted: false }, { view: true }); }); break; }
    case 'idea-to-project': { const i = D.ideas[id]; patch('ideas', id, { deleted: true }); createAndOpen({ name: i.text || (i.audio ? voiceName(i) : ''), status: 'someday' }); break; }
    case 'pin': { const p = D.projects[id]; patch('projects', id, { pinned: !p.pinned }); renderSheet(); break; }
    case 'del-link': { const p = D.projects[id]; const links = (p.links || []).slice(); links.splice(+a.dataset.i, 1); patch('projects', id, { links }); renderSheet(); break; }
    case 'del-project': deleteProject(id); break;
    case 'dup': { const p = D.projects[id]; const c = newProject({ ...p, id: uid(), name: (p.name || 'Untitled') + ' copy', pinned: false, createdAt: now(), links: [...(p.links || [])], tags: [...(p.tags || [])] }); for (const s of projSteps(id)) put('steps', { ...s, id: uid(), project: c.id, done: false, doneAt: 0, createdAt: now() }); closeSheet(); go('#p/' + c.id); break; }
    case 'p-more': openSheet('project', id); break;
    case 'p-mark': cpOpen = cpOpen === id ? null : id; renderView(); break;
    case 'p-color': cpOpen = null; patch('projects', id, { color: a.dataset.c }, { view: true }); break;
    case 'add-link': openSheet('link', id); break;
    case 'quick-add': openSheet('add'); break;
    case 'cal-add-open': openEventSheet(a.dataset.d); break;
    case 'add-kind': ui.addKind = a.dataset.v; saveUi(); showAddKind(); break;
    case 'close-sheet': closeSheet(); break;
    case 'toggle-done': ui.showDone[id] = !ui.showDone[id]; saveUi(); renderView(); break;
    case 'toggle-done-projects': ui.showDoneProjects = !ui.showDoneProjects; saveUi(); renderView(); break;
    case 'pview': ui.pview = a.dataset.v; saveUi(); if (route().raw === 'board') history.replaceState(null, '', '#projects'); renderView(); break;
    case 'psearch': ui.psearch = !ui.psearch; if (!ui.psearch) ui.pq = ''; saveUi(); renderView(); if (ui.psearch) $('[data-pq]')?.focus(); break;
    case 'cal-prev': case 'cal-next': calMove(act === 'cal-next' ? 1 : -1); break;
    case 'cal-today': ui.calDay = ''; saveUi(); renderView(); break;
    case 'cal-day': case 'cal-pick-day': ui.calDay = a.dataset.d === today() ? '' : a.dataset.d; saveUi(); renderView(); gRefresh(); break;
    case 'cal-open-day': ui.calDay = a.dataset.d === today() ? '' : a.dataset.d; ui.calView = 'month'; saveUi(); renderView(); break;
    case 'cal-view': ui.calView = a.dataset.v; saveUi(); renderView(); break;
    case 'open-event': openSheet('event', a.dataset.k); break;
    case 'ghost-more': { const g = ghost; if (!g) break; const title = g.el.querySelector('input').value.trim(); closeGhost(); addPreset = { title, date: g.d, endDate: g.d, allDay: false, start: g.s, end: g.e, repeat: '', place: '', notes: '' }; ui.addKind = 'event'; saveUi(); openSheet('add'); break; }
    case 'del-event': deleteEvent(a.dataset.k); break;
    case 'g-auth': gAuth(!!a.dataset.first || !store.get('ws-gon', false)); break;
    case 'g-off': gDisconnect(); break;
    case 'look': if (a.dataset.l === '1') { const key = isPhone() ? 'ws-look' : 'ws-desk'; store.set(key, 1); store.set(key + '-try', 0); history.replaceState(null, '', '#home'); location.reload(); } break;
    case 'clear-time': patch('steps', id, { time: '' }); renderSheet(); break;
    case 'set-open': openSheet(a.dataset.k); break;
    case 'copy': navigator.clipboard?.writeText(a.dataset.copy).then(() => { a.textContent = 'Copied'; setTimeout(() => { a.textContent = 'Copy'; }, 1500); }, () => toast('Long-press the text to copy it')); break;
    case 'paste-link': { const f = a.closest('form'); navigator.clipboard?.readText ? navigator.clipboard.readText().then(t => { f.elements.l.value = t.trim(); f.requestSubmit(); }, () => { f.elements.l.focus(); toast('Long-press the box and tap Paste'); }) : f.elements.l.focus(); break; }
    case 'g-forget': cfg.gClient = ''; cfg.gSecret = ''; G.rt = ''; store.set('ws-grt', ''); saveCfg(); if (sheet) renderSheet(); renderView(); break;
    case 'theme': cfg.theme = a.dataset.t; saveCfg(); setTheme(); renderView(); break;
    case 'wk0': cfg.wk0 = +a.dataset.w; saveCfg(); renderView(); break;
    case 'open-to': cfg.openTo = a.dataset.v; saveCfg(); renderView(); break;
    case 'sync-now': store.set('ws-sent', ''); sync(); break;
    case 'mac-off': cfg.mac = ''; cfg.code = ''; cfg.rev = ''; saveCfg(); store.set('ws-sent', ''); setSync('local'); renderView(); toast('Disconnected. Everything stays saved on this device'); break;
    case 'export': exportFile(); break;
  }
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.parentElement && t.parentElement.classList.contains('tin')) t.parentElement.classList.toggle('has', !!t.value);
  if (t.matches('textarea.ta')) grow(t);
  if (t.matches('[data-pq]')) { ui.pq = t.value; saveUi(); const pos = t.selectionStart; renderView(); const n = $('[data-pq]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } return; }
  if (t.id === 'q') { renderSide(); return; }
  if (t.dataset.gy) { gySetWrite(t); return; }
  if (t.dataset.gyr) { const [rid, k, f] = t.dataset.gyr.split('|'), r = D.routines[rid]; if (r && r.items[+k]) { r.items[+k][f] = f === 'sets' ? Math.max(1, Math.min(12, parseInt(t.value, 10) || 0)) || '' : t.value.trim(); r.updatedAt = now(); saveData(); scheduleSync(); } return; }
  if (t.matches('[data-gyq]')) { ui.gyq = t.value; saveUi(); const pos = t.selectionStart; renderSheet(); const n = $('[data-gyq]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } return; }
  if (t.dataset.bind && t.type !== 'date' && t.type !== 'time' && t.tagName !== 'SELECT') bindWrite(t);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.parentElement && t.parentElement.classList.contains('tin')) t.parentElement.classList.toggle('has', !!t.value);
  if (t.dataset.bind && (t.type === 'date' || t.type === 'time' || t.tagName === 'SELECT' || t.matches('[list]'))) { bindWrite(t); if (sheet) { if (t.type === 'time' || t.dataset.bind.endsWith('|project')) renderSheet(); } else renderView(); return; }
  const act = t.dataset.actChange;
  if (act === 'ev-allday') { t.closest('form').classList.toggle('allday', t.checked); return; }
  if (act === 'ev-date') { evDates(t.closest('form'), t); return; }
  if (act === 'g-cal') { ui.gHide = Object.assign({}, ui.gHide, { [t.dataset.c]: !t.checked }); saveUi(); return; }
  if (act === 'gy-pick-r') { ui.gyPick = t.value; saveUi(); renderView(); return; }
  if (act === 'gy-plan-day') { const p = gyPlan(), days = p.days.slice(); days[+t.dataset.d] = t.value; savePlan({ days }); return; }
  if (act === 'gy-ex-pick') { ui.gyEx = t.value; saveUi(); renderView(); return; }
  if (act === 'g-default') { ui.gDefault = t.value; saveUi(); return; }
  if (act === 'move') { const p = D.projects[t.dataset.id]; const col = live('projects').filter(x => x.status === t.value); patch('projects', p.id, { status: t.value, order: Math.max(0, ...col.map(x => x.order || 0)) + 10 }, { view: true }); toast(`Moved to ${ST[t.value]}`); }
  if (act === 'import') importFile(t.files[0]);
});
function bindWrite(t) {
  const [c, id, f] = t.dataset.bind.split('|'), x = D[c][id]; if (!x) return;
  let v = t.value;
  if (t.matches('textarea.one') && /[\r\n]/.test(v)) { const pos = t.selectionStart; v = v.replace(/\s*[\r\n]+\s*/g, ' '); t.value = v; t.setSelectionRange(pos, pos); grow(t); }
  if (f === 'repo' || f === 'link') v = v.trim();
  if (c === 'steps' && f === 'project') touchProject(x.project);
  x[f] = v; x.updatedAt = now(); if (c === 'steps') touchProject(x.project);
  saveData(); scheduleSync(); renderSide();
  if (f === 'name' && c === 'projects') $('#top-title').textContent = v || 'Untitled';
}
function grow(t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }

document.addEventListener('submit', e => {
  const f = e.target, kind = f.dataset.form; if (!kind) return;
  e.preventDefault();
  const v = n => (f.elements[n]?.value || '').trim();
  if (kind === 'idea' && v('t')) { addStep(INBOX, v('t')); changed({ view: true }); focusForm(kind); }
  if (kind === 'step' && v('t')) { addStep(f.dataset.id, v('t')); touchProject(f.dataset.id); changed({ view: true }); focusForm(kind); }
  if (kind === 'link' && v('u')) { const u = safeUrl(v('u')) || safeUrl('https://' + v('u')); if (!u) return toast('That link doesn\'t look right'); const p = D.projects[f.dataset.id]; patch('projects', p.id, { links: [...(p.links || []), { t: v('t'), u }] }); closeSheet(); }
  if (kind === 'qa-task' && v('t')) { const pid = v('p') || LIFE, st = addStep(pid, v('t'), v('d')); if (v('n')) { st.notes = f.elements.n.value.trim(); put('steps', st); } if (v('tm')) { st.time = v('tm'); if (!st.due) st.due = today(); put('steps', st); } touchProject(pid); changed(); closeSheet(); toast(`Added to ${projName(pid)}`); }
  if (kind === 'todo' && v('t')) { addStep(LIFE, v('t')); changed({ view: true }); focusForm(kind); }
  if (kind === 'event' && v('t')) saveEvent(f);
  if (kind === 'cal-add' && v('t')) { const t = v('t'), d = f.dataset.d; f.reset(); quickAdd(d, t).then(() => focusCalAdd(d)); }
  if (kind === 'ghost') { const g = ghost, t = v('t'); if (!g) return; closeGhost(); if (t) addEvent({ title: t, date: g.d, endDate: g.d, start: g.s, end: g.e }).then(m => { toast(m); renderView(); }).catch(err => { toast(err.expired ? 'Google needs a tap. Use the bar at the top' : 'Could not save: ' + err.message); renderView(); }); }
  if (kind === 'gcfg') {
    const c = f.elements.gc ? v('gc') : cfg.gClient, sec = v('gs');
    if (c && !/^[\w.-]+\.apps\.googleusercontent\.com$/.test(c)) return toast('That does not look like a Client ID');
    if (sec && !/^[\w-]{16,}$/.test(sec)) return toast('That does not look like a Client secret');
    if (f.elements.gc && !c) return toast('Paste the Client ID first');
    cfg.gClient = c; if (sec) cfg.gSecret = sec; saveCfg(); if (c) loadGis().catch(() => {});
    if (sheet) renderSheet(); renderView(); toast(gOn() ? 'Saved. Now tap Connect once more' : 'Saved. Now tap Connect Google');
  }
  if (kind === 'qa-project' && v('t')) { const st = v('s') || 'next', first = (f.elements.f?.value || '').split('\n').map(x => x.replace(/^\s*[-*•]\s*/, '').trim()).filter(Boolean); closeSheet(); const p = newProject({ name: v('t'), status: st }); first.forEach(t => addStep(p.id, t)); if (first.length) changed(); go('#p/' + p.id); }
  if (kind === 'gy-new-ex' && ui.gyq) { const x = put('exercises', { id: uid(), name: ui.gyq.trim(), muscle: v('m') || 'Chest', kind: v('k') || 'w', createdAt: now() }); addExTo(f.dataset.id, x.id, !!f.dataset.r); }
  if (kind === 'qa-idea' && v('t')) { addStep(INBOX, v('t')); changed(); closeSheet(); toast('Idea saved'); }
  if (kind === 'mac') { const l = parseLink(v('l')); if (!l) return toast('That does not look like the sync link from your Mac'); Object.assign(cfg, l, { rev: '' }); saveCfg(); store.set('ws-sent', ''); renderView(); sync().then(() => toast(sync$.state === 'ok' ? `Connected to ${macName()}` : sync$.state === 'offline' ? `Saved. It syncs once ${macName()} is in reach` : sync$.msg || 'Sync problem')); }
});
async function saveEvent(f) {
  const v = n => (f.elements[n]?.value || '').trim(), key = f.dataset.k;
  const x = { title: v('t'), date: v('d') || today(), allDay: !!f.elements.ad?.checked, start: v('s') || '09:00', end: v('e') || '', repeat: v('r'), place: v('w'), notes: f.elements.n?.value || '' };
  x.endDate = x.allDay ? (v('ed') && v('ed') >= x.date ? v('ed') : x.date) : x.date;
  if (!x.allDay && hm2m(x.end) <= hm2m(x.start)) x.end = m2hm(Math.min(hm2m(x.start) + 60, 1439));
  const o = key ? findOcc(key) : null;
  try {
    if (o && o.src === 'g') {
      await gapi(`/calendars/${encodeURIComponent(o.cal)}/events/${encodeURIComponent(o.gid)}`, { method: 'PATCH', body: JSON.stringify(gBody(x, true)) });
      closeSheet(); toast('Saved'); gRefresh(true);
    } else if (o) { patch('events', o.id, x); closeSheet(); toast('Saved'); }
    else { const msg = await addEvent(x, v('c')); closeSheet(); toast(msg); }
  } catch (e) { toast(e.expired ? 'Google needs a tap. Use the bar at the top' : 'Could not save: ' + e.message); if (e.expired) renderView(); }
}
/* a new event goes to Google Calendar when it's connected, otherwise it stays in data.json */
async function addEvent(x, cal) {
  x = Object.assign({ date: today(), endDate: x.date || today(), allDay: false, start: '09:00', end: '', repeat: '', place: '', notes: '' }, x);
  if (!x.allDay && hm2m(x.end) <= hm2m(x.start)) x.end = m2hm(Math.min(hm2m(x.start) + 60, 1439));
  if (gOn() && (gValid() || await gEnsure())) {
    cal = cal || ui.gDefault || 'primary';
    await gapi(`/calendars/${encodeURIComponent(cal)}/events`, { method: 'POST', body: JSON.stringify(gBody(x)) });
    gRefresh(true); return 'Added to Google Calendar';
  }
  put('events', Object.assign({ id: uid(), createdAt: now(), toGoogle: gOn() ? (cal || ui.gDefault || 'primary') : '' }, x));
  return gOn() ? 'Saved here, goes to Google next time it connects' : 'Event added';
}
/* "Coffee 3pm" typed under a day becomes an event that day; anything without a time becomes a to-do due that day */
async function quickAdd(day, text) {
  const q = parseQuick(text); if (!q.title) return;
  if (q.start) {
    try { toast(await addEvent({ title: q.title, date: day, endDate: day, start: q.start, end: q.end })); renderView(); }
    catch (e) { toast(e.expired ? 'Google needs a tap. Use the bar at the top' : 'Could not save: ' + e.message); if (e.expired) renderView(); }
  } else { addStep(LIFE, q.title, day); touchProject(LIFE); changed({ view: true }); toast(`To-do added for ${relDay(day).toLowerCase()}`); }
}
async function deleteEvent(key) {
  const o = findOcc(key); if (!o) return closeSheet();
  if (o.src === 'l') { patch('events', o.id, { deleted: true }); closeSheet(); toast('Event deleted', () => patch('events', o.id, { deleted: false }, { view: true })); return; }
  try { await gapi(`/calendars/${encodeURIComponent(o.cal)}/events/${encodeURIComponent(o.gid)}`, { method: 'DELETE' }); G.cache.events = G.cache.events.filter(x => x.key !== key); store.set('ws-gcal', G.cache); closeSheet(); toast('Deleted from Google Calendar'); gRefresh(true); }
  catch (e) { toast(e.expired ? 'Google needs a tap. Use the bar at the top' : 'Could not delete: ' + e.message); }
}
function calMove(dir) {
  const v = 'month', a = calAnchor(); let d;
  if (v === 'month') { const x = parseDay(a); x.setDate(1); x.setMonth(x.getMonth() + dir); d = ymd(x); if (d.slice(0, 7) === today().slice(0, 7)) d = today(); }
  else d = addDays(a, v === 'week' ? 7 * dir : dir);
  ui.calDay = d === today() ? '' : d; saveUi(); renderView(); gRefresh();
}
/* swipe left or right on the calendar to move */
let swX = null, swY = 0;
document.addEventListener('touchstart', e => { const c = e.target.closest('[data-swipe]'); if (!c || e.touches.length !== 1 || e.target.closest('[data-sdel]')) { swX = null; return; } swX = e.touches[0].clientX; swY = e.touches[0].clientY; }, { passive: true });
document.addEventListener('touchend', e => { if (swX === null) return; const dx = e.changedTouches[0].clientX - swX, dy = e.changedTouches[0].clientY - swY; swX = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) calMove(dx < 0 ? 1 : -1); }, { passive: true });
/* swipe a row left to show a quiet Delete; tap it to delete (with Undo where the app can undo) */
const SW_W = 84;
let sw = null, swOpen = null;
function swClose(row) { const r = row || swOpen; if (!r) return; r.style.transform = ''; r.classList.remove('sw-on'); setTimeout(() => { if (!r.classList.contains('sw-on')) { r.querySelector(':scope > .swdel')?.remove(); r.querySelector(':scope > .swpin')?.remove(); } }, 220); if (r === swOpen) swOpen = null; }
/* swipe right to pin to Home: the mark sits just past the row's left edge */
function swPinMark(row) {
  let b = row.querySelector(':scope > .swpin');
  if (!b) { b = document.createElement('span'); b.className = 'swpin'; row.appendChild(b); }
  const [c, id] = row.dataset.pin.split('|'), on = !!D[c]?.[id]?.home;
  b.textContent = on ? 'Unpin' : 'Pin to Home'; return b;
}
const SWP = 76;
/* the same swipe with two fingers on a Mac trackpad (or a sideways mouse wheel) */
let wsw = null;
document.addEventListener('wheel', e => {
  if (!wsw && Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.2) return;
  const row = wsw ? wsw.row : e.target.closest('[data-pin]'); if (!row) return;
  e.preventDefault();
  if (!wsw) { wsw = { row, x: 0 }; swPinMark(row); row.classList.add('sw-drag'); }
  wsw.x = Math.max(0, Math.min(SWP + 34, wsw.x - e.deltaX));
  row.style.transform = `translateX(${wsw.x.toFixed(1)}px)`; row.classList.toggle('sw-arm', wsw.x >= SWP);
  clearTimeout(wsw.t);
  wsw.t = setTimeout(() => {
    const w = wsw; wsw = null; w.row.classList.remove('sw-drag', 'sw-arm'); swClose(w.row);
    w.row.dataset.swiped = '1'; setTimeout(() => { delete w.row.dataset.swiped; }, 350);
    if (w.x >= SWP) { const [c, id] = w.row.dataset.pin.split('|'); setTimeout(() => pinToggle(c, id), 200); }
  }, 140);
}, { passive: false });
function swDelBtn(row) {
  let b = row.querySelector(':scope > .swdel');
  if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'swdel'; b.textContent = 'Delete'; b.dataset.act = 'swipe-del'; row.appendChild(b); }
  return b;
}
document.addEventListener('touchstart', e => {
  const row = e.target.closest('[data-sdel],[data-pin]');
  if (swOpen && swOpen !== row && !e.target.closest('.swdel')) swClose();
  if (!row || e.touches.length !== 1 || e.target.closest('.grip,.swdel,input[type=checkbox]')) { sw = null; return; }
  sw = { row, x: e.touches[0].clientX, y: e.touches[0].clientY, base: row === swOpen ? -SW_W : 0, dx: 0, lock: '' };
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!sw) return;
  const dx = e.touches[0].clientX - sw.x, dy = e.touches[0].clientY - sw.y;
  if (!sw.lock) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; sw.lock = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y'; if (sw.lock === 'x') { if (sw.row.dataset.sdel) swDelBtn(sw.row); if (sw.row.dataset.pin) swPinMark(sw.row); sw.row.classList.add('sw-drag'); if (document.activeElement && sw.row.contains(document.activeElement)) document.activeElement.blur(); } }
  if (sw.lock !== 'x') return;
  e.preventDefault();
  let x = sw.base + dx;
  if (x > 0) { if (!sw.row.dataset.pin) x = 0; else if (x > SWP + 30) x = SWP + 30 + (x - SWP - 30) * 0.25; sw.row.classList.toggle('sw-arm', x >= SWP); }
  if (x < 0 && !sw.row.dataset.sdel) x = 0;
  if (x < -SW_W) x = -SW_W - (-SW_W - x) * 0.25;
  sw.dx = x; sw.row.style.transform = `translateX(${x.toFixed(1)}px)`;
}, { passive: false });
document.addEventListener('touchend', () => {
  if (!sw) return;
  const s = sw; sw = null; s.row.classList.remove('sw-drag');
  if (s.lock !== 'x') return;
  s.row.classList.remove('sw-arm');
  if (s.dx >= SWP && s.row.dataset.pin) { const [c, id] = s.row.dataset.pin.split('|'); swClose(s.row); setTimeout(() => pinToggle(c, id), 200); }
  else if (s.dx < -SW_W / 2) { if (swOpen && swOpen !== s.row) swClose(); s.row.style.transform = `translateX(${-SW_W}px)`; s.row.classList.add('sw-on'); swOpen = s.row; }
  else swClose(s.row);
  /* a swipe is not a tap: keep the row from opening */
  s.row.dataset.swiped = '1'; setTimeout(() => { delete s.row.dataset.swiped; }, 350);
}, { passive: true });
document.addEventListener('click', e => {
  const row = e.target.closest('[data-sdel],[data-pin]');
  if (row && row.dataset.swiped && !e.target.closest('.swdel')) { e.preventDefault(); e.stopPropagation(); return; }
  if (swOpen && !e.target.closest('.swdel')) { const inside = swOpen.contains(e.target); swClose(); if (inside) { e.preventDefault(); e.stopPropagation(); } }
}, true);
function swipeDelete(row) {
  const [c, id] = row.dataset.sdel.split('|');
  swOpen = null; row.classList.add('sw-gone');
  setTimeout(() => {
    if (c === 'idea') { patch('ideas', id, { deleted: true }, { view: true }); toast('Idea deleted', () => patch('ideas', id, { deleted: false }, { view: true })); }
    else if (c === 'step') { const s = D.steps[id]; if (!s) return; patch('steps', id, { deleted: true }); touchProject(s.project); changed({ view: true }); toast('Task deleted', () => { patch('steps', id, { deleted: false }, { view: true }); touchProject(s.project); }); }
    else if (c === 'event') deleteEvent(row.dataset.sdel.slice(6)).then(() => renderView());
    else if (c === 'routine') { patch('routines', id, { deleted: true }, { view: true }); toast('Routine deleted', () => patch('routines', id, { deleted: false }, { view: true })); }
    else if (c === 'workout') { patch('workouts', id, { deleted: true }, { view: true }); toast('Workout deleted', () => patch('workouts', id, { deleted: false }, { view: true })); }
    else if (c === 'set' || c === 'ritem') {
      const [, pid, a, b] = row.dataset.sdel.split('|'), col = c === 'set' ? 'workouts' : 'routines', x = D[col][pid]; if (!x) return;
      const old = JSON.parse(JSON.stringify(x.items));
      if (c === 'set') { x.items[+a].sets.splice(+b, 1); if (!x.items[+a].sets.length) x.items.splice(+a, 1); } else x.items.splice(+a, 1);
      put(col, x, { view: true }); toast(c === 'set' ? 'Set removed' : 'Removed', () => { x.items = old; put(col, x, { view: true }); });
    }
  }, 180);
}
const focusCalAdd = d => setTimeout(() => { const i = $(`form[data-form=cal-add][data-d="${d}"] input`); if (i) i.focus({ preventScroll: true }); }, 0);
const focusForm = k => setTimeout(() => { const i = $(`form[data-form=${k}] input[name=t]`); if (i) i.focus(); }, 0);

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
    if (!n && !Object.keys(inc.ideas).length) return toast('No projects found in that file');
    D = merge(D, inc); saveData(); scheduleSync(500); render(true); toast(`Imported ${n} projects`);
  } catch { toast('That file is not valid JSON'); }
}

/* ---------- drag to reorder ----------
   Any list marked data-sort="kind|scope" with rows marked data-rid can be put in a new order.
   Phone: hold a row, then move it (or use the grip, by the option picked). Mouse: press and move.
   A drag never starts once a finger has moved (that is a scroll or a swipe), and a swipe or a scroll
   never starts once a drag has. The new order is saved as `order` with a fresh `updatedAt`, so it syncs. */
const GRIP = '<span class="rg" aria-hidden="true"></span>';
const HOLD_MS = 300;
let dr = null, drClickBlock = 0, cpOpen = null;
const sortRows = l => [...l.children].filter(x => x.dataset.rid !== undefined);
const sortHead = (label, key, keep) => label || keep ? `<div class="lbl2">${label}</div>` : '';

/* project color: a row of swatches under the name */
function colorRow(p) {
  const cur = pTone(p);
  const sw = TONES.map(c => `<button type="button" class="csw${c === cur ? ' on' : ''}" style="--sw:${c}" data-act="p-color" data-id="${p.id}" data-c="${c}" aria-label="Use this color"></button>`).join('');
  return `<div class="cpick"><div class="csws" role="group" aria-label="Project color">${sw}</div></div>`;
}

function drArm(row, x0, y, touch) {
  const list = row.parentElement;
  dr = { list, row, kind: list.dataset.sort, x0, y0: y, y, touch, on: false, sc: $('#main') };
}
function drStart() {
  const d = dr; if (!d || d.on) return;
  d.on = true; sw = null; swX = null;
  if (document.activeElement && d.row.contains(document.activeElement)) document.activeElement.blur();
  try { getSelection().removeAllRanges(); } catch {}
  d.rows = sortRows(d.list); d.i = d.rows.indexOf(d.row); d.to = d.i; d.s0 = d.sc.scrollTop;
  const rs = d.rows.map(r => r.getBoundingClientRect());
  d.tops = rs.map(r => r.top); d.hs = rs.map(r => r.height);
  const n = d.rows.length, gap = n > 1 ? Math.max(0, d.tops[1] - d.tops[0] - d.hs[0]) : 0;
  d.pitch = d.hs[d.i] + gap;
  d.min = d.tops[0] - d.tops[d.i]; d.max = d.tops[n - 1] + d.hs[n - 1] - d.hs[d.i] - d.tops[d.i];
  d.list.classList.add('dr-list'); d.row.classList.add('dr-lift'); document.body.classList.add('dr-on');
  if (navigator.vibrate) try { navigator.vibrate(8); } catch {}
  drMove(); drLoop();
}
function drMove() {
  const d = dr; if (!d || !d.on) return;
  const dy = Math.max(d.min, Math.min(d.max, d.y - d.y0 + d.sc.scrollTop - d.s0)), mid = d.tops[d.i] + d.hs[d.i] / 2 + dy;
  let to = d.i;
  d.rows.forEach((r, j) => {
    if (j === d.i) return;
    const m = d.tops[j] + d.hs[j] / 2;
    let sh = 0;
    /* the row stops at the list's ends, so held against an end it passes every row on that side */
    if (j < d.i && (mid < m || dy <= d.min + 0.5)) { sh = d.pitch; to--; }
    if (j > d.i && (mid > m || dy >= d.max - 0.5)) { sh = -d.pitch; to++; }
    r.style.transform = sh ? `translateY(${sh}px)` : '';
  });
  d.to = to; d.dy = dy;
  d.row.style.transform = `translateY(${dy.toFixed(1)}px) scale(1.015)`;
}
function drLoop() {
  const d = dr; if (!d || !d.on) return;
  const r = d.sc.getBoundingClientRect(), z = 64, bot = Math.min(r.bottom, innerHeight - (document.getElementById('tabs')?.offsetHeight || 0));
  const v = d.y < r.top + z ? -Math.ceil((r.top + z - d.y) / 5) : d.y > bot - z ? Math.ceil((d.y - bot + z) / 5) : 0;
  if (v) { const s = d.sc.scrollTop; d.sc.scrollTop = s + v; if (d.sc.scrollTop !== s) drMove(); }
  requestAnimationFrame(drLoop);
}
function drEnd(cancel) {
  const d = dr; dr = null; if (!d || !d.on) return;
  const { i, to } = d, moved = !cancel && to !== i;
  const end = !moved ? 0 : to > i ? d.tops[to] + d.hs[to] - d.hs[i] - d.tops[i] : d.tops[to] - d.tops[i];
  d.row.classList.add('dr-drop'); d.row.style.transform = `translateY(${end}px)`;
  if (!moved) d.rows.forEach(r => { if (r !== d.row) r.style.transform = ''; });
  setTimeout(() => {
    document.body.classList.remove('dr-on');
    if (moved) { const ids = d.rows.map(r => r.dataset.rid); ids.splice(to, 0, ids.splice(i, 1)[0]); drCommit(d.kind, ids); }
    else { d.row.classList.remove('dr-lift', 'dr-drop'); d.row.style.transform = ''; d.list.classList.remove('dr-list'); if (d.redraw) renderView(); }
  }, 170);
}
function drCommit(key, ids) {
  const [kind, scope] = key.split('|');
  const set = c => ids.forEach((id, k) => { const x = D[c][id]; if (x && x.order !== k * 10) { x.order = k * 10; x.updatedAt = now(); } });
  if (kind === 'step') { set('steps'); touchProject(scope); }
  else if (kind === 'proj') set('projects');
  else if (kind === 'idea') set('ideas');
  /* the one Ideas list mixes loose to-dos (steps) and voice ideas: both get the same position numbers.
     A voice idea's order sits 1e13 higher, because the Ideas list reads it back as order - 1e13 */
  else if (kind === 'inbox') ids.forEach((id, k) => { const st = D.steps[id], x = st || D.ideas[id], o = st ? k * 10 : k * 10 + 1e13; if (x && x.order !== o) { x.order = o; x.updatedAt = now(); } });
  else if (kind === 'ritem') { const r = D.routines[scope]; if (!r) return renderView(); const old = r.items || []; r.items = ids.map(k => old[+k]).filter(Boolean); put('routines', r); }
  changed({ view: true });
}
/* where a drag may start: a hold anywhere on the row, or at once from the grip a mouse sees on hover */
const drFrom = t => {
  const row = t.closest && t.closest('[data-rid]'); if (!row || !row.parentElement?.dataset.sort || t.closest('.swdel')) return null;
  const grip = !!t.closest('.rg');
  return { row, now: grip };
};
document.addEventListener('touchstart', e => {
  if (dr) { if (dr.on) return; clearTimeout(dr.t); dr = null; }
  if (e.touches.length !== 1) return;
  const f = drFrom(e.target); if (!f) return;
  drArm(f.row, e.touches[0].clientX, e.touches[0].clientY, true);
  if (f.now) drStart(); else dr.t = setTimeout(drStart, HOLD_MS);
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!dr) return;
  const y = e.touches[0].clientY;
  if (!dr.on) { if (Math.abs(y - dr.y0) > 8 || Math.abs(e.touches[0].clientX - dr.x0) > 8) { clearTimeout(dr.t); dr = null; } return; }
  e.preventDefault(); dr.y = y; drMove();
}, { passive: false });
document.addEventListener('touchend', e => { if (!dr) return; clearTimeout(dr.t); if (dr.on) { e.preventDefault(); drClickBlock = now(); drEnd(); } else dr = null; }, { passive: false });
document.addEventListener('touchcancel', () => { if (!dr) return; clearTimeout(dr.t); if (dr.on) drEnd(true); else dr = null; });
document.addEventListener('contextmenu', e => { if (dr || (e.target.closest && e.target.closest('[data-sort] [data-rid]') && matchMedia('(hover:none)').matches)) e.preventDefault(); });
/* mouse: press and move a few pixels (not in a text box, unless on the grip) */
document.addEventListener('mousedown', e => {
  if (e.button !== 0 || dr) return;
  const f = drFrom(e.target); if (!f) return;
  if (!f.now && e.target.closest('input,textarea,select,button.ck')) return;
  drArm(f.row, e.clientX, e.clientY, false); if (f.now) { e.preventDefault(); drStart(); }
});
document.addEventListener('mousemove', e => {
  if (!dr || dr.touch) return;
  dr.y = e.clientY;
  if (!dr.on) { if (Math.abs(e.clientY - dr.y0) > 5) drStart(); return; }
  e.preventDefault(); drMove();
});
document.addEventListener('mouseup', () => { if (!dr || dr.touch) return; if (dr.on) { drClickBlock = now(); drEnd(); } else dr = null; });
document.addEventListener('dragstart', e => { if (e.target.closest && e.target.closest('[data-sort]')) e.preventDefault(); });
document.addEventListener('click', e => { if (now() - drClickBlock < 400) { e.preventDefault(); e.stopPropagation(); } }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && dr && dr.on) { e.preventDefault(); drEnd(true); } }, true);


/* keyboard */
let gPending = 0;
document.addEventListener('keydown', e => {
  if (LOOK) return;
  const t = e.target && e.target.matches ? e.target : document.body;
  if (e.key === 'Escape' && ghost) { e.preventDefault(); closeGhost(); return; }
  if (e.key === 'Escape') { if (sheet) { e.preventDefault(); closeSheet(); return; } if (t.matches('input,textarea,select')) { t.blur(); return; } }
  if (e.key === 'Enter' && t.matches('textarea.one') && !e.isComposing) { e.preventDefault(); t.blur(); return; }
  if (e.key === 'Enter' && t.matches('input.gy-in')) { e.preventDefault(); const all = $$('input.gy-in', view), n = all[all.indexOf(t) + 1]; if (n && (!t.dataset.gy || n.closest('.gy-set') === t.closest('.gy-set'))) n.focus(); else t.blur(); return; }
  if (t.matches('input,textarea,select') || e.metaKey || e.ctrlKey || e.altKey) {
    if (t.id === 'q' && e.key === 'Enter') { const a = $('#folders a.folder'); if (a) { go(a.getAttribute('href')); t.value = ''; t.blur(); renderSide(); } }
    return;
  }
  if (sheet) return;
  if (gPending && now() - gPending < 1200) { const m = { h: 'home', p: 'projects', c: 'calendar', u: 'calendar', i: 'ideas', y: 'gym', s: 'settings' }[e.key]; gPending = 0; if (m) { e.preventDefault(); go('#' + m); } return; }
  if (e.key === 'g') { gPending = now(); return; }
  if (e.key === '/') { e.preventDefault(); if (getComputedStyle($('#side')).display === 'none') { ui.psearch = true; saveUi(); go('#projects'); setTimeout(() => $('[data-pq]')?.focus(), 30); } else $('#q').focus(); }
  if (e.key === 'a') { e.preventDefault(); openSheet('add'); }
  if (route().v === 'calendar' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); calMove(e.key === 'ArrowRight' ? 1 : -1); }
  
  if (e.key === 'n') { e.preventDefault(); createAndOpen({}); }
});
$('#sheet-wrap .dim').addEventListener('click', closeSheet);
window.addEventListener('hashchange', () => { if (rec && rec.mr) recStop(); if (sheet) { sheet = null; $('#sheet-wrap').hidden = true; document.body.classList.remove('sheet-on'); } render(true); $('#main').scrollTop = 0; });

/* saves a changed Google event: `same` leaves its times alone. The saved copy on this device changes at once */
async function gSave(o, x, same) {
  const b = gBody(x, true); if (same) { delete b.start; delete b.end; }
  Object.assign(o, { title: x.title, place: x.place, notes: x.notes });
  if (!same) Object.assign(o, x.allDay ? { allDay: true, d0: x.date, d1: x.endDate, s: dayMs(x.date), e: dayMs(addDays(x.endDate, 1)) } : { allDay: false, d0: x.date, d1: x.date, s: atMs(x.date, x.start), e: evEnd(x) });
  try { await gapi(`/calendars/${encodeURIComponent(o.cal)}/events/${encodeURIComponent(o.gid)}`, { method: 'PATCH', body: JSON.stringify(b) }); }
  finally { gRefresh(true); }
}

/* the new looks: one for phones (look.js), one for computers (desk.js). Each is loaded only when it is switched on for this
   device, and if it can't start, the look below opens instead */
const LOOKS = { 'ws-look': ['look.js', () => window.dashboardLook], 'ws-desk': ['desk.js', () => window.dashboardDesk] };
function startLook() {
  const key = isPhone() ? 'ws-look' : 'ws-desk';
  if (!store.get(key, 0)) return;
  /* All settings, opened from the look for computers: the usual Settings show once, and leaving them goes back to the look */
  try { if (key === 'ws-desk' && sessionStorage.getItem('ws-desk-skip')) { sessionStorage.removeItem('ws-desk-skip'); addEventListener('hashchange', () => { if (location.hash !== '#settings') location.reload(); }); return; } } catch {}
  const [src, make] = LOOKS[key], root = document.documentElement, tries = store.get(key + '-try', 0);
  const off = why => { LOOK = null; root.classList.remove('look'); document.getElementById('look')?.remove(); document.getElementById('desk')?.remove(); render(true); toast(why); };
  if (tries >= 3) { store.set(key, 0); return setTimeout(() => toast('The new look kept failing, so it is off. Turn it on again in Settings'), 0); }
  store.set(key + '-try', tries + 1);
  root.classList.add('look');
  LOOK = { changed() {}, toast() {}, busy: () => false };
  const s = document.createElement('script'), fail = () => off('The new look could not open, so this is the old one');
  s.src = src; s.onerror = fail;
  s.onload = () => { try { LOOK = make()(lookApi); window.dashboard.look = LOOK; setTimeout(() => store.set(key + '-try', 0), 4000); } catch (e) { console.error(e); fail(); } };
  document.body.appendChild(s);
}
const lookApi = {
  get D() { return D; }, store, cfg, saveCfg, ui, INBOX, LIFE, uid, now, today, ymd, parseDay, addDays, hm2m, m2hm, wk0,
  live, get, put, patch, changed, pColor, projSteps, inList, byOrder, addStep, setDone, ideaKey, voiceName, projName, safeUrl,
  occs, gOn, gid, gSave, deleteEvent, gRefresh, gDefault: () => ui.gDefault || 'primary',
  MUSCLES, exOf, allEx, unit, dist, num, fmtN, musOf, routinesList, doneWorkouts, liveWorkout, lastOf, topSet, doneSets, liftLog, wDay, lastDone, gyPlan, savePlan, plannedOn, startWorkout, finishWorkout, addExTo,
  recStart, recStop, recCancel, recording: () => !!rec, togglePlay, playing: id => playing === id && !(player && player.paused),
  stSync, stG, gAuth, syncNow() { store.set('ws-sent', ''); sync(); }, exportFile,
  off(hash) { store.set('ws-look', 0); history.replaceState(null, '', hash || '#home'); location.reload(); },
  /* leaves the look for computers: for good, or only to open the usual Settings once */
  deskOff(forGood) { if (forGood) store.set('ws-desk', 0); else sessionStorage.setItem('ws-desk-skip', '1'); history.replaceState(null, '', forGood ? '#home' : '#settings'); location.reload(); }
};

/* expose a tiny API for debugging from the console */
window.dashboard = { get data() { return toFile(D); }, sync, busy: () => !!(LOOK && LOOK.busy()) || !!sheet || !!(dr && dr.on) || !!(document.activeElement && document.activeElement.matches('input:not([type=checkbox]),textarea,select')) };

setTheme();
/* Open to: a fresh launch lands on the start page picked in Settings */
if (['', '#', '#home'].includes(location.hash) && openTo() !== 'home') history.replaceState(null, '', '#' + openTo());
migrateIdeas();
migrateLife();
startLook();
render(true);
setSync(cfg.mac ? 'ok' : 'local');
if (cfg.mac) sync();
setInterval(() => { if (sync$.state === 'ok') setSync('ok'); const v = route().v; if ((v === 'home' || v === 'calendar') && document.visibilityState === 'visible') renderIfIdle(); }, 30000);
setInterval(() => { if (document.visibilityState === 'visible') gRefresh(); }, 5 * 60e3);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { gRefresh(now() - G.cache.at > 60e3); renderIfIdle(); } });
window.addEventListener('online', () => gRefresh(true));
if (cfg.gClient) loadGis().catch(() => {});
gRefresh();
window.__dashOK = true;
})();
