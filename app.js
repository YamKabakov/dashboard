/* Dashboard: offline-first personal projects app. Data syncs to a JSON file in a private GitHub repo. */
'use strict';
(() => {
const COLLS = ['projects', 'steps', 'ideas', 'log'];
const STATUSES = [['doing', 'Doing'], ['next', 'Up next'], ['someday', 'Someday'], ['done', 'Done']];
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
  return put('steps', { id: uid(), project: pid, text, done: false, due, order: Math.max(0, ...s.map(x => x.order || 0)) + 10, createdAt: now(), doneAt: 0 });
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
  projects: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  board: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>',
  upcoming: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  ideas: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'
};
const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
const VIEWS = [['home', 'Home'], ['projects', 'Projects'], ['board', 'Board'], ['upcoming', 'Upcoming'], ['ideas', 'Ideas']];

/* ---------- routing ---------- */
const route = () => { const h = decodeURIComponent(location.hash.slice(1)); if (h.startsWith('p/')) return { v: 'project', id: h.slice(2) }; return { v: VIEWS.some(x => x[0] === h) || h === 'settings' ? h : 'home' }; };
const view = $('#view');
let pendingRender = false;
function render(force) {
  renderSide();
  const a = document.activeElement;
  if (!force && a && view.contains(a) && a.matches('input:not([type=checkbox]),textarea,select')) { pendingRender = true; return; }
  renderView();
}
view.addEventListener('focusout', e => { if (pendingRender && !view.contains(e.relatedTarget)) { pendingRender = false; setTimeout(renderView, 0); } });

function counts() {
  const t = today(), open = live('steps').filter(s => !s.done && get('projects', s.project));
  return {
    projects: live('projects').filter(p => p.status !== 'done').length,
    upcoming: open.filter(s => s.due && dayDiff(s.due) <= 7).length,
    overdue: open.filter(s => s.due && s.due < t).length,
    ideas: live('ideas').length
  };
}
function renderSide() {
  const r = route(), c = counts(), q = $('#q').value.trim().toLowerCase();
  $('#nav').innerHTML = VIEWS.map(([k, l]) => `<a class="navi${r.v === k ? ' on' : ''}" href="#${k}">${icon(k)}${l}${c[k] ? `<span class="n${k === 'upcoming' && c.overdue ? ' late' : ''}">${c[k]}</span>` : ''}</a>`).join('');
  $('.side-foot a[data-v=settings]').classList.toggle('on', r.v === 'settings');
  let ps = live('projects');
  if (q) ps = ps.filter(p => [p.name, p.area, ...(p.tags || [])].join(' ').toLowerCase().includes(q));
  const groups = [];
  const pinned = ps.filter(p => p.pinned && p.status !== 'done').sort(byOrder);
  if (pinned.length && !q) groups.push(['pinned', 'Pinned', pinned]);
  for (const [k, l] of STATUSES) groups.push([k, l, ps.filter(p => p.status === k && (q || !p.pinned || k === 'done')).sort(byOrder)]);
  $('#folders').innerHTML = groups.filter(g => g[2].length || (g[0] !== 'pinned' && !q)).map(([k, l, list]) => {
    const col = !q && ui.collapsed[k];
    return `<div class="grp"><button class="grp-h" data-act="toggle-grp" data-k="${k}" aria-expanded="${!col}">${l} <span class="chev">▾</span></button>${col ? '' : list.map(p => `<a class="folder${r.v === 'project' && r.id === p.id ? ' on' : ''}" href="#p/${p.id}">${av(p)}<span class="name">${esc(p.name || 'Untitled')}</span>${p.mark ? '<span class="n" title="' + esc(p.mark) + '">•</span>' : ''}</a>`).join('') || '<div class="sync">Nothing here</div>'}</div>`;
  }).join('') || '<div class="sync">No matches</div>';
  $('#tabs').innerHTML = VIEWS.map(([k, l]) => `<a href="#${k}" class="${r.v === k || (k === 'projects' && r.v === 'project') ? 'on' : ''}">${icon(k)}${l}</a>`).join('');
}

function renderView() {
  pendingRender = false;
  const r = route();
  const fn = { home: vHome, projects: vProjects, board: vBoard, upcoming: vUpcoming, ideas: vIdeas, settings: vSettings, project: vProject }[r.v];
  const title = r.v === 'project' ? (get('projects', r.id)?.name || 'Project') : (VIEWS.find(x => x[0] === r.v)?.[1] || 'Settings');
  $('#top-title').textContent = title;
  document.title = title + ' · Dashboard';
  view.innerHTML = fn(r);
  $$('textarea.ta', view).forEach(grow);
  if (r.v === 'project') { const p = get('projects', r.id); if (p && repoName(p.repo)) loadRepo(repoName(p.repo)); }
}

/* ---------- small pieces ---------- */
const pill = (cls, t) => `<span class="pill ${cls}">${esc(t)}</span>`;
const stPill = s => pill('st-' + s, ST[s] || s);
const prPill = p => p ? pill('pr-' + p, PR[p] || p) : '';
const opts = (list, sel, empty) => (empty !== undefined ? `<option value="">${esc(empty)}</option>` : '') + list.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(l)}</option>`; }).join('');
const bar = pct => `<div class="bar"><i style="width:${pct}%"></i></div>`;
function stepRowLite(s, showProject = true) {
  const p = get('projects', s.project), late = s.due && s.due < today();
  return `<li><input type="checkbox" data-act="step-done" data-id="${s.id}"${s.done ? ' checked' : ''} aria-label="Mark done"><div class="grow"><div>${esc(s.text)}</div>${showProject && p ? `<div class="sub"><a href="#p/${p.id}" class="t">${esc(p.name)}</a></div>` : ''}</div>${s.due ? `<span class="small${late ? ' late' : ' muted'}">${esc(relDay(s.due))}</span>` : ''}</li>`;
}
function projectCard(p) {
  const pr = progress(p.id), ns = nextStep(p.id);
  return `<a class="pcard" href="#p/${p.id}"><div class="t">${av(p)}<span class="name">${esc(p.name || 'Untitled')}</span></div>
  <div class="meta">${stPill(p.status)}${prPill(p.priority)}${p.mark ? pill('mk', p.mark) : ''}${p.area ? pill('tag', p.area) : ''}</div>
  <div class="next">${ns ? `<b>Next:</b> ${esc(ns.text)}` : esc(p.now || p.summary || 'No next step yet')}</div>
  ${pr.total ? bar(pr.pct) : ''}<div class="foot"><span>${pr.total ? `${pr.done}/${pr.total} steps` : ''}</span><span>${p.target ? 'Target ' + esc(fmtDay(p.target)) : ''}</span></div></a>`;
}

/* ---------- views ---------- */
function vHome() {
  const ps = live('projects'), c = counts(), t = today();
  const doing = ps.filter(p => p.status === 'doing' || (p.pinned && p.status !== 'done')).sort((a, b) => (PRANK[a.priority] ?? 4) - (PRANK[b.priority] ?? 4) || byOrder(a, b));
  const due = live('steps').filter(s => !s.done && s.due && dayDiff(s.due) <= 14 && get('projects', s.project)).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 10);
  const recent = ps.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 6);
  const updates = live('log').filter(l => get('projects', l.project)).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.updatedAt - a.updatedAt).slice(0, 5);
  const hr = new Date().getHours(), hi = hr < 5 ? 'Late night' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const first = !ps.length;
  return `<div class="head"><div><h1>${hi}</h1><p>${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p></div>
  <div style="display:flex;gap:8px"><button data-act="go-settings" class="ghost" aria-label="Settings">${icon('settings').replace('<svg', '<svg style="width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:1.8"')}</button><button class="primary" data-act="new-project">+ New project</button></div></div>
  ${first ? `<div class="note" style="margin-bottom:22px"><b>Welcome.</b> Connect your data repo in <a href="#settings">Settings</a> to load your projects, or start adding them here. Everything saves on this device either way.</div>` : ''}
  <div class="stats">
    <div class="stat"><b>${ps.filter(p => p.status === 'doing').length}</b><span>Doing now</span></div>
    <div class="stat"><b>${ps.filter(p => p.status === 'next').length}</b><span>Up next</span></div>
    <div class="stat"><b>${live('steps').filter(s => !s.done && get('projects', s.project)).length}</b><span>Open steps</span></div>
    <div class="stat${c.overdue ? ' alert' : ''}"><b>${c.overdue}</b><span>Overdue</span></div>
  </div>
  <div class="cols2"><div class="stack">
    <section><div class="sec-h"><h2>Focus</h2><a class="small muted" href="#board">Board →</a></div>
      ${doing.length ? `<div class="cards">${doing.map(projectCard).join('')}</div>` : '<div class="empty">Nothing marked Doing. Move a project to Doing or pin it.</div>'}</section>
    <section class="box"><div class="box-h"><h2>Recently touched</h2></div><div class="box-b"><ul class="list">${recent.map(p => `<li>${av(p)}<div class="grow"><a class="t" href="#p/${p.id}">${esc(p.name || 'Untitled')}</a></div>${stPill(p.status)}<span class="small muted hide-m">${esc(ago(p.updatedAt))}</span></li>`).join('') || '<li class="empty">No projects yet.</li>'}</ul></div></section>
  </div><div class="stack">
    <section class="box"><div class="box-h"><h2>Due soon</h2><a class="small muted" href="#upcoming">All →</a></div><div class="box-b"><ul class="list">${due.map(s => stepRowLite(s)).join('') || '<li class="empty">Nothing due in the next two weeks.</li>'}</ul></div></section>
    <section class="box"><div class="box-h"><h2>Capture an idea</h2><a class="small muted" href="#ideas">${c.ideas} saved →</a></div><div class="box-b" style="padding-top:12px"><form class="addrow" data-form="idea"><input type="text" name="t" placeholder="Something you want to do…" autocomplete="off"><button>Add</button></form></div></section>
    ${updates.length ? `<section class="box"><div class="box-h"><h2>Latest updates</h2></div><div class="box-b"><ul class="list">${updates.map(l => { const p = get('projects', l.project); return `<li><div class="grow"><a class="t" href="#p/${p.id}">${esc(p.name)}</a><div class="sub">${esc(l.text)}</div></div><span class="small muted">${esc(fmtDay(l.date))}</span></li>`; }).join('')}</ul></div></section>` : ''}
  </div></div>`;
}

function filteredProjects() {
  const f = ui.pf, q = (f.q || '').toLowerCase();
  let ps = live('projects').filter(p => (!f.status || p.status === f.status) && (!f.area || p.area === f.area) && (!f.prio || p.priority === f.prio) && (!f.tag || (p.tags || []).includes(f.tag)) && (!q || [p.name, p.summary, p.now, p.area, ...(p.tags || [])].join(' ').toLowerCase().includes(q)));
  const srt = {
    priority: (a, b) => (PRANK[a.priority] ?? 4) - (PRANK[b.priority] ?? 4) || byOrder(a, b),
    updated: (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0),
    name: (a, b) => (a.name || '').localeCompare(b.name || ''),
    target: (a, b) => (a.target || '9999').localeCompare(b.target || '9999'),
    progress: (a, b) => progress(b.id).pct - progress(a.id).pct,
    manual: byOrder
  }[f.sort] || byOrder;
  return ps.sort(srt);
}
function vProjects() {
  const f = ui.pf, ps = filteredProjects();
  const row = p => { const pr = progress(p.id); return `<tr class="row" data-act="open" data-id="${p.id}"><td><div class="namecell">${av(p)}<span>${esc(p.name || 'Untitled')}</span>${p.pinned ? '<span class="muted small">pinned</span>' : ''}</div></td><td>${stPill(p.status)}</td><td>${prPill(p.priority)}</td><td class="hide-m">${esc(p.area)}</td><td class="hide-m">${pr.total ? `<span class="mini"><i style="width:${pr.pct}%"></i></span><span class="small muted">${pr.done}/${pr.total}</span>` : ''}</td><td class="hide-m small">${p.target ? esc(fmtDay(p.target)) : ''}</td><td class="hide-m small muted">${esc(ago(p.updatedAt))}</td></tr>`; };
  let body = '';
  if (f.group === 'status' || f.group === 'area') {
    const keys = f.group === 'status' ? STATUSES : [...allAreas().map(a => [a, a]), ['', 'No area']];
    for (const [k, l] of keys) { const g = ps.filter(p => (p[f.group] || '') === k); if (g.length) body += `<tr><td colspan="7" class="gh">${esc(l)} · ${g.length}</td></tr>` + g.map(row).join(''); }
  } else body = ps.map(row).join('');
  return `<div class="head"><div><h1>Projects</h1><p>${ps.length} shown</p></div><button class="primary" data-act="new-project">+ New project</button></div>
  <div class="toolbar">
    <input type="search" class="grow" placeholder="Search" value="${esc(f.q)}" data-pf="q" autocomplete="off">
    <select data-pf="status" aria-label="Status">${opts(STATUSES, f.status, 'Any status')}</select>
    <select data-pf="area" aria-label="Area">${opts(allAreas(), f.area, 'Any area')}</select>
    <select data-pf="prio" aria-label="Priority">${opts(PRIOS, f.prio, 'Any priority')}</select>
    ${allTags().length ? `<select data-pf="tag" aria-label="Tag">${opts(allTags(), f.tag, 'Any tag')}</select>` : ''}
    <select data-pf="sort" aria-label="Sort">${opts([['priority', 'Sort: priority'], ['updated', 'Sort: last updated'], ['target', 'Sort: target date'], ['progress', 'Sort: progress'], ['name', 'Sort: name'], ['manual', 'Sort: manual']], f.sort)}</select>
    <select data-pf="group" aria-label="Group">${opts([['status', 'Group: status'], ['area', 'Group: area'], ['none', 'No grouping']], f.group)}</select>
    ${f.status || f.area || f.prio || f.tag || f.q ? '<button class="ghost" data-act="clear-pf">Clear</button>' : ''}
  </div>
  <div class="scroll"><table class="table"><thead><tr><th>Name</th><th>Status</th><th>Priority</th><th class="hide-m">Area</th><th class="hide-m">Progress</th><th class="hide-m">Target</th><th class="hide-m">Updated</th></tr></thead><tbody>${body || '<tr><td colspan="7" class="empty">No projects match.</td></tr>'}</tbody></table></div>`;
}

function vBoard() {
  const ps = live('projects').filter(p => !ui.boardArea || p.area === ui.boardArea);
  return `<div class="head"><div><h1>Board</h1><p class="hide-m">Drag cards between columns, or use the menu on each card.</p></div><div class="toolbar" style="margin:0"><select data-act-change="board-area" aria-label="Area">${opts(allAreas(), ui.boardArea, 'All areas')}</select><button class="primary" data-act="new-project">+ New</button></div></div>
  <div class="board">${STATUSES.map(([k, l]) => { const list = ps.filter(p => p.status === k).sort(byOrder); return `<div class="col"><div class="col-h"><h2>${stPill(k)}<span class="muted small">${list.length}</span></h2><button class="icon" data-act="new-project" data-status="${k}" aria-label="Add to ${l}">+</button></div><div class="col-b" data-col="${k}">${list.map(boardCard).join('')}</div></div>`; }).join('')}</div>`;
}
function boardCard(p) {
  const pr = progress(p.id), ns = nextStep(p.id);
  return `<div class="bcard" draggable="true" data-id="${p.id}"><div class="t">${av(p)}<a href="#p/${p.id}">${esc(p.name || 'Untitled')}</a>${p.pinned ? '<span class="muted small">pin</span>' : ''}</div>
  ${p.priority || p.mark || (p.tags || []).length ? `<div class="meta">${prPill(p.priority)}${p.mark ? pill('mk', p.mark) : ''}${(p.tags || []).slice(0, 3).map(t => pill('tag', t)).join('')}</div>` : ''}
  ${ns ? `<div class="next">${esc(ns.text)}</div>` : ''}${pr.total ? bar(pr.pct) : ''}
  <div class="foot"><span>${pr.total ? `${pr.done}/${pr.total}` : ''}${p.target ? ` · ${esc(fmtDay(p.target))}` : ''}</span><select data-act-change="move" data-id="${p.id}" aria-label="Move">${opts(STATUSES, p.status)}</select></div></div>`;
}

function vUpcoming() {
  const t = today(), open = live('steps').filter(s => !s.done && s.due && get('projects', s.project)).sort((a, b) => a.due.localeCompare(b.due));
  const tgts = live('projects').filter(p => p.target && p.status !== 'done').sort((a, b) => a.target.localeCompare(b.target));
  const groups = [['Overdue', s => s.due < t], ['Today', s => s.due === t], ['This week', s => dayDiff(s.due) > 0 && dayDiff(s.due) <= 7], ['Later', s => dayDiff(s.due) > 7]];
  const noDate = live('steps').filter(s => !s.done && !s.due && get('projects', s.project)).length;
  return `<div class="head"><div><h1>Upcoming</h1><p>Steps with a due date, plus project targets.</p></div></div>
  <div class="cols2"><div class="stack">${groups.map(([l, fn]) => { const g = open.filter(fn); return g.length ? `<section class="box"><div class="box-h"><h2${l === 'Overdue' ? ' class="late"' : ''}>${l}</h2><span class="small muted">${g.length}</span></div><div class="box-b"><ul class="list">${g.map(s => stepRowLite(s)).join('')}</ul></div></section>` : ''; }).join('') || '<div class="empty">No dated steps. Add a due date to a step on any project page.</div>'}
  ${noDate ? `<p class="small muted">${noDate} open steps have no date.</p>` : ''}</div>
  <div class="stack"><section class="box"><div class="box-h"><h2>Project targets</h2></div><div class="box-b"><ul class="list">${tgts.map(p => `<li>${av(p)}<div class="grow"><a class="t" href="#p/${p.id}">${esc(p.name)}</a></div><span class="small${p.target < t ? ' late' : ' muted'}">${esc(relDay(p.target))}</span></li>`).join('') || '<li class="empty">No target dates set.</li>'}</ul></div></section></div></div>`;
}

function vIdeas() {
  const ideas = live('ideas').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return `<div class="head"><div><h1>Ideas</h1><p>Park thoughts here. Turn one into a project when it's ready.</p></div></div>
  <form class="addrow" data-form="idea" style="margin-bottom:18px"><input type="text" name="t" placeholder="New idea…" autocomplete="off"><button class="primary">Add</button></form>
  <ul class="list">${ideas.map(i => `<li><div class="grow"><input type="text" class="txt" style="border:0;background:none;width:100%;padding:4px 0" value="${esc(i.text)}" data-bind="ideas|${i.id}|text" aria-label="Idea"><div class="sub">${esc(ago(i.createdAt))}</div></div><button data-act="idea-to-project" data-id="${i.id}">Make project</button><button class="icon" data-act="del-idea" data-id="${i.id}" aria-label="Delete idea">✕</button></li>`).join('') || '<li class="empty">No ideas yet.</li>'}</ul>`;
}

function vProject({ id }) {
  const p = get('projects', id);
  if (!p) return `<div class="empty">This project doesn't exist or was deleted. <a href="#projects">Back to projects</a></div>`;
  const steps = projSteps(id), open = steps.filter(s => !s.done), done = steps.filter(s => s.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0)), pr = progress(id);
  const logs = live('log').filter(l => l.project === id).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.updatedAt - a.updatedAt);
  const b = f => `data-bind="projects|${id}|${f}"`, rn = repoName(p.repo);
  return `<div class="crumbs"><a href="#projects">Projects</a> / <span>${esc(ST[p.status])}</span></div>
  <div class="p-head">${av(p, 'lg')}<div class="p-title"><input id="p-name" type="text" value="${esc(p.name)}" placeholder="Untitled" ${b('name')} aria-label="Project name" autocomplete="off"></div>
  <button class="ghost" data-act="pin" data-id="${id}" aria-pressed="${!!p.pinned}">${p.pinned ? 'Pinned' : 'Pin'}</button></div>
  <div class="props">
    <div class="prop"><label>Status</label><select ${b('status')}>${opts(STATUSES, p.status)}</select></div>
    <div class="prop"><label>Priority</label><select ${b('priority')}>${opts(PRIOS, p.priority, 'None')}</select></div>
    <div class="prop"><label>Area</label><input type="text" list="areas" ${b('area')} value="${esc(p.area)}" placeholder="Pick or type"><datalist id="areas">${allAreas().map(a => `<option value="${esc(a)}">`).join('')}</datalist></div>
    <div class="prop"><label>Mark</label><select ${b('mark')}>${opts(MARKS, p.mark, 'None')}</select></div>
    <div class="prop"><label>Tags</label><input type="text" ${b('tags')} value="${esc((p.tags || []).join(', '))}" placeholder="comma, separated"></div>
    <div class="prop"><label>Start</label><input type="date" ${b('start')} value="${esc(p.start)}"></div>
    <div class="prop"><label>Target</label><input type="date" ${b('target')} value="${esc(p.target)}"></div>
    <div class="prop"><label>Repo</label><input type="text" ${b('repo')} value="${esc(p.repo)}" placeholder="owner/name"></div>
    <div class="prop"><label>Color</label><div class="swatches">${COLORS.map(c => `<button class="sw" style="background:${c}" data-act="color" data-id="${id}" data-c="${c}" aria-pressed="${pColor(p) === c}" aria-label="Color"></button>`).join('')}</div></div>
  </div>
  <section class="sec"><div class="sec-h"><h2>What it is</h2></div><textarea class="ta" rows="1" ${b('summary')} placeholder="One or two lines on what this is and why it matters">${esc(p.summary)}</textarea></section>
  <section class="sec"><div class="sec-h"><h2>Where it stands</h2></div><textarea class="ta" rows="1" ${b('now')} placeholder="Current state, in a sentence or two">${esc(p.now)}</textarea></section>
  <section class="sec"><div class="sec-h"><h2>Next steps</h2>${pr.total ? `<div class="progress">${bar(pr.pct)}<span>${pr.done}/${pr.total}</span></div>` : ''}</div>
    <ul class="steps" data-steps="${id}">${open.map(stepRow).join('')}</ul>
    <form class="addrow" data-form="step" data-id="${id}"><input type="text" name="t" placeholder="Add a step…" autocomplete="off"><input type="date" name="d" aria-label="Due date" style="max-width:150px"><button>Add</button></form>
    ${done.length ? `<details${ui.showDone[id] ? ' open' : ''} data-done="${id}"><summary>${done.length} done</summary><ul class="steps">${done.map(stepRow).join('')}</ul></details>` : ''}
  </section>
  <section class="sec"><div class="sec-h"><h2>Updates</h2></div>
    <form class="addrow" data-form="log" data-id="${id}"><input type="text" name="t" placeholder="What happened? e.g. shipped login, talked to a user" autocomplete="off"><button>Post</button></form>
    <ul class="log" style="margin-top:8px">${logs.map(l => `<li><span class="d">${esc(fmtDay(l.date))}</span><p>${esc(l.text)}</p><button class="icon" data-act="del-log" data-id="${l.id}" aria-label="Delete update">✕</button></li>`).join('') || '<li><span></span><span class="muted small">No updates yet. Post one when something moves.</span><span></span></li>'}</ul>
  </section>
  ${rn ? `<section class="sec"><div class="sec-h"><h2>Repo</h2><button class="ghost" data-act="repo-refresh" data-r="${esc(rn)}">Refresh</button></div><div id="repo-box" data-repo="${esc(rn)}">${repoInner(rn)}</div></section>` : ''}
  <section class="sec"><div class="sec-h"><h2>Links</h2></div>
    <div class="links">${(p.links || []).map((l, i) => { const u = safeUrl(l.u); return `<span class="lnk">${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(l.t || u)}</a>` : esc(l.t || l.u)}<button class="icon" data-act="del-link" data-id="${id}" data-i="${i}" aria-label="Remove link">✕</button></span>`; }).join('') || '<span class="muted small">No links yet.</span>'}</div>
    <form class="addrow" data-form="link" data-id="${id}"><input type="text" name="t" placeholder="Title" style="max-width:200px" autocomplete="off"><input type="url" name="u" placeholder="https://…" autocomplete="off"><button>Add</button></form>
  </section>
  <section class="sec"><div class="sec-h"><h2>Notes</h2></div><textarea class="ta" rows="3" ${b('notes')} placeholder="Anything else">${esc(p.notes)}</textarea></section>
  <section class="sec" style="border-top:1px solid var(--line);padding-top:18px;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button data-act="dup" data-id="${id}">Duplicate</button><button class="danger" data-act="del-project" data-id="${id}">Delete project</button><span class="small muted" style="margin-left:auto">Created ${esc(ago(p.createdAt))} · Updated ${esc(ago(p.updatedAt))}</span></section>`;
}
function stepRow(s) {
  const late = !s.done && s.due && s.due < today();
  return `<li class="step${s.done ? ' done' : ''}" data-id="${s.id}"><span class="grip" title="Drag to reorder">⋮⋮</span><input type="checkbox" data-act="step-done" data-id="${s.id}"${s.done ? ' checked' : ''} aria-label="Done"><input class="txt" type="text" value="${esc(s.text)}" data-bind="steps|${s.id}|text" aria-label="Step"><input type="date" class="${late ? 'late' : ''}" value="${esc(s.due)}" data-bind="steps|${s.id}|due" aria-label="Due date"><span class="acts">${s.done ? '' : `<button class="icon" data-act="step-up" data-id="${s.id}" aria-label="Move up">↑</button><button class="icon" data-act="step-down" data-id="${s.id}" aria-label="Move down">↓</button>`}<button class="icon" data-act="del-step" data-id="${s.id}" aria-label="Delete step">✕</button></span></li>`;
}
function repoInner(full) {
  const c = repoCache[full], link = `https://github.com/${esc(full)}`;
  if (!c) return `<div class="muted small">${repoLoading[full] ? 'Loading…' : 'Not loaded yet.'}</div>`;
  if (c.err && !c.url) {
    const why = { noaccess: 'Can\'t see this repo. If it\'s private, add an activity token in Settings.', rate: 'GitHub rate limit reached. Add a token in Settings or try later.', offline: 'Offline. Showing nothing cached yet.' }[c.err] || 'Could not load.';
    return `<div class="note small">${why} <a href="${link}" target="_blank" rel="noopener">Open on GitHub</a></div>`;
  }
  const li = (arr, f) => arr.length ? `<ul class="list">${arr.map(f).join('')}</ul>` : '';
  return `<div class="repo-links"><a href="${esc(c.url || link)}" target="_blank" rel="noopener">${esc(full)}</a><a href="${link}/pulls" target="_blank" rel="noopener">Pull requests</a><a href="${link}/issues" target="_blank" rel="noopener">Issues</a></div>
  <div class="repo-stats"><span><b>${c.prs.length}</b> open PRs</span><span><b>${c.issues.length}</b> open issues</span>${c.pushed ? `<span>Last push <b>${esc(ago(Date.parse(c.pushed)))}</b></span>` : ''}<span>${c.private ? 'Private' : 'Public'}</span><span>Checked ${esc(ago(c.at))}${repoLoading[full] ? ', refreshing…' : ''}</span></div>
  ${li(c.prs, x => `<li><span class="pill st-doing">PR</span><div class="grow"><a class="t" href="${esc(safeUrl(x.u))}" target="_blank" rel="noopener">#${x.n} ${esc(x.t)}</a></div>${x.draft ? '<span class="small muted">draft</span>' : ''}</li>`)}
  ${li(c.issues.slice(0, 8), x => `<li><span class="pill st-next">Issue</span><div class="grow"><a class="t" href="${esc(safeUrl(x.u))}" target="_blank" rel="noopener">#${x.n} ${esc(x.t)}</a></div></li>`)}
  ${c.commits?.length ? `<details><summary>Latest commits</summary>${li(c.commits, x => `<li><div class="grow"><a class="t" href="${esc(safeUrl(x.u))}" target="_blank" rel="noopener">${esc(x.m)}</a></div><span class="small muted">${esc(ago(Date.parse(x.at)))}</span></li>`)}</details>` : ''}`;
}

function vSettings() {
  const tokUrl = 'https://github.com/settings/personal-access-tokens/new';
  return `<div class="head"><div><h1>Settings</h1><p>Your data lives in a private GitHub repo and on this device.</p></div></div>
  <div class="stack" style="max-width:640px">
  <section class="box"><div class="box-h"><h2>Sync</h2><span class="small muted" id="set-status"></span></div><div class="box-b" style="padding-top:14px">
    <form class="form" data-form="cfg">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label>Owner<input type="text" name="owner" value="${esc(cfg.owner)}" autocomplete="off"></label><label>Data repo<input type="text" name="repo" value="${esc(cfg.repo)}" autocomplete="off"></label></div>
      <label>Sync token<input type="password" name="token" value="${esc(cfg.token)}" placeholder="github_pat_…" autocomplete="off"></label>
      <label>Activity token (optional, read-only, lets repo sections see private repos)<input type="password" name="actToken" value="${esc(cfg.actToken)}" placeholder="github_pat_…" autocomplete="off"></label>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="primary">Save and sync</button><button type="button" data-act="test">Test connection</button>${cfg.token ? '<button type="button" class="ghost danger" data-act="forget-token">Remove tokens from this device</button>' : ''}</div>
    </form>
    <div class="note" style="margin-top:14px"><b>Make the sync token</b><ol><li>Open <a href="${tokUrl}" target="_blank" rel="noopener">GitHub fine-grained tokens</a>.</li><li>Repository access: Only select repositories, then pick <b>${esc(cfg.repo)}</b>.</li><li>Permissions: Contents, Read and write. Nothing else.</li><li>Generate, copy, paste above. Do this once per device.</li></ol>
    <p style="margin:8px 0 0">For the optional activity token: All repositories, read-only Issues, Pull requests and Metadata.</p></div>
  </div></section>
  <section class="box"><div class="box-h"><h2>Look</h2></div><div class="box-b" style="padding-top:12px"><div class="seg">${[['system', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(([k, l]) => `<button data-act="theme" data-t="${k}" aria-pressed="${cfg.theme === k}">${l}</button>`).join('')}</div></div></section>
  <section class="box"><div class="box-h"><h2>Backup</h2></div><div class="box-b" style="padding-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button data-act="export">Export JSON</button><label class="ghost" style="display:inline-flex;align-items:center;border:1px solid var(--line);border-radius:8px;padding:6px 12px;cursor:pointer;min-height:34px">Import JSON<input type="file" accept="application/json,.json" data-act-change="import" hidden></label></div></section>
  <section class="box"><div class="box-h"><h2>Install</h2></div><div class="box-b" style="padding-top:12px"><div class="note"><b>iPhone:</b> open this page in Safari, tap Share, then Add to Home Screen.<br><b>Android:</b> Chrome menu, then Install app.<br><b>Computer:</b> in Chrome or Edge, click the install icon at the right end of the address bar. It works offline once opened.</div></div></section>
  <section class="box"><div class="box-h"><h2>Shortcuts</h2></div><div class="box-b small" style="padding-top:12px"><b>/</b> search &nbsp; <b>n</b> new project &nbsp; <b>g h</b> home &nbsp; <b>g p</b> projects &nbsp; <b>g b</b> board &nbsp; <b>g u</b> upcoming &nbsp; <b>g i</b> ideas</div></section>
  </div>`;
}

/* ---------- events ---------- */
const go = h => { location.hash = h; };
function createAndOpen(fields) { const p = newProject(fields); go('#p/' + p.id); setTimeout(() => { const n = $('#p-name'); if (n) n.focus(); }, 30); }
function deleteProject(id) {
  const p = D.projects[id]; if (!p) return;
  const kids = Object.values(D.steps).filter(s => s.project === id && !s.deleted).concat(Object.values(D.log).filter(l => l.project === id && !l.deleted));
  for (const k of kids) { k.deleted = true; k.updatedAt = now(); }
  patch('projects', id, { deleted: true });
  go('#projects');
  toast(`Deleted "${p.name || 'Untitled'}"`, () => { for (const k of kids) { k.deleted = false; k.updatedAt = now(); } patch('projects', id, { deleted: false }, { view: true }); go('#p/' + id); });
}
function moveStep(id, dir) {
  const s = D.steps[id]; const list = projSteps(s.project).filter(x => !x.done); const i = list.findIndex(x => x.id === id), j = i + dir;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  list.forEach((x, k) => { if (x.order !== k * 10) { x.order = k * 10; x.updatedAt = now(); } });
  touchProject(s.project); changed({ view: true });
}
function setTheme() { if (cfg.theme === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = cfg.theme; }

document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a || a.tagName === 'SELECT' || a.tagName === 'INPUT' && a.type !== 'checkbox') return;
  const id = a.dataset.id, act = a.dataset.act;
  switch (act) {
    case 'new-project': createAndOpen(a.dataset.status ? { status: a.dataset.status } : {}); break;
    case 'go-settings': go('#settings'); break;
    case 'toggle-grp': ui.collapsed[a.dataset.k] = !ui.collapsed[a.dataset.k]; saveUi(); renderSide(); break;
    case 'open': go('#p/' + id); break;
    case 'step-done': { const s = D.steps[id]; patch('steps', id, { done: a.checked, doneAt: a.checked ? now() : 0 }); if (route().v === 'project') setTimeout(() => renderView(), a.checked ? 250 : 0); else renderView(); break; }
    case 'step-up': moveStep(id, -1); break;
    case 'step-down': moveStep(id, 1); break;
    case 'del-step': { patch('steps', id, { deleted: true }, { view: true }); toast('Step deleted', () => patch('steps', id, { deleted: false }, { view: true })); break; }
    case 'del-log': patch('log', id, { deleted: true }, { view: true }); toast('Update deleted', () => patch('log', id, { deleted: false }, { view: true })); break;
    case 'del-idea': patch('ideas', id, { deleted: true }, { view: true }); toast('Idea deleted', () => patch('ideas', id, { deleted: false }, { view: true })); break;
    case 'idea-to-project': { const i = D.ideas[id]; patch('ideas', id, { deleted: true }); createAndOpen({ name: i.text, status: 'someday' }); break; }
    case 'pin': { const p = D.projects[id]; patch('projects', id, { pinned: !p.pinned }, { view: true }); break; }
    case 'color': patch('projects', id, { color: a.dataset.c }, { view: true }); break;
    case 'del-link': { const p = D.projects[id]; const links = (p.links || []).slice(); links.splice(+a.dataset.i, 1); patch('projects', id, { links }, { view: true }); break; }
    case 'del-project': deleteProject(id); break;
    case 'dup': { const p = D.projects[id]; const c = newProject({ ...p, id: uid(), name: (p.name || 'Untitled') + ' copy', pinned: false, createdAt: now(), links: [...(p.links || [])], tags: [...(p.tags || [])] }); for (const s of projSteps(id)) put('steps', { ...s, id: uid(), project: c.id, done: false, doneAt: 0, createdAt: now() }); go('#p/' + c.id); break; }
    case 'repo-refresh': loadRepo(a.dataset.r, true); break;
    case 'clear-pf': ui.pf = { ...ui.pf, status: '', area: '', prio: '', tag: '', q: '' }; saveUi(); renderView(); break;
    case 'theme': cfg.theme = a.dataset.t; saveCfg(); setTheme(); renderView(); break;
    case 'test': testConn(); break;
    case 'forget-token': cfg.token = ''; cfg.actToken = ''; saveCfg(); setSync('local'); renderView(); toast('Tokens removed from this device'); break;
    case 'export': { const blob = new Blob([JSON.stringify(toFile(D), null, 1)], { type: 'application/json' }); const u = URL.createObjectURL(blob); const l = document.createElement('a'); l.href = u; l.download = `dashboard-${today()}.json`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000); break; }
  }
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.matches('textarea.ta')) grow(t);
  if (t.dataset.pf === 'q') { ui.pf.q = t.value; saveUi(); const pos = t.selectionStart; renderView(); const n = $('[data-pf=q]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } return; }
  if (t.id === 'q') { renderSide(); return; }
  if (t.dataset.bind && t.type !== 'date' && t.tagName !== 'SELECT') bindWrite(t);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.bind && (t.type === 'date' || t.tagName === 'SELECT' || t.matches('[list]'))) { bindWrite(t); if (t.tagName === 'SELECT' || t.type === 'date') renderView(); return; }
  if (t.dataset.pf) { ui.pf[t.dataset.pf] = t.value; saveUi(); renderView(); return; }
  const act = t.dataset.actChange;
  if (act === 'move') { const p = D.projects[t.dataset.id]; const col = live('projects').filter(x => x.status === t.value); patch('projects', p.id, { status: t.value, order: Math.max(0, ...col.map(x => x.order || 0)) + 10 }, { view: true }); toast(`Moved to ${ST[t.value]}`); }
  if (act === 'board-area') { ui.boardArea = t.value; saveUi(); renderView(); }
  if (act === 'import') importFile(t.files[0]);
});
document.addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.done) { ui.showDone[d.dataset.done] = d.open; saveUi(); } }, true);
function bindWrite(t) {
  const [c, id, f] = t.dataset.bind.split('|'), x = D[c][id]; if (!x) return;
  let v = t.value;
  if (f === 'tags') v = [...new Set(v.split(',').map(s => s.trim()).filter(Boolean))];
  if (f === 'repo') v = v.trim();
  x[f] = v; x.updatedAt = now(); if (c === 'steps') touchProject(x.project);
  saveData(); scheduleSync(); renderSide();
  if (f === 'name' && c === 'projects') { $('#top-title').textContent = v || 'Untitled'; const avEl = $('.p-head .av'); if (avEl) avEl.textContent = initial(x); }
}
function grow(t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }

document.addEventListener('submit', e => {
  const f = e.target, kind = f.dataset.form; if (!kind) return;
  e.preventDefault();
  const v = n => (f.elements[n]?.value || '').trim();
  if (kind === 'idea' && v('t')) { put('ideas', { id: uid(), text: v('t'), createdAt: now() }, { view: true }); toast('Idea saved'); focusForm(kind); }
  if (kind === 'step' && v('t')) { addStep(f.dataset.id, v('t'), v('d')); renderView(); focusForm(kind); }
  if (kind === 'log' && v('t')) { put('log', { id: uid(), project: f.dataset.id, text: v('t'), date: today(), createdAt: now() }, { view: true }); }
  if (kind === 'link' && v('u')) { const u = safeUrl(v('u')) || safeUrl('https://' + v('u')); if (!u) return toast('That link doesn\'t look right'); const p = D.projects[f.dataset.id]; patch('projects', p.id, { links: [...(p.links || []), { t: v('t'), u }] }, { view: true }); }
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

/* drag and drop: board columns and step reordering */
let dragId = null, dragKind = null;
document.addEventListener('pointerdown', e => { const g = e.target.closest('.grip'); if (g) g.closest('.step').draggable = true; });
document.addEventListener('dragstart', e => {
  const card = e.target.closest?.('.bcard'), step = e.target.closest?.('.step');
  if (card) { dragId = card.dataset.id; dragKind = 'card'; card.classList.add('dragging'); }
  else if (step && step.draggable) { dragId = step.dataset.id; dragKind = 'step'; step.classList.add('dragging'); }
  else return;
  e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', dragId); } catch {}
});
document.addEventListener('dragend', e => { $$('.dragging,.over,.drop-before').forEach(x => x.classList.remove('dragging', 'over', 'drop-before')); $$('.step[draggable=true]').forEach(x => x.draggable = false); dragId = null; dragKind = null; });
function afterEl(container, y, sel) { return [...container.querySelectorAll(sel + ':not(.dragging)')].find(el => { const r = el.getBoundingClientRect(); return y < r.top + r.height / 2; }) || null; }
document.addEventListener('dragover', e => {
  if (!dragId) return;
  const zone = dragKind === 'card' ? e.target.closest('.col-b') : e.target.closest('.steps[data-steps]');
  if (!zone) return;
  e.preventDefault();
  $$('.over,.drop-before').forEach(x => x.classList.remove('over', 'drop-before'));
  zone.classList.add('over');
  const b = afterEl(zone, e.clientY, dragKind === 'card' ? '.bcard' : '.step'); if (b) b.classList.add('drop-before');
});
document.addEventListener('drop', e => {
  if (!dragId) return;
  const zone = dragKind === 'card' ? e.target.closest('.col-b') : e.target.closest('.steps[data-steps]');
  if (!zone) return;
  e.preventDefault();
  const sel = dragKind === 'card' ? '.bcard' : '.step', before = afterEl(zone, e.clientY, sel);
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
  if (e.key === 'Escape' && t.matches('input,textarea,select')) { t.blur(); return; }
  if (t.matches('input,textarea,select') || e.metaKey || e.ctrlKey || e.altKey) {
    if (t.id === 'q' && e.key === 'Enter') { const a = $('#folders a.folder'); if (a) { go(a.getAttribute('href')); t.value = ''; t.blur(); renderSide(); } }
    return;
  }
  if (gPending && now() - gPending < 1200) { const m = { h: 'home', p: 'projects', b: 'board', u: 'upcoming', i: 'ideas', s: 'settings' }[e.key]; gPending = 0; if (m) { e.preventDefault(); go('#' + m); } return; }
  if (e.key === 'g') { gPending = now(); return; }
  if (e.key === '/') { e.preventDefault(); if (getComputedStyle($('#side')).display === 'none') { go('#projects'); setTimeout(() => $('[data-pf=q]')?.focus(), 30); } else $('#q').focus(); }
  if (e.key === 'n') { e.preventDefault(); createAndOpen({}); }
});
$('#sync-top').addEventListener('click', () => go('#settings'));
window.addEventListener('hashchange', () => { render(true); $('#main').scrollTop = 0; });

/* expose a tiny API for debugging from the console */
window.dashboard = { get data() { return toFile(D); }, sync };

setTheme();
render(true);
setSync(cfg.token ? 'ok' : 'local');
if (cfg.token) sync();
setInterval(() => { if (sync$.state === 'ok') setSync('ok'); }, 30000);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
