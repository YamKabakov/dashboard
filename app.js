/* Dashboard: offline-first personal projects app. Data syncs to a JSON file in a private GitHub repo. */
'use strict';
(() => {
const COLLS = ['projects', 'steps', 'ideas', 'log', 'events', 'exercises', 'routines', 'workouts'];
const INBOX = 'inbox';
const STATUSES = [['doing', 'Now'], ['next', 'Next'], ['someday', 'Someday'], ['done', 'Done']];
const ST = Object.fromEntries(STATUSES);
const PRIOS = [['urgent', 'Urgent'], ['high', 'High'], ['med', 'Medium'], ['low', 'Low']];
const PR = Object.fromEntries(PRIOS);
const PRANK = { urgent: 0, high: 1, med: 2, low: 3 };
const MARKS = ['Waiting', 'Blocked', 'Needs check'];
const AREAS = ['Build', 'Content', 'Startup', 'Career', 'School', 'Personal'];
const COLORS = ['#2f6feb', '#0b9aa5', '#1f9d55', '#c99700', '#e8710a', '#d93025', '#d63384', '#7c4dff', '#6b7280'];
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

let D = fromFile(store.get('ws-data', null));
const cfg = Object.assign({ owner: 'YamKabakov', repo: 'dashboard-data', path: 'data.json', token: '', actToken: '', theme: 'light' }, store.get('ws-cfg', {}));
if ((cfg.themeV || 0) < 3) { cfg.theme = 'light'; cfg.themeV = 3; store.set('ws-cfg', cfg); }
const ui = Object.assign({ collapsed: { done: true }, pf: { status: '', area: '', prio: '', tag: '', sort: 'priority', q: '', group: 'status' }, boardArea: '', showDone: {} }, store.get('ws-ui', {}));
let repoCache = store.get('ws-repo', {});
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
const pColor = p => p.color || COLORS[[...(p.id || 'x')].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const initial = p => { const n = (p.name || '?').trim(); const ch = [...n][0] || '?'; return /\p{L}|\p{N}/u.test(ch) ? ch.toUpperCase() : ch; };
const av = (p, cls = '') => `<span class="av ${cls}" style="background:${esc(pColor(p))}" aria-hidden="true">${esc(initial(p))}</span>`;
const byOrder = (a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (a.order ?? 0) - (b.order ?? 0) || (a.name || '').localeCompare(b.name || '');
const allAreas = () => [...new Set([...AREAS, ...live('projects').map(p => p.area).filter(Boolean)])];
const allTags = () => [...new Set(live('projects').flatMap(p => p.tags || []))].sort();
const repoName = r => { if (!r) return ''; const m = String(r).trim().replace(/\.git$/, '').match(/(?:github\.com[/:])?([\w.-]+\/[\w.-]+)\/?$/); return m ? m[1] : ''; };
const safeUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };

function newProject(fields = {}) {
  const inStatus = live('projects').filter(p => p.status === (fields.status || 'next'));
  return put('projects', Object.assign({ id: uid(), name: '', status: 'next', area: '', priority: '', mark: '', tags: [], color: COLORS[Math.floor(Math.random() * 8)], pinned: false, order: Math.max(0, ...inStatus.map(p => p.order || 0)) + 10, summary: '', now: '', repo: '', links: [], notes: '', start: '', target: '', createdAt: now() }, fields));
}
function addStep(pid, text, due = '') {
  const s = projSteps(pid);
  return put('steps', { id: uid(), project: pid, text, done: false, due, notes: '', link: '', order: Math.max(0, ...s.map(x => x.order || 0)) + 10, createdAt: now(), doneAt: 0 });
}

/* ---------- toast / undo ---------- */
let toastTimer, undoFn;
function toast(msg, undo) {
  const t = $('#toast'); $('#toast-msg').textContent = msg; undoFn = undo;
  $('#toast-undo').style.display = undo ? '' : 'none';
  t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 5000);
}
$('#toast-undo').addEventListener('click', () => { if (undoFn) undoFn(); undoFn = null; $('#toast').classList.remove('on'); });

/* ---------- GitHub ---------- */
function gh(path, opt = {}, tok = cfg.token) {
  const h = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  if (tok) h.Authorization = 'Bearer ' + tok;
  if (opt.body) h['Content-Type'] = 'application/json';
  return fetch('https://api.github.com' + path, Object.assign({ cache: 'no-store' }, opt, { headers: h }));
}
const enc = s => { const b = new TextEncoder().encode(s); let bin = ''; for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(bin); };
const dec = s => new TextDecoder().decode(Uint8Array.from(atob(String(s).replace(/\s/g, '')), c => c.charCodeAt(0)));
function httpMsg(r) {
  if (r.status === 401) return 'GitHub rejected the token. Check it in Settings.';
  if (r.status === 403) return 'The token cannot write to the data repo, or GitHub is rate limiting.';
  if (r.status === 404) return 'Data repo not found. Check owner, repo and token access.';
  return 'GitHub error ' + r.status;
}

let sync$ = { state: 'local', at: store.get('ws-last', 0), msg: '' }, syncing = false, again = false, syncTimer;
function setSync(state, msg = '') {
  sync$ = { state, at: state === 'ok' ? now() : sync$.at, msg };
  if (state === 'ok') store.set('ws-last', sync$.at);
  const text = { local: 'Saved on this device', syncing: 'Syncing…', ok: 'Synced ' + ago(sync$.at), error: 'Sync problem', offline: 'Offline, saved here' }[state];
  for (const el of [$('#sync-side'), $('#sync-top')]) { el.className = 'sync ' + state; el.textContent = text; el.title = msg || text; }
  const s = $('#set-status'); if (s) s.textContent = msg || text;
}
function scheduleSync(ms = 2500) { clearTimeout(syncTimer); syncTimer = setTimeout(sync, ms); }
async function sync() {
  clearTimeout(syncTimer);
  if (!cfg.token || !cfg.owner || !cfg.repo) return setSync('local');
  if (syncing) { again = true; return; }
  if (!navigator.onLine) return setSync('offline');
  syncing = true; setSync('syncing');
  const base = `/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`;
  const path = `${base}/contents/${cfg.path.split('/').map(encodeURIComponent).join('/')}`;
  try {
    let done = false;
    for (let attempt = 0; attempt < 3 && !done; attempt++) {
      const r = await gh(path);
      let remote = null, sha;
      if (r.status === 404) {
        const rr = await gh(base);
        if (!rr.ok) throw new Error(httpMsg(rr));
      } else if (!r.ok) throw new Error(httpMsg(r));
      else {
        const j = await r.json(); sha = j.sha;
        try { remote = fromFile(JSON.parse(dec(j.content))); } catch { throw new Error('data.json in the repo is not valid JSON.'); }
      }
      const merged = merge(D, remote), ms = stable(merged);
      if (stable(D) !== ms) { D = merged; saveData(); render(); }
      if (!remote || stable(remote) !== ms) {
        const body = { message: 'Update from dashboard', content: enc(JSON.stringify(toFile(D), null, 1) + '\n') };
        if (sha) body.sha = sha;
        const w = await gh(path, { method: 'PUT', body: JSON.stringify(body) });
        if (w.status === 409 || w.status === 422) continue;
        if (!w.ok) throw new Error(httpMsg(w));
      }
      done = true;
    }
    if (!done) throw new Error('Could not save after 3 tries. It will retry.');
    setSync('ok');
    flushAudio(); sweepAudio();
  } catch (e) {
    setSync(navigator.onLine ? 'error' : 'offline', e.message === 'Failed to fetch' ? 'Could not reach GitHub.' : e.message);
  } finally {
    syncing = false;
    if (again) { again = false; scheduleSync(500); }
  }
}
window.addEventListener('online', () => sync());
window.addEventListener('offline', () => setSync('offline'));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); else if (syncTimer) sync(); });
setInterval(() => { if (document.visibilityState === 'visible') sync(); }, 60000);

/* ---------- voice ideas: record, keep on this device, upload to the data repo ---------- */
const AUDIO_MAX = 300;
const REC_TYPES = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
const audioExt = t => /webm/.test(t) ? 'webm' : /ogg/.test(t) ? 'ogg' : 'm4a';
let adb$;
const adb = () => adb$ || (adb$ = new Promise((res, rej) => { const r = indexedDB.open('ws-audio', 1); r.onupgradeneeded = () => r.result.createObjectStore('a'); r.onsuccess = () => res(r.result); r.onerror = () => { adb$ = null; rej(r.error); }; }));
async function aStore(mode, fn) { const db = await adb(); return new Promise((res, rej) => { const tx = db.transaction('a', mode), q = fn(tx.objectStore('a')); tx.oncomplete = () => res(q && q.result); tx.onerror = tx.onabort = () => rej(tx.error); }); }
const aGet = id => aStore('readonly', s => s.get(id)).catch(() => null);
const aPut = (id, blob) => aStore('readwrite', s => s.put(blob, id));
const aDrop = id => aStore('readwrite', s => s.delete(id)).catch(() => {});
const blob64 = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
const repoBase = () => `/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`;
const contentPath = p => `${repoBase()}/contents/${p.split('/').map(encodeURIComponent).join('/')}`;

