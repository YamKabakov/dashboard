/* Dashboard: offline-first personal projects app. Data syncs to a JSON file in a private GitHub repo. */
'use strict';
(() => {
const COLLS = ['projects', 'steps', 'ideas', 'log'];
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
const emptyData = () => ({ version: 2, projects: {}, steps: {}, ideas: {}, log: {} });
function fromFile(o) {
  const d = emptyData();
  if (!o || typeof o !== 'object') return d;
  for (const c of COLLS) for (const it of (Array.isArray(o[c]) ? o[c] : Object.values(o[c] || {}))) if (it && it.id) d[c][it.id] = it;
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
  return out;
}

let D = fromFile(store.get('ws-data', null));
const cfg = Object.assign({ owner: 'YamKabakov', repo: 'dashboard-data', path: 'data.json', token: '', actToken: '', theme: 'system' }, store.get('ws-cfg', {}));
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

/* ---------- icons ---------- */
const IC = {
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
const VIEWS = [['home', 'Home'], ['projects', 'Projects'], ['calendar', 'Calendar'], ['ideas', 'Ideas']];
const ALIAS = { upcoming: 'calendar', board: 'projects' };

/* ---------- routing ---------- */
const route = () => {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith('p/')) return { v: 'project', id: h.slice(2) };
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

const openSteps = () => live('steps').filter(s => !s.done && get('projects', s.project));
function renderSide() {
  const r = route(), q = $('#q').value.trim().toLowerCase();
  const late = openSteps().filter(s => s.due && s.due < today()).length;
  $('#nav').innerHTML = VIEWS.map(([k, l]) => `<a class="navi${r.v === k ? ' on' : ''}" href="#${k}">${l}${k === 'calendar' && late ? `<span class="n late">${late} late</span>` : ''}</a>`).join('');
  $('.side-foot a[data-v=settings]').classList.toggle('on', r.v === 'settings');
  let ps = live('projects');
  if (q) ps = ps.filter(p => [p.name, p.area].join(' ').toLowerCase().includes(q));
  $('#folders').innerHTML = STATUSES.map(([k, l]) => {
    const list = ps.filter(p => p.status === k).sort(byOrder);
    if (!list.length && (q || k === 'done')) return '';
    const col = !q && ui.collapsed[k];
    return `<div class="grp"><button class="grp-h" data-act="toggle-grp" data-k="${k}" aria-expanded="${!col}">${l}<span>${list.length}</span></button>${col ? '' : list.map(p => `<a class="folder${r.v === 'project' && r.id === p.id ? ' on' : ''}" href="#p/${p.id}"><span class="name">${esc(p.name || 'Untitled')}</span>${ring(p.id, true)}</a>`).join('')}</div>`;
  }).join('') || '<div class="sync">No matches</div>';
  const on = k => r.v === k || (k === 'projects' && r.v === 'project');
  $('#tabs').innerHTML = `<a href="#home" class="${on('home') ? 'on' : ''}" aria-label="Home">${icon('home')}</a><a href="#projects" class="${on('projects') ? 'on' : ''}" aria-label="Projects">${icon('projects')}</a><button type="button" class="add" data-act="quick-add" aria-label="Add">${icon('plus')}</button><a href="#calendar" class="${on('calendar') ? 'on' : ''}" aria-label="Calendar">${icon('calendar')}${late ? '<i class="dot"></i>' : ''}</a><a href="#ideas" class="${on('ideas') ? 'on' : ''}" aria-label="Ideas">${icon('ideas')}</a>`;
}

function renderView() {
  pendingRender = false;
  const r = route();
  if (r.raw === 'board' && ui.pview !== 'board') { ui.pview = 'board'; saveUi(); }
  const fn = { home: vHome, projects: vProjects, calendar: vCalendar, ideas: vIdeas, settings: vSettings, project: vProject }[r.v];
  const title = r.v === 'project' ? (get('projects', r.id)?.name || 'Project') : (VIEWS.find(x => x[0] === r.v)?.[1] || 'Settings');
  $('#top-title').textContent = title;
  document.title = title + ' · Dashboard';
  view.innerHTML = fn(r);
  $$('textarea.ta', view).forEach(grow);
}

/* ---------- small pieces ---------- */
const opts = (list, sel, empty) => (empty !== undefined ? `<option value="">${esc(empty)}</option>` : '') + list.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(l)}</option>`; }).join('');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const dueLabel = s => { const n = dayDiff(s); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : fmtDay(s); };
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
  const p = get('projects', s.project), sub = [];
  if (showProject && p) sub.push(esc(p.name));
  if (s.notes) sub.push('Notes');
  if (safeUrl(s.link)) sub.push('Link');
  return `<li class="task${s.done ? ' done' : ''}" data-id="${s.id}">${showProject ? '' : '<span class="grip" aria-hidden="true">⋮⋮</span>'}<input type="checkbox" class="ck" data-act="step-done" data-id="${s.id}"${s.done ? ' checked' : ''} aria-label="Done"><button type="button" class="tt" data-act="open-task" data-id="${s.id}"><span>${esc(s.text || 'Untitled task')}</span>${sub.length ? `<small>${sub.join(' · ')}</small>` : ''}</button>${s.due ? `<span class="due${isLate(s) ? ' late' : ''}">${esc(dueLabel(s.due))}</span>` : ''}</li>`;
}
const linkIcon = u => /github\.com/.test(u) ? 'gh' : /drive\.google\.com|dropbox\.com|onedrive|sharepoint/.test(u) ? 'folder' : 'link';
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
function syncLine() { return `<span class="sync ${sync$.state}" data-act="go-settings">${esc({ local: 'Saved on this device', syncing: 'Syncing…', ok: 'Synced ' + ago(sync$.at), error: 'Sync problem', offline: 'Offline, saved here' }[sync$.state])}</span>`; }

/* ---------- views ---------- */
function vHome() {
  const ps = live('projects'), t = today();
  const now = ps.filter(p => p.status === 'doing' || (p.pinned && p.status !== 'done')).sort(byOrder);
  const due = openSteps().filter(s => s.due && dayDiff(s.due) <= 14).sort((a, b) => a.due.localeCompare(b.due));
  const dueShown = due.filter((s, i) => isLate(s) || i < 6), dueMore = due.length - dueShown.length;
  const hr = new Date().getHours(), hi = hr < 5 ? 'Late night' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  return `<div class="head"><div><h1>${hi}</h1><p>${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p></div><button class="ibtn" data-act="go-settings" aria-label="Settings">${icon('settings')}</button></div>
  ${!ps.length ? `<p class="note">Connect your data repo in <a href="#settings">Settings</a> to load your projects, or add one with the + button.</p>` : ''}
  <section class="sec"><div class="sec-h"><h2>Due soon</h2>${due.some(isLate) ? `<span class="late small">${due.filter(isLate).length} late</span>` : ''}</div>
    ${due.length ? `<ul class="tasks">${dueShown.map(s => taskRow(s, true)).join('')}</ul>${dueMore ? `<a class="txt" href="#calendar">${dueMore} more in Calendar</a>` : ''}` : `<p class="empty">Nothing due in the next two weeks.</p>`}</section>
  <section class="sec"><div class="sec-h"><h2>Now</h2><a class="small muted" href="#projects">All projects</a></div>
    ${now.length ? `<div class="plist">${now.map(prow).join('')}</div>` : '<p class="empty">Nothing in Now. Move a project there from its ••• menu.</p>'}</section>
  <section class="sec"><form class="line-add" data-form="idea"><span aria-hidden="true">+</span><input type="text" name="t" placeholder="Jot down an idea" autocomplete="off"></form></section>
  <div class="foot-sync">${syncLine()}</div>`;
}

function vProjects() {
  const q = (ui.pq || '').toLowerCase(), board = ui.pview === 'board';
  let ps = live('projects');
  if (q) ps = ps.filter(p => [p.name, p.area, ...projSteps(p.id).map(s => s.text)].join(' ').toLowerCase().includes(q));
  const head = `<div class="head"><h1>Projects</h1><div class="hright"><button class="txt${board ? '' : ' on'}" data-act="pview" data-v="list">List</button><span class="muted">·</span><button class="txt${board ? ' on' : ''}" data-act="pview" data-v="board">Board</button><button class="ibtn" data-act="psearch" aria-label="Search">${icon('search')}</button></div></div>
  ${ui.psearch || q ? `<input type="search" class="search" placeholder="Search projects and tasks" value="${esc(ui.pq || '')}" data-pq autocomplete="off">` : ''}`;
  if (board) return head + `<div class="board">${STATUSES.map(([k, l]) => { const list = ps.filter(p => p.status === k).sort(byOrder); return `<div class="col"><div class="col-h"><h2>${l}</h2><span class="muted small">${list.length}</span></div><div class="col-b" data-col="${k}">${list.map(boardCard).join('')}</div></div>`; }).join('')}</div>`;
  return head + STATUSES.map(([k, l]) => {
    const list = ps.filter(p => p.status === k).sort(byOrder); if (!list.length) return '';
    const fold = k === 'done' && !q && !ui.showDoneProjects;
    return `<section class="grp-sec"><button class="sect" data-act="${k === 'done' ? 'toggle-done-projects' : ''}"><b>${l}</b>${list.length}${k === 'done' ? `<span class="muted small">${fold ? 'Show' : 'Hide'}</span>` : ''}</button>${fold ? '' : `<div class="plist">${list.map(prow).join('')}</div>`}</section>`;
  }).join('') + (ps.length ? '' : `<p class="empty">${q ? 'No matches.' : 'No projects yet. Use the + button to add one.'}</p>`);
}
function boardCard(p) {
  const l = projLine(p);
  return `<div class="bcard" draggable="true" data-id="${p.id}"><a class="pn" href="#p/${p.id}"><span class="nm">${esc(p.name || 'Untitled')}</span>${ring(p.id)}</a><div class="ps${l.late ? ' late' : ''}${l.muted ? ' muted' : ''}">${esc(l.t)}</div><select class="move" data-act-change="move" data-id="${p.id}" aria-label="Move to">${opts(STATUSES, p.status)}</select></div>`;
}

function vCalendar() {
  const t = today(), month = ui.calMonth || t.slice(0, 7), sel = ui.calDay || t;
  const [y, m] = month.split('-').map(Number), first = new Date(y, m - 1, 1), days = new Date(y, m, 0).getDate();
  const open = openSteps().filter(s => s.due), byDay = {};
  for (const s of open) (byDay[s.due] ||= []).push(s);
  const late = open.filter(s => s.due < t).sort((a, b) => a.due.localeCompare(b.due));
  let cells = '';
  for (let i = 0; i < first.getDay(); i++) cells += '<div class="cd blank"></div>';
  for (let d = 1; d <= days; d++) {
    const k = `${y}-${pad(m)}-${pad(d)}`, list = byDay[k] || [];
    cells += `<button class="cd${k === t ? ' today' : ''}${k === sel ? ' sel' : ''}" data-act="cal-day" data-d="${k}" aria-label="${esc(fmtDay(k))}, ${plural(list.length, 'task')}"><span class="dn">${d}</span>${list.length ? `<span class="dots">${list.slice(0, 3).map(s => `<i${s.due < t ? ' class="late"' : ''}></i>`).join('')}</span><span class="tl">${list.slice(0, 2).map(s => `<em${s.due < t ? ' class="late"' : ''}>${esc(s.text)}</em>`).join('')}${list.length > 2 ? `<em class="muted">+${list.length - 2} more</em>` : ''}</span>` : ''}</button>`;
  }
  const selList = (byDay[sel] || []), noDate = openSteps().filter(s => !s.due).length;
  return `<div class="head"><h1>${first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h1><div class="hright"><button class="ibtn" data-act="cal-prev" aria-label="Previous month">${icon('back')}</button>${month !== t.slice(0, 7) || sel !== t ? '<button class="txt" data-act="cal-today">Today</button>' : ''}<button class="ibtn flip" data-act="cal-next" aria-label="Next month">${icon('back')}</button></div></div>
  <div class="cal"><div class="wd">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(x => `<span>${x}</span>`).join('')}</div><div class="grid">${cells}</div></div>
  <section class="sec"><div class="sec-h"><h2>${esc(parseDay(sel).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }))}</h2></div>
    ${selList.length ? `<ul class="tasks">${selList.map(s => taskRow(s, true)).join('')}</ul>` : '<p class="empty">Nothing due.</p>'}</section>
  ${late.length ? `<section class="sec"><div class="sec-h"><h2 class="late">Late</h2></div><ul class="tasks">${late.map(s => taskRow(s, true)).join('')}</ul></section>` : ''}
  ${noDate ? `<p class="small muted">${plural(noDate, 'open task')} without a date. Tap a task to give it one.</p>` : ''}`;
}

function vIdeas() {
  const ideas = live('ideas').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return `<div class="head"><h1>Ideas</h1></div>
  <form class="line-add" data-form="idea"><span aria-hidden="true">+</span><input type="text" name="t" placeholder="New idea" autocomplete="off"></form>
  <ul class="ideas">${ideas.map(i => `<li><input type="text" class="bare" value="${esc(i.text)}" data-bind="ideas|${i.id}|text" aria-label="Idea"><span class="acts"><button class="txt" data-act="idea-to-project" data-id="${i.id}">Make project</button><button class="ibtn sm" data-act="del-idea" data-id="${i.id}" aria-label="Delete idea">✕</button></span></li>`).join('') || '<li class="empty">No ideas yet.</li>'}</ul>`;
}

function vProject({ id }) {
  const p = get('projects', id);
  if (!p) return `<div class="empty">This project doesn't exist or was deleted. <a href="#projects">Back to projects</a></div>`;
  const steps = projSteps(id), open = steps.filter(s => !s.done), done = steps.filter(s => s.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  const rn = repoName(p.repo);
  const links = [...(rn ? [{ t: rn.split('/')[1], u: 'https://github.com/' + rn }] : []), ...(p.links || [])].map(l => { const u = safeUrl(l.u); return u ? `<a class="lk" href="${esc(u)}" target="_blank" rel="noopener">${icon(linkIcon(u), 'li')}${esc(l.t || hostOf(u))}</a>` : ''; }).join('');
  return `<div class="pbar"><a class="backlink" href="#projects">${icon('back')}Projects</a><button class="ibtn" data-act="p-more" data-id="${id}" aria-label="Project details">${icon('more')}</button></div>
  <input id="p-name" class="ptitle" type="text" value="${esc(p.name)}" placeholder="Untitled" data-bind="projects|${id}|name" aria-label="Project name" autocomplete="off">
  <div class="links">${links}<button class="lk add" data-act="add-link" data-id="${id}">+ link</button></div>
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
function openSheet(kind, id) { sheet = { kind, id }; renderSheet(); $('#sheet-wrap').hidden = false; document.body.classList.add('sheet-on'); setTimeout(() => { const f = $('#sheet [data-autofocus]'); if (f) f.focus(); }, 30); }
function closeSheet() { if (!sheet) return; sheet = null; $('#sheet-wrap').hidden = true; document.body.classList.remove('sheet-on'); renderView(); renderSide(); }
function renderSheet() {
  if (!sheet) return;
  const el = $('#sheet'), { kind, id } = sheet;
  if (kind === 'task') {
    const s = get('steps', id); if (!s) return closeSheet();
    const p = get('projects', s.project), u = safeUrl(s.link);
    el.innerHTML = `<div class="grab"></div>${p ? `<a class="small muted" href="#p/${p.id}" data-act="close-sheet">${esc(p.name)}</a>` : ''}
    <textarea class="sh-title ta" rows="1" data-bind="steps|${id}|text" aria-label="Task">${esc(s.text)}</textarea>
    <label class="fld"><span>Due</span><input type="date" value="${esc(s.due)}" data-bind="steps|${id}|due"></label>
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
  } else if (kind === 'link') {
    el.innerHTML = `<div class="grab"></div><h3>Add a link</h3><form class="sh-form" data-form="link" data-id="${id}">
    <label class="fld"><span>Link</span><input type="url" name="u" placeholder="https://…" autocomplete="off" data-autofocus required></label>
    <label class="fld"><span>Name</span><input type="text" name="t" placeholder="Optional, like Drive folder" autocomplete="off"></label>
    <div class="sh-acts"><button type="button" class="txt" data-act="close-sheet">Cancel</button><button class="txt strong">Add link</button></div></form>`;
  } else if (kind === 'add') {
    const k = ui.addKind || 'task', r = route();
    const ps = live('projects').filter(p => p.status !== 'done').sort((a, b) => STATUSES.findIndex(x => x[0] === a.status) - STATUSES.findIndex(x => x[0] === b.status) || byOrder(a, b));
    const cur = r.v === 'project' && get('projects', r.id) ? r.id : ui.lastProject && get('projects', ui.lastProject) ? ui.lastProject : ps[0]?.id;
    el.innerHTML = `<div class="grab"></div><div class="kinds">${[['task', 'Task'], ['project', 'Project'], ['idea', 'Idea']].map(([v, l]) => `<button class="txt${k === v ? ' on' : ''}" data-act="add-kind" data-v="${v}">${l}</button>`).join('')}</div>
    ${k === 'task' ? (ps.length ? `<form class="sh-form" data-form="qa-task"><input type="text" name="t" class="big" placeholder="What needs doing?" autocomplete="off" data-autofocus required>
      <label class="fld"><span>Project</span><select name="p">${opts(ps.map(p => [p.id, p.name || 'Untitled']), cur)}</select></label>
      <label class="fld"><span>Due</span><input type="date" name="d"></label>
      <div class="sh-acts"><span></span><button class="txt strong">Add task</button></div></form>` : '<p class="muted">Add a project first.</p>')
    : k === 'project' ? `<form class="sh-form" data-form="qa-project"><input type="text" name="t" class="big" placeholder="Project name" autocomplete="off" data-autofocus required>
      <label class="fld"><span>Group</span><select name="s">${opts(STATUSES.slice(0, 3), 'next')}</select></label>
      <div class="sh-acts"><span></span><button class="txt strong">Create</button></div></form>`
    : `<form class="sh-form" data-form="qa-idea"><input type="text" name="t" class="big" placeholder="The idea" autocomplete="off" data-autofocus required><div class="sh-acts"><span></span><button class="txt strong">Save idea</button></div></form>`}`;
  }
  $$('textarea.ta', el).forEach(grow);
}