/* recording */
let rec = null;
async function recStart() {
  if (rec) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('This browser can\'t record audio');
  rec = { starting: true };
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch (e) { rec = null; renderRec(); return toast(e && e.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it for this site in your browser settings' : 'Could not start the microphone'); }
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
function recCancel() { if (!rec || !rec.mr) return; const r = rec; r.mr.onstop = null; try { r.mr.stop(); } catch {} recEnd(); rec = null; renderRec(); }
function recStop(silent) {
  if (!rec || !rec.mr) return;
  const r = rec;
  r.mr.onstop = async () => {
    recEnd(); rec = null;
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
function renderRec() { renderView(); }
function paintRec() {
  if (!rec || !rec.mr) return;
  const el = $('.rec'); if (!el) return;
  const t = el.querySelector('.tm'); if (t) t.textContent = fmtClock((now() - rec.t0) / 1000);
  const w = el.querySelector('.wave'); if (!w) return;
  const n = w.childElementCount || 0, h = w.clientHeight || 26, lv = rec.lv.slice(-n);
  [...w.children].forEach((x, k) => { const v = lv[k - (n - lv.length)]; x.style.height = (v == null ? 3 : 3 + v * (h - 3)).toFixed(1) + 'px'; });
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

/* upload queue: blobs wait on this device until GitHub has them */
const aq = () => store.get('ws-aq', []);
function queueAudio(id) { const q = aq(); if (!q.includes(id)) q.push(id); store.set('ws-aq', q); scheduleSync(800); flushAudio(); }
let flushing = false;
async function flushAudio() {
  if (flushing || !cfg.token || !cfg.owner || !cfg.repo || !navigator.onLine) return;
  flushing = true;
  try {
    for (const id of aq()) {
      const it = D.ideas[id];
      const done = () => store.set('ws-aq', aq().filter(x => x !== id));
      if (!it || !it.audio) { done(); continue; }
      const blob = await aGet(id); if (!blob) { done(); continue; }
      const body = { message: 'Voice idea from dashboard', content: await blob64(blob) };
      const w = await gh(contentPath(it.audio), { method: 'PUT', body: JSON.stringify(body) });
      if (w.ok || w.status === 422) { done(); continue; }
      break;
    }
  } catch {} finally { flushing = false; }
}
window.addEventListener('online', () => flushAudio());

/* playback: this device's copy first, then the file in the data repo */
const aUrls = {};
async function audioUrl(it) {
  if (aUrls[it.id]) return aUrls[it.id];
  let blob = await aGet(it.id);
  if (!blob) {
    if (!cfg.token) throw new Error('Connect GitHub in Settings to play recordings from other devices');
    const r = await fetch('https://api.github.com' + contentPath(it.audio), { cache: 'no-store', headers: { Accept: 'application/vnd.github.raw', 'X-GitHub-Api-Version': '2022-11-28', Authorization: 'Bearer ' + cfg.token } });
    if (!r.ok) throw new Error(r.status === 404 ? 'That recording is not uploaded yet' : httpMsg(r));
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
/* once a deleted voice idea is a day old, remove its file from the data repo too */
async function sweepAudio() {
  if (!cfg.token || !navigator.onLine) return;
  for (const it of Object.values(D.ideas)) {
    if (!it.deleted || !it.audio || it.audioGone || now() - (it.updatedAt || 0) < DAY) continue;
    try {
      const r = await gh(contentPath(it.audio));
      if (r.ok) { const j = await r.json(); const w = await gh(contentPath(it.audio), { method: 'DELETE', body: JSON.stringify({ message: 'Remove deleted voice idea', sha: j.sha }) }); if (!w.ok) continue; }
      else if (r.status !== 404) continue;
      patch('ideas', it.id, { audioGone: true }); aDrop(it.id);
    } catch {}
  }
}

/* repo activity, read live from GitHub */
const repoLoading = {};
async function loadRepo(full, force) {
  const c = repoCache[full];
  if (!full || repoLoading[full] || (!force && c && now() - c.at < 10 * 60e3)) return;
  repoLoading[full] = true; refreshRepoBox(full);
  const toks = [...new Set([cfg.actToken, cfg.token, ''])];
  let res = { at: now(), err: 'noaccess' };
  try {
    for (const t of toks) {
      const r = await gh(`/repos/${full}`, {}, t);
      if (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0') { res = { at: now(), err: 'rate' }; break; }
      if (!r.ok) continue;
      const repo = await r.json();
      const [pr, is, cm] = await Promise.all([
        gh(`/repos/${full}/pulls?state=open&per_page=20`, {}, t).then(x => x.ok ? x.json() : []),
        gh(`/repos/${full}/issues?state=open&per_page=30`, {}, t).then(x => x.ok ? x.json() : []),
        gh(`/repos/${full}/commits?per_page=4`, {}, t).then(x => x.ok ? x.json() : [])
      ]);
      res = {
        at: now(), url: repo.html_url, private: repo.private, pushed: repo.pushed_at, branch: repo.default_branch, desc: repo.description || '',
        prs: pr.map(x => ({ n: x.number, t: x.title, u: x.html_url, draft: x.draft })),
        issues: is.filter(x => !x.pull_request).map(x => ({ n: x.number, t: x.title, u: x.html_url })),
        commits: (Array.isArray(cm) ? cm : []).map(x => ({ m: (x.commit?.message || '').split('\n')[0], at: x.commit?.author?.date, u: x.html_url }))
      };
      break;
    }
  } catch { res = { at: now(), err: 'offline', ...(c && !c.err ? c : {}) }; }
  repoLoading[full] = false; repoCache[full] = res; store.set('ws-repo', repoCache); refreshRepoBox(full);
}
function refreshRepoBox(full) { const el = $('#repo-box'); if (el && el.dataset.repo === full) el.innerHTML = repoInner(full); }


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

/* local events: { id, title, date, endDate, allDay, start, end, repeat, place, notes, toGoogle } */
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
      if (d > to || addDays(d, len) < from) continue;
      let s, en;
      if (e.allDay) { s = dayMs(d); en = dayMs(addDays(d, len + 1)); }
      else { s = atMs(d, e.start || '09:00'); en = atMs(d, e.end || e.start || '10:00'); if (en <= s) en = s + 3600e3; }
      out.push({ key: 'l|' + e.id + '|' + d, src: 'l', id: e.id, day: d, title: e.title || 'Untitled', allDay: !!e.allDay, s, e: en, d0: d, d1: e.allDay ? addDays(d, len) : ymd(new Date(en - 1)), color: DEF_COLOR, place: e.place || '', notes: e.notes || '', rep: e.repeat || '', pending: !!e.toGoogle });
    }
  }
  return out;
}

/* Google Calendar, both ways. The token lives on this device only and lasts about an hour. */
const GSCOPE = 'https://www.googleapis.com/auth/calendar';
const G = { tok: store.get('ws-gtok', null), cache: store.get('ws-gcal', { cals: [], events: [], from: '', to: '', at: 0 }), colors: store.get('ws-gcolors', null), loading: false, err: '' };
const gOn = () => !!cfg.gClient && !!store.get('ws-gon', false);
const gValid = () => !!(G.tok && G.tok.exp > now() + 60e3);
const gNeedsTap = () => gOn() && !gValid();
let gisLoading = null;
function loadGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!gisLoading) gisLoading = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = () => res(); s.onerror = () => { gisLoading = null; rej(new Error('Could not load Google sign-in')); }; document.head.appendChild(s); });
  return gisLoading;
}
function gAuth(first) {
  if (!cfg.gClient) { toast('Add your Google Client ID in Settings first'); go('#settings'); return; }
  if (!window.google?.accounts?.oauth2) { loadGis().then(() => toast('Ready. Tap once more to connect Google')).catch(e => toast(e.message)); return; }
  const tc = google.accounts.oauth2.initTokenClient({
    client_id: cfg.gClient, scope: GSCOPE,
    callback: r => {
      if (r.error) { G.err = r.error_description || r.error; renderIfIdle(); return toast('Google: ' + G.err); }
      G.tok = { t: r.access_token, exp: now() + (Number(r.expires_in) || 3600) * 1000 }; store.set('ws-gtok', G.tok);
      const wasOn = store.get('ws-gon', false); store.set('ws-gon', true); G.err = '';
      if (!wasOn) { for (const e of live('events')) if (!e.toGoogle) { e.toGoogle = 'primary'; e.updatedAt = now(); } saveData(); scheduleSync(); }
      toast('Google Calendar connected'); gRefresh(true);
    },
    error_callback: e => toast(e && e.type === 'popup_closed' ? 'Google sign-in was closed' : 'Google sign-in did not finish')
  });
  tc.requestAccessToken({ prompt: first ? 'consent' : '' });
}
function gDisconnect() {
  try { if (G.tok && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(G.tok.t, () => {}); } catch {}
  G.tok = null; G.cache = { cals: [], events: [], from: '', to: '', at: 0 }; store.set('ws-gtok', null); store.set('ws-gcal', G.cache); store.set('ws-gon', false);
  render(true); toast('Google Calendar disconnected on this device');
}
async function gapi(path, opt = {}) {
  if (!gValid()) throw Object.assign(new Error('Google needs a tap to reconnect'), { expired: true });
  const h = { Authorization: 'Bearer ' + G.tok.t }; if (opt.body) h['Content-Type'] = 'application/json';
  const r = await fetch('https://www.googleapis.com/calendar/v3' + path, Object.assign({}, opt, { headers: h }));
  if (r.status === 401) { G.tok = null; store.set('ws-gtok', null); throw Object.assign(new Error('Google needs a tap to reconnect'), { expired: true }); }
  if (!r.ok) { let m = 'Google error ' + r.status; try { m = (await r.json()).error.message || m; } catch {} throw Object.assign(new Error(m), { status: r.status }); }
  return r.status === 204 ? null : r.json();
}
const gCal = id => G.cache.cals.find(c => c.id === id);
function gNorm(e, c) {
  const allDay = !!e.start?.date; let s, en, d0, d1;
  if (allDay) { d0 = e.start.date; d1 = addDays(e.end?.date || addDays(d0, 1), -1); if (d1 < d0) d1 = d0; s = dayMs(d0); en = dayMs(addDays(d1, 1)); }
  else { s = Date.parse(e.start.dateTime); en = Date.parse(e.end?.dateTime || e.start.dateTime); if (!(en > s)) en = s + 1; d0 = ymd(new Date(s)); d1 = ymd(new Date(en - 1)); }
  const color = (e.colorId && G.colors?.[e.colorId]?.background) || c.color;
  return { key: 'g|' + c.id + '|' + e.id, src: 'g', cal: c.id, gid: e.id, title: e.summary || '(No title)', allDay, s, e: en, d0, d1, color: okColor(color), place: e.location || '', notes: e.description || '', ro: !c.write, rec: !!e.recurringEventId };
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
  if (f.repeat && !patching) b.recurrence = ['RRULE:FREQ=' + { daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY' }[f.repeat]];
  return b;
}
const evEnd = f => { const s = atMs(f.date, f.start || '09:00'); let e = atMs(f.date, f.end || f.start || '10:00'); if (e <= s) e = s + 3600e3; return e; };
async function gPushPending() {
  for (const e of live('events').filter(x => x.toGoogle)) {
    const cal = gCal(e.toGoogle)?.write || e.toGoogle === 'primary' ? e.toGoogle : 'primary';
    try { await gapi(`/calendars/${encodeURIComponent(cal)}/events`, { method: 'POST', body: JSON.stringify(Object.assign(gBody(e), { id: gid(e.id) })) }); }
    catch (err) { if (err.status !== 409) throw err; }
    patch('events', e.id, { deleted: true, toGoogle: '' });
  }
}
let gTimer;
async function gRefresh(force) {
  if (!gOn() || !gValid() || G.loading) return;
  const [from, to] = gRange();
  if (!force && G.cache.from && G.cache.from <= from && G.cache.to >= to && now() - G.cache.at < 5 * 60e3) return;
  G.loading = true;
  try {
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
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  projects: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  ideas: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  gh: '<path d="M9 19c-4 1.3-4-2-6-2.5m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1-.3-3.4 1.3a11.6 11.6 0 0 0-6 0C6.8 2.3 5.8 2.6 5.8 2.6a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4.4 9c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2v3.5"/>',
  folder: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'
};
const icon = (k, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
const VIEWS = [['home', 'Home'], ['projects', 'Projects'], ['calendar', 'Calendar'], ['ideas', 'Ideas'], ['gym', 'Gym']];
const ALIAS = { upcoming: 'calendar', board: 'projects' };

/* ---------- routing ---------- */
const route = () => {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith('p/')) return { v: 'project', id: h.slice(2) };
  { const m = h.match(/^gym\/([wr])\/(.+)$/); if (m) return { v: 'gym', sub: m[1], id: m[2], raw: h }; }
  const v = ALIAS[h] || h;
  return { v: VIEWS.some(x => x[0] === v) || v === 'settings' ? v : 'home', raw: h };
};
const view = $('#view');
let pendingRender = false;
function render(force) {
  renderSide();
  const a = document.activeElement;
  if (!force && a && view.contains(a) && a.matches('input:not([type=checkbox]),textarea,select')) { pendingRender = true; return; }
  renderView();
}
view.addEventListener('focusout', e => { if (pendingRender && !view.contains(e.relatedTarget)) { pendingRender = false; setTimeout(renderView, 0); } });

const openSteps = () => live('steps').filter(s => !s.done && (s.project === INBOX || get('projects', s.project)));
const projName = pid => pid === INBOX ? 'Inbox' : (get('projects', pid)?.name || 'Untitled');
function renderSide() {
  const r = route(), q = $('#q').value.trim().toLowerCase();
  const late = openSteps().filter(s => s.due && s.due < today()).length;
  $('#nav').innerHTML = VIEWS.map(([k, l]) => `<a class="navi${r.v === k ? ' on' : ''}" href="#${k}">${l}${k === 'calendar' && late ? `<span class="n late">${late} late</span>` : k === 'gym' && liveWorkout() ? '<span class="n">Now</span>' : ''}</a>`).join('');
  $('.side-foot a[data-v=settings]').classList.toggle('on', r.v === 'settings');
  let ps = live('projects');
  if (q) ps = ps.filter(p => [p.name, p.area].join(' ').toLowerCase().includes(q));
  const inboxN = live('steps').filter(s => !s.done && s.project === INBOX).length;
  $('#folders').innerHTML = (q ? '' : `<div class="grp"><a class="folder${r.v === 'project' && r.id === INBOX ? ' on' : ''}" href="#p/${INBOX}"><span class="name">Inbox</span><span class="muted small">${inboxN || ''}</span></a></div>`) + STATUSES.map(([k, l]) => {
    const list = ps.filter(p => p.status === k).sort(byOrder);
    if (!list.length && (q || k === 'done')) return '';
    const col = !q && ui.collapsed[k];
    return `<div class="grp"><button class="grp-h" data-act="toggle-grp" data-k="${k}" aria-expanded="${!col}">${l}<span>${list.length}</span></button>${col ? '' : list.map(p => `<a class="folder${r.v === 'project' && r.id === p.id ? ' on' : ''}" href="#p/${p.id}"><span class="name">${esc(p.name || 'Untitled')}</span>${ring(p.id, true)}</a>`).join('')}</div>`;
  }).join('') || '<div class="sync">No matches</div>';
  const on = k => r.v === k || (k === 'projects' && r.v === 'project');
  const lw = liveWorkout(), tab = k => `<a href="#${k}" class="${on(k) ? 'on' : ''}" aria-label="${VIEWS.find(x => x[0] === k)[1]}">${icon(k)}${k === 'calendar' && late ? '<i class="dot"></i>' : k === 'gym' && lw ? '<i class="dot live"></i>' : ''}</a>`, plus = `<button type="button" class="add" data-act="quick-add" aria-label="Add">${icon('plus')}</button>`;
  $('#tabs').className = ui.tabStyle === 'float' ? 'float' : '';
  $('#tabs').innerHTML = ui.tabStyle === 'float' ? ['home', 'projects', 'calendar', 'ideas', 'gym'].map(tab).join('') + plus : tab('home') + tab('projects') + tab('calendar') + plus + tab('ideas') + tab('gym');
}

function renderView() {
  pendingRender = false;
  const r = route();
  if (r.raw === 'board' && ui.pview !== 'board') { ui.pview = 'board'; saveUi(); }
  const fn = { home: vHome, projects: vProjects, calendar: vCalendar, ideas: vIdeas, gym: vGym, settings: vSettings, project: vProject }[r.v];
  const title = r.v === 'project' ? (r.id === INBOX ? 'Inbox' : get('projects', r.id)?.name || 'Project') : (VIEWS.find(x => x[0] === r.v)?.[1] || 'Settings');
  $('#top-title').textContent = title;
  document.title = title + ' · Dashboard';
  view.innerHTML = fn(r);
  closeMenu(); enhanceSelects(view);
  $$('textarea.ta', view).forEach(grow);
  const cv = r.v === 'calendar' ? ui.calView || 'month' : '';
  if (cv === 'week' || cv === 'day') {
    const key = cv + '|' + calAnchor();
    if (key !== lastCalScroll) { lastCalScroll = key; const tgt = $('.nowl', view) || $('.wkb .blk, .dtl .blk', view); if (tgt && tgt.scrollIntoView) { const rc = tgt.getBoundingClientRect(); if (rc.bottom > innerHeight - 90 || rc.top < 0) tgt.scrollIntoView({ block: 'center' }); } }
  } else lastCalScroll = '';
  paintRest();
}
var lastCalScroll = '';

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
function taskRow(s, showProject) {
  const sub = [];
  if (showProject && (s.project === INBOX || get('projects', s.project)) && s.project !== INBOX) sub.push(esc(projName(s.project)));
  if (s.notes) sub.push('Notes');
  if (safeUrl(s.link)) sub.push('Link');
  return `<li class="task${s.done ? ' done' : ''}" data-id="${s.id}" data-sdel="step|${s.id}">${showProject ? '' : '<span class="grip" aria-hidden="true">⋮⋮</span>'}<input type="checkbox" class="ck" data-act="step-done" data-id="${s.id}"${s.done ? ' checked' : ''} aria-label="Done"><button type="button" class="tt" data-act="open-task" data-id="${s.id}"><span>${esc(s.text || 'Untitled task')}</span>${sub.length ? `<small>${sub.join(' · ')}</small>` : ''}</button>${s.due ? `<span class="due${isLate(s) ? ' late' : ''}">${esc(isLate(s) ? relDay(s.due) : dueLabel(s.due, s.time))}</span>` : ''}</li>`;
}
const linkIcon = u => /github\.com/.test(u) ? 'gh' : /drive\.google\.com|dropbox\.com|onedrive|sharepoint/.test(u) ? 'folder' : 'link';
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const syncLabel = () => ({ local: 'Not set up', syncing: 'Syncing…', ok: 'Synced ' + ago(sync$.at), error: 'Sync problem', offline: 'Offline, saved here' }[sync$.state]);

/* ---------- views ---------- */
function vHome() {
  const t = today(), n = now(), evs = occsOn(t), timed = evs.filter(o => !o.allDay && o.e > dayMs(t) && o.s < dayMs(addDays(t, 1)));
  const allDay = evs.filter(o => o.allDay);
  const cur = timed.filter(o => o.s <= n && o.e > n).sort((a, b) => a.e - b.e)[0];
  const later = timed.filter(o => o.s > n && o !== cur);
  const nx = later[0];
  const open = openSteps(), byTime = (a, b) => (a.due || '9').localeCompare(b.due || '9') || (a.time ? hm2m(a.time) : 9999) - (b.time ? hm2m(b.time) : 9999) || (a.createdAt || 0) - (b.createdAt || 0);
  const late = open.filter(s => s.due && s.due < t).sort(byTime);
  const due = open.filter(s => s.due === t).sort(byTime);
  const inbox = open.filter(s => !s.due && s.project === INBOX).sort(byTime);
  const week = open.filter(s => s.due && s.due > t && s.due <= addDays(t, 7)).sort(byTime);
  const shownIds = new Set([...late, ...due, ...inbox, ...week].map(x => x.id));
  const fromProj = (late.length + due.length + inbox.length) < 4 ? live('projects').filter(p => p.status === 'doing').sort(byOrder).map(p => nextStep(p.id)).filter(x => x && !shownIds.has(x.id)).slice(0, 5) : [];
  const first = late[0] || due[0] || inbox[0] || fromProj[0];

  /* the card on top: what is on now, else what is next, else the first to-do */
  const thenLine = list => list.length ? `Then ${list.slice(0, 2).map(o => `${esc(o.title)} at ${fmtT(o.s)}`).join(', then ')}` : '';
  let card;
  if (cur) {
    const pct = Math.min(100, Math.max(0, (n - cur.s) / (cur.e - cur.s) * 100)), rest = thenLine(later);
    card = `<button class="nowc" data-act="open-event" data-k="${esc(cur.key)}" style="${evStyle(cur)}"><span class="lab"><i></i>Now · until ${fmtT(cur.e)}</span><span class="ti">${esc(cur.title)}</span><span class="left">${fmtDur((cur.e - n) / 60e3)} left</span><span class="prog"><b style="width:${pct.toFixed(1)}%"></b></span>${cur.place || rest ? `<span class="nxt">${[cur.place ? esc(cur.place) : '', rest].filter(Boolean).join(' · ')}</span>` : ''}</button>`;
  } else if (nx) {
    const rest = thenLine(later.slice(1));
    card = `<button class="nowc" data-act="open-event" data-k="${esc(nx.key)}" style="${evStyle(nx)}"><span class="lab nx">Next · ${fmtT2(nx.s, nx.e)}</span><span class="ti">${esc(nx.title)}</span><span class="left">in ${fmtDur((nx.s - n) / 60e3)}</span>${nx.place || rest ? `<span class="nxt">${[nx.place ? esc(nx.place) : '', rest].filter(Boolean).join(' · ')}</span>` : ''}</button>`;
  } else {
    const tm = occsOn(addDays(t, 1)).find(o => !o.allDay);
    const tmr = tm ? `Tomorrow starts with ${esc(tm.title)} at ${fmtT(tm.s)}` : '';
    card = first
      ? `<button class="nowc" data-act="open-task" data-id="${first.id}"><span class="lab nx">Start with</span><span class="ti">${esc(first.text || 'Untitled task')}</span><span class="left${isLate(first) ? ' late' : ''}">${first.due ? esc(isLate(first) ? relDay(first.due) : dueLabel(first.due, first.time)) : ''}</span><span class="nxt">${[timed.length ? 'Nothing else on your calendar today' : 'Nothing on your calendar today', tmr].filter(Boolean).join(' · ')}</span></button>`
      : `<div class="nowc calm"><span class="lab nx">Nothing planned</span><span class="ti">Your day is clear</span>${tmr ? `<span class="nxt">${tmr}</span>` : ''}</div>`;
  }

  /* today's timeline, from an hour before now (or the first item) to the end of the day */
  const items = timedItems(t), [r0, r1] = hourRange(items), nowH = new Date(n).getHours();
  const firstH = items.length ? Math.min(...items.map(it => new Date(it.s).getHours())) : 24;
  let h0 = items.length ? Math.max(r0, Math.min(Math.max(0, nowH - 1), firstH)) : Math.max(0, nowH - 1);
  let h1 = items.length ? Math.max(r1, Math.min(24, h0 + 8)) : Math.min(24, h0 + 7);
  if (h1 - h0 < 6) h0 = Math.max(0, h1 - 6);
  const PH = 40;
  const px = ms => (ms - atMs(t, m2hm(h0 * 60))) / 3600e3 * PH;
  const shown = items.filter(it => it.e > atMs(t, m2hm(h0 * 60)));
  const tl = `<div class="dtl htl-b" style="height:${(h1 - h0) * PH}px">${Array.from({ length: h1 - h0 }, (_, i) => h0 + i).map(x => `<div class="hl" style="top:${(x - h0) * PH}px"><span>${x === 0 ? '12 AM' : `${x % 12 || 12} ${x < 12 ? 'AM' : 'PM'}`}</span></div>`).join('')}<div class="dcol"${slotAttrs(t, h0, PH)}>${shown.map(it => { const top = px(it.s); return blockHtml(it, Math.max(0, top), (it.e - it.s) / 3600e3 * PH + Math.min(0, top), true); }).join('')}</div>${n > atMs(t, m2hm(h0 * 60)) && n < atMs(t, m2hm(Math.min(h1 * 60, 1439))) ? `<span class="nowl" style="top:${px(n).toFixed(1)}px"></span>` : ''}</div>`;

  /* to do, in groups */
  const grp = (label, list, cls = '') => list.length ? `<div class="tg ${cls}"><div class="gl${cls === 'lt' ? ' late' : ''}">${label}</div><ul class="tasks">${list.map(s => taskRow(s, true)).join('')}</ul></div>` : '';
  const todoN = late.length + due.length + inbox.length;
  const todo = grp('Late', late, 'lt') + grp('Today', due) + grp('Inbox', inbox) + grp('Next in your projects', fromProj) + grp('This week', week.slice(0, 8), 'tw');

  /* coming up (phone): the next seven days of events and dated to-dos */
  const up = occs(addDays(t, 1), addDays(t, 7)).map(o => { const d = o.d0 > t ? o.d0 : addDays(t, 1); return { d, s: o.allDay ? 0 : o.s, html: `<button class="urow" data-act="open-event" data-k="${esc(o.key)}" style="${evStyle(o)}"><span class="ud">${upDay(d)}</span><i class="ub"></i><span class="ut">${esc(o.title)}</span><span class="um">${o.allDay ? 'All day' : fmtT(o.s)}</span></button>` }; })
    .concat(week.map(s => ({ d: s.due, s: s.time ? atMs(s.due, s.time) : 1, html: `<button class="urow tk" data-act="open-task" data-id="${s.id}"><span class="ud">${upDay(s.due)}</span><i class="ub"></i><span class="ut">${esc(s.text || 'Untitled task')}</span><span class="um">${s.time ? fmtT(atMs(s.due, s.time)) : 'To-do'}</span></button>` })))
    .sort((a, b) => a.d.localeCompare(b.d) || a.s - b.s);

  /* projects in motion, then latest ideas */
  const doing = live('projects').filter(p => p.status === 'doing').sort(byOrder);
  const proj = doing.concat(live('projects').filter(p => p.status === 'next').sort(byOrder)).slice(0, Math.max(5, Math.min(doing.length, 8)));
  const ideas = live('ideas').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 4);

  const d = new Date();
  const sub = [`${MONTHS[d.getMonth()]} ${d.getDate()}`].concat(allDay.map(o => `<button class="lnk" data-act="open-event" data-k="${esc(o.key)}" style="${evStyle(o)}"><i></i>${esc(o.title)}</button>`)).join('<span class="dotsep">·</span>');
  return `<div class="home">
  <div class="hhead"><h1>${WDAY[d.getDay()]}</h1><p>${sub}</p><button class="ibtn" data-act="go-settings" aria-label="Settings">${icon('settings')}</button></div>
  ${gBanner()}
  ${card}
  <div class="hgrid">
    <section class="pnl htl"><div class="ph"><h2>Today</h2><button class="more" data-act="day-view">Day view</button></div>${tl}</section>
    <section class="pnl htodo"><div class="ph"><h2>To do</h2><span class="c">${todoN || ''}</span></div>${todo || '<p class="empty">Nothing due. Add a to-do below.</p>'}<form class="line-add" data-form="todo"><span aria-hidden="true">+</span><input type="text" name="t" placeholder="Add a to-do" autocomplete="off"></form></section>
    <div class="hside">
      <section class="pnl hproj"><div class="ph"><h2>Projects</h2><span class="c">${doing.length ? 'in motion' : ''}</span><a class="more" href="#projects">All</a></div>${proj.length ? proj.map(p => { const l = projLine(p); return `<a class="pj" href="#p/${p.id}">${ring(p.id, true) || '<svg class="ring" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/></svg>'}<span class="tx"><span class="nm">${esc(p.name || 'Untitled')}</span><span class="nx${l.late ? ' late' : ''}">${esc(l.t)}</span></span></a>`; }).join('') : '<p class="empty">No projects yet.</p>'}</section>
      <section class="pnl hideas"><div class="ph"><h2>Latest ideas</h2><a class="more" href="#ideas">All</a></div>${ideas.map(i => `<a class="irow${i.audio ? ' vrow' : ''}" href="#ideas">${i.audio ? icon('mic', 'ic vmic') : ''}${esc(i.text || (i.audio ? voiceName(i) : 'Untitled idea'))}</a>`).join('')}${ideaAddLine()}</section>
    </div>
    ${up.length ? `<section class="pnl hsoon"><div class="ph"><h2>Coming up</h2><a class="more" href="#calendar">Calendar</a></div>${up.slice(0, 8).map(x => x.html).join('')}</section>` : ''}
  </div>
  </div>`;
}
const upDay = d => dayDiff(d) === 1 ? 'Tmrw' : `${WDAY[parseDay(d).getDay()].slice(0, 3)} ${parseDay(d).getDate()}`;
function gBanner() {
  if (gNeedsTap()) return `<button class="gbar" data-act="g-auth">Tap to update Google Calendar</button>`;
  if (gOn() && G.err) return `<button class="gbar err" data-act="go-settings">Google Calendar: ${esc(G.err)}</button>`;
  return '';
}


function vProjects() {
  const q = (ui.pq || '').toLowerCase(), board = ui.pview === 'board';
  let ps = live('projects');
  if (q) ps = ps.filter(p => [p.name, p.area, ...projSteps(p.id).map(s => s.text)].join(' ').toLowerCase().includes(q));
  const head = `<div class="head"><h1>Projects</h1><div class="hright"><button class="txt${board ? '' : ' on'}" data-act="pview" data-v="list">List</button><span class="muted">·</span><button class="txt${board ? ' on' : ''}" data-act="pview" data-v="board">Board</button><button class="ibtn" data-act="psearch" aria-label="Search">${icon('search')}</button></div></div>
  ${ui.psearch || q ? `<input type="search" class="search" placeholder="Search projects and tasks" value="${esc(ui.pq || '')}" data-pq autocomplete="off">` : ''}`;
  if (board) return head + `<div class="board">${STATUSES.map(([k, l]) => { const list = ps.filter(p => p.status === k).sort(byOrder); return `<div class="col"><div class="col-h"><h2>${l}</h2><span class="muted small">${list.length}</span></div><div class="col-b" data-col="${k}">${list.map(boardCard).join('')}</div></div>`; }).join('')}</div>`;
  const ib = projSteps(INBOX).filter(x => !x.done);
  return head + (q ? '' : `<div class="plist inbox-row"><a class="prow" href="#p/${INBOX}"><div class="pn"><span class="nm">Inbox</span><span class="pm">${ib.length || ''}</span></div><div class="ps muted">${ib.length ? esc(ib[0].text) : 'To-dos that are not in a project'}</div></a></div>`) + STATUSES.map(([k, l]) => {
    const list = ps.filter(p => p.status === k).sort(byOrder); if (!list.length) return '';
    const fold = k === 'done' && !q && !ui.showDoneProjects;
    return `<section class="grp-sec"><button class="sect" data-act="${k === 'done' ? 'toggle-done-projects' : ''}"><b>${l}</b>${list.length}${k === 'done' ? `<span class="muted small">${fold ? 'Show' : 'Hide'}</span>` : ''}</button>${fold ? '' : `<div class="plist">${list.map(prow).join('')}</div>`}</section>`;
  }).join('') + (ps.length ? '' : `<p class="empty">${q ? 'No matches.' : 'No projects yet. Use the + button to add one.'}</p>`);
}
function boardCard(p) {
  const l = projLine(p);
  return `<div class="bcard" draggable="true" data-id="${p.id}"><a class="pn" href="#p/${p.id}"><span class="nm">${esc(p.name || 'Untitled')}</span>${ring(p.id)}</a><div class="ps${l.late ? ' late' : ''}${l.muted ? ' muted' : ''}">${esc(l.t)}</div><select class="move" data-act-change="move" data-id="${p.id}" aria-label="Move to">${opts(STATUSES, p.status)}</select></div>`;
}

/* ---------- calendar: month, week, day ---------- */
const calAnchor = () => ui.calDay || today();
const weekStart = d => addDays(d, -parseDay(d).getDay());
function calHead(title, yr) {
  const v = ui.calView || 'month', a = calAnchor(), t = today();
  const atToday = v === 'month' ? a.slice(0, 7) === t.slice(0, 7) && a === t : v === 'week' ? weekStart(a) === weekStart(t) : a === t;
  return `<div class="ch"><h1>${esc(title)}${yr ? ` <span class="yr">${esc(yr)}</span>` : ''}</h1><div class="hright"><button class="ibtn" data-act="cal-prev" aria-label="Previous">${icon('back')}</button><button class="ibtn flip" data-act="cal-next" aria-label="Next">${icon('back')}</button></div></div>
  <div class="vsw">${['month', 'week', 'day'].map(k => `<button class="txt${v === k ? ' on' : ''}" data-act="cal-view" data-v="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('<span aria-hidden="true">·</span>')}<span class="grow"></span>${G.loading ? '<span class="muted small">Updating…</span>' : ''}${atToday ? '' : '<button class="txt" data-act="cal-today">Today</button>'}</div>
  ${gBanner()}`;
}
function vCalendar() {
  const v = ui.calView || 'month';
  return `<div class="calv" data-swipe>${v === 'week' ? vWeek() : v === 'day' ? vDay() : vMonth()}</div>`;
}
function agendaRows(d) {
  const ev = occsOn(d), tasks = tasksDue(d);
  const rows = ev.map(o => `${o.ro ? '<div class="swrow">' : `<div class="swrow" data-sdel="event|${esc(o.key)}">`}<button class="arow" data-act="open-event" data-k="${esc(o.key)}" style="${evStyle(o)}"><span class="at">${o.allDay ? 'All day' : o.d0 < d ? 'Cont.' : fmtT(o.s)}</span><i class="ab"></i><span class="ax">${esc(o.title)}<small>${o.allDay ? (o.d0 !== o.d1 ? `${esc(fmtDay(o.d0))} to ${esc(fmtDay(o.d1))}` : '') : `until ${fmtT(o.e)}`}${o.place ? ` · ${esc(o.place)}` : ''}</small></span></button></div>`).join('');
  return (rows ? `<div class="agenda">${rows}</div>` : '') + (tasks.length ? `<ul class="tasks${rows ? ' after' : ''}">${tasks.map(s => taskRow(s, true)).join('')}</ul>` : '') + (!rows && !tasks.length ? '<p class="empty">Nothing on this day.</p>' : '');
}
function vMonth() {
  const t = today(), a = calAnchor(), [y, m] = a.split('-').map(Number), first = new Date(y, m - 1, 1), days = new Date(y, m, 0).getDate();
  const weeks = Math.ceil((first.getDay() + days) / 7), start = addDays(ymd(first), -first.getDay()), end = addDays(start, weeks * 7 - 1);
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
    const items = (byDay[d] || []).map(c => `<u style="background:${esc(c)}"></u>`).concat((due[d] || []).map(s => `<u class="${isLate(s) ? 'tk late' : 'tk'}"></u>`));
    const dots = items.length > 4 ? items.slice(0, 3).join('') + `<em>+${items.length - 3}</em>` : items.join('');
    const b = bars[d], bs = b && (d === b.d0 || dow === 0), be = b && (d === b.d1 || dow === 6);
    cells += `<button class="mc${out ? ' out' : ''}${d === t ? ' today' : ''}${d === a ? ' sday' : ''}" data-act="cal-day" data-d="${d}" aria-label="${esc(longDay(d))}"><span class="dn">${parseDay(d).getDate()}</span><span class="dots">${dots}</span>${b ? `<span class="mbar${bs ? ' s' : ''}${be ? ' e' : ''}" style="background:${esc(b.color)}"></span>` : ''}</button>`;
  }
  const late = openSteps().filter(s => s.due && s.due < t).sort((x, z) => x.due.localeCompare(z.due));
  return calHead(MONTHS[m - 1], String(y)) + `<div class="mgrid-wrap"><div class="wd">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(x => `<span>${x}</span>`).join('')}</div><div class="mgrid">${cells}</div></div>
  <section class="sec day-sec"><div class="sec-h"><h2>${esc(longDay(a))}</h2><button class="txt" data-act="cal-open-day" data-d="${a}">Open day</button></div>${agendaRows(a)}${calAddLine(a)}</section>
  ${late.length ? `<section class="sec"><div class="sec-h"><h2 class="late">Late</h2></div><ul class="tasks">${late.map(s => taskRow(s, true)).join('')}</ul></section>` : ''}`;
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
  h += `<div class="wk"><div class="wkh"><span></span>${days.map((d, i) => `<button class="${d === t ? 'today' : ''}${d === a ? ' sday' : ''}" data-act="cal-open-day" data-d="${d}">${'SMTWTFS'[i]}<b>${parseDay(d).getDate()}</b></button>`).join('')}</div>`;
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
  let h = calHead(`${WDAY[d.getDay()].slice(0, 3)}`, `${MON[d.getMonth()]} ${d.getDate()}`);
  h += `<div class="dstrip">${[0, 1, 2, 3, 4, 5, 6].map(i => { const x = addDays(ws, i), has = occsOn(x).length || tasksDue(x).length; return `<button class="${x === t ? 'today' : ''}${x === a ? ' sday' : ''}" data-act="cal-pick-day" data-d="${x}">${'SMTWTFS'[i]}<b>${parseDay(x).getDate()}</b><u${has ? '' : ' class="no"'}></u></button>`; }).join('')}</div>`;
  const alld = occsOn(a).filter(o => o.allDay), untimed = tasksDue(a).filter(s => !s.time);
  if (alld.length || untimed.length) h += `<div class="dtop">${alld.map(o => `<button class="arow" data-act="open-event" data-k="${esc(o.key)}" style="${evStyle(o)}"><span class="at">All day</span><i class="ab"></i><span class="ax">${esc(o.title)}</span></button>`).join('')}${untimed.length ? `<ul class="tasks">${untimed.map(s => taskRow(s, true)).join('')}</ul>` : ''}</div>`;
  h += calAddLine(a);
  h += `<div class="dtl" style="height:${(h1 - h0) * PH}px">${Array.from({ length: h1 - h0 }, (_, i) => h0 + i).map(x => `<div class="hl" style="top:${(x - h0) * PH}px"><span>${x === 0 ? '12 AM' : `${x % 12 || 12} ${x < 12 ? 'AM' : 'PM'}`}</span></div>`).join('')}<div class="dcol"${slotAttrs(a, h0, PH, 1)}>${items.map(it => blockHtml(it, px(it.s), (it.e - it.s) / 3600e3 * PH, true)).join('')}</div>${a === t && n > atMs(a, m2hm(h0 * 60)) && n < atMs(a, m2hm(Math.min(h1 * 60, 1439))) ? `<span class="nowl" style="top:${px(n).toFixed(1)}px"></span>` : ''}</div>`;
  if (!items.length && !alld.length && !untimed.length) h += '<p class="empty">Nothing on this day.</p>';
  return h;
}

function vIdeas() {
  const ideas = live('ideas').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return `<div class="head"><h1>Ideas</h1></div>
  ${ideaAddLine()}
  <ul class="ideas">${ideas.map(ideaRow).join('') || '<li class="empty">No ideas yet. Type one above or tap the mic to say it.</li>'}</ul>`;
}
const ideaAddLine = () => rec ? recLine() : `<form class="line-add" data-form="idea"><span aria-hidden="true">+</span><input type="text" name="t" placeholder="New idea" autocomplete="off"><button type="button" class="mic" data-act="rec-start" aria-label="Record an idea">${icon('mic')}</button></form>`;
const recLine = () => `<div class="rec"><span class="rd"></span><span class="tm">${rec && rec.t0 ? fmtClock((now() - rec.t0) / 1000) : '0:00'}</span><span class="wave live">${'<i></i>'.repeat(40)}</span><button type="button" class="cx" data-act="rec-cancel">Cancel</button><button type="button" class="stop" data-act="rec-stop" aria-label="Stop and save"><b></b></button></div>`;
const voiceName = i => `Voice idea · ${relDay(ymd(new Date(i.createdAt || now())))} ${fmtT(i.createdAt || now())}`;
function ideaRow(i) {
  const acts = `<span class="acts"><button class="txt" data-act="idea-to-project" data-id="${i.id}">Make project</button><button class="ibtn sm" data-act="del-idea" data-id="${i.id}" aria-label="Delete idea">✕</button></span>`;
  if (!i.audio) return `<li data-idea="${i.id}" data-sdel="idea|${i.id}">${i.notes ? `<span class="ib"><input type="text" class="bare" value="${esc(i.text)}" data-bind="ideas|${i.id}|text" aria-label="Idea"><textarea class="bare inote ta" rows="1" data-bind="ideas|${i.id}|notes" aria-label="More about the idea">${esc(i.notes)}</textarea></span>` : `<input type="text" class="bare" value="${esc(i.text)}" data-bind="ideas|${i.id}|text" aria-label="Idea">`}${acts}</li>`;
  const on = playing === i.id && player && !player.paused;
  return `<li class="vi" data-idea="${i.id}" data-sdel="idea|${i.id}"><button class="play" data-act="play-idea" data-id="${i.id}" aria-label="${on ? 'Pause' : 'Play'}">${icon(on ? 'pause' : 'play')}</button><span class="vb"><input type="text" class="bare" value="${esc(i.text)}" placeholder="${esc(voiceName(i))}" data-bind="ideas|${i.id}|text" aria-label="Name this voice idea"><span class="vm">${waveHtml(i.wave)}<span class="d">${fmtClock(i.dur || 0)}</span></span></span>${acts}</li>`;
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
  if (!p) return `<div class="empty">This project doesn't exist or was deleted. <a href="#projects">Back to projects</a></div>`;
  const steps = projSteps(id), open = steps.filter(s => !s.done), done = steps.filter(s => s.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  const rn = repoName(p.repo);
  const links = [...(rn ? [{ t: rn.split('/')[1], u: 'https://github.com/' + rn }] : []), ...(p.links || [])].map(l => { const u = safeUrl(l.u); return u ? `<a class="lk" href="${esc(u)}" target="_blank" rel="noopener">${icon(linkIcon(u), 'li')}${esc(l.t || hostOf(u))}</a>` : ''; }).join('');
  const inbox = id === INBOX;
  return `<div class="pbar"><a class="backlink" href="#projects">${icon('back')}Projects</a>${inbox ? '' : `<button class="ibtn" data-act="p-more" data-id="${id}" aria-label="Project details">${icon('more')}</button>`}</div>
  ${inbox ? '<h1 class="ptitle">Inbox</h1><p class="muted small">To-dos that are not part of a project.</p>' : `<input id="p-name" class="ptitle" type="text" value="${esc(p.name)}" placeholder="Untitled" data-bind="projects|${id}|name" aria-label="Project name" autocomplete="off">
  <div class="links">${links}<button class="lk add" data-act="add-link" data-id="${id}">+ link</button></div>`}
  <div class="sec-h tight"><h2 class="lbl">To do</h2><span class="muted small">${open.length || ''}</span></div>
  <ul class="tasks" data-steps="${id}">${open.map(s => taskRow(s)).join('')}</ul>
  <form class="line-add" data-form="step" data-id="${id}"><span aria-hidden="true">+</span><input type="text" name="t" placeholder="Add a task" autocomplete="off"></form>
  ${done.length ? `<button class="sect fold" data-act="toggle-done" data-id="${id}"><span>${done.length} done</span><span>${ui.showDone[id] ? 'Hide' : 'Show'}</span></button>${ui.showDone[id] ? `<ul class="tasks">${done.map(s => taskRow(s)).join('')}</ul>` : ''}` : ''}`;
}
function repoInner(full) {
  const c = repoCache[full], link = `https://github.com/${esc(full)}`;
  if (!c) return `<p class="muted small">${repoLoading[full] ? 'Loading…' : 'Not loaded yet.'}</p>`;
  if (c.err && !c.url) {
    const why = { noaccess: 'Can\'t see this repo. If it\'s private, add an activity token in Settings.', rate: 'GitHub rate limit reached. Try again later.', offline: 'Offline right now.' }[c.err] || 'Could not load.';
    return `<p class="muted small">${why}</p>`;
  }
  const li = (arr, f) => arr.length ? `<ul class="plain">${arr.map(f).join('')}</ul>` : '';
  return `<p class="muted small">${plural(c.prs.length, 'open pull request')} · ${plural(c.issues.length, 'open issue')}${c.pushed ? ` · last push ${esc(ago(Date.parse(c.pushed)))}` : ''}</p>
  ${li(c.prs, x => `<li><a href="${esc(safeUrl(x.u))}" target="_blank" rel="noopener"><span class="muted">#${x.n}</span> ${esc(x.t)}</a>${x.draft ? ' <span class="muted small">draft</span>' : ''}</li>`)}
  ${li(c.issues.slice(0, 8), x => `<li><a href="${esc(safeUrl(x.u))}" target="_blank" rel="noopener"><span class="muted">#${x.n}</span> ${esc(x.t)}</a></li>`)}
  <p class="small"><a href="${link}" target="_blank" rel="noopener">Open on GitHub</a></p>`;
}

/* ---------- sheet: task details, project details, quick add, add link ---------- */
let sheet = null;
let addPreset = null;
const ADD_KINDS = [['task', 'Task'], ['event', 'Event'], ['idea', 'Idea'], ['project', 'Project']];
/* switching tabs in the + window: no redraw, so what you typed stays and the height never moves */
function showAddKind() {
  const k = ui.addKind || 'task';
  $$('#sheet .kinds [data-act=add-kind]').forEach(b => b.classList.toggle('on', b.dataset.v === k));
  $$('#sheet .kpane').forEach(p => { const on = p.dataset.pane === k; p.classList.toggle('on', on); if (on) p.removeAttribute('inert'); else p.setAttribute('inert', ''); });
  setTimeout(() => { const f = $('#sheet .kpane.on [data-autofocus]'); if (f) f.focus(); }, 0);
}
function openSheet(kind, id) { sheet = { kind, id }; renderSheet(); $('#sheet-wrap').hidden = false; document.body.classList.add('sheet-on'); setTimeout(() => { const f = $('#sheet .kpane.on [data-autofocus]') || $('#sheet [data-autofocus]'); if (f) f.focus(); }, 30); }
function closeSheet() { if (!sheet) return; sheet = null; addPreset = null; $('#sheet-wrap').hidden = true; document.body.classList.remove('sheet-on'); renderView(); renderSide(); }
function renderSheet() {
  if (!sheet) return;
  const el = $('#sheet'), { kind, id } = sheet;
  if (kind === 'task') {
    const s = get('steps', id); if (!s) return closeSheet();
    const u = safeUrl(s.link);
    el.innerHTML = `<div class="grab"></div><a class="small muted" href="#p/${esc(s.project)}" data-act="close-sheet">${esc(projName(s.project))}</a>
    <textarea class="sh-title ta" rows="1" data-bind="steps|${id}|text" aria-label="Task">${esc(s.text)}</textarea>
    <label class="fld"><span>List</span><select data-bind="steps|${id}|project">${listOpts(s.project)}</select></label>
    <label class="fld"><span>Due</span><input type="date" value="${esc(s.due)}" data-bind="steps|${id}|due"></label>
    <label class="fld"><span>Time</span><input type="time" value="${esc(s.time || '')}" data-bind="steps|${id}|time">${s.time ? `<button type="button" class="txt" data-act="clear-time" data-id="${id}">Clear</button>` : ''}</label>
    <label class="fld"><span>Link</span><input type="url" value="${esc(s.link || '')}" data-bind="steps|${id}|link" placeholder="Paste a link" autocomplete="off">${u ? `<a class="ibtn" href="${esc(u)}" target="_blank" rel="noopener" aria-label="Open link">${icon('ext')}</a>` : ''}</label>
    <textarea class="sh-notes ta" rows="3" data-bind="steps|${id}|notes" placeholder="Notes" aria-label="Notes">${esc(s.notes || '')}</textarea>
    <div class="sh-acts"><button class="txt danger" data-act="del-step" data-id="${id}">Delete</button><button class="txt strong" data-act="step-toggle" data-id="${id}">${s.done ? 'Mark not done' : 'Mark done'}</button></div>`;
  } else if (kind === 'project') {
    const p = get('projects', id); if (!p) return closeSheet();
    const b = f => `data-bind="projects|${id}|${f}"`, rn = repoName(p.repo);
    el.innerHTML = `<div class="grab"></div><h3>Project details</h3>
    <label class="fld"><span>Group</span><select ${b('status')}>${opts(STATUSES, p.status)}</select></label>
    <label class="fld"><span>Area</span><input type="text" list="areas" ${b('area')} value="${esc(p.area)}" placeholder="Optional"><datalist id="areas">${allAreas().map(a => `<option value="${esc(a)}">`).join('')}</datalist></label>
    <label class="fld"><span>Repo</span><input type="text" ${b('repo')} value="${esc(p.repo)}" placeholder="owner/name" autocomplete="off"></label>
    <div class="fld"><span>Pinned</span><button class="txt" data-act="pin" data-id="${id}">${p.pinned ? 'Yes, unpin' : 'No, pin to Home'}</button></div>
    ${(p.links || []).length ? `<div class="fld top"><span>Links</span><ul class="plain">${p.links.map((l, i) => `<li><span class="grow">${esc(l.t || hostOf(l.u))}</span><button class="ibtn sm" data-act="del-link" data-id="${id}" data-i="${i}" aria-label="Remove link">✕</button></li>`).join('')}</ul></div>` : ''}
    <textarea class="sh-notes ta" rows="2" ${b('notes')} placeholder="Notes about the project" aria-label="Project notes">${esc(p.notes)}</textarea>
    ${rn ? `<details class="repo" data-repo-details="${esc(rn)}"><summary>Repo activity</summary><div id="repo-box" data-repo="${esc(rn)}">${repoInner(rn)}</div></details>` : ''}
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
  } else if (kind === 'gy-done') { el.innerHTML = doneSheet(id);
  } else if (kind === 'gy-menu') { el.innerHTML = menuSheet(sheet.m, id, sheet.i);
  } else if (kind === 'add') {
    /* every tab is drawn at once in one grid cell, so the window is always as tall as the tallest tab */
    const k = ui.addKind || 'task', r = route();
    const day = r.v === 'calendar' ? calAnchor() : '';
    const cur = r.v === 'project' ? r.id : INBOX;
    const pane = (v, html) => `<div class="kpane${k === v ? ' on' : ''}" data-pane="${v}"${k === v ? '' : ' inert'}>${html}</div>`;
    el.innerHTML = `<div class="grab"></div><div class="kinds">${ADD_KINDS.map(([v, l]) => `<button class="txt${k === v ? ' on' : ''}" data-act="add-kind" data-v="${v}">${l}</button>`).join('')}</div>
    <div class="kpanes">
    ${pane('task', `<form class="sh-form" data-form="qa-task"><input type="text" name="t" class="big" placeholder="What needs doing?" autocomplete="off" data-autofocus required>
      <label class="fld"><span>List</span><select name="p">${listOpts(cur)}</select></label>
      <label class="fld"><span>When</span><span class="tin${day ? ' has' : ''}"><input type="date" name="d" value="${esc(day)}"><i class="tph" aria-hidden="true">No date</i></span></label>
      <label class="fld"><span>Time</span><span class="tin"><input type="time" name="tm"><i class="tph" aria-hidden="true">${nowClock()}</i></span></label>
      <textarea class="fillta" name="n" placeholder="Notes" aria-label="Notes"></textarea>
      <div class="sh-acts"><span></span><button class="txt strong">Add task</button></div></form>`)}
    ${pane('event', eventForm(null, addPreset || { title: '', date: day || today(), endDate: day || today(), allDay: false, start: nextHalfHour(), end: m2hm(Math.min(hm2m(nextHalfHour()) + 60, 1439)), repeat: '', place: '', notes: '' }).replace('class="sh-notes ta" rows="2"', 'class="fillta"'))}
    ${pane('idea', `<form class="sh-form" data-form="qa-idea"><input type="text" name="t" class="big" placeholder="The idea" autocomplete="off" data-autofocus required>
      <textarea class="fillta" name="n" placeholder="More about it" aria-label="More about the idea"></textarea>
      <div class="idea-rec"><button type="button" class="go" data-act="rec-from-sheet" aria-label="Record an idea">${icon('mic')}</button><span>Or say it out loud</span></div>
      <div class="sh-acts"><span></span><button class="txt strong">Save idea</button></div></form>`)}
    ${pane('project', `<form class="sh-form" data-form="qa-project"><input type="text" name="t" class="big" placeholder="Project or list name" autocomplete="off" data-autofocus required>
      <label class="fld"><span>Group</span><select name="s">${opts(STATUSES.slice(0, 3), 'next')}</select></label>
      <textarea class="fillta" name="f" placeholder="First tasks, one per line" aria-label="First tasks, one per line"></textarea>
      <div class="sh-acts"><span></span><button class="txt strong">Create</button></div></form>`)}
    </div>`;
  }
  $$('textarea.ta', el).forEach(grow);
  closeMenu(); enhanceSelects(el);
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
    <label class="fld"><span>Date</span><input type="date" name="d" value="${esc(f.date)}" required${dis}></label>
    <label class="fld timed"><span>Time</span><input type="time" name="s" value="${esc(f.start)}"${dis}><span class="muted">to</span><input type="time" name="e" value="${esc(f.end)}"${dis}></label>
    <label class="fld alld"><span>Until</span><input type="date" name="ed" value="${esc(f.endDate || f.date)}"${dis}></label>
    ${!o || o.src === 'l' ? `<label class="fld"><span>Repeat</span><select name="r">${opts(REPEATS, f.repeat)}</select></label>` : ''}
    <label class="fld"><span>Where</span><input type="text" name="w" value="${esc(f.place)}" placeholder="Optional" autocomplete="off"${dis}></label>
    ${isNew && cals.length ? `<label class="fld"><span>Calendar</span><select name="c">${opts(cals.map(c => [c.id, c.name, c.color]), (cals.find(c => c.id === ui.gDefault) || cals.find(c => c.primary) || cals[0]).id)}</select></label>` : ''}
    <textarea class="sh-notes ta" rows="2" name="n" placeholder="Notes" aria-label="Notes"${dis}>${esc(f.notes)}</textarea>
    ${o && o.src === 'g' ? `<p class="small muted">${esc(calName || 'Google Calendar')}${o.rec ? ' · repeats, changes apply to this day only' : ''}${ro ? ' · read only' : ''}</p>` : ''}
    ${loc && loc.toGoogle ? '<p class="small muted">Goes to Google Calendar next time it connects.</p>' : ''}
    ${o && o.src === 'l' && o.rep ? '<p class="small muted">Repeats. Changes apply to every day it repeats.</p>' : ''}
    <div class="sh-acts">${o && !ro ? `<button type="button" class="txt danger" data-act="del-event" data-k="${esc(o.key)}">Delete</button>` : '<span></span>'}${ro ? '' : `<button class="txt strong">${isNew ? 'Add event' : 'Save'}</button>`}</div></form>`;
}

/* the current time written the way a time box shows it on this device (13:05 or 1:05 PM) */
const nowClock = () => { const d = new Date(), h23 = /h2[34]/.test(new Intl.DateTimeFormat([], { hour: 'numeric' }).resolvedOptions().hourCycle || ''); return h23 ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
const nextHalfHour = () => { const d = new Date(); return m2hm(Math.min(Math.ceil((d.getHours() * 60 + d.getMinutes() + 1) / 30) * 30, 23 * 60)); };
function listOpts(sel) {
  const ps = live('projects').filter(p => p.status !== 'done' || p.id === sel).sort((a, b) => STATUSES.findIndex(x => x[0] === a.status) - STATUSES.findIndex(x => x[0] === b.status) || byOrder(a, b));
  return opts([[INBOX, 'Inbox'], ...ps.map(p => [p.id, p.name || 'Untitled'])], sel || INBOX);
}
function gSettings() {
  const on = gOn(), cals = G.cache.cals;
  return `<section class="sec"><div class="sec-h"><h2>Google Calendar</h2><span class="small muted">${on ? (gValid() ? 'Connected' : 'Connected, needs a tap to update') : 'Not connected'}</span></div>
    <form class="form" data-form="gcfg"><label>Client ID<input type="text" name="gc" value="${esc(cfg.gClient || '')}" placeholder="…apps.googleusercontent.com" autocomplete="off"></label>
    <div class="row"><button class="txt strong">Save</button>${cfg.gClient ? `<button type="button" class="txt" data-act="g-auth" data-first="1">${on ? 'Reconnect' : 'Connect Google'}</button>` : ''}${on ? '<button type="button" class="txt danger" data-act="g-off">Disconnect</button>' : ''}</div></form>
    ${on && cals.length ? `<div class="cals"><p class="small muted">Calendars to show</p>${cals.filter(c => c.selected).map(c => `<label class="calrow"><input type="checkbox" class="ck" data-act-change="g-cal" data-c="${esc(c.id)}"${(ui.gHide || {})[c.id] ? '' : ' checked'}><i style="background:${esc(c.color)}"></i>${esc(c.name)}</label>`).join('')}
      <label class="fld"><span>New events</span><select data-act-change="g-default">${opts(cals.filter(c => c.write && c.selected).map(c => [c.id, c.name, c.color]), ui.gDefault || (cals.find(c => c.primary) || {}).id)}</select></label></div>` : ''}
    ${G.err ? `<p class="small late">${esc(G.err)}</p>` : ''}
    <details class="note"><summary><b>One-time setup for the Client ID</b></summary><ol>
      <li>Open <a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noopener">Google Cloud</a> with your Google account and create a project, any name.</li>
      <li>Turn on the <a href="https://console.cloud.google.com/apis/library/calendar-json.googleapis.com" target="_blank" rel="noopener">Google Calendar API</a> for it.</li>
      <li>Under Google Auth Platform, set up the consent screen: External, app name Dashboard, your email. Under Audience, add your own Gmail as a test user.</li>
      <li>Under Clients, create a client: Web application. Authorized JavaScript origin: <b>${esc(location.origin)}</b>.</li>
      <li>Copy the Client ID, paste it above, Save, then Connect Google.</li></ol>
      <p>Your calendar never goes through anyone else. The sign-in stays on this device and lasts about an hour, then the app asks for one tap.</p></details></section>`;
}
function vSettings() {
  const tokUrl = 'https://github.com/settings/personal-access-tokens/new';
  return `<div class="pbar"><a class="backlink" href="#home">${icon('back')}Home</a></div><div class="head"><h1>Settings</h1></div>
  <div class="settings">
  ${gSettings()}
  ${gymSettings()}
  <section class="sec"><div class="sec-h"><h2>Look</h2></div><div class="row">${[['light', 'Light'], ['dark', 'Dark'], ['system', 'System']].map(([k, l]) => `<button class="txt${cfg.theme === k ? ' on' : ''}" data-act="theme" data-t="${k}">${l}</button>`).join('')}</div></section>
  <section class="sec"><div class="sec-h"><h2>Backup</h2></div><div class="row"><button class="txt" data-act="export">Export JSON</button><label class="txt">Import JSON<input type="file" accept="application/json,.json" data-act-change="import" hidden></label></div></section>
  <section class="sec"><div class="sec-h"><h2>Install</h2></div><p class="note"><b>iPhone:</b> open this page in Safari, tap Share, then Add to Home Screen.<br><b>Android:</b> Chrome menu, then Install app.<br><b>Computer:</b> in Chrome or Edge, click the install icon at the right end of the address bar. It works offline once opened.</p></section>
  <section class="sec"><div class="sec-h"><h2>Shortcuts</h2></div><p class="small muted"><b>/</b> search &nbsp; <b>a</b> add &nbsp; <b>n</b> new project &nbsp; <b>g h</b> home &nbsp; <b>g p</b> projects &nbsp; <b>g c</b> calendar &nbsp; <b>g i</b> ideas &nbsp; <b>g y</b> gym &nbsp; <b>m w d</b> month, week, day &nbsp; <b>← →</b> move in calendar &nbsp; <b>Esc</b> close</p></section>
  <details class="sec syncd"${sync$.state === 'error' ? ' open' : ''}><summary><h2>Sync between devices</h2><span class="small muted" id="set-status">${esc(syncLabel())}</span></summary><p class="small muted">Keeps your phone and computer in step through your private data repo. It runs by itself.</p>
    <form class="form" data-form="cfg">
      <div class="two"><label>Owner<input type="text" name="owner" value="${esc(cfg.owner)}" autocomplete="off"></label><label>Data repo<input type="text" name="repo" value="${esc(cfg.repo)}" autocomplete="off"></label></div>
      <label>Sync token<input type="password" name="token" value="${esc(cfg.token)}" placeholder="github_pat_…" autocomplete="off"></label>
      <label>Activity token (optional, read-only, lets repo activity show private repos)<input type="password" name="actToken" value="${esc(cfg.actToken)}" placeholder="github_pat_…" autocomplete="off"></label>
      <div class="row"><button class="txt strong">Save and sync</button><button type="button" class="txt" data-act="test">Test connection</button>${cfg.token ? '<button type="button" class="txt danger" data-act="forget-token">Remove tokens from this device</button>' : ''}</div>
    </form>
    <div class="note"><b>Make the sync token</b><ol><li>Open <a href="${tokUrl}" target="_blank" rel="noopener">GitHub fine-grained tokens</a>.</li><li>Repository access: Only select repositories, then pick <b>${esc(cfg.repo)}</b>.</li><li>Permissions: Contents, Read and write. Nothing else.</li><li>Generate, copy, paste above. Do this once per device.</li></ol>
    <p>For the optional activity token: All repositories, read-only Issues, Pull requests and Metadata.</p></div></details>
  </div>`;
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
  m.className = 'menu'; m.setAttribute('role', 'listbox');
  m.innerHTML = [...s.options].map((o, i) => `<button type="button" class="opt" role="option" data-i="${i}" aria-selected="${o.selected}"${o.disabled ? ' disabled' : ''}>${o.dataset.c ? `<i class="cdot" style="background:${esc(okColor(o.dataset.c))}"></i>` : ''}<span>${esc(o.textContent)}</span>${TICK}</button>`).join('');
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
    const os = $$('.opt:not([disabled])', menuEl), i = os.indexOf(document.activeElement);
    const to = k => { e.preventDefault(); e.stopPropagation(); if (os[k]) os[k].focus(); };
    if (e.key === 'ArrowDown') to(Math.min(i + 1, os.length - 1));
    else if (e.key === 'ArrowUp') to(Math.max(i - 1, 0));
    else if (e.key === 'Home') to(0);
    else if (e.key === 'End') to(os.length - 1);
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(true); }
    else if (e.key === 'Tab') closeMenu(true);
    return;
  }
  const b = e.target.closest ? e.target.closest('button.sel') : null;
  if (b && b._sel && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); openMenu(b); }
}, true);
addEventListener('resize', () => closeMenu());
document.addEventListener('scroll', e => { if (menuEl && !menuEl.contains(e.target)) closeMenu(); }, true);
new MutationObserver(() => { if ($('select:not(.nsel)')) enhanceSelects(); }).observe(document.body, { childList: true, subtree: true });

/* ---------- gym: routines, live workouts, history, records ---------- */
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
const allEx = () => LIB.concat(live('exercises')).sort((a, b) => a.name.localeCompare(b.name));
const unit = () => cfg.unit === 'kg' ? 'kg' : 'lb';
const dist = () => cfg.unit === 'kg' ? 'km' : 'mi';
const step5 = () => cfg.unit === 'kg' ? 2.5 : 5;
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : 0; };
const fmtN = n => { n = Math.round(n * 100) / 100; return String(n); };
const fmtVol = n => n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '') + 'k' : Math.round(n).toLocaleString();
const e1rm = (w, r) => w > 0 && r > 0 ? (r === 1 ? w : w * (1 + Math.min(r, 15) / 30)) : 0;
const repTop = s => { const m = String(s || '').match(/(\d+)\D*(\d+)?/); return m ? +(m[2] || m[1]) : 0; };
const workouts = () => live('workouts').sort((a, b) => (b.start || 0) - (a.start || 0));
const doneWorkouts = () => workouts().filter(w => w.end);
const liveWorkout = () => workouts().find(w => !w.end);
const routinesList = () => live('routines').sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.createdAt || 0) - (b.createdAt || 0));
const wDay = w => ymd(new Date(w.start || w.createdAt || now()));
const doneSets = it => (it.sets || []).filter(s => s.done);
function wStats(w) {
  let sets = 0, vol = 0, all = 0;
  for (const it of w.items || []) { const k = exOf(it.ex).kind; for (const s of it.sets || []) { all++; if (!s.done) continue; sets++; if (k !== 't') vol += num(s.w) * num(s.r); } }
  return { sets, vol, all, mins: Math.max(1, Math.round(((w.end || now()) - (w.start || now())) / 60e3)) };
}
/* the best a lift has been, from finished workouts before a moment */
function bestBefore(ex, before) {
  let e = 0, reps = 0, w = 0, set = null, rset = null;
  for (const wo of doneWorkouts()) {
    if ((wo.start || 0) >= before) continue;
    for (const it of wo.items || []) if (it.ex === ex) for (const s of doneSets(it)) {
      const x = e1rm(num(s.w), num(s.r)); if (x > e) { e = x; set = s; }
      if (num(s.r) > reps) { reps = num(s.r); rset = s; } if (num(s.w) > w) w = num(s.w);
    }
  }
  return { e, reps, w, set: set || rset };
}
const isPR = (ex, s, before) => { if (!s.done) return false; const k = exOf(ex).kind; if (k === 't') return false; const b = bestBefore(ex, before); const x = e1rm(num(s.w), num(s.r)); return x > 0 ? x > b.e + 0.01 && b.e > 0 : k === 'b' && b.reps > 0 && num(s.r) > b.reps; };
function prsIn(w) {
  const out = [];
  for (const it of w.items || []) { const best = doneSets(it).filter(s => isPR(it.ex, s, w.start)).sort((a, b) => e1rm(num(b.w), num(b.r)) - e1rm(num(a.w), num(a.r)))[0]; if (best) out.push({ ex: it.ex, s: best }); }
  return out;
}
/* the last finished session of a lift, and what to try next time */
function lastOf(ex, before = Infinity) {
  for (const wo of doneWorkouts()) { if ((wo.start || 0) >= before) continue; const it = (wo.items || []).find(i => i.ex === ex && doneSets(i).length); if (it) return { wo, it }; }
  return null;
}
function suggest(ex, target, before) {
  const l = lastOf(ex, before); if (!l || exOf(ex).kind !== 'w') return null;
  const work = doneSets(l.it).filter(s => !s.warm); if (!work.length) return null;
  const top = Math.max(...work.map(s => num(s.w))), at = work.filter(s => num(s.w) === top);
  const goal = repTop(target) || Math.max(...at.map(s => num(s.r)));
  const hit = at.length >= Math.min(2, work.length) && at.every(s => num(s.r) >= goal);
  return { w: hit ? top + step5() : top, up: hit, last: top };
}
const setTxt = (k, s) => k === 't' ? [s.t ? `${fmtN(num(s.t))} min` : '', s.d ? `${fmtN(num(s.d))} ${dist()}` : ''].filter(Boolean).join(' · ') : (num(s.w) ? `${fmtN(num(s.w))} × ${fmtN(num(s.r))}` : `${fmtN(num(s.r))} reps`);
/* which routine comes next: the one done longest ago */
function lastDone(rid) { const w = doneWorkouts().find(x => x.routine === rid); return w ? w.start : 0; }
function nextRoutine() { const rs = routinesList(); if (!rs.length) return null; return rs.slice().sort((a, b) => lastDone(a.id) - lastDone(b.id) || (a.order ?? 0) - (b.order ?? 0))[0]; }
const agoDay = ms => { if (!ms) return 'Not done yet'; const d = ymd(new Date(ms)), n = -dayDiff(d); return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : n < 7 ? WDAY[parseDay(d).getDay()] : fmtDay(d); };
const lastLow = ms => { if (!ms) return 'not done yet'; const a = agoDay(ms); return 'last done ' + (/^(Today|Yesterday)$/.test(a) ? a.toLowerCase() : a); };
const routineLine = r => (r.items || []).map(i => exOf(i.ex).name).join(', ') || 'No exercises yet';
const estMins = r => Math.max(20, Math.round((r.items || []).reduce((a, i) => a + (+i.sets || 3) * 2.6, 0) / 5) * 5);
function startWorkout(rid) {
  const cur = liveWorkout(); if (cur) { go('#gym/w/' + cur.id); return; }
  const r = rid ? get('routines', rid) : null;
  const items = r ? (r.items || []).map(i => ({ ex: i.ex, target: i.reps || '', rest: i.rest || 0, sets: Array.from({ length: Math.max(1, +i.sets || 3) }, () => ({ w: '', r: '', done: false })) })) : [];
  const w = put('workouts', { id: uid(), name: r ? r.name : 'Workout', routine: r ? r.id : '', start: now(), end: 0, items, notes: '', createdAt: now() });
  go('#gym/w/' + w.id);
}
const gymPlan = () => { const m = {}; for (const r of routinesList()) for (const d of r.days || []) if (!(d in m)) m[d] = r.id; return m; };
function weekOf(d) { const s = addDays(d, -((parseDay(d).getDay() + 6) % 7)); return Array.from({ length: 7 }, (_, i) => addDays(s, i)); }
function musclesWeek(days) {
  const m = Object.fromEntries(MUSCLES.map(x => [x, 0]));
  for (const w of doneWorkouts()) if (days.includes(wDay(w))) for (const it of w.items || []) { const mu = exOf(it.ex).muscle; if (mu in m) m[mu] += doneSets(it).filter(s => !s.warm).length; }
  return m;
}

/* the card on top: the workout going on now, else what comes next */
function gymHero() {
  const cur = liveWorkout();
  if (cur) { const st = wStats(cur); return `<a class="nowc" href="#gym/w/${cur.id}"><span class="lab"><i></i>Now · ${esc(cur.name)}</span><span class="ti">Back to your workout</span><span class="left gy-clock" data-since="${cur.start}">${fmtClock((now() - cur.start) / 1000)}</span><span class="nxt">${st.sets} of ${st.all} sets done${st.vol ? ` · ${fmtVol(st.vol)} ${unit()}` : ''}</span></a>`; }
  const r = nextRoutine();
  if (!r) return `<div class="nowc calm"><span class="lab nx">Get started</span><span class="ti">Make your first routine</span><span class="nxt">A routine is a list of exercises you repeat, like Push, Pull and Legs.</span><button class="txt strong gy-go" data-act="gy-new-routine">New routine</button></div>`;
  const ld = lastDone(r.id);
  return `<div class="nowc gy-hero"><span class="lab nx">Next up</span><span class="ti">${esc(r.name)}</span><button class="txt strong gy-go" data-act="gy-start" data-id="${r.id}">Start</button><span class="nxt">${plural((r.items || []).length, 'exercise')} · about ${estMins(r)} min · ${lastLow(ld)}</span></div>`;
}
function routineRow(r, card) {
  return `<div class="gy-r" data-sdel="routine|${r.id}"><a class="gy-rt" href="#gym/r/${r.id}"><span class="nm">${esc(r.name || 'Untitled routine')}</span><span class="ps">${esc(routineLine(r))}</span></a><span class="gy-rm">${card ? lastLow(lastDone(r.id)).replace(/^./, c => c.toUpperCase()) : agoDay(lastDone(r.id))}</span><button class="txt strong" data-act="gy-start" data-id="${r.id}">Start</button></div>`;
}
function histRow(w) {
  const st = wStats(w), pr = prsIn(w).length;
  return `<a class="gy-h" href="#gym/w/${w.id}" data-sdel="workout|${w.id}"><span class="gy-hd"><b>${parseDay(wDay(w)).getDate()}</b>${WDAY[parseDay(wDay(w)).getDay()].slice(0, 3)}</span><span class="gy-ht"><span class="nm">${esc(w.name || 'Workout')}</span><span class="ps">${fmtDur(st.mins)} · ${plural(st.sets, 'set')}${st.vol ? ` · ${fmtVol(st.vol)} ${unit()}` : ''}</span></span>${pr ? `<span class="gy-pr">${pr} PR${pr > 1 ? 's' : ''}</span>` : ''}</a>`;
}
function historyBlock(list) {
  let out = '', last = '';
  for (const w of list) { const d = parseDay(wDay(w)), m = `${MONTHS[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`; if (m !== last) { out += `<div class="gl gy-mo">${m}</div>`; last = m; } out += histRow(w); }
  return out || '<p class="empty">Finished workouts show up here.</p>';
}
function weekStrip(days) {
  const did = new Set(doneWorkouts().map(wDay)), t = today();
  return `<div class="gy-week">${days.map(d => `<span class="gy-wd${did.has(d) ? ' on' : ''}${d === t ? ' td' : ''}"><i>${'MTWTFSS'[(parseDay(d).getDay() + 6) % 7]}</i><b></b></span>`).join('')}</div>`;
}
function weekNums(days) {
  /* compare with last week up to the same weekday, so Tuesday isn't measured against a whole week */
  const t = today(), ws = doneWorkouts().filter(w => days.includes(wDay(w))), prev = doneWorkouts().filter(w => days.filter(d => d <= t).map(d => addDays(d, -7)).includes(wDay(w)));
  const sum = list => list.reduce((a, w) => { const s = wStats(w); a.sets += s.sets; a.vol += s.vol; return a; }, { sets: 0, vol: 0 });
  return { n: ws.length, ...sum(ws), pvol: sum(prev).vol };
}
function recentPRs(limit) {
  const out = [];
  for (const w of doneWorkouts()) { for (const p of prsIn(w)) out.push({ ...p, w }); if (out.length >= limit) break; }
  return out.slice(0, limit);
}
const prRow = p => `<button class="gy-p" data-act="gy-ex" data-id="${esc(p.ex)}"><span class="nm">${esc(exOf(p.ex).name)}</span><span class="gy-pv">${esc(setTxt(exOf(p.ex).kind, p.s))}</span><span class="um">${agoDay(p.w.start)}</span></button>`;

function vGym(r) {
  if (r.sub === 'w') return vWorkout(r.id);
  if (r.sub === 'r') return vRoutine(r.id);
  const L = ui.gymLayout || 'a', rs = routinesList(), hist = doneWorkouts(), days = weekOf(today());
  const head = `<div class="head gy-head"><h1>Gym</h1><div class="hright"><button class="txt" data-act="gy-start-empty">Empty workout</button></div></div>`;
  const cards = `<section class="gy-sec"><div class="sec-h"><h2 class="lbl">Routines</h2><button class="txt" data-act="gy-new-routine">+ New</button></div><div class="gy-rcards">${rs.map(r => routineRow(r, true)).join('') || '<p class="empty">No routines yet.</p>'}</div></section>`;
  if (L === 'b') {
    const k = weekNums(days), m = musclesWeek(days), mx = Math.max(12, ...Object.values(m)), prs = recentPRs(5);
    const diff = k.pvol ? Math.round((k.vol - k.pvol) / k.pvol * 100) : 0;
    return `<div class="gym gy-b">${head}${gymHero()}
    <div class="gy-grid"><div class="gy-gc">
      <section class="pnl gy-wk"><div class="ph"><h2>This week</h2><span class="c">${MONTHS[parseDay(days[0]).getMonth()].slice(0, 3)} ${parseDay(days[0]).getDate()} to ${parseDay(days[6]).getDate()}</span></div>${weekStrip(days)}
        <div class="gy-nums"><span><b>${k.n}</b>workouts</span><span><b>${k.sets}</b>sets</span><span><b>${fmtVol(k.vol)}</b>${unit()} lifted${k.pvol ? `<em class="${diff < 0 ? 'dn' : ''}">${diff >= 0 ? '+' : ''}${diff}% vs this point last week</em>` : ''}</span></div></section>
      <section class="pnl gy-rs"><div class="ph"><h2>Routines</h2><button class="more" data-act="gy-new-routine">+ New</button></div>${rs.map(r => routineRow(r)).join('') || '<p class="empty">No routines yet.</p>'}</section>
      <section class="pnl gy-prs"><div class="ph"><h2>Personal records</h2></div>${prs.map(prRow).join('') || '<p class="empty">Records show up as you beat your best.</p>'}</section>
    </div><div class="gy-gc">
      <section class="pnl gy-mu"><div class="ph"><h2>Sets per muscle</h2><span class="c">this week</span></div>${MUSCLES.filter(x => x !== 'Cardio').map(x => `<div class="gy-bar"><span>${x}</span><i><b style="width:${(m[x] / mx * 100).toFixed(0)}%"></b><s style="left:${(10 / mx * 100).toFixed(0)}%"></s></i><em>${m[x]}</em></div>`).join('')}<p class="gy-cap">The tick marks 10 sets, a common weekly floor per muscle.</p></section>
      <section class="pnl gy-hs"><div class="ph"><h2>History</h2><span class="c">${hist.length || ''}</span></div>${historyBlock(hist.slice(0, 12))}</section>
    </div>    </div></div>`;
  }
  if (L === 'c') {
    const t = today(), did = Object.fromEntries(doneWorkouts().filter(w => days.includes(wDay(w))).map(w => [wDay(w), w]));
    const plan = gymPlan(), prs = recentPRs(3);
    const nr = nextRoutine(), cur = liveWorkout();
    const rows = days.map(d => {
      const w = did[d], wd = (parseDay(d).getDay() + 6) % 7, rid = plan[wd], rr = rid ? get('routines', rid) : null, td = d === t;
      const right = w ? `<span class="gy-ok">Done${prsIn(w).length ? ` · ${prsIn(w).length} PR` : ''}</span>` : td ? '<span class="muted small">Today</span>' : d < t ? '<span class="muted small">Missed</span>' : '';
      return `<div class="gy-pl${td ? ' td' : ''}${w ? ' dn' : ''}"><span class="gy-pd"><b>${WDAY[parseDay(d).getDay()].slice(0, 3)}</b>${parseDay(d).getDate()}</span><span class="gy-pn">${w ? esc(w.name) : rr ? esc(rr.name) : '<span class="muted">Rest</span>'}</span>${right}</div>`;
    }).join('');
    const tr = cur ? null : (get('routines', plan[(parseDay(t).getDay() + 6) % 7]) || nr);
    const targets = tr ? (tr.items || []).map(i => { const sg = suggest(i.ex, i.reps, Infinity), k = exOf(i.ex).kind; return `<div class="gy-tg"><span class="nm">${esc(exOf(i.ex).name)}</span><span class="ps">${+i.sets || 3} × ${esc(i.reps || '8')}${k === 'w' ? ` at ${sg ? `${fmtN(sg.w)} ${unit()}` : 'a weight you choose'}` : ''}</span>${sg && sg.up ? `<span class="gy-up">+${fmtN(step5())}</span>` : ''}</div>`; }).join('') : '';
    return `<div class="gym gy-c">${head}${gymHero()}
    <div class="gy-cols"><section class="gy-sec"><div class="sec-h"><h2 class="lbl">This week</h2><span class="muted small">${Object.keys(did).length} of ${Object.keys(plan).length || 4} planned</span></div><div class="gy-plan">${rows}</div></section>
    <div>${tr ? `<section class="gy-sec"><div class="sec-h"><h2 class="lbl">${esc(tr.name)} targets</h2><span class="muted small">from your last session</span></div>${targets}</section>` : ''}
    ${prs.length ? `<section class="gy-sec"><div class="sec-h"><h2 class="lbl">Personal records</h2></div>${prs.map(prRow).join('')}</section>` : ''}</div></div>
    ${cards}
    <section class="gy-sec"><div class="sec-h"><h2 class="lbl">History</h2><span class="muted small">${hist.length ? plural(hist.length, 'workout') : ''}</span></div><div class="gy-hl">${historyBlock(hist.slice(0, 12))}</div></section></div>`;
  }
  return `<div class="gym gy-a">${head}${gymHero()}${cards}
  <section class="gy-sec"><div class="sec-h"><h2 class="lbl">History</h2><span class="muted small">${hist.length ? plural(hist.length, 'workout') : ''}</span></div><div class="gy-hl">${historyBlock(hist.slice(0, 30))}</div></section></div>`;
}

/* a workout, live or finished */
function setRow(w, ii, si) {
  const it = w.items[ii], s = it.sets[si], k = exOf(it.ex).kind, prev = lastOf(it.ex, w.start), ps = prev ? doneSets(prev.it)[si] || null : null;
  const sg = !w.end && k === 'w' ? suggest(it.ex, it.target, w.start) : null;
  const ph1 = k === 't' ? (ps ? fmtN(num(ps.t)) : 'min') : k === 'b' ? (ps && num(ps.w) ? fmtN(num(ps.w)) : '+0') : sg ? fmtN(sg.w) : ps ? fmtN(num(ps.w)) : unit();
  const ph2 = k === 't' ? (ps ? fmtN(num(ps.d)) : dist()) : ps ? fmtN(num(ps.r)) : (repTop(it.target) || 'reps');
  const f1 = k === 't' ? 't' : 'w', f2 = k === 't' ? 'd' : 'r', pr = isPR(it.ex, s, w.start);
  const b = f => `data-gy="${w.id}|${ii}|${si}|${f}"`;
  return `<div class="gy-set${s.done ? ' on' : ''}" data-sdel="set|${w.id}|${ii}|${si}"><button class="gy-sn${s.warm ? ' w' : ''}" data-act="gy-warm" ${b('warm')} aria-label="Set ${si + 1}, tap to mark as warm-up">${s.warm ? 'W' : si + 1 - it.sets.slice(0, si).filter(x => x.warm).length}</button><span class="gy-prev">${ps ? esc(setTxt(k, ps)) : '—'}</span><input class="gy-in" inputmode="decimal" enterkeyhint="next" value="${esc(s[f1] ?? '')}" placeholder="${esc(ph1)}" ${b(f1)} aria-label="${k === 't' ? 'Minutes' : unit()}"><input class="gy-in" inputmode="${k === 't' ? 'decimal' : 'numeric'}" enterkeyhint="done" value="${esc(s[f2] ?? '')}" placeholder="${esc(ph2)}" ${b(f2)} aria-label="${k === 't' ? dist() : 'Reps'}"><span class="gy-ck">${pr ? '<b class="gy-prb">PR</b>' : ''}<input type="checkbox" class="ck" data-act="gy-done" ${b('done')}${s.done ? ' checked' : ''} aria-label="Set done"></span></div>`;
}
function exBlock(w, ii) {
  const it = w.items[ii], x = exOf(it.ex), k = x.kind, prev = lastOf(it.ex, w.start), sg = !w.end && k === 'w' ? suggest(it.ex, it.target, w.start) : null, best = bestBefore(it.ex, w.start);
  const hint = sg ? (sg.up ? `You hit your reps last time, try ${fmtN(sg.w)} ${unit()}` : `Stay at ${fmtN(sg.w)} ${unit()} and add a rep where you can`) : !prev ? 'First time' : best.set && k !== 't' ? `Best so far ${setTxt(k, best.set)}` : lastLow(prev.wo.start).replace(/^l/, 'L');
  return `<section class="gy-ex" data-ii="${ii}"><div class="gy-exh"><button class="gy-exn" data-act="gy-ex" data-id="${esc(it.ex)}">${esc(x.name)}</button>${it.target ? `<span class="muted small">${it.sets.length} × ${esc(it.target)}</span>` : ''}<button class="ibtn sm gy-exm" data-act="gy-ex-menu" data-id="${w.id}" data-i="${ii}" aria-label="Exercise options">${icon('more')}</button></div>
  <p class="gy-hint">${hint}</p>
  <div class="gy-sets"><div class="gy-cols-h"><span>Set</span><span>Previous</span><span>${k === 't' ? 'Min' : k === 'b' ? '+' + unit() : unit()}</span><span>${k === 't' ? dist() : 'Reps'}</span><span></span></div>${it.sets.map((_, si) => setRow(w, ii, si)).join('')}</div>
  <button class="txt gy-add" data-act="gy-add-set" data-id="${w.id}" data-i="${ii}">+ Add set</button></section>`;
}
function vWorkout(id) {
  const w = get('workouts', id);
  if (!w) return `<div class="empty">This workout was deleted. <a href="#gym">Back to Gym</a></div>`;
  const st = wStats(w), prs = w.end ? prsIn(w) : [];
  const sub = w.end ? `${longDay(wDay(w))} · ${fmtT(w.start)} · ${fmtDur(st.mins)}` : `Started ${fmtT(w.start)}`;
  return `<div class="gym gy-w">
  <div class="pbar"><a class="backlink" href="#gym">${icon('back')}Gym</a>${w.end ? `<button class="ibtn" data-act="gy-w-menu" data-id="${w.id}" aria-label="Workout options">${icon('more')}</button>` : `<button class="txt strong gy-fin" data-act="gy-finish" data-id="${w.id}">Finish</button>`}</div>
  <input class="ptitle" type="text" value="${esc(w.name)}" placeholder="Workout" data-bind="workouts|${w.id}|name" aria-label="Workout name" autocomplete="off">
  <div class="gy-stat">${w.end ? '' : `<span class="gy-clock big" data-since="${w.start}">${fmtClock((now() - w.start) / 1000)}</span>`}<span>${sub}</span><span>${st.sets} of ${st.all} sets</span>${st.vol ? `<span>${fmtVol(st.vol)} ${unit()}</span>` : ''}</div>
  ${prs.length ? `<div class="gy-prl">${prs.map(p => `<span><b>PR</b> ${esc(exOf(p.ex).name)} ${esc(setTxt(exOf(p.ex).kind, p.s))}</span>`).join('')}</div>` : ''}
  ${(w.items || []).map((_, ii) => exBlock(w, ii)).join('')}
  <button class="line-add gy-addex" data-act="gy-pick" data-id="${w.id}"><span aria-hidden="true">+</span>Add exercise</button>
  <textarea class="bare ta gy-notes" rows="1" data-bind="workouts|${w.id}|notes" placeholder="Notes about this workout" aria-label="Workout notes">${esc(w.notes || '')}</textarea>
  ${w.end ? '' : `<div class="gy-foot"><button class="txt danger" data-act="gy-discard" data-id="${w.id}">Discard workout</button><button class="txt strong" data-act="gy-finish" data-id="${w.id}">Finish workout</button></div>`}
  </div>`;
}

/* a routine: what you do and how many sets */
function vRoutine(id) {
  const r = get('routines', id);
  if (!r) return `<div class="empty">This routine was deleted. <a href="#gym">Back to Gym</a></div>`;
  const days = r.days || [];
  return `<div class="gym gy-ro"><div class="pbar"><a class="backlink" href="#gym">${icon('back')}Gym</a><button class="ibtn" data-act="gy-r-menu" data-id="${id}" aria-label="Routine options">${icon('more')}</button></div>
  <input id="r-name" class="ptitle" type="text" value="${esc(r.name)}" placeholder="Routine name" data-bind="routines|${id}|name" aria-label="Routine name" autocomplete="off">
  <div class="gy-stat"><span>${plural((r.items || []).length, 'exercise')}</span><span>about ${estMins(r)} min</span><span>${lastLow(lastDone(id))}</span></div>
  <div class="gy-days" role="group" aria-label="Days for this routine">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((l, d) => `<button class="${days.includes(d) ? 'on' : ''}" data-act="gy-day" data-id="${id}" data-d="${d}">${l}</button>`).join('')}</div>
  <div class="gy-ri-h"><span>Exercise</span><span>Sets</span><span>Reps</span><span></span></div>
  ${(r.items || []).map((i, k) => `<div class="gy-ri" data-sdel="ritem|${id}|${k}"><button class="gy-exn" data-act="gy-ex" data-id="${esc(i.ex)}">${esc(exOf(i.ex).name)}<small>${esc(exOf(i.ex).muscle)}</small></button><input class="gy-in" inputmode="numeric" value="${esc(i.sets ?? 3)}" data-gyr="${id}|${k}|sets" aria-label="Sets"><input class="gy-in" inputmode="text" value="${esc(i.reps ?? '')}" placeholder="8-10" data-gyr="${id}|${k}|reps" aria-label="Reps"><button class="ibtn sm" data-act="gy-ri-del" data-id="${id}" data-i="${k}" aria-label="Remove">✕</button></div>`).join('')}
  <button class="line-add gy-addex" data-act="gy-pick" data-id="${id}" data-r="1"><span aria-hidden="true">+</span>Add exercise</button>
  <div class="gy-foot"><span></span><button class="txt strong" data-act="gy-start" data-id="${id}">Start this routine</button></div></div>`;
}

/* sheets: pick an exercise, an exercise's history, a finished workout's summary */
function exPickSheet(target, isRoutine) {
  const q = (ui.gyq || '').toLowerCase(), list = allEx().filter(x => !q || x.name.toLowerCase().includes(q) || x.muscle.toLowerCase().includes(q));
  const grp = MUSCLES.map(m => { const xs = list.filter(x => x.muscle === m); return xs.length ? `<div class="gl">${m}</div>${xs.map(x => `<button class="gy-pk" data-act="gy-pick-ex" data-id="${esc(target)}" data-x="${esc(x.id)}" data-r="${isRoutine ? 1 : ''}"><span>${esc(x.name)}</span>${lastOf(x.id) ? `<small>${agoDay(lastOf(x.id).wo.start)}</small>` : ''}</button>`).join('')}` : ''; }).join('');
  return `<div class="grab"></div><h3>Add exercise</h3><input type="search" class="search gy-q" placeholder="Search exercises" value="${esc(ui.gyq || '')}" data-gyq autocomplete="off" data-autofocus>
  <div class="gy-pklist">${grp || ''}${q ? `<form class="gy-new" data-form="gy-new-ex" data-id="${esc(target)}" data-r="${isRoutine ? 1 : ''}"><span>Add <b>${esc(ui.gyq)}</b> as</span><select name="m">${opts(MUSCLES, 'Chest')}</select><select name="k">${opts([['w', 'Weight × reps'], ['b', 'Body weight'], ['t', 'Time and distance']], 'w')}</select><button class="txt strong">Add</button></form>` : ''}</div>`;
}
function exSheet(id) {
  const x = exOf(id), k = x.kind, sess = [];
  for (const w of doneWorkouts()) for (const it of w.items || []) if (it.ex === id && doneSets(it).length) sess.push({ w, it, top: Math.max(...doneSets(it).map(s => k === 't' ? num(s.t) : e1rm(num(s.w), num(s.r)) || num(s.r))) });
  const best = bestBefore(id, Infinity), pts = sess.slice(0, 16).reverse();
  let chart = '';
  if (pts.length > 1) {
    const reps = k === 'b' && pts.every(p => doneSets(p.it).every(z => !num(z.w))), W = 480, H = 120, lo = Math.min(...pts.map(p => p.top)), hi = Math.max(...pts.map(p => p.top)), sp = (hi - lo) || 1;
    const xy = pts.map((p, i) => [8 + i / (pts.length - 1) * (W - 16), 10 + (1 - (p.top - lo) / sp) * (H - 30)]);
    chart = `<div class="gy-ch"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${xy.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}"/>${xy.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3"/>`).join('')}</svg><div class="gy-chl"><span>${fmtDay(wDay(pts[0].w))}</span><span>${k === 't' ? 'Longest session, min' : reps ? 'Most reps' : 'Estimated 1 rep max'}: ${fmtN(Math.round(lo))} to ${fmtN(Math.round(hi))}${k === 't' || reps ? '' : ' ' + unit()}</span><span>${fmtDay(wDay(pts[pts.length - 1].w))}</span></div></div>`;
  }
  return `<div class="grab"></div><h3>${esc(x.name)}</h3><p class="muted small gy-sm">${esc(x.muscle)}${sess.length ? ` · ${plural(sess.length, 'session')}` : ''}</p>
  ${k !== 't' && best.set ? `<div class="gy-nums sm"><span><b>${esc(setTxt(k, best.set))}</b>best set</span>${best.e ? `<span><b>${fmtN(Math.round(best.e))}</b>est. 1 rep max</span>` : ''}<span><b>${fmtN(best.w || best.reps)}</b>${best.w ? 'heaviest ' + unit() : 'most reps'}</span></div>` : ''}
  ${chart}
  ${sess.length ? `<div class="gy-sess">${sess.slice(0, 8).map(s => `<div><span class="um">${fmtDay(wDay(s.w))}</span><span>${doneSets(s.it).map(z => esc(setTxt(k, z))).join(', ')}</span></div>`).join('')}</div>` : '<p class="empty">No sessions yet.</p>'}`;
}
function doneSheet(id) {
  const w = get('workouts', id); if (!w) return '';
  const st = wStats(w), prs = prsIn(w), n = doneWorkouts().filter(x => wDay(x) >= weekOf(today())[0]).length;
  return `<div class="grab"></div><h3>Workout saved</h3><p class="muted small gy-sm">${esc(w.name)} · ${plural(n, 'workout')} this week</p>
  <div class="gy-nums"><span><b>${fmtDur(st.mins)}</b>time</span><span><b>${st.sets}</b>sets</span><span><b>${fmtVol(st.vol)}</b>${unit()} lifted</span></div>
  ${prs.length ? `<div class="gy-sess">${prs.map(p => `<div><span class="um"><b class="gy-prb">PR</b></span><span>${esc(exOf(p.ex).name)} ${esc(setTxt(exOf(p.ex).kind, p.s))}</span></div>`).join('')}</div>` : ''}
  <div class="sh-acts">${w.routine ? '<span></span>' : `<button class="txt" data-act="gy-save-routine" data-id="${id}">Save as routine</button>`}<button class="txt strong" data-act="close-sheet">Done</button></div>`;
}
function menuSheet(kind, id, i) {
  if (kind === 'ex') { const w = get('workouts', id), it = w && w.items[i]; if (!it) return ''; return `<div class="grab"></div><h3>${esc(exOf(it.ex).name)}</h3>
    <div class="fld"><span>Rest</span><span class="gy-rest-pick">${[0, 60, 90, 120, 180].map(s => `<button class="txt${(it.rest || cfg.rest || 90) === s || (!s && it.rest === -1) ? ' on' : ''}" data-act="gy-rest-set" data-id="${id}" data-i="${i}" data-s="${s || -1}">${s ? fmtClock(s) : 'Off'}</button>`).join('')}</span></div>
    <div class="fld"><span>Order</span><button class="txt" data-act="gy-move" data-id="${id}" data-i="${i}" data-d="-1"${i ? '' : ' disabled'}>Move up</button><button class="txt" data-act="gy-move" data-id="${id}" data-i="${i}" data-d="1"${i < w.items.length - 1 ? '' : ' disabled'}>Move down</button></div>
    <div class="sh-acts"><button class="txt danger" data-act="gy-ex-del" data-id="${id}" data-i="${i}">Remove exercise</button><button class="txt" data-act="gy-ex" data-id="${esc(it.ex)}">History</button></div>`; }
  if (kind === 'w') return `<div class="grab"></div><h3>Workout</h3><div class="sh-acts"><button class="txt danger" data-act="gy-w-del" data-id="${id}">Delete workout</button><button class="txt" data-act="gy-save-routine" data-id="${id}">Save as routine</button></div>`;
  if (kind === 'r') return `<div class="grab"></div><h3>Routine</h3><div class="sh-acts"><button class="txt danger" data-act="gy-r-del" data-id="${id}">Delete routine</button><button class="txt" data-act="gy-r-dup" data-id="${id}">Duplicate</button></div>`;
  return '';
}

/* rest timer: a bar at the bottom that counts down after you tick a set */
let rest = store.get('ws-rest', null);
function restStart(secs) { if (secs <= 0) return; rest = { end: now() + secs * 1000, total: secs }; store.set('ws-rest', rest); paintRest(); }
function restStop() { rest = null; store.set('ws-rest', null); paintRest(); }
function paintRest() {
  let el = $('#rest');
  if (!rest || route().v !== 'gym') { if (el) el.remove(); return; }
  const left = Math.max(0, Math.round((rest.end - now()) / 1000));
  if (!el) { el = document.createElement('div'); el.id = 'rest'; el.innerHTML = `<span class="rl">Rest</span><span class="rt"></span><button class="txt" data-act="gy-rest" data-d="-15">−15</button><button class="txt" data-act="gy-rest" data-d="15">+15</button><button class="txt strong" data-act="gy-rest" data-d="0">Skip</button><i><b></b></i>`; $('#app').appendChild(el); }
  el.querySelector('.rt').textContent = fmtClock(left);
  el.querySelector('i b').style.width = (left / rest.total * 100).toFixed(1) + '%';
  el.classList.toggle('up', left === 0);
  if (left === 0 && !rest.rang) { rest.rang = true; store.set('ws-rest', rest); try { navigator.vibrate && navigator.vibrate([180, 80, 180]); } catch {} setTimeout(() => { if (rest && now() - rest.end > 2500) restStop(); }, 3000); }
}
setInterval(() => {
  if (document.visibilityState !== 'visible') return;
  for (const c of $$('.gy-clock[data-since]')) c.textContent = fmtClock((now() - +c.dataset.since) / 1000);
  if (rest) paintRest();
}, 1000);

function gySetWrite(t) {
  const [wid, ii, si, f] = t.dataset.gy.split('|'), w = D.workouts[wid]; if (!w) return;
  const s = w.items[+ii] && w.items[+ii].sets[+si]; if (!s) return;
  s[f] = t.value.trim(); w.updatedAt = now(); saveData(); scheduleSync();
}
function gyDone(t) {
  const [wid, ii, si] = t.dataset.gy.split('|'), w = D.workouts[wid], it = w && w.items[+ii], s = it && it.sets[+si]; if (!s) return;
  const row = t.closest('.gy-set'), ins = row ? $$('input.gy-in', row) : [], k = exOf(it.ex).kind, f1 = k === 't' ? 't' : 'w', f2 = k === 't' ? 'd' : 'r';
  if (t.checked) {
    /* empty boxes take what the grey hint shows, like the weight to try or last time's reps */
    const ph = i => (ins[i] && /^[\d.]+$/.test(ins[i].placeholder) ? ins[i].placeholder : '');
    if (s[f1] === '' || s[f1] == null) s[f1] = k === 'b' ? (ph(0) || '') : ph(0);
    if (s[f2] === '' || s[f2] == null) s[f2] = ph(1);
    if (k !== 't' && !num(s.r)) { t.checked = false; toast('Add the reps first'); ins[1] && ins[1].focus(); return; }
  }
  s.done = t.checked; put('workouts', w);
  if (t.checked && !w.end) { const r = it.rest || cfg.rest || 90; if (r > 0) restStart(r); } else if (!t.checked) restStop();
  renderView();
}
function addExTo(target, ex, isRoutine) {
  if (isRoutine) { const r = D.routines[target]; if (!r) return; r.items = [...(r.items || []), { ex, sets: 3, reps: exOf(ex).kind === 't' ? '' : '8-10' }]; put('routines', r, { view: true }); }
  else { const w = D.workouts[target]; if (!w) return; const prev = lastOf(ex, w.start), n = prev ? Math.max(1, doneSets(prev.it).length) : 3; w.items = [...(w.items || []), { ex, target: '', rest: 0, sets: Array.from({ length: n }, () => ({ w: '', r: '', done: false })) }]; put('workouts', w, { view: true }); }
  ui.gyq = ''; saveUi(); closeSheet();
}
function finishWorkout(id) {
  const w = D.workouts[id]; if (!w) return;
  w.items = (w.items || []).map(it => ({ ...it, sets: it.sets.filter(s => s.done) })).filter(it => it.sets.length);
  if (!w.items.length) { patch('workouts', id, { deleted: true }); restStop(); go('#gym'); toast('Nothing was ticked, so the workout was not saved'); return; }
  w.end = now(); put('workouts', w); restStop(); go('#gym'); setTimeout(() => openSheet('gy-done', id), 50);
}
function gymClick(a) {
  const id = a.dataset.id, i = +a.dataset.i;
  switch (a.dataset.act) {
    case 'gy-start': closeSheet(); startWorkout(id); return true;
    case 'gy-start-empty': startWorkout(''); return true;
    case 'gy-new-routine': { const r = put('routines', { id: uid(), name: '', items: [], order: Math.max(0, ...routinesList().map(x => x.order || 0)) + 10, createdAt: now() }); go('#gym/r/' + r.id); setTimeout(() => $('#r-name')?.focus(), 40); return true; }
    case 'gy-done': gyDone(a); return true;
    case 'gy-warm': { const [wid, ii, si] = a.dataset.gy.split('|'), w = D.workouts[wid], s = w && w.items[+ii].sets[+si]; if (!s) return true; s.warm = !s.warm; put('workouts', w, { view: true }); return true; }
    case 'gy-add-set': { const w = D.workouts[id], it = w && w.items[i]; if (!it) return true; const last = it.sets[it.sets.length - 1]; it.sets.push({ w: last ? last.w : '', r: '', done: false }); put('workouts', w, { view: true }); return true; }
    case 'gy-pick': ui.gyq = ''; saveUi(); openSheet('gy-pick', id); sheet.r = !!a.dataset.r; renderSheet(); return true;
    case 'gy-pick-ex': addExTo(id, a.dataset.x, !!a.dataset.r); return true;
    case 'gy-ex': openSheet('gy-ex', id); return true;
    case 'gy-ex-menu': openSheet('gy-menu', id); sheet.m = 'ex'; sheet.i = i; renderSheet(); return true;
    case 'gy-w-menu': openSheet('gy-menu', id); sheet.m = 'w'; renderSheet(); return true;
    case 'gy-r-menu': openSheet('gy-menu', id); sheet.m = 'r'; renderSheet(); return true;
    case 'gy-rest-set': { const w = D.workouts[id]; w.items[i].rest = +a.dataset.s; put('workouts', w); renderSheet(); return true; }
    case 'gy-move': { const w = D.workouts[id], d = +a.dataset.d, j = i + d; if (j < 0 || j >= w.items.length) return true; [w.items[i], w.items[j]] = [w.items[j], w.items[i]]; put('workouts', w); closeSheet(); return true; }
    case 'gy-ex-del': { const w = D.workouts[id], old = w.items.slice(); w.items.splice(i, 1); put('workouts', w); closeSheet(); toast('Exercise removed', () => { w.items = old; put('workouts', w, { view: true }); }); return true; }
    case 'gy-finish': { const w = D.workouts[id], st = wStats(w); if (st.sets < st.all && st.sets && !a.dataset.sure) { a.dataset.sure = '1'; a.textContent = `Finish, ${plural(st.all - st.sets, 'set')} not ticked`; return true; } finishWorkout(id); return true; }
    case 'gy-discard': { if (!a.dataset.sure) { a.dataset.sure = '1'; a.textContent = 'Tap again to discard'; return true; } patch('workouts', id, { deleted: true }); restStop(); go('#gym'); toast('Workout discarded', () => patch('workouts', id, { deleted: false }, { view: true })); return true; }
    case 'gy-w-del': patch('workouts', id, { deleted: true }); closeSheet(); go('#gym'); toast('Workout deleted', () => patch('workouts', id, { deleted: false }, { view: true })); return true;
    case 'gy-save-routine': { const w = D.workouts[id]; const r = put('routines', { id: uid(), name: w.name || 'Routine', items: w.items.map(it => ({ ex: it.ex, sets: it.sets.filter(s => !s.warm).length || 3, reps: it.target || String(Math.max(...it.sets.map(s => num(s.r)))) || '' })), order: Math.max(0, ...routinesList().map(x => x.order || 0)) + 10, createdAt: now() }); patch('workouts', id, { routine: r.id }); closeSheet(); go('#gym/r/' + r.id); toast('Saved as a routine'); return true; }
    case 'gy-r-del': { patch('routines', id, { deleted: true }); closeSheet(); go('#gym'); toast('Routine deleted', () => patch('routines', id, { deleted: false }, { view: true })); return true; }
    case 'gy-r-dup': { const r = D.routines[id]; const c = put('routines', { ...r, id: uid(), name: (r.name || 'Routine') + ' copy', items: (r.items || []).map(x => ({ ...x })), createdAt: now() }); closeSheet(); go('#gym/r/' + c.id); return true; }
    case 'gy-ri-del': { const r = D.routines[id], old = r.items.slice(); r.items.splice(i, 1); put('routines', r, { view: true }); toast('Removed', () => { r.items = old; put('routines', r, { view: true }); }); return true; }
    case 'gy-day': { const d = +a.dataset.d, r = D.routines[id]; if (!r) return true; const on = (r.days || []).includes(d); for (const o of routinesList()) if (o.id !== id && (o.days || []).includes(d)) patch('routines', o.id, { days: o.days.filter(x => x !== d) }); patch('routines', id, { days: on ? r.days.filter(x => x !== d) : [...(r.days || []), d].sort() }, { view: true }); return true; }
    case 'gy-rest': { const d = +a.dataset.d; if (!d) restStop(); else if (rest) { rest.end = Math.max(now(), rest.end + d * 1000); rest.total = Math.max(rest.total, Math.round((rest.end - now()) / 1000)); rest.rang = false; store.set('ws-rest', rest); paintRest(); } return true; }
    case 'gy-unit': cfg.unit = a.dataset.u; saveCfg(); renderView(); return true;
    case 'gy-rest-def': cfg.rest = +a.dataset.s; saveCfg(); renderView(); return true;
  }
  return false;
}
function gymSettings() {
  return `<section class="sec"><div class="sec-h"><h2>Gym</h2></div><div class="row"><span class="muted small gy-sl">Units</span>${[['lb', 'Pounds'], ['kg', 'Kilograms']].map(([k, l]) => `<button class="txt${unit() === k ? ' on' : ''}" data-act="gy-unit" data-u="${k}">${l}</button>`).join('')}</div><div class="row"><span class="muted small gy-sl">Rest timer</span>${[60, 90, 120, 180].map(s => `<button class="txt${(cfg.rest || 90) === s ? ' on' : ''}" data-act="gy-rest-def" data-s="${s}">${fmtClock(s)}</button>`).join('')}</div></section>`;
}

/* ---------- events ---------- */
const go = h => { location.hash = h; };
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
  if (cfg.theme === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = cfg.theme;
  const dark = cfg.theme === 'dark' || (cfg.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = dark ? '#141414' : '#ffffff';
}

document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a || a.tagName === 'SELECT' || a.tagName === 'INPUT' && a.type !== 'checkbox') return;
  const id = a.dataset.id, act = a.dataset.act;
  if (act.startsWith('gy-') && gymClick(a)) return;
  switch (act) {
    case 'new-project': createAndOpen(a.dataset.status ? { status: a.dataset.status } : {}); break;
    case 'go-settings': go('#settings'); break;
    case 'day-view': ui.calDay = ''; ui.calView = 'day'; saveUi(); go('#calendar'); break;
    case 'toggle-grp': ui.collapsed[a.dataset.k] = !ui.collapsed[a.dataset.k]; saveUi(); renderSide(); break;
    case 'step-done': { setDone(id, a.checked); const li = a.closest('.task'); if (li) li.classList.toggle('done', a.checked); setTimeout(() => { renderView(); renderSide(); }, a.checked ? 300 : 0); break; }
    case 'step-toggle': { const s = D.steps[id]; setDone(id, !s.done); toast(s.done ? 'Done' : 'Back on the list'); closeSheet(); break; }
    case 'open-task': openSheet('task', id); break;
    case 'del-step': { const s = D.steps[id]; patch('steps', id, { deleted: true }); touchProject(s.project); closeSheet(); toast('Task deleted', () => patch('steps', id, { deleted: false }, { view: true })); break; }
    case 'play-idea': togglePlay(id); break;
    case 'swipe-del': swipeDelete(a.closest('[data-sdel]')); break;
    case 'rec-start': recStart(); break;
    case 'rec-from-sheet': recStart(); closeSheet(); if (route().v !== 'ideas' && route().v !== 'home') go('#ideas'); break;
    case 'rec-stop': recStop(); break;
    case 'rec-cancel': recCancel(); break;
    case 'del-idea': patch('ideas', id, { deleted: true }, { view: true }); toast('Idea deleted', () => patch('ideas', id, { deleted: false }, { view: true })); break;
    case 'idea-to-project': { const i = D.ideas[id]; patch('ideas', id, { deleted: true }); createAndOpen({ name: i.text || (i.audio ? voiceName(i) : ''), status: 'someday' }); break; }
    case 'pin': { const p = D.projects[id]; patch('projects', id, { pinned: !p.pinned }); renderSheet(); break; }
    case 'del-link': { const p = D.projects[id]; const links = (p.links || []).slice(); links.splice(+a.dataset.i, 1); patch('projects', id, { links }); renderSheet(); break; }
    case 'del-project': deleteProject(id); break;
    case 'dup': { const p = D.projects[id]; const c = newProject({ ...p, id: uid(), name: (p.name || 'Untitled') + ' copy', pinned: false, createdAt: now(), links: [...(p.links || [])], tags: [...(p.tags || [])] }); for (const s of projSteps(id)) put('steps', { ...s, id: uid(), project: c.id, done: false, doneAt: 0, createdAt: now() }); closeSheet(); go('#p/' + c.id); break; }
    case 'p-more': openSheet('project', id); break;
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
    case 'cal-open-day': ui.calDay = a.dataset.d === today() ? '' : a.dataset.d; ui.calView = 'day'; saveUi(); renderView(); break;
    case 'cal-view': ui.calView = a.dataset.v; saveUi(); renderView(); break;
    case 'open-event': openSheet('event', a.dataset.k); break;
    case 'ghost-more': { const g = ghost; if (!g) break; const title = g.el.querySelector('input').value.trim(); closeGhost(); addPreset = { title, date: g.d, endDate: g.d, allDay: false, start: g.s, end: g.e, repeat: '', place: '', notes: '' }; ui.addKind = 'event'; saveUi(); openSheet('add'); break; }
    case 'del-event': deleteEvent(a.dataset.k); break;
    case 'g-auth': gAuth(!!a.dataset.first || !store.get('ws-gon', false)); break;
    case 'g-off': gDisconnect(); break;
    case 'clear-time': patch('steps', id, { time: '' }); renderSheet(); break;
    case 'repo-refresh': loadRepo(a.dataset.r, true); break;
    case 'theme': cfg.theme = a.dataset.t; saveCfg(); setTheme(); renderView(); break;
    case 'test': testConn(); break;
    case 'forget-token': cfg.token = ''; cfg.actToken = ''; saveCfg(); setSync('local'); renderView(); toast('Tokens removed from this device'); break;
    case 'export': { const blob = new Blob([JSON.stringify(toFile(D), null, 1)], { type: 'application/json' }); const u = URL.createObjectURL(blob); const l = document.createElement('a'); l.href = u; l.download = `dashboard-${today()}.json`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000); break; }
  }
});
document.addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.repoDetails && d.open) loadRepo(d.dataset.repoDetails); }, true);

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
  if (act === 'g-cal') { ui.gHide = Object.assign({}, ui.gHide, { [t.dataset.c]: !t.checked }); saveUi(); return; }
  if (act === 'g-default') { ui.gDefault = t.value; saveUi(); return; }
  if (act === 'move') { const p = D.projects[t.dataset.id]; const col = live('projects').filter(x => x.status === t.value); patch('projects', p.id, { status: t.value, order: Math.max(0, ...col.map(x => x.order || 0)) + 10 }, { view: true }); toast(`Moved to ${ST[t.value]}`); }
  if (act === 'import') importFile(t.files[0]);
});
function bindWrite(t) {
  const [c, id, f] = t.dataset.bind.split('|'), x = D[c][id]; if (!x) return;
  let v = t.value;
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
  if (kind === 'idea' && v('t')) { put('ideas', { id: uid(), text: v('t'), createdAt: now() }, { view: true }); toast('Idea saved'); focusForm(kind); }
  if (kind === 'step' && v('t')) { addStep(f.dataset.id, v('t')); touchProject(f.dataset.id); changed({ view: true }); focusForm(kind); }
  if (kind === 'link' && v('u')) { const u = safeUrl(v('u')) || safeUrl('https://' + v('u')); if (!u) return toast('That link doesn\'t look right'); const p = D.projects[f.dataset.id]; patch('projects', p.id, { links: [...(p.links || []), { t: v('t'), u }] }); closeSheet(); }
  if (kind === 'qa-task' && v('t')) { const pid = v('p') || INBOX, st = addStep(pid, v('t'), v('d')); if (v('n')) { st.notes = f.elements.n.value.trim(); put('steps', st); } if (v('tm')) { st.time = v('tm'); if (!st.due) st.due = today(); put('steps', st); } touchProject(pid); changed(); closeSheet(); toast(`Added to ${projName(pid)}`); }
  if (kind === 'todo' && v('t')) { addStep(INBOX, v('t')); changed({ view: true }); focusForm(kind); }
  if (kind === 'event' && v('t')) saveEvent(f);
  if (kind === 'cal-add' && v('t')) { const t = v('t'), d = f.dataset.d; f.reset(); quickAdd(d, t).then(() => focusCalAdd(d)); }
  if (kind === 'ghost') { const g = ghost, t = v('t'); if (!g) return; closeGhost(); if (t) addEvent({ title: t, date: g.d, endDate: g.d, start: g.s, end: g.e }).then(m => { toast(m); renderView(); }).catch(err => { toast(err.expired ? 'Google needs a tap. Use the bar at the top' : 'Could not save: ' + err.message); renderView(); }); }
  if (kind === 'gcfg') { const c = v('gc'); if (c && !/^[\w.-]+\.apps\.googleusercontent\.com$/.test(c)) return toast('That does not look like a Client ID'); cfg.gClient = c; saveCfg(); if (c) loadGis().catch(() => {}); renderView(); toast(c ? 'Saved. Now tap Connect Google' : 'Removed'); }
  if (kind === 'qa-project' && v('t')) { const st = v('s') || 'next', first = (f.elements.f?.value || '').split('\n').map(x => x.replace(/^\s*[-*•]\s*/, '').trim()).filter(Boolean); closeSheet(); const p = newProject({ name: v('t'), status: st }); first.forEach(t => addStep(p.id, t)); if (first.length) changed(); go('#p/' + p.id); }
  if (kind === 'gy-new-ex' && ui.gyq) { const x = put('exercises', { id: uid(), name: ui.gyq.trim(), muscle: v('m') || 'Chest', kind: v('k') || 'w', createdAt: now() }); addExTo(f.dataset.id, x.id, !!f.dataset.r); }
  if (kind === 'qa-idea' && v('t')) { put('ideas', Object.assign({ id: uid(), text: v('t'), createdAt: now() }, v('n') ? { notes: f.elements.n.value.trim() } : {})); changed(); closeSheet(); toast('Idea saved'); }
  if (kind === 'cfg') { for (const k of ['owner', 'repo', 'token', 'actToken']) cfg[k] = v(k); saveCfg(); repoCache = {}; store.set('ws-repo', {}); sync(); toast('Saved'); }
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
  if (gOn() && gValid()) {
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
  } else { addStep(INBOX, q.title, day); touchProject(INBOX); changed({ view: true }); toast(`To-do added for ${relDay(day).toLowerCase()}`); }
}
async function deleteEvent(key) {
  const o = findOcc(key); if (!o) return closeSheet();
  if (o.src === 'l') { patch('events', o.id, { deleted: true }); closeSheet(); toast('Event deleted', () => patch('events', o.id, { deleted: false }, { view: true })); return; }
  try { await gapi(`/calendars/${encodeURIComponent(o.cal)}/events/${encodeURIComponent(o.gid)}`, { method: 'DELETE' }); G.cache.events = G.cache.events.filter(x => x.key !== key); store.set('ws-gcal', G.cache); closeSheet(); toast('Deleted from Google Calendar'); gRefresh(true); }
  catch (e) { toast(e.expired ? 'Google needs a tap. Use the bar at the top' : 'Could not delete: ' + e.message); }
}
function calMove(dir) {
  const v = ui.calView || 'month', a = calAnchor(); let d;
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
function swClose(row) { const r = row || swOpen; if (!r) return; r.style.transform = ''; r.classList.remove('sw-on'); setTimeout(() => { if (!r.classList.contains('sw-on')) r.querySelector(':scope > .swdel')?.remove(); }, 220); if (r === swOpen) swOpen = null; }
function swDelBtn(row) {
  let b = row.querySelector(':scope > .swdel');
  if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'swdel'; b.textContent = 'Delete'; b.dataset.act = 'swipe-del'; row.appendChild(b); }
  return b;
}
document.addEventListener('touchstart', e => {
  const row = e.target.closest('[data-sdel]');
  if (swOpen && swOpen !== row && !e.target.closest('.swdel')) swClose();
  if (!row || e.touches.length !== 1 || e.target.closest('.grip,.swdel,input[type=checkbox]')) { sw = null; return; }
  sw = { row, x: e.touches[0].clientX, y: e.touches[0].clientY, base: row === swOpen ? -SW_W : 0, dx: 0, lock: '' };
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!sw) return;
  const dx = e.touches[0].clientX - sw.x, dy = e.touches[0].clientY - sw.y;
  if (!sw.lock) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; sw.lock = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y'; if (sw.lock === 'x') { swDelBtn(sw.row); sw.row.classList.add('sw-drag'); if (document.activeElement && sw.row.contains(document.activeElement)) document.activeElement.blur(); } }
  if (sw.lock !== 'x') return;
  e.preventDefault();
  let x = sw.base + dx; if (x > 0) x = 0; if (x < -SW_W) x = -SW_W - (-SW_W - x) * 0.25;
  sw.dx = x; sw.row.style.transform = `translateX(${x.toFixed(1)}px)`;
}, { passive: false });
document.addEventListener('touchend', () => {
  if (!sw) return;
  const s = sw; sw = null; s.row.classList.remove('sw-drag');
  if (s.lock !== 'x') return;
  if (s.dx < -SW_W / 2) { if (swOpen && swOpen !== s.row) swClose(); s.row.style.transform = `translateX(${-SW_W}px)`; s.row.classList.add('sw-on'); swOpen = s.row; }
  else swClose(s.row);
  /* a swipe is not a tap: keep the row from opening */
  s.row.dataset.swiped = '1'; setTimeout(() => { delete s.row.dataset.swiped; }, 350);
}, { passive: true });
document.addEventListener('click', e => {
  const row = e.target.closest('[data-sdel]');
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

async function testConn() {
  const s = $('#set-status'), f = $('form[data-form=cfg]');
  const owner = f.elements.owner.value.trim(), repo = f.elements.repo.value.trim(), token = f.elements.token.value.trim();
  if (!token) { s.textContent = 'Paste a token first.'; return; }
  s.textContent = 'Checking…';
  try {
    const r = await gh(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, {}, token);
    if (!r.ok) { s.textContent = httpMsg(r); return; }
    const j = await r.json();
    s.textContent = j.permissions && !j.permissions.push ? 'Token can read but not write. Give it Contents: Read and write.' : 'Connected. Save to start syncing.';
  } catch { s.textContent = 'Could not reach GitHub.'; }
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

/* drag and drop: board columns and task reordering */
let dragId = null, dragKind = null;
document.addEventListener('pointerdown', e => { const g = e.target.closest('.grip'); if (g) g.closest('.task').draggable = true; });
document.addEventListener('dragstart', e => {
  const card = e.target.closest?.('.bcard'), step = e.target.closest?.('.task');
  if (card) { dragId = card.dataset.id; dragKind = 'card'; card.classList.add('dragging'); }
  else if (step && step.draggable) { dragId = step.dataset.id; dragKind = 'step'; step.classList.add('dragging'); }
  else return;
  e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', dragId); } catch {}
});
document.addEventListener('dragend', () => { $$('.dragging,.over,.drop-before').forEach(x => x.classList.remove('dragging', 'over', 'drop-before')); $$('.task[draggable=true]').forEach(x => x.draggable = false); dragId = null; dragKind = null; });
function afterEl(container, y, sel) { return [...container.querySelectorAll(sel + ':not(.dragging)')].find(el => { const r = el.getBoundingClientRect(); return y < r.top + r.height / 2; }) || null; }
const dropZone = e => dragKind === 'card' ? e.target.closest('.col-b') : e.target.closest('.tasks[data-steps]');
document.addEventListener('dragover', e => {
  if (!dragId) return;
  const zone = dropZone(e); if (!zone) return;
  e.preventDefault();
  $$('.over,.drop-before').forEach(x => x.classList.remove('over', 'drop-before'));
  zone.classList.add('over');
  const b = afterEl(zone, e.clientY, dragKind === 'card' ? '.bcard' : '.task'); if (b) b.classList.add('drop-before');
});
document.addEventListener('drop', e => {
  if (!dragId) return;
  const zone = dropZone(e); if (!zone) return;
  e.preventDefault();
  const sel = dragKind === 'card' ? '.bcard' : '.task', before = afterEl(zone, e.clientY, sel);
  const ids = [...zone.querySelectorAll(sel)].map(x => x.dataset.id).filter(x => x !== dragId);
  ids.splice(before ? ids.indexOf(before.dataset.id) : ids.length, 0, dragId);
  const c = dragKind === 'card' ? 'projects' : 'steps';
  ids.forEach((id, k) => { const x = D[c][id]; if (x && x.order !== k * 10) { x.order = k * 10; x.updatedAt = now(); } });
  if (dragKind === 'card') { const p = D.projects[dragId]; if (p.status !== zone.dataset.col) { p.status = zone.dataset.col; p.updatedAt = now(); toast(`Moved to ${ST[p.status]}`); } }
  else touchProject(D.steps[dragId].project);
  changed({ view: true });
});

/* keyboard */
let gPending = 0;
document.addEventListener('keydown', e => {
  const t = e.target && e.target.matches ? e.target : document.body;
  if (e.key === 'Escape' && ghost) { e.preventDefault(); closeGhost(); return; }
  if (e.key === 'Escape') { if (sheet) { e.preventDefault(); closeSheet(); return; } if (t.matches('input,textarea,select')) { t.blur(); return; } }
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
  if (route().v === 'calendar' && 'mwd'.includes(e.key) && e.key) { ui.calView = { m: 'month', w: 'week', d: 'day' }[e.key]; saveUi(); renderView(); }
  if (e.key === 'n') { e.preventDefault(); createAndOpen({}); }
});
$('#sheet-wrap .dim').addEventListener('click', closeSheet);
window.addEventListener('hashchange', () => { if (rec && rec.mr) recStop(); if (sheet) { sheet = null; $('#sheet-wrap').hidden = true; document.body.classList.remove('sheet-on'); } render(true); $('#main').scrollTop = 0; });

/* expose a tiny API for debugging from the console */
window.dashboard = { get data() { return toFile(D); }, sync, busy: () => !!sheet || !!(document.activeElement && document.activeElement.matches('input:not([type=checkbox]),textarea,select')) };

setTheme();
render(true);
setSync(cfg.token ? 'ok' : 'local');
if (cfg.token) sync();
setInterval(() => { if (sync$.state === 'ok') setSync('ok'); const v = route().v; if ((v === 'home' || v === 'calendar') && document.visibilityState === 'visible') renderIfIdle(); }, 30000);
setInterval(() => { if (document.visibilityState === 'visible') gRefresh(); }, 5 * 60e3);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { gRefresh(); renderIfIdle(); } });
if (cfg.gClient) loadGis().catch(() => {});
gRefresh();
window.__dashOK = true;
})();