function vSettings() {
  const tokUrl = 'https://github.com/settings/personal-access-tokens/new';
  return `<div class="pbar"><a class="backlink" href="#home">${icon('back')}Home</a></div><div class="head"><h1>Settings</h1></div>
  <div class="settings">
  <section class="sec"><div class="sec-h"><h2>Sync</h2><span class="small muted" id="set-status"></span></div>
    <form class="form" data-form="cfg">
      <div class="two"><label>Owner<input type="text" name="owner" value="${esc(cfg.owner)}" autocomplete="off"></label><label>Data repo<input type="text" name="repo" value="${esc(cfg.repo)}" autocomplete="off"></label></div>
      <label>Sync token<input type="password" name="token" value="${esc(cfg.token)}" placeholder="github_pat_…" autocomplete="off"></label>
      <label>Activity token (optional, read-only, lets repo activity show private repos)<input type="password" name="actToken" value="${esc(cfg.actToken)}" placeholder="github_pat_…" autocomplete="off"></label>
      <div class="row"><button class="txt strong">Save and sync</button><button type="button" class="txt" data-act="test">Test connection</button>${cfg.token ? '<button type="button" class="txt danger" data-act="forget-token">Remove tokens from this device</button>' : ''}</div>
    </form>
    <div class="note"><b>Make the sync token</b><ol><li>Open <a href="${tokUrl}" target="_blank" rel="noopener">GitHub fine-grained tokens</a>.</li><li>Repository access: Only select repositories, then pick <b>${esc(cfg.repo)}</b>.</li><li>Permissions: Contents, Read and write. Nothing else.</li><li>Generate, copy, paste above. Do this once per device.</li></ol>
    <p>For the optional activity token: All repositories, read-only Issues, Pull requests and Metadata.</p></div></section>
  <section class="sec"><div class="sec-h"><h2>Look</h2></div><div class="row">${[['system', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(([k, l]) => `<button class="txt${cfg.theme === k ? ' on' : ''}" data-act="theme" data-t="${k}">${l}</button>`).join('')}</div></section>
  <section class="sec"><div class="sec-h"><h2>Backup</h2></div><div class="row"><button class="txt" data-act="export">Export JSON</button><label class="txt">Import JSON<input type="file" accept="application/json,.json" data-act-change="import" hidden></label></div></section>
  <section class="sec"><div class="sec-h"><h2>Install</h2></div><p class="note"><b>iPhone:</b> open this page in Safari, tap Share, then Add to Home Screen.<br><b>Android:</b> Chrome menu, then Install app.<br><b>Computer:</b> in Chrome or Edge, click the install icon at the right end of the address bar. It works offline once opened.</p></section>
  <section class="sec"><div class="sec-h"><h2>Shortcuts</h2></div><p class="small muted"><b>/</b> search &nbsp; <b>a</b> add &nbsp; <b>n</b> new project &nbsp; <b>g h</b> home &nbsp; <b>g p</b> projects &nbsp; <b>g c</b> calendar &nbsp; <b>g i</b> ideas &nbsp; <b>Esc</b> close</p></section>
  <p class="small muted">${syncLine()}</p>
  </div>`;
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
function setTheme() { if (cfg.theme === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = cfg.theme; }

document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a || a.tagName === 'SELECT' || a.tagName === 'INPUT' && a.type !== 'checkbox') return;
  const id = a.dataset.id, act = a.dataset.act;
  switch (act) {
    case 'new-project': createAndOpen(a.dataset.status ? { status: a.dataset.status } : {}); break;
    case 'go-settings': go('#settings'); break;
    case 'toggle-grp': ui.collapsed[a.dataset.k] = !ui.collapsed[a.dataset.k]; saveUi(); renderSide(); break;
    case 'step-done': { setDone(id, a.checked); const li = a.closest('.task'); if (li) li.classList.toggle('done', a.checked); setTimeout(() => { renderView(); renderSide(); }, a.checked ? 300 : 0); break; }
    case 'step-toggle': { const s = D.steps[id]; setDone(id, !s.done); toast(s.done ? 'Done' : 'Back on the list'); closeSheet(); break; }
    case 'open-task': openSheet('task', id); break;
    case 'del-step': { const s = D.steps[id]; patch('steps', id, { deleted: true }); touchProject(s.project); closeSheet(); toast('Task deleted', () => patch('steps', id, { deleted: false }, { view: true })); break; }
    case 'del-idea': patch('ideas', id, { deleted: true }, { view: true }); toast('Idea deleted', () => patch('ideas', id, { deleted: false }, { view: true })); break;
    case 'idea-to-project': { const i = D.ideas[id]; patch('ideas', id, { deleted: true }); createAndOpen({ name: i.text, status: 'someday' }); break; }
    case 'pin': { const p = D.projects[id]; patch('projects', id, { pinned: !p.pinned }); renderSheet(); break; }
    case 'del-link': { const p = D.projects[id]; const links = (p.links || []).slice(); links.splice(+a.dataset.i, 1); patch('projects', id, { links }); renderSheet(); break; }
    case 'del-project': deleteProject(id); break;
    case 'dup': { const p = D.projects[id]; const c = newProject({ ...p, id: uid(), name: (p.name || 'Untitled') + ' copy', pinned: false, createdAt: now(), links: [...(p.links || [])], tags: [...(p.tags || [])] }); for (const s of projSteps(id)) put('steps', { ...s, id: uid(), project: c.id, done: false, doneAt: 0, createdAt: now() }); closeSheet(); go('#p/' + c.id); break; }
    case 'p-more': openSheet('project', id); break;
    case 'add-link': openSheet('link', id); break;
    case 'quick-add': openSheet('add'); break;
    case 'add-kind': ui.addKind = a.dataset.v; saveUi(); renderSheet(); setTimeout(() => $('#sheet [data-autofocus]')?.focus(), 0); break;
    case 'close-sheet': closeSheet(); break;
    case 'toggle-done': ui.showDone[id] = !ui.showDone[id]; saveUi(); renderView(); break;
    case 'toggle-done-projects': ui.showDoneProjects = !ui.showDoneProjects; saveUi(); renderView(); break;
    case 'pview': ui.pview = a.dataset.v; saveUi(); if (route().raw === 'board') history.replaceState(null, '', '#projects'); renderView(); break;
    case 'psearch': ui.psearch = !ui.psearch; if (!ui.psearch) ui.pq = ''; saveUi(); renderView(); if (ui.psearch) $('[data-pq]')?.focus(); break;
    case 'cal-prev': case 'cal-next': { const [y, m] = (ui.calMonth || today().slice(0, 7)).split('-').map(Number); const d = new Date(y, m - 1 + (act === 'cal-next' ? 1 : -1), 1); ui.calMonth = ymd(d).slice(0, 7); saveUi(); renderView(); break; }
    case 'cal-today': ui.calMonth = ''; ui.calDay = ''; saveUi(); renderView(); break;
    case 'cal-day': ui.calDay = a.dataset.d; saveUi(); renderView(); break;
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
  if (t.matches('textarea.ta')) grow(t);
  if (t.matches('[data-pq]')) { ui.pq = t.value; saveUi(); const pos = t.selectionStart; renderView(); const n = $('[data-pq]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } return; }
  if (t.id === 'q') { renderSide(); return; }
  if (t.dataset.bind && t.type !== 'date' && t.tagName !== 'SELECT') bindWrite(t);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.bind && (t.type === 'date' || t.tagName === 'SELECT' || t.matches('[list]'))) { bindWrite(t); if (!sheet) renderView(); return; }
  const act = t.dataset.actChange;
  if (act === 'move') { const p = D.projects[t.dataset.id]; const col = live('projects').filter(x => x.status === t.value); patch('projects', p.id, { status: t.value, order: Math.max(0, ...col.map(x => x.order || 0)) + 10 }, { view: true }); toast(`Moved to ${ST[t.value]}`); }
  if (act === 'import') importFile(t.files[0]);
});
function bindWrite(t) {
  const [c, id, f] = t.dataset.bind.split('|'), x = D[c][id]; if (!x) return;
  let v = t.value;
  if (f === 'repo' || f === 'link') v = v.trim();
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
  if (kind === 'qa-task' && v('t') && v('p')) { addStep(v('p'), v('t'), v('d')); touchProject(v('p')); ui.lastProject = v('p'); saveUi(); changed(); closeSheet(); toast(`Task added to ${get('projects', v('p'))?.name || 'project'}`); }
  if (kind === 'qa-project' && v('t')) { const st = v('s') || 'next'; closeSheet(); createAndOpen({ name: v('t'), status: st }); }
  if (kind === 'qa-idea' && v('t')) { put('ideas', { id: uid(), text: v('t'), createdAt: now() }); changed(); closeSheet(); toast('Idea saved'); }
  if (kind === 'cfg') { for (const k of ['owner', 'repo', 'token', 'actToken']) cfg[k] = v(k); saveCfg(); repoCache = {}; store.set('ws-repo', {}); sync(); toast('Saved'); }
});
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
  const t = e.target;
  if (e.key === 'Escape') { if (sheet) { e.preventDefault(); closeSheet(); return; } if (t.matches('input,textarea,select')) { t.blur(); return; } }
  if (t.matches('input,textarea,select') || e.metaKey || e.ctrlKey || e.altKey) {
    if (t.id === 'q' && e.key === 'Enter') { const a = $('#folders a.folder'); if (a) { go(a.getAttribute('href')); t.value = ''; t.blur(); renderSide(); } }
    return;
  }
  if (sheet) return;
  if (gPending && now() - gPending < 1200) { const m = { h: 'home', p: 'projects', c: 'calendar', u: 'calendar', i: 'ideas', s: 'settings' }[e.key]; gPending = 0; if (m) { e.preventDefault(); go('#' + m); } return; }
  if (e.key === 'g') { gPending = now(); return; }
  if (e.key === '/') { e.preventDefault(); if (getComputedStyle($('#side')).display === 'none') { ui.psearch = true; saveUi(); go('#projects'); setTimeout(() => $('[data-pq]')?.focus(), 30); } else $('#q').focus(); }
  if (e.key === 'a') { e.preventDefault(); openSheet('add'); }
  if (e.key === 'n') { e.preventDefault(); createAndOpen({}); }
});
$('#sheet-wrap .dim').addEventListener('click', closeSheet);
window.addEventListener('hashchange', () => { if (sheet) { sheet = null; $('#sheet-wrap').hidden = true; document.body.classList.remove('sheet-on'); } render(true); $('#main').scrollTop = 0; });

/* expose a tiny API for debugging from the console */
window.dashboard = { get data() { return toFile(D); }, sync };

setTheme();
render(true);
setSync(cfg.token ? 'ok' : 'local');
if (cfg.token) sync();
setInterval(() => { if (sync$.state === 'ok') setSync('ok'); }, 30000);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
