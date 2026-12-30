/* The app's look, for phones and computers: a glass blob on Home, Today, Calendar, Lists and Gym over a sky that follows the clock.
   app.js loads this file and hands it `A`: the data, sync, Google Calendar and gym functions. The pages work on a plain copy of
   that data (`load`), and whatever changed in the copy is written back item by item (`commit`), so saving, syncing and Undo all go one way.
   Order of this file: dates, data in and out, events, gym numbers, small pieces, editing and dragging, reading a sentence, the computer's
   pages, the gym and every sheet, the phone's pages, the blob, the logo, the opening, the sky, styles, the app, and in it the small touches (what moves after a press). */
'use strict';
window.dashboardGlass = A => {
/* phones get one column and a bar at the bottom, everything wider gets the computer's pages */
const WIDE = matchMedia('(max-width: 820px), (pointer: coarse) and (max-height: 500px)'), PH = WIDE.matches;

/* ---------- dates: a day is its distance from today, a month is counted from January 2026 ---------- */
let TD = A.today(), T0 = A.parseDay(TD), NOW = 0;
const DAY = 864e5, addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; }, dOff = d => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - T0) / DAY), at0 = n => addD(T0, n), dS = n => A.ymd(at0(n)), dN = s => dOff(A.parseDay(s));
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const yr = d => d.getFullYear() !== T0.getFullYear() && Math.abs(dOff(d)) > 200 ? ' ' + d.getFullYear() : '', sW = n => WD[at0(n).getDay()].slice(0, 3), sD = n => { const d = at0(n); return d.getDate() + ' ' + MN[d.getMonth()].slice(0, 3) + yr(d); };
const dayName = n => n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : n > 1 && n < 7 ? WD[at0(n).getDay()] : sW(n) + ' ' + sD(n), low = n => dayName(n).replace(/^(To|Yes)/, x => x.toLowerCase());
/* in drafts and answers a day always comes with its date */
const dayLong = n => (n > -2 && n < 2 ? dayName(n) + ', ' : '') + WD[at0(n).getDay()] + ', ' + MN[at0(n).getMonth()] + ' ' + at0(n).getDate() + yr(at0(n)), lowL = n => dayLong(n).replace(/^(To|Yes)/, x => x.toLowerCase());
const T12 = m => { m = (m + 1440) % 1440; if (LS.h24) return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); return (Math.floor(m / 60) + 11) % 12 + 1 + (m % 60 ? ':' + String(m % 60).padStart(2, '0') : '') + (m < 720 ? ' AM' : ' PM'); };
const span = m => m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : '');
const mOf = d => (d.getFullYear() - 2026) * 12 + d.getMonth(), CM = () => mOf(T0), mStart = m => new Date(2026, m, 1), mName = m => { const d = mStart(m); return MN[d.getMonth()] + ' ' + d.getFullYear(); };
const mGrid = m => { const a = dOff(mStart(m)), f = (mStart(m).getDay() - A.wk0() + 7) % 7, n = new Date(2026, m + 1, 0).getDate(), r = Math.ceil((f + n) / 7); return Array.from({ length: r * 7 }, (_, i) => a - f + i); }, wdays = () => WD.map((_, i) => WD[(i + A.wk0()) % 7]);
const sum = a => a.reduce((x, y) => x + y, 0), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), by = f => (a, b) => f(a) < f(b) ? -1 : f(a) > f(b) ? 1 : 0;

/* ---------- data in: the app's lists as the pages read them ---------- */
const arr = x => Array.isArray(x) ? x : [], KINDS = { ai: 'Claude and AI', code: 'Coding', gym: 'Gym', life: 'Life', other: 'Other' }, VERD = { good: 'Worth trying', mixed: 'Take one idea', bad: 'Skip it', unsure: 'Not yet' };
const okC = c => /^#[0-9a-f]{3,8}$/i.test(c || '') ? c : '#7d7a74';
let D = null, was = null;
function load() {
  const day0 = T0.getTime(), P = {}, S = A.live('steps').filter(A.inList).sort((a, b) => (a.order || 0) - (b.order || 0) || (a.createdAt || 0) - (b.createdAt || 0)), ago = ms => Math.max(0, -dOff(new Date(ms || Date.now())));
  const pj = A.live('projects').sort((a, b) => (a.order || 0) - (b.order || 0) || (a.createdAt || 0) - (b.createdAt || 0)).map(p => P[p.id] = { id: p.id, n: p.name || 'Untitled', c: okC(A.pColor(p)), st: STS[p.status] ? p.status : 'next', area: p.area || '', pr: p.priority || '', mk: p.mark || '', due: p.target ? dN(p.target) : null, ago: ago(p.updatedAt), what: p.summary || '', notes: p.notes || '', links: (p.links || []).map(l => ({ ...l })), o: p.order || 0, steps: [], log: [] });
  A.live('log').filter(l => P[l.project]).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).forEach(l => P[l.project].log.push({ id: l.id, t: l.text || '', d: -ago(l.createdAt || l.updatedAt) }));
  const life = [], ideas = [];
  S.forEach((s, i) => {
    if (s.project === A.INBOX) { if (!s.done) ideas.push({ id: s.id, t: s.text || 'Untitled idea', no: s.notes || '', v: 0, d: -ago(s.createdAt), p: P[s.about] || null, o: s.order || 0, raw: s }); return; }
    const p = P[s.project] || null; (p ? p.steps : life).push({ id: s.id, t: s.text || 'Untitled', done: !!s.done, due: s.due ? dN(s.due) : null, time: s.due && s.time ? A.hm2m(s.time) : undefined, no: s.notes || '', lk: s.link || '', p, o: s.order || 0, o2: s.todayO ?? null, lo: s.listO ?? null, i, jt: !!s.done && (s.doneAt || 0) >= day0, at: s.doneAt || 0 });
  });
  A.live('ideas').filter(i => i.audio && !i.done).forEach(i => ideas.push({ id: i.id, t: i.text || A.voiceName(i).replace(' \u00b7 ', ', '), no: i.notes || '', v: i.dur || 1, wv: String(i.wave || ''), d: -ago(i.createdAt), p: P[i.about] || null, o: A.ideaKey(i), raw: i }));
  ideas.sort((a, b) => a.o - b.o || b.d - a.d);
  /* an idea that was never moved goes in the shortest column; its place is only saved once it is dragged */
  const h = [0, 0, 0, 0], tall = i => 96 + Math.ceil(i.t.length / 26) * 25 + Math.ceil(i.no.length / 36) * 21 + (i.v ? 36 : 0);
  ideas.forEach(i => { i.col = i.raw.col >= 0 && i.raw.col < 4 ? i.raw.col : -1; if (i.col >= 0) h[i.col] += tall(i); }); ideas.forEach(i => { if (i.col < 0) { i.col = h.indexOf(Math.min(...h)); h[i.col] += tall(i); } delete i.raw; });
  /* finds: videos and pages saved to look at later. What was read about each, and whether it holds up, is written by whoever read it, never here */
  const finds = A.live('finds').filter(f => f.id !== 'find-box').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).map(f => ({ id: f.id, t: f.text || '', u: A.safeUrl(f.url), who: f.who || '', cap: f.cap || '', len: +f.len || 0, hue: +(f.hue ?? -1), sum: f.sum || '', pts: arr(f.points), kind: KINDS[f.kind] ? f.kind : '', lks: arr(f.links).filter(l => l && A.safeUrl(l.u)), st: f.state || '', why: f.why || '', ck: f.check && VERD[f.check.v] ? { v: f.check.v, t: f.check.t || '', real: f.check.real || '', miss: f.check.miss || '', todo: f.check.todo || '', lks: arr(f.check.links).filter(l => l && (A.safeUrl(l.u) || l.w)) } : null, pick: ['keep', 'try', 'drop'].includes(f.pick) ? f.pick : '', want: !!f.want, old: Date.now() - Math.max(f.createdAt || 0, f.at || 0, f.check ? f.check.at || 0 : 0) > 30 * 864e5, no: f.notes || '', p: P[f.about] || null, d: -ago(f.createdAt) }));
  D = { pj, life, ideas, finds, on, todo: () => D.life.concat(...D.pj.map(p => p.steps)), ...gym() };
  was = picture(); return D;
}
const data = () => D || load();

/* ---------- data out: a picture of every field that can change here, compared with the one taken when it was loaded ---------- */
function picture() {
  const o = { steps: {}, ideas: {}, projects: {}, log: {}, finds: {} };
  D.pj.forEach(p => { o.projects[p.id] = { name: p.n, color: p.c, status: p.st, area: p.area, priority: p.pr, mark: p.mk, target: p.due === null ? '' : dS(p.due), summary: p.what, notes: p.notes, order: p.o, links: p.links.map(l => ({ ...l })) }; p.log.forEach(l => { o.log[l.id] = { text: l.t, project: p.id }; }); });
  D.todo().forEach(t => { o.steps[t.id] = { text: t.t, project: t.p ? t.p.id : A.LIFE, due: t.due === null ? '' : dS(t.due), time: t.due === null || t.time === undefined ? '' : A.m2hm(t.time), notes: t.no, link: t.lk, done: t.done, order: t.o, todayO: t.o2, listO: t.lo }; });
  D.ideas.forEach(i => { o[i.v ? 'ideas' : 'steps'][i.id] = { text: i.t, notes: i.no, about: i.p ? i.p.id : '', order: i.v ? i.o + 1e13 : i.o, col: i.col, ...(i.v ? {} : { project: A.INBOX }) }; });
  D.finds.forEach(f => { o.finds[f.id] = { text: f.t, url: f.u, notes: f.no, pick: f.pick, about: f.p ? f.p.id : '' }; });
  return o;
}
const FRESH = { steps: () => ({ done: false, doneAt: 0, due: '', notes: '', link: '' }), projects: () => ({ pinned: false, tags: [], now: '', start: '' }), log: () => ({}), ideas: () => ({}), finds: () => ({ state: '' }) };
/* writes what changed and returns the way back, or null when nothing did */
function commit() {
  if (!D) return null; const is = picture(), back = [], t = A.now();
  for (const c in is) {
    for (const id of new Set([...Object.keys(was[c]), ...Object.keys(is[c])])) {
      const a = was[c][id], b = is[c][id], x = A.D[c][id]; let f = {};
      if (!b) { if (!x || x.deleted) continue; f = { deleted: true }; }
      else if (!a) { if (x) f = { ...b, deleted: false }; else { A.D[c][id] = { id, createdAt: t, ...FRESH[c](), ...b, updatedAt: t }; back.push([c, id, { deleted: true }]); if (b.project) touch(b.project, t); continue; } }
      else { for (const k in b) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) f[k] = b[k]; if (!Object.keys(f).length) continue; if (!x) continue; }
      if (c === 'steps' && 'done' in f) f.doneAt = f.done ? t : 0;
      /* on another day the old places in Today and in the lists mean nothing */
      if (c === 'steps' && 'due' in f) { if (!('todayO' in f)) f.todayO = null; if (!('listO' in f)) f.listO = null; }
      const old = {}; for (const k in f) old[k] = k === 'deleted' ? !!x.deleted : x[k] === undefined ? null : x[k];
      back.push([c, id, old]); if (x.project) touch(x.project, t); Object.assign(x, f, { updatedAt: t }); if (f.project) touch(f.project, t);
    }
  }
  if (!back.length) return null; was = is; D = null; save(); return back;
}
const touch = (id, t) => { const p = A.D.projects[id]; if (p) p.updatedAt = t; };
/* our own saves tell the look that something changed; it already knows */
let own = false; const save = () => { own = true; A.changed(); own = false; };
const goBack = back => { const t = A.now(); back.slice().reverse().forEach(([c, id, f]) => { const x = A.D[c][id]; if (x) { Object.assign(x, f, { updatedAt: t }); if (x.project) touch(x.project, t); } }); D = null; save(); };
const newId = () => A.uid(), minO = L => Math.min(0, ...L.map(x => x.o)) - 10, maxO = L => Math.max(0, ...L.map(x => x.o)) + 10;
const addTask = (d, t, p, o = {}) => { const x = { id: newId(), t, done: false, due: null, no: '', lk: '', p: p || null, o2: null, lo: null, i: 0, jt: false, at: 0, ...o }; const L = p ? p.steps : d.life; x.o = maxO(L); L.push(x); return x; };
const addIdea = (d, t, p) => { const x = { id: newId(), t, no: '', v: 0, d: 0, p: p || null, o: minO(d.ideas), col: 0 }; d.ideas.unshift(x); return x; };
/* a link already saved is not saved twice: it comes back to the new ones */
const addFind = (d, u) => { const old = d.finds.find(f => A.linkKey(f.u) === A.linkKey(u)); if (old) { old.pick = ''; return old; } const x = { id: newId(), t: '', u, who: '', sum: '', pts: [], kind: '', lks: [], st: '', why: '', ck: null, pick: '', want: false, old: false, no: '', p: null, d: 0 }; d.finds.unshift(x); return x; };
/* a text that is only a link, or a link with a few words an app put around it when sharing */
const linkIn = v => { const m = /https?:\/\/[^\s<>"]+/i.exec(v); return m && v.replace(m[0], '').trim().length < 90 ? A.safeUrl(m[0].replace(/[).,]+$/, '')) : ''; };
const addProj = (d, n, o = {}) => { const x = { id: newId(), n, c: SWATCH[d.pj.length % 12], st: 'next', area: '', pr: '', mk: '', due: null, ago: 0, what: '', notes: '', links: [], steps: [], log: [], o: minO(d.pj), ...o }; d.pj.unshift(x); return x; };

/* ---------- where a to-do sits: Today shares its order with the phone (todayO), the other lists use listO ---------- */
const keyT = t => t.o2 ?? (t.due !== null && t.due < 0 ? 3002 + (t.due + 400) / 1e3 + t.i / 1e7 : t.time !== undefined ? 3010 + t.time : 6000 + t.i / 1e3);
const keyL = t => t.lo ?? (t.due === null ? 9e9 + t.i : (Math.round(at0(t.due) / DAY) * 1e4 + (t.time ?? 2000)));
const inToday = L => L.slice().sort(by(keyT)), inLater = L => L.slice().sort(by(keyL)), inNext = L => L.slice().sort((a, b) => a.due - b.due || keyL(a) - keyL(b));
/* gives the moved thing a place between its neighbours, and numbers the whole list again only when there is no room */
function settle(L, i, get, set) { const a = i ? get(L[i - 1]) : null, b = i < L.length - 1 ? get(L[i + 1]) : null, v = a === null ? b === null ? get(L[i]) : b - 1 : b === null ? a + 1 : (a + b) / 2; if ((a === null || v > a) && (b === null || v < b)) set(L[i], v); else L.forEach((x, k) => set(x, k * 10)); }

/* ---------- events: read a month at a time from the app, which already has the Google ones ---------- */
let EV = new Map(); const gone = new Map(), HERE = 'here';
const evOf = (q, d) => { const a = new Date(q.s), b = new Date(q.e), d0 = dN(q.d0), d1 = dN(q.d1), s0 = a.getHours() * 60 + a.getMinutes(), len = Math.max(1, Math.round((q.e - q.s) / 6e4));
  return { id: q.key, t: q.title, d, d0, d1, s: d > d0 || q.allDay ? 0 : s0, e: d < d1 || q.allDay ? 1440 : d === d0 ? Math.min(1440, s0 + len) : b.getHours() * 60 + b.getMinutes() || 1440, s0, len, ad: !!q.allDay, w: q.place || '', no: q.notes || '', rep: q.src === 'l' ? q.rep || '' : '', un: realDay(q.until) ? q.until : '', fr: q.first ? dN(q.first) : d0, rec: !!q.rec, g: q.src === 'g', gm: !!q.gm, ro: !!q.ro, c: q.cal || HERE, k: okC(q.color), src: q }; };
const blk = d => Math.floor(d / 32);
function on(d) { const b = blk(d); let m = EV.get(b); if (!m) { m = {}; for (const q of A.occs(dS(b * 32), dS(b * 32 + 31))) { if (gone.has(q.key)) continue; for (let i = Math.max(b * 32, dN(q.d0)), z = Math.min(b * 32 + 31, dN(q.d1)); i <= z; i++) (m[i] = m[i] || []).push(evOf(q, i)); } for (const k in m) m[k].sort((x, y) => y.ad - x.ad || x.s - y.s || y.e - x.e); EV.set(b, m); } return m[d] || []; }
const timed = d => on(d).filter(e => !e.ad);
/* an event's key and its day. A Google calendar's id is an email address, so only the last @ divides them.
   An event is found by these two. One added here gets a new key once Google has it */
const evCut = x => { const i = x.lastIndexOf('@'); return [x.slice(0, i), +x.slice(i + 1)]; };
/* an event that moved to Google while its details were open is found there */
const evFind = x => { const [key, d] = evCut(x), own = key[0] === 'l' && A.D.events[key.split('|')[1]]; if (own && own.deleted && on(d).some(e => e.id === key)) EV = new Map(); const L = on(d); return L.find(e => e.id === key) || (key[0] === 'l' && L.find(e => e.g && [e.src.gid, e.src.rec].includes(A.gid(key.split('|')[1])))) || (key[0] === 'g' && L.find(e => e.src.rec && key.endsWith('|' + e.src.rec))) || null; }, evKey = e => e.id + '@' + e.d;
const push = () => { if (!A.gOn()) return; A.gRefresh(true); setTimeout(() => { if (A.live('events').some(e => e.toGoogle)) A.gRefresh(true); }, 5000); };
const fields = e => ({ title: e.t, date: dS(e.d0), endDate: dS(e.ad ? e.d1 : e.d0), allDay: e.ad, start: A.m2hm(e.s0), end: A.m2hm(Math.min(1439, e.s0 + e.len)), repeat: e.rep, until: e.rep ? e.un || '' : '', place: e.w, notes: e.no });
const addEvent = o => { const id = A.uid(), e = { t: 'New event', d0: 0, d1: 0, ad: false, s0: 540, len: 60, rep: '', w: '', no: '', ...o }; A.D.events[id] = { id, createdAt: A.now(), updatedAt: A.now(), toGoogle: A.gOn() ? A.gDefault() : '', ...fields(e) }; EV = new Map(); save(); push(); return 'l|' + id + '|' + dS(e.d0) + '@' + e.d0; };
const gErr = e => { A.toast(e && e.expired ? 'Google needs you to connect again. Open the settings at the top' : 'Google didn\u2019t save that'); D = null; };
/* changes an event here at once, and on Google when it lives there. Returns [where it is now, the way back] */
function saveEvent(e, o) {
  const x = fields({ ...e, ...o }), same = !('d0' in o || 's0' in o || 'len' in o || 'ad' in o); if (!x.allDay || x.endDate < x.date) x.endDate = x.date;
  if (e.g) { const q = e.src, old = fields(e); A.gSave(q, x, same).catch(gErr); EV = new Map(); return [q.key + '@' + dN(x.date), () => { A.gSave(q, old, same).catch(gErr); EV = new Map(); }]; }
  const id = e.id.split('|')[1], r = A.D.events[id]; if (!r) return [evKey(e), null]; const shift = dN(x.date) - e.d0;
  /* a repeating event moves as a whole */
  if (r.repeat) { x.date = A.addDays(r.date, shift); x.endDate = A.addDays(r.endDate && r.endDate >= r.date ? r.endDate : r.date, shift); if (x.until && x.until < x.date) x.until = x.date; if (shift && r.skip && (r.repeat === 'monthly' || r.repeat === 'weekly' && shift % 7)) x.skip = r.skip.map(d => A.addDays(d, shift)); }
  if (same) { x.start = r.start; x.end = r.end; } const old = {}; for (const k in x) old[k] = r[k] ?? ''; const put = f => { Object.assign(r, f, { updatedAt: A.now() }); EV = new Map(); save(); if (r.toGoogle) push(); }; put(x);
  return ['l|' + id + '|' + dS(e.d0 + shift) + '@' + (e.d0 + shift), () => put(old)];
}
/* the rule of a repeating Google event: null while it is asked for */
const RULE = new Map(), ruleOf = e => { const k = e.src.rec; if (typeof k !== 'string' || !k) return null; const r = RULE.get(k); if (r && Date.now() - r.at < 6e4) return r.v; RULE.set(k, { at: Date.now(), v: r ? r.v : null }); A.gSeries(e.src).then(v => { RULE.set(k, { at: Date.now(), v }); render(); }, () => {}); return r ? r.v : null; };
/* how often an event repeats and its last day, here or on Google. Returns the same as saveEvent */
function saveRepeat(e, o) {
  if (!e.g) return saveEvent(e, { rep: e.rep, un: e.un, ...o, ...(o.un ? { un: o.un < dS(e.fr) ? dS(e.fr) : o.un } : {}) });
  const q = e.src, k = typeof q.rec === 'string' && q.rec, p = A.gRepeat(q, { ...('rep' in o ? { rep: o.rep } : {}), until: o.un || '' }); if (k && RULE.get(k) && RULE.get(k).v) RULE.set(k, { at: Date.now(), v: { ...RULE.get(k).v, until: o.un || '', times: 0 } }); p.catch(x => { RULE.delete(k); gErr(x); });
  return [evKey(e), () => { RULE.delete(k); p.then(rules => A.gRepeat(q, { rules })).catch(gErr); }];
}
const untl = s => { const n = dN(s); return MN[at0(n).getMonth()] + ' ' + at0(n).getDate() + yr(at0(n)); };
/* one day of a repeating event, or all of it. A Google event is only deleted once its Undo has passed */
function dropEvent(e, one) {
  EV = new Map(); if (e.g) { gone.set(e.id, setTimeout(() => reallyGone(e.id), 7000)); return () => { clearTimeout(gone.get(e.id)); gone.delete(e.id); EV = new Map(); }; }
  const r = A.D.events[e.id.split('|')[1]], put = f => { Object.assign(r, f, { updatedAt: A.now() }); EV = new Map(); save(); }; if (one) { const old = r.skip || []; put({ skip: [...old, dS(e.d0)] }); return () => put({ skip: old }); } put({ deleted: true }); return () => put({ deleted: false });
}
const reallyGone = key => { clearTimeout(gone.get(key)); Promise.resolve(A.deleteEvent(key)).finally(() => { gone.delete(key); EV = new Map(); }); };
/* the calendars you can show and hide on the Calendar page */
const CALS = () => { const g = A.gOn() ? A.stG().cals.filter(c => !(A.ui.gHide || {})[c.id]).map(c => [c.id, c.name, okC(c.color)]) : []; return A.live('events').length || !g.length ? [[HERE, g.length ? 'Only in this app' : 'This app', '#3d9ccf'], ...g] : g; };

/* ---------- gym: finished workouts, every lift over time, and what comes next ---------- */
const GROUPS = ['Back', 'Chest', 'Shoulders', 'Arms', 'Legs', 'Core'], REPS = s => { const m = String(s || '').match(/(\d+)(?:\D+(\d+))?/); return m ? +(m[2] || m[1]) : 0; };
const lb = () => A.unit(), nm = x => A.exOf(x).name, kd = x => A.exOf(x).kind, stepW = () => lb() === 'kg' ? 2.5 : 5;
/* what a set shows: the weight, or what was done without one */
const setW = (k, q) => k === 't' ? A.fmtN(q.t) + ' min' : q.w ? (k === 'b' ? '+' : '') + A.fmtN(q.w) + ' ' + lb() : k === 'b' ? 'Body' : 'No weight', setR = (k, q) => k === 't' ? q.d ? A.fmtN(q.d) + ' ' + A.dist() : '' : A.fmtN(q.r) + (q.r === 1 ? ' rep' : ' reps'), repsOf = v => v.k === 't' ? v.sets.map(q => A.fmtN(q.t)).join(', ') + ' min' : v.sets.map(q => A.fmtN(q.r)).join(', ') + ' reps';
const fmtV = (l, v) => l.m === 'w' ? (l.k === 'b' ? '+' : '') + A.fmtN(v) + ' ' + lb() : l.m === 'r' ? A.fmtN(v) + (v === 1 ? ' rep' : ' reps') : A.fmtN(v) + ' min';
let GC = null, GK = '';
function gym() {
  const W = A.doneWorkouts(), R = A.routinesList(), key = [TD, lb(), W.length, ...[W, R, A.live('exercises')].map(L => L.reduce((m, x) => Math.max(m, x.updatedAt || 0), 0)), R.length].join(); if (key === GK) return GC; GK = key;
  const wo = W.slice().reverse().map((w, wi) => ({ id: w.id, wi, d: dN(A.wDay(w)), r: w.routine || '', n: w.name || 'Workout', min: Math.max(1, Math.round((w.end - w.start) / 6e4)), it: (w.items || []).map(i => ({ x: i.ex, k: kd(i.ex), sets: A.doneSets(i).map(s => ({ w: Math.max(0, A.num(s.w)), r: A.num(s.r), t: A.num(s.t), d: A.num(s.d) })) })).filter(i => i.sets.length) })), byX = {};
  wo.forEach(w => w.it.forEach(i => (byX[i.x] = byX[i.x] || []).push({ d: w.d, wi: w.wi, k: i.k, sets: i.sets })));
  const plan = x => { for (const r of R) { const i = (r.items || []).find(q => q.ex === x); if (i) return i; } return null; };
  const lifts = Object.entries(byX).map(([x, all]) => { const k = kd(x), m = k === 't' ? 't' : k === 'b' && !all.slice(-3).some(v => v.sets.some(q => q.w > 0)) ? 'r' : all.some(v => v.sets.some(q => q.w > 0)) ? 'w' : 'r', V = all.map(v => ({ ...v, v: m === 't' ? sum(v.sets.map(q => q.t)) : Math.max(...v.sets.map(q => q[m])) })).filter(v => v.v > 0), L = V.length ? V[V.length - 1] : null; if (!L) return null;
    let same = 0; for (let i = V.length - 1; i >= 0 && V[i].v === L.v; i--) same++; const Y = V.filter(v => v.d > -365), F = Y[0] || L; return { x, k, m, n: nm(x), g: A.exOf(x).muscle || '', V, v: L.v, same, stuck: m !== 't' && same >= 5, gain: Math.round((L.v - F.v) * 100) / 100, since: F.d, hi: REPS((plan(x) || {}).reps) }; }).filter(Boolean);
  /* the next workout: the planned one in the next seven days, else the routine that has waited longest */
  let next = null; const did = r => wo.some(w => w.d === 0 && w.r === r); for (let d = 0; d < 8 && !next; d++) { const r = A.plannedOn(dS(d)); if (r && !(d === 0 && did(r))) next = { d, r: A.get('routines', r) }; } if (!next && R.length) next = { d: null, r: R.slice().sort(by(r => A.lastDone(r.id)))[0] };
  const load = {}; wo.filter(w => w.d > -7).forEach(w => w.it.forEach(i => { const m = A.musOf(i.x); m.main.forEach(q => load[q] = (load[q] || 0) + i.sets.length); m.helps.forEach(q => load[q] = (load[q] || 0) + i.sets.length / 2); }));
  const wk = Array.from({ length: 12 }, (_, i) => { const e = -7 * (11 - i), o = { s: e - 6, e }; GROUPS.forEach(g => o[g] = 0); wo.filter(w => w.d >= e - 6 && w.d <= e).forEach(w => w.it.forEach(t => { const g = A.exOf(t.x).muscle; if (g in o) o[g] += t.sets.length; })); return o; });
  return GC = { wo, lifts, next, load, wk, routines: R, rest: GROUPS.map(g => { const l = wo.filter(w => w.it.some(t => A.exOf(t.x).muscle === g)); return [g, l.length ? -l[l.length - 1].d : null]; }) };
}
/* what to put on the bar: the planned weight, else a little more once every set reached the top of its reps */
function nextW(l, item) { if (item && item.w !== undefined && item.w !== '' && item.w !== null && A.num(item.w) > 0) return (l && l.k === 'b' ? '+' : '') + A.fmtN(A.num(item.w)) + ' ' + lb(); if (!l) return ''; const L = l.V[l.V.length - 1], hi = REPS(item && item.reps) || l.hi; if (l.m === 'r') return A.fmtN(l.v + 1) + ' reps'; if (l.m === 't') return fmtV(l, l.v); const top = L.sets.filter(q => q.w === l.v); return fmtV(l, hi && top.every(q => q.r >= hi) ? l.v + stepW() : l.v); }

/* ---------- small pieces the pages are made of ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PATH = { mark: 'M7 4h10a1.500 1.500 0 0 1 1.500 1.500V20l-6.500-4.500L5.500 20V5.500A1.500 1.500 0 0 1 7 4z', home: 'M4 11l8-7 8 7v8a1.500 1.500 0 0 1-1.500 1.500H15v-6H9v6H5.500A1.500 1.500 0 0 1 4 19z', pen: 'M4 20h4L19 9a2.100 2.100 0 0 0-3-3L5 17zM14 8l3 3', minus: 'M5 12h14', set: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', play: 'M8 5v14l11-7z', stop: 'M7 7h10v10H7z', x: 'M6 6l12 12M18 6L6 18', find: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l5 5', ok: 'M5 12.500l4.500 4.500L19 7.500', back: 'M14 5l-7 7 7 7', next: 'M10 5l7 7-7 7', plus: 'M12 5v14M5 12h14', pin: 'M12 21s7-6.500 7-11.500a7 7 0 0 0-14 0C5 14.500 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5', mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4', link: 'M9 15l6-6M10 6l1-1a4 4 0 0 1 6 6l-1 1M14 18l-1 1a4 4 0 0 1-6-6l1-1', card: 'M3 6h18v12H3zM3 10h18', idea: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 11c.5.500.5 1 .5 1.500h6c0-.5 0-1 .5-1.500A6 6 0 0 0 12 3z', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', lift: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12' };
const ic = (n, s = 18) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATH[n]}"/></svg>`;
const A1 = (a, x = '') => `data-a="${a}" data-x="${esc(x)}"`;
const btn = (a, x, h, c = '', l = '', at = '') => `<button type="button" class="${c}" ${A1(a, x)} ${at}${l ? ` aria-label="${esc(l)}"` : ''}>${h}</button>`;
const seg = (a, o, cur) => `<div class="seg" role="tablist">${o.map(([k, t, n]) => `<button type="button" role="tab" aria-selected="${k === cur}" class="${k === cur ? 'on' : ''}" ${A1(a, k)}>${t}${n !== undefined ? ` <i>${n}</i>` : ''}</button>`).join('')}</div>`;
const card = (h, body, c = '', right = '', st = '') => `<section class="card ${c}"${st ? ` style="${st}"` : ''}>${h || right ? `<header><h2>${h}</h2>${right}</header>` : ''}${body}</section>`;
const empty = (t, d) => `<div class="none"><b>${t}</b><span>${d}</span></div>`;
const dot = c => `<i class="dot" style="background:${c}"></i>`;
const tip = (t, ...l) => `data-tip="${esc([t, ...l].join('|'))}"`;
const f1 = n => +n.toFixed(1), nice = v => { if (v <= 0) return [1, 1]; const p = Math.pow(10, Math.floor(Math.log10(v))), t = [.2, .25, .5, 1, 2, 2.5, 5].map(q => q * p).find(q => v / q <= 4) || p * 5; return [t, Math.ceil(v / t - 1e-9) * t]; };
/* a chart is drawn, its place measured, then drawn again to fit exactly */
const FIT = {}; let CK = '', CN = 0; const fit = (w, h) => FIT[CK + CN] || [w, h], wrapC = (w, h, g) => `<div class="chw" data-c="${CK + CN++}" data-s="${w},${h}"><svg class="ch" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${g}</svg></div>`;
/* a line with a quiet comparison: pts [x 0..1, value, title, extra] */
function curve(P, w, h, fmt, o = {}) { [w, h] = fit(w, h); const L = o.l ?? 46, T = 10, bt = 26, ph = h - T - bt, vals = P.map(p => p[1]).concat((o.ref || []).map(p => p[1])), hi = Math.max(...vals), lo = o.zero === false ? Math.min(...vals) : 0, tk = nice(hi - lo || hi || 1)[0], b0 = o.zero === false ? Math.floor(lo / tk) * tk : 0, mx = Math.max(b0 + tk, Math.ceil(hi / tk - 1e-9) * tk), X = u => L + (w - L - 10) * u, Y = v => T + ph * (1 - (v - b0) / (mx - b0)); let g = ''; for (let v = b0; v <= mx + 1e-6; v += tk) g += `<line class="gd" x1="${L}" x2="${w}" y1="${f1(Y(v))}" y2="${f1(Y(v))}"/><text x="${L - 8}" y="${f1(Y(v) + 4)}" text-anchor="end">${fmt(v)}</text>`;
  const dd = (Q, step) => Q.map((p, i) => (i ? (step ? `H${f1(X(p[0]))}V` : `L${f1(X(p[0]))} `) : `M${f1(X(p[0]))} `) + f1(Y(p[1]))).join(''), d = dd(P, o.step), z = P[P.length - 1]; if (o.ref) g += `<path class="rf" d="${dd(o.ref)}"/>`; const u = 'g' + (curve.n = (curve.n || 0) + 1); g += `<defs><linearGradient id="${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.c || 'var(--acc)'}" stop-opacity=".34"/><stop offset="1" stop-color="${o.c || 'var(--acc)'}" stop-opacity="0"/></linearGradient></defs><path d="${d}V${f1(Y(b0))}H${f1(X(P[0][0]))}z" fill="url(#${u})"/><path class="ln" d="${d}" style="stroke:${o.c || 'var(--acc)'}"/><circle cx="${f1(X(z[0]))}" cy="${f1(Y(z[1]))}" r="4.500" fill="${o.c || 'var(--acc)'}"/>`;
  (o.x || []).forEach(([u0, t], i, a) => g += `<text x="${f1(X(u0))}" y="${h - 6}" text-anchor="${u0 < .02 ? 'start' : u0 > .98 ? 'end' : 'middle'}">${t}</text>`); P.forEach((p, i) => { const a = i ? (X(P[i - 1][0]) + X(p[0])) / 2 : X(p[0]) - 8, b = i < P.length - 1 ? (X(P[i + 1][0]) + X(p[0])) / 2 : X(p[0]) + 10; g += `<g class="pt" ${tip(p[2], fmt(p[1]), ...(p[3] ? [].concat(p[3]) : []))}><rect class="hit" x="${f1(a)}" y="0" width="${f1(b - a)}" height="${h - bt}"/><line x1="${f1(X(p[0]))}" x2="${f1(X(p[0]))}" y1="${T}" y2="${h - bt}"/><circle cx="${f1(X(p[0]))}" cy="${f1(Y(p[1]))}" r="5" fill="${o.c || 'var(--acc)'}"/></g>`; }); return wrapC(w, h, g); }
const spark = (V, w = 84, h = 28, c = 'var(--acc)') => { const lo = Math.min(...V), hi = Math.max(...V), r = hi - lo || 1; return `<svg class="sp" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${V.map((v, i) => (i ? 'L' : 'M') + f1(2 + (w - 4) * i / Math.max(1, V.length - 1)) + ' ' + f1(h - 3 - (h - 6) * (v - lo) / r)).join('')}" style="stroke:${c}"/></svg>`; };
/* the muscle map: the same points and shapes as the app's, with rounder corners */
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

const rp = P => { const n = P.length, m = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; return P.map((p, i) => { const a = m(p, P[(i + n - 1) % n], .3), b = m(p, P[(i + 1) % n], .3); return (i ? 'L' : 'M') + a.map(f1).join(' ') + 'Q' + p.map(f1).join(' ') + ' ' + b.map(f1).join(' '); }).join('') + 'z'; };
const BODY = Object.fromEntries([['f', B_FRONT], ['b', B_BACK]].map(([k, l]) => [k, l.map(([n, m, s]) => [n, m, rp(s.split(' ').map(q => BV[q]))])]));
/* one thin line around the whole figure: every part drawn with a wide edge, with the figure itself cut out of it */
let OLN = 0; const outline = k => { const P = BODY[k].map(q => `<path d="${q[2]}"/>`).join(''), two = `<g>${P}</g><g transform="matrix(-1 0 0 1 200 0)">${P}</g>`, id = 'bo' + ++OLN; return `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="-10" width="200" height="460"><rect x="0" y="-10" width="200" height="460" fill="#fff"/><g fill="#000" stroke="#000" stroke-width="6.4" stroke-linejoin="round">${two}</g></mask><g class="ol" mask="url(#${id})">${two}</g>`; };
/* lv: how much each muscle did. mode: 'plain' says nothing, 'press' makes every muscle a button for its group */
const body = (lv, mx, h, sides = 'fb', mode = '') => `<svg class="bd" style="height:${h}px" viewBox="${sides.length > 1 ? '14 0 366 440' : '14 0 172 440'}">${[...sides].map((s, i) => { const g = BODY[s].map(([, m, d]) => { const v = m ? lv[m] || 0 : 0; return `<path d="${d}" class="${m ? 'ms' : 'pl'}" ${m ? `style="--f:${v ? f1(.25 + .75 * Math.min(1, v / mx)) : 0}" ${mode === 'press' ? A1('mg', GOF[m]) : mode ? '' : tip(A.GY_MN[m], v ? f1(v) + ' sets in 7 days' : 'Not trained in 7 days')}` : ''}/>`; }).join(''); return `<g transform="translate(${i * 194} 0)">${outline(s)}<g>${g}</g><g transform="matrix(-1 0 0 1 200 0)">${g}</g></g>`; }).join('')}</svg>`;
/* ---------- rows ---------- */
const task = (t, o = {}) => { const late = !t.done && t.due !== null && t.due < 0; return `<div class="row task${t.done ? ' dn1' : ''}${o.on ? ' on' : ''}" role="button" tabindex="0" ${A1('op', 't:' + t.id)} ${o.d === 0 ? '' : drg('t', t.id)}>${btn('tick', t.id, ic('ok', 13), 'ck' + (t.done ? ' on' : ''), (t.done ? 'Not done: ' : 'Done: ') + t.t)}<span class="gr"><span class="nm" data-n="${t.id}">${esc(t.t)}</span>${o.p !== 0 && t.p ? `<span class="mu sub">${dot(t.p.c)}${esc(t.p.n)}</span>` : ''}</span>${t.lk ? `<span class="mu hn" aria-label="Has a link">${ic('link', 14)}</span>` : ''}${t.no ? `<span class="mu hn" aria-label="Has a note">${ic('note', 14)}</span>` : ''}${o.w !== 0 && t.due !== null && !t.done ? `<span class="${late ? 'late' : 'mu'}" data-w="${t.id}">${late ? (t.due === -1 ? '1 day late' : -t.due + ' days late') : t.time !== undefined ? (t.due > 1 ? sW(t.due) + ', ' : t.due === 1 && o.w !== 1 ? 'Tomorrow, ' : '') + T12(t.time) : dayName(t.due)}</span>` : ''}</div>`; };
const evA = e => A1('ev', evKey(e));
const mini = (m, sel, a) => `<div class="mm">${wdays().map(c => `<span class="mu">${c[0]}</span>`).join('')}${mGrid(m).map(d => { const inm = mOf(at0(d)) === m; return btn(a, d, `${at0(d).getDate()}${inm && on(d).length ? '<i></i>' : ''}`, `${inm ? '' : 'om '}${d === 0 ? 'td ' : ''}${d === sel ? 'on' : ''}`, dayName(d)); }).join('')}</div>`;

/* ---------- opening and editing: the panel for one to-do, idea or event, the menus of a project, and dragging ---------- */
Object.assign(PATH, { trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', up: 'M12 19V5M6 11l6-6 6 6', note: 'M5 7h14M5 12h14M5 17h8', flag: 'M6 21V4h11l-2 4 2 4H6', down: 'M6 9l6 6 6-6', go: 'M7 17L17 7M9 7h8v8' });
const SWATCH = ['#c7744d', '#b85450', '#c06c8a', '#8a5c9e', '#8b85c9', '#5b7bb5', '#3e5c8a', '#3e8e8a', '#6f9a6a', '#8f8a45', '#c19a3e', '#7d7a74'], STS = { doing: 'Now', next: 'Next', someday: 'Someday', done: 'Done' }, PRI = { low: 'Low', med: 'Medium', high: 'High', urgent: 'Urgent' }, FLAGS = ['Needs check', 'Waiting', 'Blocked'], AREAS = ['Build', 'Content', 'Startup', 'Career', 'School', 'Personal'];
/* text you can change in place: it looks like plain text and grows with what is in it */
const edit = (i, v, ph, c = '') => `<label class="ed ${c}"><span>${esc(v || ph)}</span><input data-i="${i}" data-ed value="${esc(v)}" placeholder="${esc(ph)}" aria-label="${esc(ph)}" autocomplete="off" spellcheck="false"></label>`;
const area = (i, v, ph, c = '') => `<label class="ed ar ${c}"><span>${esc(v || ph)}\u200b</span><textarea data-i="${i}" data-ed rows="1" placeholder="${esc(ph)}" aria-label="${esc(ph)}" spellcheck="false">${esc(v)}</textarea></label>`;
const drg = (k, id) => `data-d="${esc(id)}" data-k="${k}"`, zone = (k, z, h, c = '') => `<div class="zn ${c}" data-z="${z}" data-k="${k}">${h}</div>`;
const openS = p => p.steps.filter(s => !s.done);
const lenV = v => Math.floor(v / 60) + ':' + String(Math.round(v % 60)).padStart(2, '0');
/* a voice idea: play it, and see how loud it was */
const wave = (i, n) => { const on = A.playing(i.id), w = i.wv || '3'; return `<div class="wv"><button type="button" class="pl" ${A1('play', i.id)} aria-label="${on ? 'Stop' : 'Play'}">${ic(on ? 'stop' : 'play', 16)}</button><span>${Array.from({ length: n }, (_, j) => `<i style="height:${f1(3 + 2.3 * (+w[Math.floor(j * w.length / n)] || 1))}px"></i>`).join('')}</span><span class="mu">${lenV(i.v)}</span></div>`; };
/* "3pm", "3:30", "15:00". Without am or pm, 1 to 7 is the afternoon */
const readT = s => { const m = /^\s*(\d{1,2})(?:[:.]?(\d\d))?\s*([ap])?\.?m?\.?\s*$/i.exec(s); if (!m) return null; let h = +m[1]; const n = +(m[2] || 0), a = (m[3] || '').toLowerCase(); if (h > 23 || n > 59 || a && (h > 12 || !h)) return null; if (a) h = h % 12 + (a === 'p' ? 12 : 0); else if (h > 0 && h < 8 && !/^\s*0/.test(s)) h += 12; return h * 60 + n; };
const dueW = t => t.due === null ? 'No date' : t.due < 0 ? (t.due === -1 ? '1 day late' : -t.due + ' days late') : dayName(t.due);
const pickDay = (S, cur, a = 'due') => `<div class="pk"><header><b>${mName(S.pm)}</b><span class="nv">${btn('pm', -1, ic('back', 14), 'ib', 'Month before')}${btn('pm', 1, ic('next', 14), 'ib', 'Month after')}</span></header>${mini(S.pm, cur, a)}</div>`;
const RPT = { '': 'Does not repeat', daily: 'Every day', weekly: 'Every week', monthly: 'Every month' }, host1 = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
function panel(S, D) {
  if (!S.op) return ''; const k = S.op[0], id = S.op.slice(2), x = k === 't' ? D.todo().find(t => t.id === id) : k === 'i' ? D.ideas.find(i => i.id === id) : k === 'f' ? D.finds.find(f => f.id === id) : evFind(id); if (!x) return '';
  const fld = (key, l, v, body) => `<div class="fd${S.ex === key ? ' op' : ''}"><button type="button" class="fr" ${A1('ex', key)} aria-expanded="${S.ex === key}"><span class="mu">${l}</span><span class="fv">${v}</span>${ic('down', 15)}</button>${S.ex === key ? `<div class="fb">${body}</div>` : ''}</div>`;
  const row = (l, i, v, ph, name = l) => `<label class="fr"><span class="mu">${l}</span><input data-i="${i}" value="${esc(v)}" placeholder="${ph}" aria-label="${name}" autocomplete="off"></label>`;
  const shell = (label, top, body, foot = '') => `<aside class="pan${S.fresh ? ' new' : ''}" aria-label="${label}"><header>${top}<span class="gr"></span>${k === 'e' && x.ro ? '' : btn('del', S.op, ic('trash', 16), 'ib', 'Delete')}${btn('shut', '', ic('x', 16), 'ib', 'Close')}</header><div class="pb0">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</aside>`;
  if (k === 'e') return eventPanel(S, x, shell, fld, row);
  if (k === 'f') return shell('Find', toPost(x), `<h2 class="pt1">${esc(fName(x))}</h2><p class="mu fsb1">${fSub(x)}${x.len ? ', ' + lenV(x.len) : ''}</p>${findBody(x)}${area('note', x.no, 'Add a note', 'nt')}`, findBtns(x));
  const p = x.p, late = k === 't' && x.due !== null && x.due < 0 && !x.done, L = [null, ...D.pj.filter(q => q.st !== 'done' || q === p)];
  const pjs = fld('pj', 'Project', p ? dot(p.c) + `<span class="nm">${esc(p.n)}</span>` : 'None', `<div class="pl2">${L.map(q => btn('setp', q ? q.id : '', q ? dot(q.c) + `<span class="gr nm">${esc(q.n)}</span>` : '<span class="gr nm">None</span>', 'mi' + (q === p ? ' on' : ''))).join('')}</div>`);
  const quick = [[0, 'Today'], [1, 'Tomorrow'], [2, dayName(2)], ['', 'No date']].map(q => btn('due', q[0], q[1], String(x.due ?? '') === String(q[0]) ? 'on' : '')).join('');
  const when = k === 't' ? fld('due', 'Date', x.due === null ? 'No date' : `<span class="${late ? 'late' : ''}">${late ? dueW(x) : dayName(x.due)}</span>`, `<div class="qk">${quick}</div>${pickDay(S, x.due)}`) + row('Time', 'time', x.time !== undefined ? T12(x.time) : '', 'Add a time') : '', lk = k === 't' && A.safeUrl(x.lk);
  const top = k === 't' ? btn('tick', x.id, ic('ok', 15) + (x.done ? 'Done' : 'Mark as done'), 'pb' + (x.done ? ' yes' : '')) : `<span class="mu">${dayName(x.d)}</span>`;
  const body = `${area('name', x.t, k === 't' ? 'Name of the to-do' : 'Name of the idea', 'pt1')}${x.v ? wave(x, 40) : ''}<div class="fds">${when}${pjs}</div>${lk ? `<a class="chip lk" href="${esc(lk)}" target="_blank" rel="noopener">${ic('link', 14)}<span class="nm">${esc(host1(lk))}</span></a>` : ''}${area('note', x.no, 'Add a note', 'nt')}`;
  return shell(k === 't' ? 'To-do' : 'Idea', top, body, k === 'i' ? btn('mk', 'to', ic('ok', 16) + 'Make it a to-do', 'pb') + btn('mk', 'pj', ic('plus', 16) + 'Start a project', 'pb') : p && S.pj !== p.id ? btn('pj', p.id, dot(p.c) + `<span class="nm">Open ${esc(p.n)}</span>`, 'pb') : '');
}
/* one event. Google's own ones save there too; the ones you can only look at show without anything to change */
function eventPanel(S, e, shell, fld, row) {
  const cal = CALS().find(c => c[0] === e.c), many = e.ad && e.d1 > e.d0, top = `<span class="kt">${dot(e.k)}<span class="nm">${esc(cal ? cal[1] : 'Google Calendar')}</span></span>`, full = d => { const n = dayName(d), s = sD(d); return n.endsWith(s) ? WD[at0(d).getDay()] + ', ' + s : n + ', ' + s; }, day = full(e.d0) + (many ? ' to ' + full(e.d1) : ''), fact = (l, v) => `<div class="fr"><span class="mu">${l}</span><span class="fv">${v}</span></div>`;
  const m = e.src.more || {}, no = plain(e.no), box = h => `<div class="fds evd">${h}</div>`, al = m.al ? fact('Alert', m.al.map(before).join(', ')) : '';
  /* links: the video call, the place on a map, then whatever is in the note */
  const urls = [...new Set((e.w + '\n' + no).match(/https?:\/\/[^\s<>"]+/g) || [])].map(u => A.safeUrl(u.replace(/[).,;:!?\]]+$/, ''))).filter(u => u && u !== m.meet), chip = (u, i, t) => `<a class="chip lk" href="${esc(u)}" target="_blank" rel="noopener">${ic(i, 14)}<span class="nm">${esc(t)}</span></a>`;
  const lks = [m.meet ? chip(m.meet, 'link', 'Join the video call') : '', e.w && !/https?:\/\//.test(e.w) ? chip('https://maps.apple.com/?q=' + encodeURIComponent(e.w), 'pin', 'Open in Maps') : '', ...urls.slice(0, 4).map(u => chip(u, 'link', host1(u))), m.link ? chip(m.link, 'cal', 'Google Calendar') : ''].join('');
  const more = (lks ? `<div class="lks">${lks}</div>` : '') + (m.who ? `<section class="gst"><h3>Guests</h3>${m.who.map(([n, r, o]) => `<div><span>${esc(n)}</span><span class="mu">${[RSVP[r] || '', o ? 'Organizer' : ''].filter(Boolean).join(', ')}</span></div>`).join('')}${m.rest ? `<p class="mu">and ${m.rest} more</p>` : ''}</section>` : '');
  if (e.ro) return shell('Event', top, `<div class="pt1">${esc(e.t)}</div>${box(fact('Date', day) + fact('Time', e.ad ? 'All day' : T12(e.s0) + ' to ' + T12(e.s0 + e.len)) + (e.w ? fact('Where', `<span class="wrap">${esc(e.w)}</span>`) : '') + al)}${no ? `<p class="note">${esc(no)}</p>` : ''}${more}<p class="mu">${e.gm ? 'Added from Gmail. You can change it in Google Calendar.' : 'You can look at this one but not change it.'}</p>`);
  const rule = e.g ? ruleOf(e) : null, un = e.g ? rule && rule.until : e.un, last = e.rep || rule ? fld('until', 'Last day', un ? sD(dN(un)) : rule && rule.times ? `After ${rule.times} times` : 'Never', `<div class="qk">${btn('until', '', 'Never', un ? '' : 'on')}</div>${pickDay(S, un ? dN(un) : null, 'until')}`) : '';
  const reps = Object.entries(RPT).map(([v, t]) => btn('rep', v, `<span class="gr">${t}</span>${v === e.rep ? ic('ok', 15) : ''}`, 'mi')).join('');
  return shell('Event', top, `${area('ename', e.t, 'Name of the event', 'pt1')}${box(`${e.rep ? fld('due', 'First day', full(e.fr), pickDay(S, e.fr)) : fld('due', 'Date', day, pickDay(S, e.d0))}${e.ad ? '' : `<div class="duo">${row('From', 'efrom', T12(e.s0), '', 'Starts') + row('To', 'eto', T12(e.s0 + e.len), '', 'Ends')}</div>`}<div class="duo"><button type="button" class="fr" ${A1('allday')} role="switch" aria-checked="${e.ad}"><span class="mu">All day</span><span class="fv">${e.ad ? 'Yes' : 'No'}</span></button>${e.rec ? fact('Repeats', rule && RPT[rule.rep || 'x'] || 'Yes') : fld('rep', 'Repeats', e.rep ? RPT[e.rep] : 'No', reps)}</div>${last}<div class="fr"><span class="mu">Where</span>${area('ewhere', e.w, 'Add a place')}</div>${al}`)}${e.rep ? '<p class="mu">Changes apply to every day it repeats.</p>' : e.rec ? `<p class="mu">Changes apply to this day only${rule ? ', except the last day' : ''}.</p>` : ''}${area('enote', no, 'Add a note', 'nt')}${more}`);
}
const RSVP = { accepted: 'Going', tentative: 'Maybe', declined: 'Not going', needsAction: 'No answer yet' };
const before = n => { const u = n && n % 10080 === 0 ? [n / 10080, 'week'] : n && n % 1440 === 0 ? [n / 1440, 'day'] : n && n % 60 === 0 ? [n / 60, 'hour'] : [n, 'minute']; return n ? `${u[0]} ${u[1]}${u[0] === 1 ? '' : 's'} before` : 'When it starts'; };
/* Google's notes can be web page text: only its words are shown, and where its links go */
const plain = s => { s = String(s).replace(/\r\n?/g, '\n'); if (!/<\/?[a-z][^>]*>/i.test(s)) return s; const d = new DOMParser().parseFromString(s.replace(/\n/g, '<br>'), 'text/html'); d.querySelectorAll('script,style').forEach(e => e.remove()); d.querySelectorAll('a[href]').forEach(a => { const u = a.getAttribute('href'), t = a.textContent.trim(); if (/^https?:/i.test(u) && !/^https?:/i.test(t)) a.append(` (${u})`); }); d.querySelectorAll('br').forEach(e => e.replaceWith('\n')); d.querySelectorAll('p,div,li,ul,ol,h1,h2,h3').forEach(e => { e.append('\n'); }); return d.body.textContent.replace(/\u00a0/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); };
/* ideas as cards, in four columns you can arrange */
function ideasPage(S, I) {
  const q = !!S.q, C = [[], [], [], []]; I.forEach((i, n) => C[q ? n % 4 : i.col].push(i));
  const one = i => `<div class="card idea${S.op === 'i:' + i.id ? ' on' : ''}" role="button" tabindex="0" ${A1('op', 'i:' + i.id)} ${q ? '' : drg('i', i.id)}>${i.v ? wave(i, 34) : ''}<div class="h2x" data-n="${i.id}">${esc(i.t)}</div>${i.no ? `<p data-no="${i.id}">${esc(i.no)}</p>` : ''}<footer>${i.p ? `<span class="kt">${dot(i.p.c)}<span class="nm">${esc(i.p.n)}</span></span>` : '<span>No project</span>'}<span>${dayName(i.d)}</span></footer></div>`;
  return `<div class="scr full"><div class="ib4">${C.map((L, c) => zone('i', 'c' + c, L.map(one).join(''))).join('')}</div></div>`;
}
/* the title of a project and everything beside it. Each piece opens its own small menu */
function projTop(S, D, p) { const pop = (key, face, body, c = '') => `<span class="pp">${btn('pop', key, face, c, key === 'color' ? 'Change color' : '')}${S.pop === key ? `<div class="menu ${key}">${body}</div>` : ''}</span>`, opts = (f, L, cur) => L.map(([v, t]) => btn('set', f + '|' + v, `<span class="gr">${t}</span>${v === cur ? ic('ok', 15) : ''}`, 'mi')).join(''), areas = [...new Set([...AREAS, ...D.pj.map(q => q.area).filter(Boolean)])];
  return [`<h2>${edit('pname', p.n, 'Name of the project')}</h2>`, pop('color', `<i class="dot" style="background:${p.c}"></i>`, SWATCH.map(c => `<button type="button" class="sw${c === p.c ? ' on' : ''}" ${A1('set', 'c|' + c)} style="background:${c}" aria-label="Color ${SWATCH.indexOf(c) + 1}"></button>`).join(''), 'cdot') + `<div class="chs">${pop('st', STS[p.st], opts('st', Object.entries(STS), p.st), 'chip')}${pop('area', p.area ? esc(p.area) : 'Area', opts('area', [['', 'No area'], ...areas.map(a => [a, esc(a)])], p.area), 'chip')}${pop('pr', PRI[p.pr] || 'Priority', opts('pr', Object.entries(PRI), p.pr), 'chip' + (p.pr === 'high' || p.pr === 'urgent' ? ' hi' : ''))}${pop('pdue', p.due === null ? 'No due date' : 'Due ' + (p.due < 7 && p.due >= 0 ? dayName(p.due) : sD(p.due)), `<div class="qk">${btn('due', '', 'No date', p.due === null ? 'on' : '')}</div>` + pickDay(S, p.due), 'chip')}${pop('mk', esc(p.mk) || ic('flag', 14) + 'Flag', opts('mk', [['', 'No flag'], ...FLAGS.map(f => [f, f])], p.mk), 'chip' + (p.mk ? ' wn' : ' fl'))}</div>`, btn('del', 'p:' + p.id, ic('trash', 17), 'ib', 'Delete project')]; }
/* dropping: a list gives its date and its place, a day in the month gives its date */
function dropped(D, S, k, id, z, ids) {
  const i = ids.indexOf(id);
  if (k === 't') {
    const all = D.todo(), t = all.find(q => q.id === id); if (!t) return '';
    const was = t.due, wasDone = t.done, L = ids.map(j => all.find(q => q.id === j)).filter(Boolean), day = v => { if (t.due === v) return; t.due = v; t.o2 = t.lo = null; if (v === null) t.time = undefined; }, place = (get, set) => settle(L, i, get, set);
    if (z === 'done' || z === 'sd') { t.done = true; t.jt = true; return wasDone ? '' : 'Done'; }
    t.done = false; t.jt = false;
    if (z === 'so') { L.forEach((s, n) => { s.o = n * 10; }); return wasDone ? 'Not done anymore' : ''; }
    if (z === 'today') { if (t.due === null || t.due > 0) day(0); place(keyT, (x, v) => { x.o2 = v; }); }
    else if (z === 'tom') day(1);
    else if (z === 'later') { if (t.due !== null && t.due < 8) day(null); place(keyL, (x, v) => { x.lo = v; }); }
    else if (z === 'next') { const a = i > 0 ? L[i - 1].due : 1, b = i < L.length - 1 ? L[i + 1].due : 7; if (t.due === null || t.due < a || t.due > b) day(i > 0 ? a : L.length > 1 ? b : 1); const M = L.filter(q => q.due === t.due); settle(M, M.indexOf(t), keyL, (x, v) => { x.lo = v; }); }
    else if (z[0] === 'd') day(+z.slice(1));
    return was !== t.due || wasDone ? (t.due === null ? 'Moved to Later' : 'Moved to ' + dueW(t)) : '';
  }
  if (k === 'p') { const p = D.pj.find(q => q.id === id), was = p.st; p.st = z; ids.forEach((j, n) => { D.pj.find(q => q.id === j).o = n * 10; }); return was === z ? '' : 'Moved to ' + STS[z]; }
  if (k === 'i') { const L = ids.map(j => D.ideas.find(q => q.id === j)); L[i].col = +z[1]; settle(L, i, q => q.o, (q, v) => { q.o = v; }); }
  return '';
}
/* dragging: hold a thing and move it. The others make room, and Escape puts it back */
function dragging(root, app, done, lock) { let g = null; const scale = () => root.getBoundingClientRect().width / root.offsetWidth, still = matchMedia('(prefers-reduced-motion: reduce)');
  const pos = () => new Map([...app.querySelectorAll(LV + ' .zn>[data-d]')].map(e => [e, e.getBoundingClientRect()])), flip = fn => { const a = pos(), f = scale(); fn(); if (still.matches) return; a.forEach((r, e) => { const b = e.getBoundingClientRect(), x = (r.left - b.left) / f, y = (r.top - b.top) / f; if (Math.abs(x) + Math.abs(y) > 1) e.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.32,.72,.1,1)' }); }); };
  const inR = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  const over = (x, y) => { const pan = app.querySelector('.pan'); if (pan && inR(pan.getBoundingClientRect(), x, y)) return; let cell = null; if (g.k === 't' || g.k === 'e') cell = [...app.querySelectorAll(LV + ' [data-cell]')].find(c => inR(c.getBoundingClientRect(), x, y)); if (g.cell !== cell) { g.cell && g.cell.classList.remove('dropon'); cell && cell.classList.add('dropon'); g.cell = cell; } if (cell) return;
    let best = null, bd = 1e9; app.querySelectorAll(LV + ` .zn[data-k="${g.k}"]`).forEach(z => { const h = (z.closest('.ib4,.card') || z).getBoundingClientRect(); if (!inR(h, x, y) && !(z.closest('.ib4') && inR(app.querySelector('.scr.full').getBoundingClientRect(), x, y))) return; const r = z.getBoundingClientRect(), d = Math.max(0, r.left - x, x - r.right) * 10 + Math.max(0, r.top - y, y - r.bottom); if (d < bd) { bd = d; best = z; } }); if (!best) return;
    const f = scale(), top = best.getBoundingClientRect().top, kids = [...best.children].filter(c => c.dataset.d && c !== g.el), nx = kids.find(c => (y - top) / f < c.offsetTop + c.offsetHeight / 2) || null; if (g.el.parentNode === best && (g.el.nextElementSibling === nx || !nx && !kids.some(c => g.el.compareDocumentPosition(c) & 4))) return; flip(() => best.insertBefore(g.el, nx)); };
  const place = () => { g.fl.style.transform = `translate(${(g.x - g.r.left - g.gx * g.f) / g.f}px,${(g.y - g.r.top - g.gy * g.f) / g.f}px)`; };
  const start = () => { const f = scale(), b = g.el.getBoundingClientRect(), r = root.getBoundingClientRect(); g.f = f; g.r = r; g.gx = (g.x0 - b.left) / f; g.gy = (g.y0 - b.top) / f; const fl = document.createElement('div'); fl.className = 'flo ' + g.k; fl.style.width = b.width / f + 'px'; fl.style.height = b.height / f + 'px'; const c = g.el.cloneNode(true); c.inert = true; fl.append(c); root.append(fl); g.fl = fl; g.home = [g.el.parentNode, g.el.nextElementSibling]; g.el.classList.add('held'); root.classList.add('drags'); g.on = true; if (g.f && navigator.vibrate) navigator.vibrate(12); lock(true); place(); scroll(); };
  const scroll = () => { if (!g || !g.on) return; const s = [...app.querySelectorAll(PH ? '.pg' : LV + ' .scr')].find(e => e.querySelector(`.zn[data-k="${g.k}"]`) && inR(e.getBoundingClientRect(), g.x, Math.max(e.getBoundingClientRect().top, Math.min(e.getBoundingClientRect().bottom, g.y)))); if (s) { const r = s.getBoundingClientRect(), a = 46 * g.f, v = g.y < r.top + a ? (g.y - r.top - a) / a : g.y > r.bottom - a ? (g.y - r.bottom + a) / a : 0; if (v) { const t0 = s.scrollTop; s.scrollTop += Math.max(-1, Math.min(1, v)) * 11; if (s.scrollTop !== t0) over(g.x, g.y); } } g.raf = requestAnimationFrame(scroll); };
  const end = ok => { const q = g; g = null; if (!q) return; clearTimeout(q.t); cancelAnimationFrame(q.raf); if (!q.on) return; root.classList.remove('drags'); q.cell && q.cell.classList.remove('dropon'); const el = q.el, z = q.cell ? q.cell.dataset.cell : el.parentNode.dataset && el.parentNode.dataset.z, same = !q.cell && el.parentNode === q.home[0] && el.nextElementSibling === q.home[1]; lock(false); done(ok && !same ? [q.k, el.dataset.d, z, q.cell ? [] : [...el.parentNode.children].filter(c => c.dataset.d).map(c => c.dataset.d)] : null);
    const to = app.querySelector(LV + ` [data-k="${q.k}"][data-d="${window.CSS.escape(el.dataset.d)}"]`), out = () => { q.fl.remove(); if (to) to.classList.remove('held'); }; if (still.matches) return out(); const o = { duration: 220, easing: 'cubic-bezier(.32,.72,.1,1)', fill: 'both' }; if (to) { const b = to.getBoundingClientRect(); to.classList.add('held'); q.fl.animate([{ transform: q.fl.style.transform }, { transform: `translate(${(b.left - q.r.left) / q.f}px,${(b.top - q.r.top) / q.f}px)` }], o).finished.then(out, out); } else q.fl.animate([{ opacity: 1 }, { opacity: 0 }], o).finished.then(out, out); setTimeout(out, 400); };
  /* a finger holds first, then drags. Moving before that is scrolling */
  app.addEventListener('touchmove', e => { if (g && g.on) e.preventDefault(); }, { passive: false }); app.addEventListener('contextmenu', e => { if (g && g.f) e.preventDefault(); });
  let mute = 0;
  app.addEventListener('pointerdown', e => { if (e.button || g) return; const el = e.target.closest('[data-d]'); if (!el || e.target.closest('input,textarea,.ck')) return; const f = e.pointerType === 'touch'; g = { el, k: el.dataset.k, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, id: e.pointerId, f }; if (f) g.t = setTimeout(() => { if (g && !g.on) { start(); try { root.setPointerCapture(g.id); } catch (_) {} } }, 380); });
  root.addEventListener('pointermove', e => { if (!g || e.pointerId !== g.id) return; if (!g.f && !(e.buttons & 1)) return end(false); g.x = e.clientX; g.y = e.clientY; if (!g.on && g.f) { if (Math.hypot(g.x - g.x0, g.y - g.y0) > 8) end(false); return; } if (!g.on) { if (Math.hypot(g.x - g.x0, g.y - g.y0) < 5 * scale()) return; start(); try { root.setPointerCapture(e.pointerId); } catch (_) {} } place(); over(g.x, g.y); });
  root.addEventListener('pointerup', () => { if (g && g.on) mute = performance.now(); end(true); }); root.addEventListener('pointercancel', () => end(false));
  root.addEventListener('click', e => { if (performance.now() - mute < 80) { mute = 0; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  return { busy: () => !!(g && g.on), drop: () => end(false) }; }

/* ---------- reading a sentence, with plain code and not an AI: "Coffee with Sam Friday 3pm", "the 14th", "in 3 days", "Jan 4" (the same rules as on the phone) ---------- */
const MRX = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?', cap = t => t ? t[0].toUpperCase() + t.slice(1) : t;
function readQ(raw) {
  let s = (' ' + raw + ' ').replace(/(\d)\s*o['\u2019]?\s?clock\b/gi, '$1').replace(/\sat noon\b/gi, ' at 12 pm'), time = null, end = null, day = null, d; const take = m => { s = s.replace(m[0], ' '); }, month = q => MN.findIndex(x => x.toLowerCase().startsWith(q.slice(0, 3).toLowerCase())), onDay = (mo, n) => { const a = new Date(T0.getFullYear(), mo, n); if (a < T0) a.setFullYear(a.getFullYear() + 1); return a.getDate() === n ? dOff(a) : null; };
  if (d = new RegExp('\\s(?:on\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(' + MRX + ')(?=[\\s,.!?])', 'i').exec(s)) day = onDay(month(d[2]), +d[1]);
  if (day === null && (d = new RegExp('\\s(?:on\\s+)?(' + MRX + ')\\s+(\\d{1,2})(?:st|nd|rd|th)?(?=[\\s,.!?])', 'i').exec(s))) day = onDay(month(d[1]), +d[2]);
  if (day === null && (d = /\s(?:on\s+)?the\s+(\d{1,2})(?:st|nd|rd|th)(?=[\s,.!?])/i.exec(s))) { const a = new Date(T0.getFullYear(), T0.getMonth() + (+d[1] < T0.getDate() ? 1 : 0), +d[1]); if (a.getDate() === +d[1]) day = dOff(a); }
  if (day === null && (d = /\sin\s+(\d{1,2}|a|one|two|three)\s+(day|week)s?(?=[\s,.!?])/i.exec(s))) day = (({ a: 1, one: 1, two: 2, three: 3 })[d[1].toLowerCase()] || +d[1]) * (/w/i.test(d[2]) ? 7 : 1);
  if (day === null && (d = /\snext\s+week(?=[\s,.!?])/i.exec(s))) day = 7;
  if (day === null && (d = /\s(?:on\s+)?(?:(?:this|next|coming)\s+)?(today|tonight|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)(?=[\s,.!?])/i.exec(s))) { const w = d[1].toLowerCase(), i = WD.findIndex(x => x.toLowerCase() === w); day = w === 'tomorrow' ? 1 : i < 0 ? 0 : (i - T0.getDay() + 7) % 7 || 7; }
  if (day !== null) take(d);
  const m = /\s(?:at\s+|@\s*)?(\d{1,2})(?::([0-5]\d))?\s*(am|pm|a\.m\.|p\.m\.)?(?:\s*(?:-|to|until)\s*(\d{1,2})(?::([0-5]\d))?\s*(am|pm|a\.m\.|p\.m\.)?)?(?=[\s,.!?])/i.exec(s);
  if (m && (m[3] || m[6] || m[2] || /\sat\s|@/i.test(m[0])) && +m[1] < 24) { const h = (x, a, n) => { x = +x; return a ? x % 12 + (/p/i.test(a) ? 12 : 0) : x < 8 && !(LS.h24 && n) ? x + 12 : x; }; time = h(m[1], m[3] || m[6], m[2]) * 60 + (+m[2] || 0); if (m[4]) { end = Math.min(1439, h(m[4], m[6], m[5]) * 60 + (+m[5] || 0)); if (end <= time) end = Math.min(1439, time + 60); } take(m); }
  return { time, end, day, title: s.replace(/\s+/g, ' ').trim().replace(/^[,.\s]+|[,\s]+$/g, '') };
}
/* an event from one line. Without a time it starts at the next full hour, or at nine on another day */
const startOf = d => d === 0 ? Math.min(1380, Math.ceil((NOW + 1) / 60) * 60) : 540;
const lineEvent = (raw, day) => { const q = readQ(raw), d = q.day ?? day, s = q.time ?? startOf(d); return addEvent({ t: cap(q.title || raw.trim()), d0: d, d1: d, s0: s, len: q.end ? q.end - s : Math.min(60, 1439 - s) }); };
/* what the phone's Add sheet is about to save: the words you typed and the days and times you pressed, whichever came last. `bye` = the end was chosen, not just an hour later */
const addPlan = S => { const q = S.kind === 'id' ? {} : readQ(S.nw), t = S.ts ?? q.time ?? null, d = (S.adx ? null : q.day) ?? S.ad ?? (t !== null ? 0 : null); if (S.kind !== 'ev') return { d, t: q.time ?? undefined, n: q.title };
  const s = Math.min(1438, t ?? startOf(d ?? 0)), e = S.te ?? (S.ts === null ? q.end : null) ?? null; return { d: d ?? 0, s, e: e !== null && e > s ? e : Math.min(1439, s + 60), n: q.title, bye: e !== null && e > s, un: S.rp && S.un !== null ? Math.max(S.un, d ?? 0) : null }; };
/* what is open on a project, then its ideas */
const one = (p, only) => { const S = openS(p), I = data().ideas.filter(q => q.p && q.p.id === p.id); return { m: only && !I.length ? 'No ideas for ' + p.n + ' yet' : S.length || I.length ? p.n : 'Nothing open on ' + p.n, L: [...(only ? [] : S.map(q => ['t', q.id])), ...(I.length && !only && S.length ? [['h', 'Ideas']] : []), ...I.map(q => ['i', q.id])] }; };
/* a question, and not something to add */
const tidy = raw => raw.trim().replace(/[.!?]+$/, '').replace(/[\u2018\u2019]/g, "'").replace(/^\s*(?:(?:yo|hey|ok|okay|please|can you|could you)\b,?\s*)+/i, '').trim();
const asks = raw => /\?\s*$/.test(raw) || /^(?:what|whats|how|hows|who|whos|when|whens|where|wheres|why|which|is|are|am|was|were|do|does|did i|have i|had i|should|will|would|can|any|show|list|tell)\b/i.test(tidy(raw));
/* the event somebody means: every word they used is in its name. The soonest one that isn't over, or else one from earlier today */
const wordsOf = q => q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2 && !['the', 'and', 'with', 'move', 'finished', 'for', 'from', 'event'].includes(w));
const evNamed = q => { const W = wordsOf(q); if (W.length) for (let d = 0; d < 60; d++) for (const e of on(d)) if ((d || e.e > NOW || e.ad) && W.every(w => wordsOf(e.t).includes(w))) return e; return W.length && on(0).find(e => W.every(w => wordsOf(e.t).includes(w))) || null; };
/* several days under their names */
const daysAns = (m, a, z) => { const L = []; for (let d = a; d <= z; d++) { const E = on(d), S = data().todo().filter(q => !q.done && q.due !== null && (d === 0 ? q.due <= 0 : q.due === d)); if (E.length + S.length) L.push(['h', dayLong(d)], ...E.map(e => ['e', evKey(e)]), ...S.map(q => ['t', q.id])); } return { m: L.length ? m : 'Nothing ' + m.toLowerCase(), L }; };
const PAGE = /^(?:(?:open|go to|show)\s+)?(?:me\s+)?(?:my\s+|the\s+)?(plan|today|calendar|gym|lists|finds)$/i;
/* turns a sentence into something done, or an answer: { m: the answer, L: the things it is about, pd: what it still needs, no: it couldn't } */
function talk(raw, go) {
  const D = data(), PJ = D.pj.filter(p => p.st !== 'done'); let t = tidy(raw), m;
  const isQ = asks(raw), tasks = L => L.map(q => ['t', q.id]);
  const find = q => { const W = wordsOf(q); let b = null, n = 0; D.todo().filter(x => !x.done).forEach(x => { const X = wordsOf(x.t), k = W.filter(w => X.includes(w)).length; if (k > n) { n = k; b = x; } }); return n && n >= Math.min(2, W.length) ? b : null; };
  /* a project by name, also when it is split: "polo metrics" */
  const rx = p => [p.n, ...(/^\w{5,} /.test(p.n) ? [p.n.split(' ')[0]] : [])].map(n => n.replace(/\W/g, '').split('').join('[\\s\\W]*')).filter(Boolean).join('|'), P = PJ.find(p => p.n.replace(/\W/g, '').length > 1 && new RegExp('\\b(?:' + rx(p) + ')\\b', 'i').test(t)), strip = q => (P ? q.replace(new RegExp('[\\s,]*\\b(?:(?:to|for|on|in|under)\\s+)?(?:my\\s+|the\\s+)?(?:' + rx(P) + ')(?:\\s+project)?\\b\\s*[,:]?\\s*', 'i'), ' ') : q).replace(/^[\s,:-]+|[\s,:-]+$/g, '');
  const addT = (q, p) => { const r = readQ(q), due = r.day !== null ? r.day : r.time !== null ? 0 : null, x = addTask(data(), cap(r.title.replace(/\s+(?:before|by|until)$/i, '') || q.trim()), p && data().pj.find(y => y.id === p.id), { due, time: r.time ?? undefined }); return { m: 'Added' + (p ? ' to ' + p.n : due !== null ? ' for ' + lowL(due) : ''), L: [['t', x.id]], un: 1 }; }, addI = (q, p) => { const x = addIdea(data(), cap(q), p && data().pj.find(y => y.id === p.id)); return { m: 'Saved to ' + (p ? p.n : 'ideas'), L: [['i', x.id]], un: 1 }; };
  if (/^(?:(?:open|show)\s+)?(?:me\s+)?(?:(?:what are\s+)?my\s+)?(?:new\s+)?finds\W*$/i.test(raw.trim()) && (PH || isQ)) return go('fi');
  if (m = PAGE.exec(t)) return go({ plan: 'cal', today: 'cal', calendar: 'cal', gym: 'gy', lists: 'li', finds: 'fi' }[m[1].toLowerCase()]);
  if (/^what(?:'?s| is) next$/i.test(t)) { const e = timed(0).find(q => q.s > NOW); return e ? { m: e.t + ', ' + T12(e.s), L: [['e', evKey(e)]] } : { m: 'Nothing else today' }; }
  if (!isQ && (m = /^(?:i\s+|i'm\s+)?(?:finished|done with|did|completed)\s+(.+)/i.exec(t))) { const x = find(m[1]); if (!x) return { m: 'I can\u2019t find that one', no: 1 }; x.done = x.jt = true; return { m: 'Finished', L: [['t', x.id]], un: 1 }; }
  /* a day, a time or both. A to-do is looked for first, then an event */
  if (!isQ && (m = /^(?:move|push|reschedule)\s+(.+)\s+to\s+(.+)/i.exec(t))) { const w = readQ('x at ' + m[2]), d = w.day, x = find(m[1]), e = x ? null : evNamed(m[1]); if (d !== null || w.time !== null) return x || e ? plan([{ op: 'move', id: x ? x.id : evKey(e), ...(d === null ? {} : { date: dS(d) }), ...(w.time === null ? {} : { time: A.m2hm(w.time) }) }], '', 1) : { m: 'I can\u2019t find that one', no: 1 }; }
  /* deleting asks first, in the same box as every other delete. Without a match it may be something to do: "cancel the gym membership" */
  if (!isQ && (m = /^(delete|remove|cancel)\s+(.+)/i.exec(t))) { const q = m[2].replace(/^(?:my|the)\s+/i, ''), W = wordsOf(q), all = x => W.length && W.every(w => wordsOf(x.t).includes(w)), x = D.todo().find(y => !y.done && all(y)), i = x ? null : D.ideas.find(all), e = x || i ? null : evNamed(q); if (x || i || e) return { ask: x ? 't:' + x.id : i ? 'i:' + i.id : 'e:' + evKey(e) }; if (!/^cancel/i.test(m[1])) return { m: 'I can\u2019t find that one', no: 1 }; }
  if (P && !strip(t)) return one(P);
  if (isQ) {
    const ideas = /\bideas?\b/i.test(t); if (P) return one(P, ideas); if (ideas) return { m: D.ideas.length ? 'Your ideas' : 'No ideas yet', L: D.ideas.map(q => ['i', q.id]) };
    if (/\bprojects?\b/i.test(t)) return { m: PJ.length ? 'Your projects' : 'No projects yet', L: PJ.map(p => ['p', p.id]) };
    if (/\b(?:late|overdue)\b/i.test(t)) { const L = D.todo().filter(q => !q.done && q.due !== null && q.due < 0).sort(by(q => q.due)); return { m: L.length ? 'Late' : 'Nothing is late', L: tasks(L) }; }
    if (m = /^(?:when|what\s+time|where)(?:'?s|\s+is|\s+are)?\s+(?:my\s+|the\s+)?(.+)/i.exec(t)) { const e = evNamed(m[1]), x = e ? null : find(m[1]); if (e) return { m: /^where/i.test(t) ? e.w || 'It has no place' : dayLong(e.d) + (e.ad ? '' : ', ' + T12(e.s)), L: [['e', evKey(e)]] }; if (x) return { m: x.due === null ? 'It has no day yet' : dayLong(x.due) + (x.time === undefined ? '' : ', ' + T12(x.time)), L: [['t', x.id]] }; }
    if (m = /\b(this|the|next)\s+week(end)?\b/i.exec(t)) { const w = T0.getDay(), nx = /next/i.test(m[1]), e = (6 - (w - A.wk0() + 7) % 7), s = w === 0 ? 0 : 6 - w; return m[2] ? daysAns(nx ? 'Next weekend' : 'This weekend', nx ? s + 7 - (w === 0 ? 1 : 0) : s, (w === 0 ? 0 : s + 1) + (nx ? 7 : 0)) : nx ? daysAns('Next week', e + 1, e + 7) : daysAns('This week', 0, e); }
    const d = readQ(t + ' ').day; if (d !== null) { const E = on(d), S = D.todo().filter(q => !q.done && q.due !== null && (d === 0 ? q.due <= 0 : q.due === d)); return { m: E.length + S.length ? dayLong(d) : 'Nothing on ' + lowL(d), L: [...E.map(e => ['e', evKey(e)]), ...tasks(S)] }; }
    if (/\bto-?\s?dos?\b|\btasks?\b/i.test(t)) { const L = D.life.filter(q => !q.done).sort(by(q => q.due ?? 1e6)); return { m: L.length ? 'Your to-dos' : 'No to-dos', L: tasks(L) }; }
    return { m: 'I can\u2019t answer that yet. I know your days, to-dos, ideas and projects.', no: 1 };
  }
  const need = (q, f) => ({ m: q, pd: f }), which = (n, f) => ({ m: 'I don\u2019t know ' + n + '. Which project?', L: [...PJ.map(p => ['c', p.n, () => f(p)]), ['c', 'None', () => f(null)]] });
  if (m = /^(?:(?:add|save|note|write down|i have|i've got|i got|new)\s+)?(?:an?\s+|this\s+|the\s+|my\s+)?(?:new\s+)?(idea|to-?\s?do|task|step)\b[\s,:]*(.*)/i.exec(t)) {
    const idea = /^idea/i.test(m[1]), f = idea ? addI : addT, w = idea ? 'What\u2019s the idea?' : 'What needs doing?', b = strip(m[2]).replace(/^(?:is|that|to|for)\s+/i, ''), u = !P && /^(?:to|for)\s+(?:my\s+|the\s+)?([\w-]+(?: [\w-]+)?)\s*[,:]\s*(.+)/i.exec(m[2]);
    return u ? which(u[1], p => f(u[2], p)) : b ? f(b, P) : need(w, q => f(q, P));
  }
  const rem = /^remind me to\s+/i.test(t); t = t.replace(/^(?:let'?s|i want to|i'd like to|we should|go ahead and)\s+(?:(?:start|begin)\s+(?:(?:by|with)\s+)?)?(?=(?:add|put|schedul)(?:ing|ting|e)?\s)/i, '').replace(/^(?:remind me to|i need to|i have to|(?:add|put|schedul)(?:ing|ting|e)?(?:\s+an?(?=\s))?)\s+/i, '');
  /* the project's name goes only when it was the address, not part of the sentence */
  if (P && new RegExp('\\b(?:to|for|on|in|under)\\s+(?:my\\s+|the\\s+)?(?:' + rx(P) + ')(?:\\s+project)?$|^(?:' + rx(P) + ')\\s*[,:]', 'i').test(t)) t = strip(t);
  t = t.replace(/\s+(?:to|on)\s+my\s+(?:to-?\s?dos?|list|calendar)$/i, ''); if (!t) return need('What should I add?', q => addT(q, P));
  const q = readQ(t); if (q.time !== null && !rem && !P && q.title) { const id = lineEvent(t, 0), d = q.day ?? 0; return { m: 'Added for ' + lowL(d), L: [['e', id]], ev: id }; }
  return addT(t, P);
}

/* ---------- a list of changes, from a sentence above or from the AI on this Mac. Each line is checked here first, and what doesn't fit is dropped.
   From the AI nothing happens before a yes: it is shown as a draft first, to say yes, no or what to change to. After that there is Undo.
   The rules above do one move right away, also with Undo, and only ask about a repeating event ---------- */
const realDay = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && A.ymd(A.parseDay(s)) === s, okDay = s => realDay(s) && Math.abs(dN(s)) < 1100, okTime = s => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s), txt = (s, n = 300) => typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, n) : '', many = (n, w) => n === 1 ? 'one ' + w : n + ' ' + w + 's';
/* where something is found again by its id when its line is carried out */
/* the gym's side of it: an exercise by its id or name, made new when it is carried out if there is none, and the lists of a routine and of a workout */
const exBy = i => { const q = txt(i && i.exercise, 60).toLowerCase(); return q ? A.allEx().find(e => e.id === i.exercise) || A.allEx().find(e => e.name.toLowerCase() === q) : null; };
const exGet = (i, made) => { const e = exBy(i); if (e) return e; const x = { id: newId(), name: cap(txt(i.exercise, 60)), muscle: A.MUSCLES.includes(i.muscle) ? i.muscle : 'Core', kind: ['w', 'b', 't'].includes(i.kind) ? i.kind : 'w', createdAt: A.now() }; A.put('exercises', x); made.push(x.id); return x; };
const named = L => (Array.isArray(L) ? L : []).filter(i => i && txt(i.exercise, 60)).slice(0, 30), nOk = v => { v = A.num(v); return v > 0 && v < 1e4 ? String(v) : ''; };
const rtItems = (L, made) => named(L).map(i => { const e = exGet(i, made), w = nOk(i.weight); return { ex: e.id, sets: clamp(Math.round(A.num(Array.isArray(i.sets) ? i.sets.length : i.sets)) || 3, 1, 20), reps: e.kind === 't' ? '' : txt(String(i.reps ?? ''), 12), ...(w ? { w } : {}) }; });
const woItems = (L, made) => named(L).map(i => { const e = exGet(i, made); return { ex: e.id, target: '', sets: (Array.isArray(i.sets) ? i.sets : []).slice(0, 30).map(q => q && (e.kind === 't' ? { t: nOk(q.minutes), d: nOk(q.distance), done: true } : { w: nOk(q.weight), r: nOk(q.reps), done: true })).filter(q => q && (e.kind === 't' ? q.t : q.r)) }; }).filter(i => i.sets.length);
/* what the AI may set, with the words for it. Sign-ins, sync, backups and the AI itself are left out */
const SETTABLE = () => ({ sky: ['Sky', ['auto', 'day', 'night'], LS.sky || 'auto'], blob: ['Blob', ['full', 'calm', 'still'], LS.blob || 'full'], clock: ['Clock', ['12', '24'], LS.h24 ? '24' : '12', 'h24', { 12: '0', 24: '1' }], week_starts: ['Week starts', ['sunday', 'monday'], A.wk0() ? 'monday' : 'sunday', 'wk0', { sunday: '0', monday: '1' }], opens_on: ['Opens on', ['home', 'plan', 'projects', 'gym'], { today: 'plan', calendar: 'plan' }[A.cfg.openTo] || A.cfg.openTo || 'home', 'openTo', { plan: 'calendar' }], weights: ['Weights', ['lb', 'kg'], A.unit(), 'unit'], rest_seconds: ['Rest between sets', ['0', '60', '90', '120', '180'], String(LS.rest), 'rest'] });
const DOW = WD.map(d => d.toLowerCase());
/* projects, which both AIs may change, and the gym and settings, which only Claude asks to change. null = not one of these. A change to the gym is saved as it is made, so it brings its own way back */
function line2(o, day, all) {
  const gy = f => () => { const made = [], un = quiet(() => f(made)); return un && { un: () => quiet(() => { un(); made.forEach(id => A.patch('exercises', id, { deleted: true })); }) }; }, back = (c, id, f) => { const x = A.get(c, id); if (!x) return null; const old = Object.fromEntries(Object.keys(f).map(q => [q, x[q]])); A.patch(c, id, f); return () => A.patch(c, id, old); };
  const chP = f => () => { if (!f(data())) return null; const b = commit(); return b && { un: () => goBack(b), ref: null }; }, name = cap(txt(o.name || o.text, 120)), st = STS[o.status] ? o.status : '', pr = PRI[o.priority] ? o.priority : '', area = txt(o.area, 40), no = typeof o.notes === 'string' ? o.notes.slice(0, 4000) : null, what = typeof o.summary === 'string' ? txt(o.summary, 400) : null, L = named(o.items), tot = n => many(n, 'exercise');
  if (o.op === 'add_project') { if (!name) return null; const id = newId(); return { k: 'add', n: name, w: ['Project', st && STS[st], pr && PRI[pr], area, day != null && 'due ' + lowL(day)].filter(Boolean).join(', ') + noteW(what || no), m: 'Project added', run: () => { const p = addProj(data(), name, { id, ...(st ? { st } : {}), area, pr, due: day, what: what || '', notes: no || '' }); p.log.push({ id: newId(), t: 'Started', d: 0 }); const b = commit(); return b && { un: () => goBack(b), ref: ['p', id] }; } }; }
  if (o.op === 'add_log') { const t = txt(o.text, 600), f = d => d.pj.find(p => p.id === o.project) || d.pj.find(p => p.n.toLowerCase() === String(o.project).toLowerCase()); if (!t || !f(data()) && !all.some(q => q && q.op === 'add_project' && String(q.name).toLowerCase() === String(o.project).toLowerCase())) return null; return { k: 'add', n: t, w: 'Log', m: 'Added to the log', run: chP(d => { const p = f(d); if (p) p.log.unshift({ id: newId(), t, d: 0 }); return p; }) }; }
  if (o.op === 'add_routine') return !name || !L.length ? null : { k: 'add', n: name, w: 'Routine, ' + tot(L.length), m: 'Routine added', run: gy(made => { const id = newId(); A.put('routines', { id, name, items: rtItems(L, made), order: Math.max(0, ...A.routinesList().map(r => r.order || 0)) + 10, createdAt: A.now() }); return () => A.patch('routines', id, { deleted: true }); }) };
  if (o.op === 'log_workout') { const d = day ?? 0, min = clamp(Math.round(A.num(o.minutes)) || 60, 1, 600), s = okTime(o.start) ? A.hm2m(o.start) : null, t0 = s !== null || d ? +at0(d) + (s ?? 1080) * 6e4 : Date.now() - min * 6e4, r = A.routinesList().find(q => q.id === o.routine || (q.name || '').toLowerCase() === String(o.routine || '').toLowerCase()), n = name || (r && r.name) || 'Workout'; if (d > 0 || !L.some(i => Array.isArray(i.sets) && i.sets.length)) return null;
    return { k: 'add', n, w: 'Workout, ' + dayLong(d), m: 'Workout saved', run: gy(made => { const items = woItems(L, made); if (!items.length) return null; const id = newId(); A.put('workouts', { id, name: n, routine: r ? r.id : '', start: t0, end: t0 + min * 6e4, items, notes: no || '', createdAt: A.now() }); return () => A.patch('workouts', id, { deleted: true }); }) }; }
  if (o.op === 'plan_week') { const R = o.days && typeof o.days === 'object' ? o.days : {}, was = A.gyPlan().days, days = was.map((v, i) => { const q = R[DOW[i]]; if (typeof q !== 'string') return v; const r = A.routinesList().find(z => z.id === q || (z.name || '').toLowerCase() === q.toLowerCase()); return q === '' ? '' : r ? r.id : v; }), ch = days.map((v, i) => v !== was[i] ? WD[i].slice(0, 3) + ': ' + (v ? A.get('routines', v).name || 'Workout' : 'Rest') : '').filter(Boolean); if (!ch.length) return null;
    return { k: 'chg', n: 'Gym week', w: ch.join(', '), m: 'Week planned', run: gy(() => { const g = A.gyPlan(), old = { mode: g.mode, days: g.days.slice() }; A.savePlan({ mode: 'days', days }); return () => A.savePlan(old); }) }; }
  if (o.op === 'setting') { const q = SETTABLE(), z = Object.hasOwn(q, o.name) && q[o.name], v = String(o.value); if (!z || !z[1].includes(v) || v === z[2]) return null; const set = x => { setO(z[3] || o.name, z[4] ? z[4][x] : x); D = null; }; return { k: 'chg', n: z[0], w: cap(v), m: z[0] + ' changed', run: () => { set(v); return { un: () => set(z[2]) }; } }; }
  const id = String(o.id || o.routine || ''), p = data().pj.find(q => q.id === id), r = !p && A.get('routines', id), w = !p && !r && A.get('workouts', id);
  if (o.op === 'start_workout') return !r || live() ? null : { k: 'add', n: r.name || 'Workout', w: 'Starts now', m: 'Workout started', run: gy(() => { if (live()) return null; A.startWorkout(id); const q = live(); return q && (() => A.patch('workouts', q.id, { deleted: true })); }) };
  if (p && o.op === 'edit') { const due = o.date === '' ? null : day ?? p.due, W = [name && name !== p.n ? '\u201c' + name + '\u201d' : '', st && st !== p.st ? STS[st] : '', pr && pr !== p.pr ? PRI[pr] : '', area && area !== p.area ? area : '', due !== p.due ? due === null ? 'No date' : dayLong(due) : '', what !== null && what !== p.what ? 'New summary' : '', no !== null && no !== p.notes ? 'New notes' : ''].filter(Boolean).join(', ');
    return W && { k: 'chg', n: p.n, w: W, m: 'Project changed', run: () => { const q = data().pj.find(z => z.id === id); if (!q) return null; if (name) q.n = name; if (st) q.st = st; if (pr) q.pr = pr; if (area) q.area = area; q.due = due; if (what !== null) q.what = what; if (no !== null) q.notes = no; const b = commit(); return b && { un: () => goBack(b), ref: ['p', id] }; } }; }
  if (p && o.op === 'delete') return { k: 'del', n: p.n, w: 'Project' + (p.steps.length ? ' and its ' + many(p.steps.length, 'to-do') : ''), m: 'Deleted', run: chP(d => { d.ideas.forEach(i => { if (i.p && i.p.id === id) i.p = null; }); d.pj = d.pj.filter(q => q.id !== id); if (S.pj === id) S.pj = ''; return true; }) };
  const h = r || w, c = r ? 'routines' : 'workouts'; if (!h || w && !w.end) return h ? null : undefined;
  if (o.op === 'delete') return { k: 'del', n: h.name || 'Workout', w: r ? 'Routine' : 'Workout, ' + dayLong(dN(A.wDay(w))), m: 'Deleted', run: gy(() => back(c, id, { deleted: true }) && (() => A.patch(c, id, { deleted: false }))) };
  if (o.op === 'edit') { const nn = name && name !== h.name, it = L.length > 0; if (!nn && !it) return null; return { k: 'chg', big: !!w && it, n: h.name || 'Workout', w: [nn ? '\u201c' + name + '\u201d' : '', it ? tot(L.length) : ''].filter(Boolean).join(', '), m: (r ? 'Routine' : 'Workout') + ' changed', run: gy(made => { const items = it ? (r ? rtItems : woItems)(L, made) : null; return items && !items.length ? null : back(c, id, { ...(nn ? { name } : {}), ...(items ? { items } : {}) }); }) }; }
  return null;
}
/* the project and the note of something new are saved too, so the draft shows them. A project can also be one that is added in the same answer */
const extra = (o, p, all) => { const n = p ? p.n : o.project && all.some(q => q && q.op === 'add_project' && String(q.name).toLowerCase() === String(o.project).toLowerCase()) ? cap(txt(String(o.project), 120)) : ''; return (n ? ', ' + n : '') + noteW(o.notes); }, noteW = s => (s = txt(s, 90)) ? ', note: ' + s : '';
const thing = id => { id = String(id || ''); const D = data(), t = D.todo().find(x => x.id === id); if (t) return ['t', t]; const i = D.ideas.find(x => x.id === id); if (i) return ['i', i]; const e = /@-?\d+$/.test(id) && evFind(id); return e ? ['e', e] : null; };
function line(o, _, all = []) {
  if (!o || typeof o !== 'object') return null;
  /* changes to to-dos and ideas are saved as they are made, so each gives its own way back */
  const mine = (id, f) => () => { const q = thing(id); if (!q) return null; const r = f(q[1]) || [q[0], id], b = commit(); return b && { un: () => goBack(b), ref: r }; }, prj = d => o.project ? d.pj.find(p => p.id === o.project) || d.pj.find(p => p.n.toLowerCase() === String(o.project).toLowerCase()) || null : null;
  const day = okDay(o.date) ? dN(o.date) : null, time = okTime(o.time) ? A.hm2m(o.time) : null, when = (d, s) => [d === null ? '' : dayLong(d), s === null || s === undefined ? '' : T12(s)].filter(Boolean).join(', ');
  if (o.op === 'add_todo' || o.op === 'add_idea') { const t = cap(txt(o.text)), td = o.op === 'add_todo', due = day ?? (time !== null ? 0 : null); if (!t) return null;
    return { k: 'add', n: t, w: (td ? when(due, time) || 'To-do' : 'Idea') + extra(o, prj(data()), all), x: extra(o, prj(data()), all), m: td ? 'Added' + (due === null ? '' : ' for ' + lowL(due)) : 'Saved to ideas', run: () => { const d = data(), x = td ? addTask(d, t, prj(d), { due, time: time ?? undefined }) : addIdea(d, t, prj(d)); if (o.notes) x.no = String(o.notes).slice(0, 2000); const b = commit(); return b && { un: () => goBack(b), ref: [td ? 't' : 'i', x.id] }; } }; }
  if (o.op === 'add_event') { const t = cap(txt(o.title)); if (!t || day === null) return null; const s = okTime(o.start) ? A.hm2m(o.start) : null, z = okTime(o.end) ? A.hm2m(o.end) : null, rep = ['daily', 'weekly', 'monthly'].includes(o.repeats) ? o.repeats : '', un = rep && realDay(o.until) && dN(o.until) >= day ? o.until : '';
    return { k: 'add', n: t, w: when(day, s) + (s !== null && z > s ? ' to ' + T12(z) : '') + (rep ? ', ' + rep + (un ? ' until ' + untl(un) : '') : '') + (o.place ? ', ' + txt(o.place) : ''), m: 'Added for ' + lowL(day), run: () => { const at = addEvent({ t, d0: day, d1: day, w: txt(o.place), rep, un, ...(s === null ? { ad: true } : { s0: s, len: Math.max(1, z !== null && z > s ? z - s : Math.min(60, 1439 - s)) }) }); D = null; return { un: () => { const e = evFind(at); if (e) dropEvent(e); }, ref: ['e', at] }; } }; }
  if (o.op === 'learn') { const t = txt(o.text, 260), add = txt(o.said, 260); if (PH || !t || !add) return null; return { k: 'add', n: t, w: 'From now on', m: 'I\u2019ll remember that', run: () => { const p = A.aiLearn({ add }); return { un: () => p.then(id => id && A.aiLearn({ forget: id })) }; } }; }
  const z2 = line2(o, day, all); if (z2 !== undefined) return z2 || null; const q = thing(o.id); if (!q) return null; const [k, x] = q, id = k === 'e' ? evKey(x) : x.id, n = x.t; if (k === 'e' && x.ro) return null;
  if (o.op === 'move') {
    if (k === 'i' || day === null && time === null && !(k === 't' && o.date === '')) return null;
    if (k === 't') { const due = o.date === '' ? null : day ?? x.due ?? 0, tm = due === null ? undefined : time ?? x.time; if (due === x.due && tm === x.time) return null; return { k: 'chg', n, w: when(due, tm) || 'No day', m: due === null ? 'It has no day now' : 'Moved to ' + (day === null ? T12(tm) : lowL(due)), run: mine(id, y => { y.due = due; y.time = tm; }) }; }
    const by = day === null ? 0 : day - x.d, s = time ?? x.s0; const z = okTime(o.end) ? A.hm2m(o.end) : null, len = z !== null && z > s && !(x.ad && time === null) ? z - s : 0; if (!by && s === x.s0 && !(x.ad && time !== null) && (!len || len === x.len)) return null; const f = { ...(by ? { d0: x.d0 + by, d1: x.d1 + by } : {}), ...(time === null ? {} : x.ad ? { ad: false, s0: s, len: 60 } : { s0: s }), ...(len ? { len } : {}) };
    return { k: 'chg', big: !!x.rep, n, w: when(by ? x.d + by : null, x.ad && time === null ? null : s) + (x.rep ? ', every time' : ''), m: 'Moved to ' + (by ? lowL(x.d + by) : T12(s)), run: () => { const e = evFind(id); if (!e) return null; const [at, un] = saveEvent(e, f); D = null; return un && { un, ref: ['e', at] }; } };
  }
  if (o.op === 'edit') { const t = txt(o.text), no = typeof o.notes === 'string' ? o.notes.slice(0, 2000) : null, w = typeof o.place === 'string' ? txt(o.place) : null, un = k === 'e' && (x.rep || x.rec) && (o.until === '' || realDay(o.until)) ? o.until : null, p = k !== 'e' && prj(data()), W = [t && t !== n ? '\u201c' + t + '\u201d' : '', p && p !== x.p ? p.n : '', k === 'e' && w !== null && w !== x.w ? w || 'No place' : '', un === null ? '' : un ? 'repeats until ' + untl(un) : 'repeats without a last day', no !== null && no !== x.no ? no.trim() ? noteW(no).slice(2) : 'No note' : ''].filter(Boolean).join(', '); if (!W) return null;
    if (k === 'e') return { k: 'chg', n, w: W, m: 'Changed', run: () => { const e = evFind(id); if (!e) return null; const f = { ...(t ? { t } : {}), ...(no === null ? {} : { no }), ...(w === null ? {} : { w }) }, U = []; let at = id; if (un !== null) { const r = saveRepeat(e, { un }); at = r[0]; U.push(r[1]); D = null; } if (Object.keys(f).length) { const r = saveEvent(evFind(at) || e, f); at = r[0]; U.push(r[1]); D = null; } return U.every(Boolean) && { un: () => U.reverse().forEach(u => u()), ref: ['e', at] }; } };
    return { k: 'chg', n, w: W, m: 'Changed', run: mine(id, y => { if (t) y.t = t; if (no !== null) y.no = no; const z = prj(data()); if (z && z !== y.p) { if (k === 't') { const L = y.p ? y.p.steps : data().life; L.splice(L.indexOf(y), 1); z.steps.push(y); y.o = maxO(z.steps); } y.p = z; } }) }; }
  if (o.op === 'done') return k !== 't' || x.done ? null : { k: 'chg', n, w: 'Done', m: 'Finished', run: mine(id, y => { y.done = y.jt = true; }) };
  if (o.op === 'undone') return k !== 't' || !x.done ? null : { k: 'chg', n, w: 'Not done', m: 'Back on the list', run: mine(id, y => { y.done = y.jt = false; }) };
  if (o.op === 'delete') { const all = !!x.rep && o.all === true; return { k: 'del', n, w: k === 'e' ? all ? 'Every day' : when(x.d, x.ad ? null : x.s) : k === 'i' ? 'Idea' : when(x.due, x.time) || 'To-do', m: 'Deleted', run: k === 'e' ? () => { const e = evFind(id); if (!e) return null; const un = dropEvent(e, !!e.rep && !all); D = null; return { un }; } : mine(id, y => { const d = data(); if (k === 't') { const L = y.p ? y.p.steps : d.life; L.splice(L.indexOf(y), 1); } else d.ideas = d.ideas.filter(z => z !== y); }) }; }
  return null;
}
/* carries the lines out, one after the other. All of them go back with one Undo */
function carry(L, say) {
  settleAll(); const R = L.map(l => l.run()).filter(Boolean), n = R.length; if (!n) return { m: 'That isn\u2019t there any more' };
  UN = () => R.slice().reverse().forEach(r => r.un()); const K = k => L.every(l => l.k === k);
  return { m: n === 1 && L.length === 1 ? L[0].m : (K('add') ? 'Added ' : K('del') ? 'Deleted ' : 'Changed ') + many(n, 'thing'), say, L: R.map(r => r.ref).filter(Boolean), did: 1 };
}
function plan(ops, say = '', rule = 0) {
  const seen = new Set(), L = (Array.isArray(ops) ? ops : []).slice(0, 60).map((o, i, a) => { const l = line(o, i, a); return l && { ...l, o }; }).filter(l => { const q = l && l.k + l.n + l.w + (l.o.until ? l.o.id : ''); return l && !seen.has(q) && seen.add(q); }); if (!L.length) return null;
  const del = L.filter(l => l.k === 'del'), all = del.length === L.length, one = L.length === 1;
  if (rule) return L[0].big ? { m: 'Change this?', L: [['k', L[0]]], go: () => carry(L), yes: 'Change' } : carry(L);
  return { m: all ? 'Delete ' + (one ? 'this?' : 'these?') : del.length ? 'Make these changes?' : 'Sounds good?', say, L: L.map(l => ['k', l]), ops: L.map(l => l.o), nw: !del.length, go: () => carry(L), yes: all ? 'Delete' : del.length ? 'Change and delete' : 'Yes', red: del.length };
}

/* ---------- on a computer with the AI on this Mac turned on, everything typed or said on Home goes to it, with what it needs to know. Only a page's name opens that page.
   The rules above are for the phone, and for a computer without the AI ---------- */
/* what the AI on this Mac may read for one question. It stays on this computer */
function snapshot(far = 60) {
  const D = data(), hm = m => m === undefined || m === null ? '' : A.m2hm(m % 1440), E = [], cn = Object.fromEntries(CALS().map(c => [c[0], c[1]]));
  const old = far > 60 ? -60 : -14; for (let d = old; d <= far; d++) for (const e of on(d)) if (d === Math.max(e.d0, old)) E.push({ id: evKey(e), title: e.t, date: dS(e.d0), end_date: dS(e.d1), start: e.ad ? '' : hm(e.s0), end: e.ad ? '' : hm(e.s0 + e.len), all_day: e.ad, place: e.w, calendar: cn[e.c] || '', fixed: e.ro, repeats: !!(e.rep || e.rec), ...(e.rep && !e.g && { until: e.un || '' }) });
  return { todos: D.todo().filter(t => !t.done).map(t => ({ id: t.id, text: t.t, due: t.due === null ? '' : dS(t.due), time: hm(t.time), project: t.p ? t.p.n : '', notes: t.no, late: t.due !== null && t.due < 0 })),
    done: D.todo().filter(t => t.done && t.at > Date.now() - 30 * DAY).map(t => ({ text: t.t, project: t.p ? t.p.n : '', on: A.ymd(new Date(t.at)) })), events: E,
    projects: D.pj.map(p => ({ id: p.id, name: p.n, status: p.st, area: p.area, due: p.due === null ? '' : dS(p.due), summary: p.what, notes: p.notes, log: p.log.slice(0, 5).map(l => ({ on: dS(l.d), text: l.t })) })),
    ideas: D.ideas.map(i => ({ id: i.id, text: i.t, notes: i.no, project: i.p ? i.p.n : '' })),
    workouts: D.wo.slice(-30).map(w => ({ date: dS(w.d), name: w.n, minutes: w.min, lifts: w.it.map(i => { const b = i.sets.reduce((m, q) => q.w > m.w || q.w === m.w && q.r > m.r ? q : m); return { name: nm(i.x), best: i.k === 't' ? A.fmtN(b.t) + ' min' : setW(i.k, b) + ' x ' + b.r, sets: i.sets.length }; }) })),
    week_plan: [0, 1, 2, 3, 4, 5, 6].map(d => [d, A.plannedOn(dS(d))]).filter(q => q[1]).map(([d, r]) => ({ date: dS(d), workout: A.get('routines', r).name || '' })) };
}
/* what Claude may read: the same, and further back, with the gym in full. The oldest workouts and finished to-dos are left out when it gets too long to send */
function snapshotAll() {
  const D = data(), b = snapshot(200), R = A.routinesList(), days = A.gyPlan().days, it = L => (L || []).map(i => ({ exercise: nm(i.ex), sets: i.sets, reps: i.reps, weight: i.w }));
  const o = { ...b, done: D.todo().filter(t => t.done && t.at > Date.now() - 366 * DAY).sort((a, c) => c.at - a.at).map(t => ({ id: t.id, text: t.t, project: t.p ? t.p.n : '', on: A.ymd(new Date(t.at)) })),
    projects: D.pj.map((p, i) => ({ ...b.projects[i], priority: p.pr, mark: p.mk, links: p.links.map(l => l.url || l.u || ''), log: p.log.slice(0, 40).map(l => ({ on: dS(l.d), text: l.t })) })),
    workouts: D.wo.slice().reverse().map(w => ({ id: w.id, date: dS(w.d), name: w.n, minutes: w.min, lifts: w.it.map(i => nm(i.x) + ': ' + i.sets.map(q => i.k === 't' ? A.fmtN(q.t) + ' min' + (q.d ? ' ' + A.fmtN(q.d) + ' ' + A.dist() : '') : (q.w ? A.fmtN(q.w) : 'body') + 'x' + A.fmtN(q.r)).join(', ')) })),
    routines: R.map(r => ({ id: r.id, name: r.name, items: it(r.items) })), gym_week: Object.fromEntries(DOW.map((d, i) => [d, days[i] ? A.get('routines', days[i]).name || days[i] : 'rest'])), workout_going_now: live() ? live().name || 'Workout' : '',
    exercises: A.allEx().map(e => e.name + ' (' + e.muscle + ')'), weight_unit: A.unit(), settings_you_can_change: Object.fromEntries(Object.entries(SETTABLE()).map(([q, z]) => [q, { now: z[2], can_be: z[1] }])) };
  const long = () => new TextEncoder().encode(JSON.stringify(o)).length > 8e5; for (const q of ['workouts', 'done', 'events']) while (o[q].length > 40 && long()) o[q] = q === 'events' ? o[q].filter(e => e.date >= TD).slice(0, Math.ceil(o[q].length * .7)) : o[q].slice(0, Math.ceil(o[q].length * .7)); return o;
}
/* who answers on this computer: the AI on this Mac, or Claude through the hub. Offered once the hub says it knows Claude, and always shown while Claude is chosen, so you can see who gets the question */
const brain = () => LS.brain === 'claude' ? 'claude' : 'local', hasCl = () => !PH && A.aiOn() && (!!A.stAI().claude || brain() === 'claude');
/* the question on its way (TH), and the last few said, so "and on Friday?" makes sense. One that can't reach the AI waits here and is asked again once it is there */
let TH = null, TALKS = []; /* the turns shown above the answer you are looking at */ const over = h => / \((?:Done|Not done)\)$/.test(h.a), /* one request is one talk: after a yes, a no or something new the turns before it are not shown again */ turns = n => { if (n.tk && n.tk.fresh) return []; const T = TALKS.filter(h => h !== n.tk); let i = T.length; if (i && (n.did || n.told)) i--; if (i < T.length && T[i].fresh) return T.slice(i); while (i > 0 && !over(T[i - 1])) if (T[--i].fresh) break; return T.slice(i); }, /* what became of a suggestion, so the next answer knows */ fate = m => { const h = S.ans && S.ans.tk; if (h && S.ans.go) { h.a += ' (' + m + ')'; h.s = [h.t, m === 'Done' ? didW(S.ans.L.map(q => q[1])) : LEFT].filter(Boolean).join('\n'); putAside(h); } };
/* a request without a yes or a no is kept on this device for a day, one line for each talk, so "go back to the garden party" finds it, also after the panel was closed. Only the local AI gets it */
const aside = () => A.store.get('ws-ai-aside', []).filter(h => Date.now() - h.at < 864e5), asideN = h => h.do ? String(h.do[0].title || h.do[0].text || h.do[0].name || '') : (/^([^?:]+): (?:when|which|what|how|does|is)\b/.exec(h.a) || [])[1] || '',
  putAside = h => { const n = asideN(h), L = aside().filter(x => x.c !== h.c && !(n && over(h) && asideN(x) === n)); if (h.by === 'local' && n && !over(h) && !(h.do && h.do.some(o => !/^add_/.test(o.op)))) L.push({ at: h.at, c: h.c, by: h.by, q: h.q, a: h.a.slice(0, 600), ...(h.do && { do: h.do }) }); if (h.by === 'local' && / \(Done\)$/.test(h.a)) for (const [, x, w] of h.a.split('Suggested:')[0].matchAll(/([^?:]+): (when is[^?]*\?)/g)) L.push({ at: h.at + L.length / 100 + .01, c: h.at + .5, by: h.by, q: 'add an event called ' + x.trim(), a: x.trim() + ': ' + w }); /* saved, but one part never got its day */ A.store.set('ws-ai-aside', L.slice(-4)); },
  goOn = r => { const c = TALKS.length ? TALKS[TALKS.length - 1].c : 0, h = aside().filter(x => x.c !== c).pop(); return h && brain() === 'local' && !PH ? { ...r, L: [...(r.L || []), ['c', 'Continue ' + asideN(h), () => think('Go back to ' + asideN(h))]] } : r; }; const WAIT = { get: () => { const w = A.store.get('ws-ai-wait', null); return w && Date.now() - w.at < 12 * 36e5 ? w.q : ''; }, by: () => (A.store.get('ws-ai-wait', null) || {}).by || brain(), set: (q, by) => q ? A.store.set('ws-ai-wait', { q, by, at: Date.now() }) : A.store.set('ws-ai-wait', null) };
/* what was said to the local AI stays on this Mac: Claude only gets the turns, the draft and the waiting question that were its own */
function think(v, said, draft, who = brain()) {
  const cl = who === 'claude'; TALKS = TALKS.filter(h => Date.now() - h.at < 36e5).slice(-10); const job = TH = { v }, d = new Date(), H = cl ? TALKS.filter(h => h.by === 'claude') : [...aside().filter(h => !TALKS.includes(h) && !TALKS.some(x => x.at === h.at)).map(h => ({ ...h, old: 1 })), ...(TALKS.some(h => Date.now() - h.at < 6e5) ? TALKS.slice(-8) : [])];
  settleAll(); A.aiAsk({ q: v.slice(0, 2000), now: stamp(d), weekday: WD[d.getDay()], tz: Intl.DateTimeFormat().resolvedOptions().timeZone, history: H.map(h => ({ q: h.q, a: cl ? h.a : over(h) && h.a.length > 580 ? h.a.slice(0, 580) + h.a.slice(h.a.lastIndexOf(' (')) : h.a.slice(0, 600), ...(!cl && { at: h.at, ...(h.do && h.by === 'local' && { do: h.do }), ...(h.old && { old: 1 }) }) })), ...(cl ? { brain: 'claude', data: snapshotAll() } : { data: snapshot() }), ...(draft && { draft }) }).then(r => { if (TH !== job) return; TH = null; if (cl && !r.err && r.by !== 'claude') r = { err: 'claude_old' }; if (r.err !== 'stopped') landed(v, r, said, draft, who); }).catch(() => { if (TH === job) { TH = null; landed(v, { err: cl ? 'claude_failed' : 'failed' }, said, draft, who); } });
  return { ai: 1, m: cl ? 'Claude is thinking' : 'Thinking', say: '', q: v, th: 1, was: draft && S.ans && S.ans.go ? S.ans : null };
}
const cant = (e, m) => ({ m: { blocked: 'Chrome is blocking the AI', safari: 'The AI doesn\u2019t work in Safari', slow: 'That took too long' }[e] || m, say: { blocked: 'Press the icon left of the web address, allow access to apps on this device, and try again.', safari: 'Open the app in Chrome on this Mac to use it.' }[e] || '' });
/* what went wrong with Claude, and what to do about it */
const cantC = r => ({ claude_login: ['Claude isn\u2019t signed in on this Mac', 'Open Terminal, type claude, press Return and sign in with your Claude account. Then try again.'], claude_missing: ['Claude Code isn\u2019t on this Mac', 'The hub uses it to reach Claude. Install it once and sign in, then try again.'], claude_limit: ['You\u2019ve reached your Claude limit', r.back ? 'It resets ' + r.back + '. The local AI still works.' : 'The local AI still works.'], claude_old: ['The hub doesn\u2019t know Claude yet', 'Update the hub, then try again.'], claude_slow: ['Claude took too long', ''] }[r.err] || ['Claude couldn\u2019t answer that', '']);
function read(v, r, draft, who = 'local') {
  const cl = who === 'claude', c = (n, f) => ['c', n, f], again = c('Try again', () => think(v, 0, draft, who)), add = asks(v) ? [] : [c('Add it as a to-do', () => { WAIT.set(''); return talk('add to-do ' + v); })];
  if (r.err) {
    if (/^claude_/.test(r.err) || cl && (r.err === 'slow' || r.err === 'failed')) { const [m, say] = cantC(r.err === 'slow' ? { err: 'claude_slow' } : r); return { ai: 1, m, say, L: [again, c('Ask the local AI', () => think(v, 0, draft, 'local')), ...add] }; }
    if (r.err !== 'slow' && r.err !== 'failed') { const o = asks(v) ? talk(v, () => null) : null; if (o && o.L && o.L.length && !o.did) return o; }
    if (r.err === 'off' || r.err === 'wait') { WAIT.set(v, who); return { ai: 1, m: r.err === 'wait' ? 'The AI is still starting' : 'The AI on this Mac is off', say: 'I\u2019ll ask again once it is running.', L: [again, ...add], hold: 1 }; }
    return { ai: 1, ...cant(r.err, 'The AI couldn\u2019t answer that'), L: [...(r.err === 'safari' ? [] : [again]), ...add] };
  }
  WAIT.set(''); const text = typeof r.say === 'string' ? r.say.trim().slice(0, cl ? 6000 : 1200) : '', refs = (Array.isArray(r.refs) ? r.refs : []).slice(0, 12).map(id => { const q = thing(id); return q ? [q[0], q[0] === 'e' ? evKey(q[1]) : q[1].id] : data().pj.some(p => p.id === id) ? ['p', id] : null; }).filter(Boolean), p = plan(r.do, text);
  const tk = { at: Date.now(), by: who, q: v, t: text, s: text || (p ? p.go ? p.L.map(q => DOES(q[1].o) + q[1].n + ', ' + lowW(q[1].w)).join('\n') : p.m : 'I couldn\u2019t work that out'), a: [text, p ? (p.go ? 'Suggested: ' + p.L.map(q => DOES(q[1].o) + q[1].n + ', ' + q[1].w).join('; ') : p.m) : ''].filter(Boolean).join(' ').slice(0, 3000), ...(p && p.go && { do: p.ops }) }; { const l = TALKS[TALKS.length - 1], b = r.back && [...TALKS, ...aside()].find(h => h.at === r.back); tk.fresh = !!(r.fresh || r.back); tk.c = b ? b.c : l && !tk.fresh && !over(l) ? l.c : tk.at; } TALKS.push(tk); putAside(tk);
  const names = L => L.map(line).map(l => l && l.n + l.w).join(); if (p && p.nw && !text && draft && names(draft) === names(p.ops)) p.m = 'What should I change?';
  if (p) return { ...p, ai: 1, tk }; return text ? { ai: 1, m: '', say: text, L: refs, tk } : { ai: 1, m: 'I couldn\u2019t work that out', L: add, tk };
}
const landed = (v, r, said, draft, who) => { const x = { ...read(v, r, draft, who), q: v }; show(x); if (said && !r.err) speak(x); };
function show(x) { answer(x); k = 1; if (S.v !== 'home' && S.ans) S.ans.nu = true; /* kept until Home is opened */ if (S.v !== 'home' && !x.did && !x.hold) say('Your answer is on Home', false); if (held || app.querySelector('.ghost')) later = true; else render(); }
/* a recording from the computer's Home: the hub writes down what was said, and that goes the same way as typing. It only becomes an idea when the AI can't be reached and you press that */
function heard(blob, save, early, was = S.ans) {
  const dr = was && was.go ? was : null, job = TH = {}, again = () => { heard(blob, save, null, was); return S.ans; }; answer({ ai: 1, m: 'Listening', th: 1, was: dr }); render();
  Promise.resolve(early).then(r => r || (TH === job ? A.aiHear(blob) : { err: 'stopped' })).then(r => {
    if (TH !== job) return; TH = null; if (r.err === 'stopped') return; const t = typeof r.text === 'string' ? r.text.trim() : '';
    if (t) { if (dr) S.ans = dr; told(t, 1); if (held || app.querySelector('.ghost')) later = true; else render(); return; }
    if (!r.err && dr) { S.ans = dr; say('I didn\u2019t hear anything', false); if (held || app.querySelector('.ghost')) later = true; else render(); return; } /* the draft keeps waiting */
    if (!r.err) return show({ ai: 1, m: 'I didn\u2019t hear anything', say: 'Try again a little closer to the microphone.' });
    const c = cant(r.err, r.err === 'off' ? 'The AI on this Mac is off' : 'I couldn\u2019t turn that into text'); show({ ai: 1, ...c, say: c.say || 'Your recording is kept until you close this.', L: [...(r.err === 'safari' ? [] : [['c', 'Try again', again]]), ['c', 'Save it as a voice idea', () => { save(); return null; }]], hold: 1 });
  });
}
/* a draft says what is going to happen: "Move Dentist, Friday, 3 PM" */
/* the same in the past, for the conversation: "Added Dinner, tomorrow, 7 PM". The day is said the short way */
const lowW = w => w.replace(/^(Today|Tomorrow|Yesterday), \w+, \w+ \d+/, (_, d) => d.toLowerCase()), DID = { done: 'Finished ', undone: 'Reopened ', delete: 'Deleted ', log_workout: 'Logged ', start_workout: 'Started ' };
const didW = L => L.slice(0, 5).map(({ o, n, w }) => o.op === 'learn' ? 'I\u2019ll remember: ' + n : o.op === 'move' ? 'Moved ' + n + ' to ' + lowW(w) : o.op === 'edit' ? 'Changed ' + n + ': ' + lowW(w) : DID[o.op] ? DID[o.op] + n : (/^add_/.test(o.op) ? 'Added ' : 'Changed ') + n + ', ' + lowW(w)).join('\n') + (L.length > 5 ? '\nAnd ' + (L.length - 5) + ' more' : '');
const LEFT = 'Okay, I left everything as it was.';
const DOES = o => ({ move: 'Move ', edit: 'Change ', done: 'Finish ', undone: 'Reopen ', delete: 'Delete ', log_workout: 'Log ', start_workout: 'Start ', learn: 'Remember: ' }[o.op] || (/^add_/.test(o.op) ? 'Add ' : ''));
/* what is read out loud: the headline, the names of the first few things it is about, then the answer itself */
const aloud = x => { if (x.nw) return (/^S/.test(x.m) ? x.L.slice(0, 4).map(q => DOES(q[1].o) + q[1].n + (/^(?:To-do|Idea|Done|From now on)$/.test(q[1].w) ? q[1].w === 'Idea' ? ' as an idea' : '' : (q[1].o.op === 'move' ? ' to ' : ', ') + q[1].w)).join('. ') + (x.L.length > 4 ? '. And ' + (x.L.length - 4) + ' more' : '') + '. ' : '') + x.m; const N = x.m && x.L ? x.L.map(q => q[0] === 'k' ? q[1].n : (thing(q[1]) || [, {}])[1].t).filter(Boolean) : [], n = N.length; return [[x.m.replace(/\?$/, ''), N.slice(0, 3).join(', ') + (n > 3 ? ' and ' + (n - 3) + ' more' : '')].filter(Boolean).join(': ') + (x.m ? /\?$/.test(x.m) ? '?' : '.' : ''), x.say || ''].filter(Boolean).join(' '); };
/* you talked, so it talks back, and listens for what you say next */
const stamp = d => A.ymd(d) + 'T' + A.m2hm(d.getHours() * 60 + d.getMinutes()), ahead = () => brain() === 'claude' ? {} : { now: stamp(new Date()), data: snapshot() }; /* the AI on this Mac reads what you have while you are still talking or typing */
const listen = auto => { A.aiQuiet(); A.aiReady(LS.aloud !== 0, brain(), ahead()); A.recStart(heard, auto); };
const speak = x => { if (LS.aloud === 0) return; A.aiSay(aloud(x), LS.voice || 'heart').then(ok => { if (ok && LS.again !== 0 && S.v === 'home' && !document.hidden && !TH && !S.tq && !S.ask && !A.recording()) listen(true); render(); }); };
/* while a question waits: looks for the AI now and then, and asks again when it is there */
const waiting = () => { if (document.hidden || TH || !WAIT.get() || !A.aiOn()) return; A.aiLook().then(ok => { const v = WAIT.get(); if (!ok || !v || TH) return; answer(think(v, 0, null, WAIT.by())); if (!drag.busy()) render(); }); };

/* ---------- pages. On a computer each returns [title, controls beside it, controls on the right, body] ---------- */
const TABS = [['home', 'Home', 'home'], ['cal', 'Plan', 'cal'], ...(PH ? [] : [['li', 'Lists', '']]), ['fi', 'Finds', 'mark'], ['gy', 'Gym', 'lift'], ...(PH ? [] : [['set', 'Settings', '']])];
const search = (S, ph) => `<label class="find">${ic('find', 16)}<input data-i="q" value="${esc(S.q)}" placeholder="${ph}" aria-label="${ph}"></label>`;
const addLine = (i, t) => `<label class="add">${ic('plus', 16)}<input data-i="${i}" placeholder="${t}" aria-label="${t}" autocomplete="off"></label>`, addTop = (i, t) => `<label class="find ad">${ic('plus', 16)}<input data-i="${i}" placeholder="${t}" aria-label="${t}" autocomplete="off"></label>`;
const hit = (S, ...t) => !S.q || t.join(' ').toLowerCase().includes(S.q.toLowerCase());
const timeOnly = t => t.time !== undefined ? 1 : 0; /* where the day is already in the heading */
const inT = m => 'in ' + span(m), pad = t => `<div class="mu pad">${t}</div>`, share = p => p.steps.filter(s => s.done).length / Math.max(1, p.steps.length);
const ringP = (f, c, s = 22) => { const r = s / 2 - 2, C = 2 * Math.PI * r; return `<svg class="rp" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" aria-hidden="true"><circle cx="${s / 2}" cy="${s / 2}" r="${r}"/>${f > 0 ? `<circle cx="${s / 2}" cy="${s / 2}" r="${r}" style="stroke:${c}" stroke-dasharray="${f1(C * f)} ${f1(C)}" transform="rotate(-90 ${s / 2} ${s / 2})"/>` : ''}</svg>`; };
/* one row for an event: its color, its name, its time on the right. Events and to-dos share the same edges */
const evRow = (e, S) => `<button type="button" class="rw${e.d === 0 && !e.ad && e.e <= NOW ? ' past' : ''}${S.op === 'e:' + evKey(e) ? ' on' : ''}" ${evA(e)}><i class="cb" style="background:${e.k}"></i><span class="gr"><span class="nm">${esc(e.t)}</span><span class="mu sub">${e.ad ? 'All day' : T12(e.s0) + ' to ' + T12(e.s0 + e.len)}${e.w ? ', ' + esc(e.w) : ''}</span></span></button>`;
const nextEv = () => timed(0).find(e => e.s > NOW);
const NOCAL = () => !A.gOn() && !A.live('events').length;
/* the to-dos of one day, open ones first. Late ones belong to today */
const dueOn = d => { const T = data().todo(); return [inToday(T.filter(t => !t.done && t.due !== null && (d === 0 ? t.due <= 0 : t.due === d))), T.filter(t => t.done && (t.due === d || d === 0 && t.jt)).sort(by(t => -t.at))]; };

/* ---------- finds: links to look at when there is time, what each is about, and whether it holds up ---------- */
const srcOf = u => { const h = host1(u); return { 'instagram.com': 'Instagram', 'youtube.com': 'YouTube', 'youtu.be': 'YouTube', 'm.youtube.com': 'YouTube', 'tiktok.com': 'TikTok', 'vm.tiktok.com': 'TikTok', 'github.com': 'GitHub', 'x.com': 'X', 'twitter.com': 'X', 'reddit.com': 'Reddit' }[h] || h; };
const fName = f => f.t || f.cap.split('\n')[0].slice(0, 80) || (f.st === 'fail' ? 'A link from ' : 'New from ') + srcOf(f.u), fSub = f => [srcOf(f.u), /^[\w.-]+$/.test(f.who) ? '@' + f.who : f.who, dayName(f.d)].filter(Boolean).map(esc).join(', ');
/* the three lists. A search looks through all of them. Ones left over a month go last and aren't counted */
const FTB = { new: 'To decide', kept: 'Kept', drop: 'Dropped' }, FN = { new: 'Nothing left to decide', kept: 'Nothing kept yet', drop: 'Nothing dropped' };
const fIn = f => f.pick === 'drop' ? 'drop' : f.pick ? 'kept' : 'new', aged = f => f.old && !f.pick, toPick = d => d.finds.filter(f => !f.pick && !f.old);
const fList = (S, D) => { const L = D.finds.filter(f => S.q ? hit(S, f.t, f.sum, f.who, f.u, f.no, f.cap, ...f.pts) : fIn(f) === S.fs); return [...L.filter(f => !aged(f)), ...L.filter(aged)]; };
const fRows = (S, L, row) => L.map((f, i) => (!S.q && aged(f) && !(i && aged(L[i - 1])) ? '<p class="mu fag">Over a month old</p>' : '') + row(f)).join(''), fSeg = (S, D) => seg('fs', Object.keys(FTB).map(k => [k, FTB[k], ...(!PH && k === 'new' ? [toPick(D).length] : [])]), S.fs);
const verd = (f, S) => A.findNow(f.id).on && f.want ? '<span class="vd go">Checking</span>' : f.want ? '<span class="vd go">Waiting</span>' : f.pick === 'drop' && S.q ? '<span class="mu vs">Dropped</span>' : f.ck ? `<span class="vd ${f.ck.v}">${VERD[f.ck.v]}</span>` : '';
const lks = L => L.some(l => l.w) ? `<div class="fth">${L.map(l => `<div class="fq"><span>${l.u ? `<a href="${esc(A.safeUrl(l.u))}" target="_blank" rel="noopener">${esc(l.t || host1(l.u))}</a>` : esc(l.t)}</span><p>${esc(l.w)}</p></div>`).join('')}</div>` : `<div class="lks">${L.map(l => `<a class="chip lk" href="${esc(A.safeUrl(l.u))}" target="_blank" rel="noopener">${ic('link', 14)}<span class="nm">${esc(l.t || host1(l.u))}</span></a>`).join('')}</div>`;
/* what is known about one find, the same on the phone and the computer */
const findInfo = f => `<div class="fi0"><div class="th0"${f.hue >= 0 ? ` style="--h:${f.hue}"` : ''}>${ic('play', 26)}${f.len ? `<span>${lenV(f.len)}</span>` : ''}</div><div class="gr"><span class="mu">What the post says</span><p>${esc(f.cap || 'No words with this one')}</p></div></div>`;
/* Check it, and how it is going */
const FERR = { claude_login: 'Claude isn\u2019t signed in on your Mac.', claude_missing: 'Claude Code isn\u2019t on your Mac.', off: 'The AI on this Mac isn\u2019t running.', old: 'The AI on this Mac needs its update first.', slow: 'That took too long.' };
const findJob = f => {
  const n = A.findNow(f.id), can = !PH && A.aiOn(), e = n.err, box = (h, t, b = '') => `<section class="fc jb"><div class="gr"><h3>${h}</h3><p class="mu">${t}</p></div>${b}</section>`;
  if (n.on && f.want) return box('Claude is checking it', 'This takes a minute or two. You can go on with something else.');
  if (f.want) return box('Waiting to be checked', can ? 'It starts by itself, after the one before it.' : 'Your Mac checks it when the app is open there with the AI on.', btn('fstop', f.id, 'Not now', 'pb'));
  return box(e ? 'That didn\u2019t work' : 'Not checked yet', e ? esc(e[0] === 'claude_limit' ? 'Your Claude plan is at its limit' + (e[1] ? ' until ' + e[1] : '') + '.' : FERR[e[0]] || 'Claude couldn\u2019t check this one.') : 'Claude looks into it, says if it is real, and if it is useful to you. It uses your Claude plan.', btn('fver', f.id, ic('find', 15) + (e ? 'Try again' : 'Check it'), 'pb pri'));
};
/* checked: the takeaway in a box, then the whole summary. Finds checked before v94 have "is it real" and "left out" apart, they go at its end */
const findBody = f => f.ck ? `${f.want || A.findNow(f.id).err ? findJob(f) : ''}<section class="fc"><h3>Our takeaway${verd({ ...f, want: false }, { q: '' })}</h3><p class="fs">${esc(f.ck.t)}</p></section><div class="fsm"><h3>Summary</h3><p>${esc([f.sum, f.ck.real, f.ck.miss].filter(Boolean).join('\n\n'))}</p></div>${f.ck.lks.length ? lks(f.ck.lks) : ''}${f.want || A.findNow(f.id).err ? '' : btn('fver', f.id, ic('find', 14) + 'Check again', 'chip fca')}` : (f.cap || f.len ? findInfo(f) : f.st === 'fail' ? '<p class="mu fno">The post couldn\u2019t be read from here. Claude can still try.</p>' : '') + findJob(f);
const toPost = f => `<a class="pb" href="${esc(f.u)}" target="_blank" rel="noopener">${ic(/(instagram|tiktok|youtu)/.test(host1(f.u)) ? 'play' : 'link', 15)}${/(instagram|tiktok|youtu)/.test(host1(f.u)) ? 'Watch' : 'Open'}</a>`;
const findBtns = f => `${f.pick ? `<span class="mu fpk">${{ keep: 'Kept', try: 'In your to-dos', drop: 'Dropped' }[f.pick]}</span>${btn('fpk', f.id + ':', 'Decide again', 'pb')}` : btn('ftry', f.id, ic('plus', 15) + 'Try it', 'pb' + (f.ck && f.ck.v === 'good' ? ' pri' : '')) + btn('fpk', f.id + ':keep', 'Keep', 'pb') + btn('fpk', f.id + ':drop', 'Drop', 'pb')}`;

function findsPage(S, D) {
  const base = fList(S, D), has = Object.keys(KINDS).filter(q => base.some(f => f.kind === q)), kd1 = has.includes(S.fk) ? S.fk : '', L = base.filter(f => !kd1 || f.kind === kd1);
  const top = fSeg(S, D), un = toPick(D).filter(f => !f.ck && !f.want), right = (S.fs === 'new' && un.length > 1 ? btn('fall', '', `Check all ${un.length}`, 'pb fal') : '') + addTop('addf', 'Paste a link') + search(S, 'Search finds');
  if (!D.finds.length) return ['Finds', '', addTop('addf', 'Paste a link'), card('', empty('Nothing saved yet', 'Paste a link to a video, a repo or a page above. It stays here until you have time, and Claude checks it when you press.'))];
  const f = L.find(q => q.id === S.fi) || L[0], row = q => btn('fi', q.id, `<span class="gr"><span class="nm">${esc(fName(q))}</span><span class="mu sub">${fSub(q)}</span></span>${verd(q, S)}`, 'row li' + (q === f ? ' on' : '') + (q.t ? '' : ' wt1'));
  return ['Finds', top, right, `<div class="g" style="grid-template-columns:440px 1fr;gap:20px"><section class="card sb fsb">${has.length > 1 ? `<div class="flt fk">${[['', 'Everything'], ...has.map(q => [q, KINDS[q]])].map(([q, n]) => btn('fk', q, n, q === kd1 ? 'on' : '')).join('')}</div>` : ''}<div class="scr">${fRows(S, L, row) || pad(S.q ? 'Nothing found' : FN[S.fs])}</div></section>${f ? `<section class="card pd fd1"><div class="ph1"><h2>${esc(fName(f))}</h2><span class="gr"></span>${toPost(f)}${btn('del', 'f:' + f.id, ic('trash', 17), 'ib', 'Delete')}</div><p class="lead mu">${fSub(f)}${f.len ? ', ' + lenV(f.len) : ''}</p><div class="scr">${findBody(f)}${area('fnote', f.no, 'Add a note', 'nt')}</div><footer>${findBtns(f)}</footer></section>` : card('', '')}</div>`];
}

const Page = {
  fi: (S, D) => findsPage(S, D),
  /* the month, and beside it the day you pick: its events, and what to do */
  cal(S, D) {
    const C = CALS(), vis = d => on(d).filter(e => !S.off[e.c]), G = mGrid(S.mon), rows = G.length / 7, fit = Math.max(1, Math.floor(((TALL + 900 - 146 - 62) / rows - 42) / 23)), [due, dn0] = dueOn(S.day), dn = LS.done === 0 ? [] : dn0, E = vis(S.day), row = t => task(t, { w: t.due < 0 && !t.done && !S.day ? 1 : t.done ? 0 : timeOnly(t), on: S.op === 't:' + t.id });
    const cell = d => { const L = vis(d), n = L.length > fit ? fit - 1 : fit; return `<div role="button" tabindex="0" class="md${mOf(at0(d)) === S.mon ? '' : ' om'}${d === 0 ? ' td' : ''}${d === S.day ? ' on' : ''}" ${A1('day', d)} data-cell="d${d}" aria-label="${dayName(d)}"><b>${at0(d).getDate()}</b>${L.slice(0, n).map(e => `<span class="ce" ${evA(e)} ${e.ro ? '' : drg('e', evKey(e))} style="--k:${e.k}">${esc(e.t)}</span>`).join('')}${L.length > n ? `<span class="mu more">${L.length - n} more</span>` : ''}</div>`; };
    return [mName(S.mon), C.length > 1 ? `<div class="flt">${C.map(([k, n, c]) => btn('off', k, dot(c) + `<span class="nm">${esc(n)}</span>`, S.off[k] ? 'off' : '', '', `aria-pressed="${!S.off[k]}"`)).join('')}</div>` : '', `<div class="nv">${btn('mon', -1, ic('back', 16), 'ib', 'Month before')}${btn('mon', 0, 'Today', 'pb')}${btn('mon', 1, ic('next', 16), 'ib', 'Month after')}</div>`, `<div class="g" style="grid-template-columns:1fr 390px;gap:20px">${card('', `<div class="wh">${wdays().map(w => `<span class="mu">${w.slice(0, 3)}</span>`).join('')}</div><div class="mg" style="grid-template-rows:repeat(${rows},minmax(0,1fr))">${G.map(cell).join('')}</div>`, 'mcard')}<div class="g" style="grid-template-rows:fit-content(56%) minmax(0,1fr);gap:20px">${card(dayName(S.day), addLine('adde', 'Add an event, like Lunch 1pm') + `<div class="scr">${E.map(e => evRow(e, S)).join('') || pad(NOCAL() ? 'Connect your calendar in Settings and your day shows up here' : 'Nothing planned')}</div>`)}${card('To do', addLine('add', 'Add a to-do') + `<div class="scr">${zone('t', S.day ? 'd' + S.day : 'today', due.map(row).join('') || pad('Nothing to do'))}${zone('t', 'done', dn.map(row).join(''), 'last')}</div>`)}</div></div>`];
  },
  /* projects with the open one beside them, to-dos by date, and ideas as cards */
  li(S, D) {
    const tabs = seg('tab', [['pj', 'Projects'], ['to', 'To-dos'], ['id', 'Ideas']], S.tab), f = search(S, 'Search lists'), nf = empty('Nothing found', 'Try another word.');
    if (S.tab === 'id') { const I = D.ideas.filter(i => hit(S, i.t, i.no, i.p ? i.p.n : '')); return ['Lists', tabs, addTop('addi', 'Add an idea') + f, I.length ? ideasPage(S, I) : card('', S.q ? nf : empty('No ideas yet', 'Type one above, or record one on Home.'))]; }
    if (S.tab === 'to') {
      const T = D.todo().filter(t => hit(S, t.t, t.no, t.p ? t.p.n : '')), o = T.filter(t => !t.done), C = [['Later', 'later', inLater(o.filter(t => t.due === null || t.due > 7))], ['Next 7 days', 'next', inNext(o.filter(t => t.due > 0 && t.due < 8))], ['Today', 'today', inToday(o.filter(t => t.due !== null && t.due <= 0))], ['Done', 'done', T.filter(t => t.done).sort(by(t => -t.at)).slice(0, 80)]];
      return ['Lists', tabs, addTop('add', 'Add a to-do') + f, `<div class="g c4 todo">${C.map(([n, z, l]) => `<section class="card"><header><h2>${n}</h2></header><div class="scr">${zone('t', z, l.map(t => task(t, { on: S.op === 't:' + t.id, d: S.q ? 0 : 1 })).join('') || pad('Nothing here'), 'last')}</div></section>`).join('')}</div>`];
    }
    if (!D.pj.length) return ['Lists', tabs, addTop('addp', 'Add a project'), card('', empty('No projects yet', 'A project holds its to-dos, dates, notes and links. Type the name of your first one above.'))];
    const P = D.pj.find(p => p.id === S.pj) || D.pj[0], L = D.pj.filter(p => hit(S, p.n, p.area, p.notes, ...p.steps.map(s => s.t))), [t, l, r] = projTop(S, D, P), o = openS(P), d = P.steps.filter(s => s.done).sort(by(s => -s.at)), tk = q => task(q, { p: 0, on: S.op === 't:' + q.id });
    const line = p => btn('pj', p.id, `${ringP(share(p), p.c)}<span class="gr nm">${esc(p.n)}</span>${p.st !== 'done' && p.steps.some(s => !s.done && s.due !== null && s.due < 0) ? '<span class="late">Late</span>' : p.mk ? `<span class="mu">${esc(p.mk)}</span>` : ''}`, 'row li' + (p === P ? ' on' : ''), '', S.q ? '' : drg('p', p.id));
    const list = Object.keys(STS).map(k => { const q = L.filter(p => p.st === k); return q.length || !S.q ? `<div class="gh">${STS[k]}</div>` + zone('p', k, q.map(line).join('') || pad('Nothing here')) : ''; }).join('');
    return ['Lists', tabs, addTop('addp', 'Add a project') + f, `<div class="g" style="grid-template-columns:320px 1fr;gap:20px"><section class="card sb"><div class="scr">${L.length ? list : pad('Nothing found')}</div></section><section class="card pd"><div class="ph1">${t}${l}<span class="gr"></span>${r}</div>${edit('what', P.what, 'What is this project about?', 'lead')}<div class="g pdg"><div class="colm">${addLine('adds', 'Add a to-do')}<div class="scr">${zone('t', 'so', o.map(tk).join('') || pad(P.steps.length ? 'All done' : 'Nothing here yet'))}${zone('t', 'sd', d.map(tk).join(''), 'last')}</div></div><div class="colm sd"><h3>Notes</h3><div class="scr nts">${area('pnote', P.notes || '', 'Add a note', 'nt')}</div><h3>Links</h3><div class="lks">${P.links.map((q, i) => { const u = A.safeUrl(q.u), n = q.t || host1(q.u); return `<span class="chip lk">${u ? `<a href="${esc(u)}" target="_blank" rel="noopener"><span class="nm">${esc(n)}</span></a>` : esc(n)}${btn('unlink', i, ic('x', 12), '', 'Remove ' + n)}</span>`; }).join('')}<label class="chip lk nl2">${ic('plus', 13)}<input data-i="addk" placeholder="Add a link" aria-label="Add a link" autocomplete="off"></label></div><h3>What happened</h3>${addLine('addl', 'Add what happened')}<div class="scr">${P.log.map(q => `<div class="ln2"><span>${esc(q.t)}</span><span class="mu">${dayName(q.d)}</span></div>`).join('')}</div></div></div></section></div>`];
  },
  gy: (S, D) => deskGym(S, D)
};

/* ---------- gym: a routine or your own workout beside the body, a workout you type yourself, one lift at a time, and the past.
   Everything that opens (a routine, the workout, a list to pick from) is a sheet: from the bottom on a phone, at the right on a computer ---------- */
const RC = ['var(--gas)', 'var(--apps)', 'var(--out)', 'var(--food)', 'var(--gear)'], rcol = id => { const i = A.routinesList().findIndex(r => r.id === id); return i < 0 ? 'var(--other)' : RC[i % 5]; };
const MG = { Back: ['lats', 'traps', 'rhomb', 'lower'], Chest: ['chest'], Shoulders: ['shoulders'], Arms: ['biceps', 'triceps', 'forearms'], Legs: ['quads', 'hams', 'glutes', 'calves', 'adductors', 'abductors'], Core: ['abs', 'obliques'] }, GOF = Object.fromEntries(Object.entries(MG).flatMap(([g, m]) => m.map(q => [q, g])));
const levels = xs => { const o = {}; xs.forEach(x => { const m = A.musOf(x); m.main.forEach(q => o[q] = 1); m.helps.forEach(q => o[q] = Math.max(o[q] || 0, .3)); }); return o; };
const live = () => A.liveWorkout(), rout = () => S.rt === 'own' ? null : A.get('routines', S.rt) || (data().next && data().next.r) || null, rItems = r => (r && r.items) || [];
const clockT = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600); return (h ? h + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60)) + ':' + String(s % 60).padStart(2, '0'); };
const goalT = (n, reps) => n + (reps ? ' × ' + reps : n === 1 ? ' set' : ' sets'), lastS = (x, w) => { const l = A.lastOf(x, w ? w.start : Infinity); return l ? A.doneSets(l.it) : []; };
const setsTx = (k, a) => { if (k === 't') return a.map(q => [A.num(q.t) ? A.fmtN(A.num(q.t)) + ' min' : '', A.num(q.d) ? A.fmtN(A.num(q.d)) + ' ' + A.dist() : ''].filter(Boolean).join(', ')).join(' · '); const w = [...new Set(a.map(q => A.num(q.w)))], one = w.length === 1; return one ? (w[0] ? setW(k, { w: w[0] }) + ', ' : '') + a.map(q => A.fmtN(A.num(q.r))).join(' · ') + ' reps' : a.map(q => A.fmtN(A.num(q.w)) + ' × ' + A.fmtN(A.num(q.r))).join(', '); };
/* our own changes to a workout or a routine: saved at once, and the gym's numbers are worked out again */
const quiet = f => { own = true; try { return f(); } finally { own = false; GK = ''; D = null; } }, putW = w => quiet(() => A.put('workouts', w)), setR0 = (id, f) => quiet(() => A.patch('routines', id, f));
const lastWord = l => l.V.length < 2 ? 'Done once' : l.stuck ? `Same ${l.m === 'w' ? 'weight' : 'reps'} ${l.same} times` : l.gain ? `${l.gain > 0 ? 'Up' : 'Down'} ${fmtV(l, Math.abs(l.gain)).replace('+', '')} since ${MN[at0(l.since).getMonth()]}` : `Same as in ${MN[at0(l.since).getMonth()]}`;
/* the lift on show: the one you picked, else the one you do most */
const theLift = D => D.lifts.find(q => q.x === S.lf) || D.lifts.slice().sort(by(q => -q.V.length))[0];
const liftCurve = (l, V, w, h, o = {}) => { const a = V[0].d, b = V[V.length - 1].d, r = b - a || 1, ms = []; for (let d = a; d <= b; d++) if (at0(d).getDate() === 1) ms.push([(d - a) / r, MN[at0(d).getMonth()].slice(0, 3)]); const every = Math.ceil(ms.length / (o.n || 14)); return V.length > 1 ? curve(V.map(v => [(v.d - a) / r, v.v, dayName(v.d), repsOf(v)]), w, h, o.short ? v => A.fmtN(v) : v => fmtV(l, v), { zero: false, l: o.short ? 34 : 74, x: ms.filter((_, i) => i % every === 0) }) : empty(fmtV(l, l.v), 'Do it once more and a line starts here.'); };
const groups = () => Object.entries(MG).map(([g]) => btn('mg', g, g, S.mg.includes(g) ? 'on' : '', '', `aria-pressed="${S.mg.includes(g)}"`)).join('');

/* the phone's page */
function phoneGym(D) {
  const R = D.routines, r = rout(), o = !r, w = live(), N = D.next, lv = o ? Object.fromEntries(S.mg.flatMap(g => MG[g].map(m => [m, 1]))) : levels(rItems(r).map(i => i.ex));
  const tabs = `<div class="rts" role="tablist">${R.map(q => btn('rt', q.id, esc(q.name || 'No name'), q === r ? 'on' : '', '', `role="tab" aria-selected="${q === r}"`)).join('')}${btn('rt', 'own', 'Custom', o ? 'on' : '', '', `role="tab" aria-selected="${o}"`)}${btn('newr', '', ic('plus', 18), 'nr0', 'New routine')}</div>`;
  const top = `<section class="card gc">${tabs}<div class="bdw">${body(lv, 1, 226, 'fb', o ? 'press' : 'plain')}</div>${o ? `<p class="gx">${S.mg.length ? S.mg.join(', ') : 'Press what you want to train'}</p>` : btn('sh', 'rt.' + r.id, `<span>${rItems(r).map(i => esc(nm(i.ex))).join(', ') || 'Add exercises'}</span>${ic('next', 16)}`, 'gx', 'Exercises and goals')}${w ? btn('sh', 'wo', `Continue ${esc(w.name || 'workout')}`, 'go1') : btn('start', '', 'Start', 'go1')}</section>`;
  const lift = () => { const l = theLift(D); if (!l) return '<p class="mu nil">Finish a workout and your progress shows up here.</p>'; const V = l.V.slice(-60), z = V[V.length - 1]; return `<div class="lh">${btn('sh', 'lp', `<b>${esc(l.n)}</b>${ic('next', 15)}`, 'lsel', 'Choose a lift')}<span class="gr"></span><span class="mu" data-day>${dayName(z.d)}</span><b data-val>${fmtV(l, l.v)}</b></div><div class="lch" data-l="${esc(l.x)}">${liftCurve(l, V, 318, 196, { short: 1, n: 6 })}</div>`; };
  const month = () => { const m = S.gm, G = mGrid(m), seen = new Set(), cells = G.map(d => { const inm = mOf(at0(d)) === m, w = inm ? D.wo.filter(q => q.d === d).pop() : null; if (!w) return `<span class="${inm ? '' : 'om'}${d === 0 ? ' td' : ''}">${at0(d).getDate()}</span>`; seen.add(w.r); return btn('sh', 'wd.' + w.id, at0(d).getDate(), '', `${w.n}, ${dayName(d)}`, `style="--k:${rcol(w.r)}"`); }).join(''); return `<div class="lh"><b>${mName(m).replace(' ' + T0.getFullYear(), '')}</b><span class="gr"></span>${btn('gm', -1, ic('back', 18), 'rb sm', 'Month before')}${btn('gm', 1, ic('next', 18), 'rb sm', 'Month after')}</div><div class="hm1">${cells}</div><div class="hk">${R.filter(q => seen.has(q.id)).slice(0, 4).map(q => `<span>${dot(rcol(q.id))}${esc(q.name || 'No name')}</span>`).join('')}</div>`; };
  const planned = R.length ? btn('sh', 'plan', `${N ? esc(N.r.name || 'Workout') + (N.d === null ? ' is next' : ', ' + low(N.d)) : 'Plan your week'}${ic('next', 14)}`, 'pln0', 'Plan your week') : '<p>Make a routine or start your own</p>';
  return `<header class="hd1"><h1>Gym</h1>${planned}</header>` + top + card('', seg('gt', [['p', 'Progress'], ['h', 'History']], S.gt) + (S.gt === 'p' ? lift() : month()), 'g2');
}

/* the computer's page, and what opens on top of it: one lift, or one past workout */
function deskGym(S, D) {
  const Lx = D.lifts, of = x => Lx.find(l => l.x === x), find = (...t) => S.q.toLowerCase().split(/\s+/).every(w => t.join(' ').toLowerCase().includes(w)), mus = (o, h, sides) => `<div class="mid">${body(o, 12, h, sides, 'plain')}</div>`, top = S.path[S.path.length - 1];
  const works = x => { const m = A.musOf(x), o = {}; m.main.forEach(q => o[q] = 12); m.helps.forEach(q => { if (!o[q]) o[q] = 3; }); return [o, m.main.filter(q => ['traps', 'rhomb', 'lats', 'lower', 'glutes', 'hams', 'triceps'].includes(q)).length * 2 > m.main.length ? 'b' : 'f']; };
  if (top && top[0] === 'wo') {
    /* one past workout: every set, and what changed since the same workout before it */
    const i = D.wo.findIndex(w => w.id === top[1]), w = D.wo[i]; if (!w) return ['Gym', '', '', card('', empty('That workout is gone', ''))];
    const pr = D.wo.slice(0, i).reverse().find(q => w.r ? q.r === w.r : q.n === w.n), best = t => Math.max(...t.sets.map(q => t.k === 't' ? q.t : q.w || 0)), bestR = t => Math.max(...t.sets.map(q => q.r)), ch = t => { const o = pr && pr.it.find(q => q.x === t.x); if (!o) return null; const d = best(t) - best(o); return d ? [d, t.k === 't' ? ' min' : ' ' + lb()] : [t.k === 't' ? 0 : bestR(t) - bestR(o), ' reps']; }, up = w.it.filter(t => (ch(t) || [0])[0] > 0).length, lv = {};
    w.it.forEach(t => { const m = A.musOf(t.x); m.main.forEach(q => lv[q] = (lv[q] || 0) + t.sets.length); m.helps.forEach(q => lv[q] = (lv[q] || 0) + t.sets.length / 2); });
    const say = c => c === null ? 'First time' : c[0] === 0 ? 'Same as last time' : `<span class="${c[0] > 0 ? 'acct' : ''}">${A.fmtN(Math.abs(c[0]))}${Math.abs(c[0]) === 1 ? c[1].replace('reps', 'rep') : c[1]} ${c[0] > 0 ? 'more' : 'less'}</span> than last time`;
    return [w.n, `<span class="mu tdt">${dayName(w.d)}</span>`, `<div class="nv">${i > 0 ? btn('wos', D.wo[i - 1].id, ic('back', 16) + 'Older', 'pb') : ''}${i < D.wo.length - 1 ? btn('wos', D.wo[i + 1].id, 'Newer' + ic('next', 16), 'pb') : ''}${btn('del', 'w:' + w.id, ic('trash', 17), 'ib', 'Delete workout')}</div>`, `<div class="g" style="grid-template-columns:1fr 340px;gap:20px"><section class="card wk"><div class="scr">${w.it.map(t => btn('lift', t.x, `<span class="gr"><span class="nm h2x">${esc(nm(t.x))}</span><span class="mu">${say(ch(t))}</span></span><span class="sts">${t.sets.map(q => `<span><b>${setW(t.k, q)}</b><span class="mu">${setR(t.k, q)}</span></span>`).join('')}</span>`, 'row li')).join('')}</div></section><div class="g" style="grid-template-rows:auto 1fr;gap:20px">${card('', `<div class="kv"><span class="gr mu">Time</span><b>${span(w.min)}</b></div><div class="kv"><span class="gr mu">Sets</span><b>${sum(w.it.map(t => t.sets.length))}</b></div><div class="kv"><span class="gr mu">Lifts that went up</span><b>${up} of ${w.it.length}</b></div>`)}${card('Muscles worked', `<div class="mid">${body(lv, 8, 320, 'fb', 'plain')}</div>`)}</div></div>`];
  }
  if (top) {
    const x = top[1], l = of(x), [o, side] = works(x); if (!l) return [nm(x), '', '', `<div class="g" style="grid-template-columns:1fr 420px;gap:20px">${card('', empty('Not done yet', 'Once you log it in a workout, its weights and progress show up here.'))}${card('Works', mus(o, 440 + TALL))}</div>`];
    const V = l.V.filter(v => v.d > -{ '3m': 91, '1y': 365, all: 1e5 }[S.rg]), U = V.length ? V : l.V.slice(-1), tipR = l.hi ? l.hi + 2 : 0, tipL = l.stuck && l.m === 'w' ? `Same weight for ${l.same} workouts. Try ${tipR ? tipR + ' reps, or drop' : 'dropping'} to ${fmtV(l, Math.round(l.v * .9 / stepW()) * stepW())} and build back up.` : l.stuck ? `Same reps for ${l.same} workouts. Try one more rep in the first set.` : `${lastWord(l)}.${l.m === 't' ? '' : ' Try ' + nextW(l) + ' next time.'}`;
    return [nm(x), '', '', `<div class="det"><p class="lead">${tipL}</p><div class="g" style="grid-template-rows:1fr 1fr;gap:20px">${card(l.m === 'w' ? 'Heaviest set' : l.m === 'r' ? 'Most reps' : 'Time', liftCurve(l, U, 1300, 236), '', seg('rg', [['3m', '3 months'], ['1y', 'Year'], ['all', 'All']], S.rg))}<div class="g" style="grid-template-columns:1fr 280px;gap:20px">${card('Last workouts', `<div class="scr lng">${l.V.slice().reverse().map(v => btn('wo', D.wo[v.wi].id, `<span class="gr nm">${dayName(v.d)}</span><span class="mu">${repsOf(v)}</span><b class="amt">${fmtV(l, v.v)}</b>${ic('next', 14)}`, 'row li')).join('')}</div>`)}${card('Works', mus(o, 200 + TALL / 2, side))}</div></div></div>`];
  }
  const N = D.next, r = rout(), w = live(), R = D.routines, order = [...R.map(q => q.id), 'own'], at = order.indexOf(r ? r.id : 'own'), l = theLift(D), rest = D.rest.filter(q => q[1] === null || q[1] > 2).sort((p, q) => (q[1] ?? 99) - (p[1] ?? 99)), rank = q => q.stuck ? 0 : -q.gain / (q.v || 1);
  const whenR = !r ? 'Your own' : N && N.r.id === r.id ? 'Next' + (N.d === null ? '' : ', ' + low(N.d)) : (q => q ? 'Last done ' + low(dOff(new Date(q))) : 'Not done yet')(A.lastDone(r.id));
  const acts = `<div class="pa">${order.length > 1 ? btn('rt', order[(at + order.length - 1) % order.length], ic('back', 16), 'ib', 'Routine before') + btn('rt', order[(at + 1) % order.length], ic('next', 16), 'ib', 'Next routine') : ''}</div>`;
  const list = r ? `<div class="zn" data-z="ex" data-k="x">${rItems(r).map((i, n) => { const q = of(i.ex), v = nextW(q, i); return btn('lift', i.ex, `<span class="gr"><span class="nm">${esc(nm(i.ex))}</span><span class="mu sub">${i.sets || 3} sets${i.reps ? ' of ' + esc(String(i.reps).replace('-', ' to ')) : ''}</span></span>${v ? `<b>${v}</b>` : ''}`, 'row li', '', drg('x', n)); }).join('') || pad('No exercises yet')}</div>` : `<div class="mgs">${groups()}</div>`;
  const pln = `<section class="card pln"><div class="nx1"><div class="gr"><div class="mu">${whenR}</div><div class="big1 nm">${r ? esc(r.name || 'No name') : 'Custom'}</div></div>${acts}</div><div class="scr">${list}</div><div class="pf">${w ? btn('sh', 'wo', 'Continue', 'go1') : btn('start', '', 'Start', 'go1')}${r ? btn('sh', 'rt.' + r.id, ic('pen', 17), 'ib', 'Edit this routine') : ''}${R.length ? btn('sh', 'plan', ic('cal', 17), 'ib', 'Plan your week') : ''}${btn('newr', '', ic('plus', 18), 'ib', 'New routine')}</div></section>`;
  const wos = card('Last workouts', `<div class="scr lng">${D.wo.slice().reverse().map(q => btn('wo', q.id, `<span class="gr nm">${esc(q.n)}</span><span class="mu">${dayName(q.d)}</span>${ic('next', 14)}`, 'row li')).join('') || pad('Nothing yet')}</div>`);
  const found = Lx.filter(q => find(q.n, q.g)).sort(by(rank)), more = S.q.trim() ? A.allEx().filter(e => !of(e.id) && find(e.name, e.muscle || '')) : [];
  const chart = l ? `<section class="card lf1"><div class="nx1"><div><span class="mu">${esc(l.n)}</span><div class="big1">${fmtV(l, l.v)}</div></div><div class="cd"><span class="mu">${lastWord(l)}</span>${btn('lift', l.x, ic('next', 16), 'ib', 'Everything about ' + l.n)}</div></div>${liftCurve(l, l.V, 900, 250)}</section>` : card('', empty('Your progress starts here', 'Finish a workout and every lift gets a line.'));
  const lifts = card('Lifts', `<div class="scr">${found.map(q => btn('sel', q.x, `<span class="gr nm">${esc(q.n)}</span>${spark(q.V.slice(-24).map(v => v.v), 84, 24, q.stuck ? 'var(--mut)' : 'var(--acc)')}<b class="amt">${fmtV(q, q.v)}</b>`, 'row li' + (q === l ? ' on' : ''))).join('')}${more.map(e => btn('lift', e.id, `<span class="gr nm">${esc(e.name)}</span><span class="mu">Not done yet</span>`, 'row li')).join('')}${found.length + more.length ? '' : pad(S.q ? 'Nothing found' : 'Nothing yet')}</div>`, 'lfs', search(S, 'Search lifts'));
  return ['Gym', '', '', `<div class="g" style="grid-template-columns:360px 1fr;gap:20px"><div class="g" style="grid-template-rows:1.3fr 1fr;gap:20px">${pln}${wos}</div><div class="g" style="grid-template-rows:1fr 306px;gap:20px">${chart}<div class="g" style="grid-template-columns:1.25fr 1fr;gap:20px">${lifts}${card(r ? 'Muscles this week' : 'Muscles', `<div class="two">${r ? body(D.load, 12, 214) : body(Object.fromEntries(S.mg.flatMap(g => MG[g].map(m => [m, 1]))), 1, 214, 'fb', 'press')}<div class="kvs">${r ? rest.slice(0, 4).map(([g, n]) => `<div class="ln3"><b>${g}</b><span class="mu">${n === null ? 'Not trained yet' : n + ' days ago'}</span></div>`).join('') : '<p class="mu">Press what you want to train</p>'}</div></div>`)}</div></div></div>`];
}

/* ---------- sheets ---------- */
const close = (to = '', i = 'x') => btn('sh', to, ic(i, 20), 'rb', to ? 'Back' : 'Close'), mhd = (t, to, extra = '') => `<div class="mhd"><h2>${t}</h2>${extra}${close(to, to ? 'back' : 'x')}</div>`;
/* what each dropdown offers, noted as its row is drawn: its choices [value, face] and the chosen one, or a day */
const DD = {}, drop = (l, k, O, c) => { DD[k] = { l, O, c }; return btn('dd', k, `<span class="gr">${l}</span><span class="mu nm">${(O.find(o => o[0] === c) || O[0] || ['', ''])[1]}</span>${ic('down', 15)}`, 'fr ddr', '', 'aria-haspopup="listbox" aria-expanded="false"'); };
/* the fields under the box in Add. Their area has one height for every kind, full or not, so the sheet never changes size. The phone's own time wheels, and the buttons for the date and the project, sit invisibly over the fields */
const field = (p, n, v, h, x) => `<div class="pick"><span class="mu">${n}</span><span class="nm">${v}</span>${h.replace('>', ` data-pick="${p}" aria-label="${n}">`)}${x === undefined ? '' : btn(p === 'u' ? 'nolast' : 'adday', '', ic('x', 15), 'ib' + (x ? '' : ' off'), p === 'u' ? 'No last day' : 'No date')}</div>`;
const addRows = S => { const k = S.kind, z = addPlan(S), d = z.d, open = (p, n, v, x) => field(p, n, v, `<button type="button" ${A1('dd', p)} aria-haspopup="true" aria-expanded="false"></button>`, x), time = (p, n, m) => field(p, n, T12(m), `<input type="time" value="${A.m2hm(m)}">`); DD.d = { l: 'Date', day: d }; DD.r = { l: 'Repeats', O: Object.entries(RPT).map(([v, t]) => [v, v ? t : 'No']), c: S.rp }; DD.u = { l: 'Last day', day: z.un ?? d };
  const day = open('d', 'Date', d === null ? 'None' : d === 0 || d === 1 ? dayName(d) : yr(at0(d)) ? sD(d) : sW(d) + ' ' + sD(d), k === 'to' ? d !== null : undefined);
  const L = data().pj.filter(p => p.st !== 'done'), c = L.find(p => p.id === S.prj), prj = () => open('p', 'Project', c ? dot(c.c) + esc(c.n) : 'None'); DD.p = { l: 'Project', O: [['', 'None'], ...L.map(p => [p.id, dot(p.c) + esc(p.n)])], c: c ? c.id : '' };
  const rp = k === 'ev' && S.rp; return `<div class="pcs${rp ? ' rp' : ''}${k === 'ev' ? ' evp' : ''}">${k === 'fi' ? '<p class="mu">It waits for you in Finds. Nothing runs until you press.</p>' : k === 'id' ? prj() : k === 'to' ? day + prj() : day + open('r', 'Repeats', rp ? cap(rp) : 'No') + time('s', 'Starts', z.s) + time('e', 'Ends', z.e) + (rp ? open('u', 'Last day', z.un === null ? 'Never' : sD(z.un), z.un !== null) : '')}</div>`; };
const Sh = {
  /* a routine: what you are aiming for, all typed. Press an exercise's name to move or remove it */
  rt: id => { const r = A.get('routines', id); if (!r) return ''; const L = rItems(r); return `<div class="mhd"><input class="ttl" data-g="n" value="${esc(r.name || '')}" placeholder="Name of the routine" aria-label="Name of the routine" autocomplete="off">${close()}</div>${L.length ? `<div class="gg gh1"><span>Goal</span><span>Sets</span><span>Reps</span><span>${lb()}</span></div>` : ''}<div class="sc">${L.map((e, i) => { const k = kd(e.ex), l = data().lifts.find(q => q.x === e.ex), nx = l && l.m === 'w' ? nextW(l, { reps: e.reps }).replace(/[^\d.]/g, '') : ''; return `<div class="gg">${btn('gx', i, esc(nm(e.ex)), 'gn' + (nm(e.ex).length > 22 ? ' lg' : ''), '', `aria-expanded="${S.gx === i}"`)}<input inputmode="numeric" data-g="sets.${i}" value="${esc(e.sets ?? 3)}" aria-label="Sets, ${esc(nm(e.ex))}">${k === 't' ? '<span></span><span></span>' : `<input data-g="reps.${i}" value="${esc(e.reps || '')}" placeholder="8" aria-label="Reps, ${esc(nm(e.ex))}" autocomplete="off"><input inputmode="decimal" data-g="w.${i}" value="${esc(e.w ?? '')}" placeholder="${nx}" aria-label="Weight, ${esc(nm(e.ex))}" autocomplete="off">`}</div>${S.gx === i ? `<div class="wsa">${i ? btn('gmv', i + '.-1', 'Move up', 'lnk') : ''}${i < L.length - 1 ? btn('gmv', i + '.1', 'Move down', 'lnk') : ''}<span class="gr"></span>${btn('gdel', i, 'Remove', 'lnk')}</div>` : ''}`; }).join('')}${btn('sh', 'ep.r.' + id, ic('plus', 18) + 'Add exercise', 'lnk ad')}${btn('del', 'r:' + id, 'Delete routine', 'lnk ds')}</div>`; },
  /* the workout: one exercise open, the others one line each. Last time beside each set, and what you really did is what you type */
  wo: () => { const W = live(); if (!W) return ''; const op = S.wop; return `<div class="mhd"><input class="ttl" data-g="wn" value="${esc(W.name || '')}" placeholder="Workout" aria-label="Name of the workout" autocomplete="off"><span class="clk">${clockT((Date.now() - W.start) / 1000)}</span>${close('', PH ? 'down' : 'x')}</div><div class="sc">${(W.items || []).map((it, i) => { const L = lastS(it.ex, W), k = kd(it.ex), dn = A.doneSets(it), o = op === i, F = k === 't' ? ['t', 'd'] : ['w', 'r'], ph = (j, f) => { const q = L[j] || L[L.length - 1], pw = f === 'w' && planW(W, it.ex); return pw || (q && q[f] ? A.fmtN(A.num(q[f])) : ''); }, was = q => !q ? '' : k === 't' ? A.fmtN(A.num(q.t)) + ' min' : A.num(q.w) ? A.fmtN(A.num(q.w)) + ' × ' + A.fmtN(A.num(q.r)) : A.fmtN(A.num(q.r)) + ' reps', goal = goalT(it.sets.length, it.target);
    return `<section class="wi${o ? ' op' : ''}">${btn('wop', i, `<b>${esc(nm(it.ex))}</b><span class="mu">${o ? 'Goal ' + goal : dn.length ? dn.map(q => A.fmtN(A.num(k === 't' ? q.t : q.r))).join(' ') : goal}</span>${!o && dn.length && dn.length === it.sets.length ? `<i class="dk">${ic('ok', 14)}</i>` : ''}`, 'wih', '', `aria-expanded="${o}"`)}${o ? `<div class="ws wsh"><span>Set</span><span>Last time</span><span>${k === 't' ? 'Min' : k === 'b' ? '+' + lb() : lb()}</span><span>${k === 't' ? A.dist() : 'Reps'}</span><span></span></div>${it.sets.map((q, j) => `<div class="ws${q.done ? ' ok' : ''}"><span>${j + 1}</span><span class="mu">${was(L[j])}</span>${F.map((f, n) => `<input inputmode="${f === 'r' ? 'numeric' : 'decimal'}" data-s="${i}.${j}.${f}" value="${esc(q[f] ?? '')}" placeholder="${ph(j, f)}" aria-label="${{ w: 'Weight', r: 'Reps', t: 'Minutes', d: 'Distance' }[f]}, set ${j + 1}" autocomplete="off">`).join('')}<button type="button" class="ck${q.done ? ' on' : ''}" ${A1('sok', i + '.' + j)} aria-label="Set ${j + 1} done" aria-pressed="${!!q.done}"><i>${ic('ok', 16)}</i></button></div>`).join('')}<div class="wsa">${btn('sadd', i, ic('plus', 17) + 'Set', 'lnk', 'Add a set')}${it.sets.length > 1 ? btn('sdel', i, ic('minus', 17) + 'Set', 'lnk', 'Remove the last set') : ''}<span class="gr"></span>${btn('wdel', i, 'Remove', 'lnk', 'Remove ' + nm(it.ex))}</div>` : ''}</section>`; }).join('')}${btn('sh', 'ep.w', ic('plus', 18) + 'Add exercise', 'lnk ad')}${btn('del', 'd:' + W.id, 'Discard workout', 'lnk ds')}</div>${btn('fin', '', 'Finish', 'go1')}`; },
  /* a past workout, on the phone */
  wd: id => { const w = data().wo.find(q => q.id === id); return w ? `<div class="mhd"><h2>${esc(w.n)}</h2>${btn('del', 'w:' + id, ic('trash', 18), 'rb', 'Delete workout')}${close()}</div><p class="exs">${dayName(w.d)}, ${span(w.min)}</p><div class="sc">${w.it.map(t => `<div class="hi"><b>${esc(nm(t.x))}</b><span class="mu">${setsTx(t.k, t.sets)}</span></div>`).join('')}</div>` : ''; },
  lp: () => `${mhd('Lifts')}<input class="fld" data-q placeholder="Search" aria-label="Search lifts" autocomplete="off"><div class="sc pls">${data().lifts.slice().sort(by(l => l.n)).map(l => btn('lf', l.x, `<span class="x"><b>${esc(l.n)}</b></span>${spark(l.V.slice(-24).map(v => v.v), 70, 24, l.stuck ? 'var(--mut)' : 'var(--acc)')}<span class="w">${fmtV(l, l.v)}</span>`, 'r')).join('')}</div>`,
  /* every exercise that isn't in there yet, the muscles you picked first. A name nobody knows becomes your own exercise */
  ep: to => { const w = to === 'w', id = to.slice(2), h = w ? live() : A.get('routines', id); if (!h) return ''; const has = (h.items || []).map(i => i.ex), M = w ? S.mg : [], m = e => e.muscle || ''; return `${mhd('Add exercise', w ? 'wo' : 'rt.' + id)}<input class="fld" data-q placeholder="Search, or name your own" aria-label="Search exercises" autocomplete="off"><div class="sc pls">${A.allEx().filter(e => !has.includes(e.id)).sort((a, b) => M.includes(m(b)) - M.includes(m(a)) || (m(a) === m(b) ? (a.name < b.name ? -1 : 1) : 0)).map(e => btn('pick', to + '|' + e.id, `<span class="x"><b>${esc(e.name)}</b></span><span class="e">${esc(m(e))}</span>`, 'r')).join('')}${btn('newx', to, ic('plus', 18) + '<span class="nm">Make your own exercise</span>', 'lnk ad mk0')}</div>`; },
  nx: to => `${mhd('Your own exercise', 'ep.' + to)}<input class="fld" data-i="nxn" value="${esc(S.nx.n)}" placeholder="Name" aria-label="Name of the exercise" autocomplete="off"><p class="lab">What does it train?</p><div class="mgs">${A.MUSCLES.map(g => btn('nxm', g, g, S.nx.m === g ? 'on' : '')).join('')}</div><p class="lab">What do you write down?</p>${seg('nxk', [['w', 'Weight'], ['b', 'Reps only'], ['t', 'Time']], S.nx.k)}${btn('nxs', to, 'Add', 'go1')}`,
  /* the week: which routine on which day */
  plan: () => { const p = A.gyPlan(), R = A.routinesList(); return `${mhd('Plan your week')}<div class="sc">${wdays().map((d, i) => { const n = (i + A.wk0()) % 7, r = p.mode === 'days' ? p.days[n] : ''; return drop(d, 'plan.' + n, [['', 'Rest'], ...R.map(q => [q.id, esc(q.name || 'No name')])], r || ''); }).join('')}</div>`; },

  /* adding from the plus button on the phone */
  add: () => { const rec = A.recording(), k = S.kind, d = S.ad; return `${mhd('Add')}${seg('kind', [['to', 'To-do'], ['ev', 'Event'], ['id', 'Idea'], ['fi', 'Find']], k)}${rec ? `<div class="fld recl"><i></i><span class="gr">Recording</span>${btn('nomic', '', ic('trash', 18), 'rb', 'Throw it away')}</div><div class="pcs"></div>${btn('mic2', '', 'Stop and save', 'go1')}` : `<div class="nwb"><input class="fld" data-i="new" value="${esc(S.nw)}" placeholder="${{ to: 'What needs doing?', ev: 'Lunch 1pm', id: 'What is the idea?', fi: 'Paste a link' }[k]}" aria-label="New" autocomplete="off" enterkeyhint="done">${k === 'id' ? btn('mic2', '', ic('mic', 22), 'ib', 'Record the idea') : ''}</div>${addRows(S)}${btn('save', '', 'Add', 'go1')}`}`; },
  goo: () => mhd('Google Calendar', '') + `<div class="sc">${gooB()}</div>`, drv: () => mhd('Google Drive', '') + `<div class="sc">${drvB()}</div>`, shr: () => mhd('Share button', '') + `<div class="sc">${shrB()}</div>`, wdg: () => mhd('Widgets', '') + `<div class="sc">${wdgB()}</div>`
};
const copyB = t => `<div class="cmd"><code>${esc(t)}</code>${btn('copy', t, 'Copy', 'pb')}</div>`;
/* the weight you planned for an exercise in the workout's routine */
const planW = (W, x) => { const r = W.routine && A.get('routines', W.routine), i = r && rItems(r).find(q => q.ex === x); return i && A.num(i.w) > 0 ? A.fmtN(A.num(i.w)) : ''; };
/* ---------- settings: every connection on one page. A phone shows a row for each and opens it from the bottom, a computer shows them whole ---------- */
Object.assign(PATH, { tray: 'M12 4v11M7.500 10.500L12 15l4.500-4.500M5 19.500h14', upl: 'M12 15V4M7.500 8.500L12 4l4.500 4.500M5 19.500h14', drv: 'M7 18.500a4.500 4.500 0 0 1-.6-8.960 6 6 0 0 1 11.500 1.300A3.900 3.900 0 0 1 17.500 18.500z', wdg: 'M5.500 4H9a1.500 1.500 0 0 1 1.500 1.500V9A1.500 1.500 0 0 1 9 10.500H5.500A1.500 1.500 0 0 1 4 9V5.500A1.500 1.500 0 0 1 5.500 4zM15 4h3.500A1.500 1.500 0 0 1 20 5.500V9a1.500 1.500 0 0 1-1.500 1.500H15A1.500 1.500 0 0 1 13.500 9V5.500A1.500 1.500 0 0 1 15 4zM5.500 13.500h13A1.500 1.500 0 0 1 20 15v3.500a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 18.500V15a1.500 1.500 0 0 1 1.500-1.500z', mac: 'M5.500 5h13A1.500 1.500 0 0 1 20 6.500V15H4V6.500A1.500 1.500 0 0 1 5.500 5zM2 18.500h20' });
const sizeT = n => n < 1e6 ? Math.max(n ? 1 : 0, Math.round(n / 1e3)) + ' KB' : A.fmtN(Math.round(n / 1e5) / 10) + ' MB';
const drvB = () => { const s = A.stDrive(), a = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`, api = a('https://console.cloud.google.com/apis/library/drive.googleapis.com' + (s.project ? '?project=' + s.project : ''), 'Google Drive API'), row = (l, v) => `<div class="fr"><span class="gr">${l}</span><span class="mu">${v}</span></div>`;
  if (s.on) return `${s.msg ? `<p class="exs late">${esc(s.msg)}${s.api ? ` Turn on the ${api}, then sync again.` : ''}</p>` : ''}<div class="fds">${s.devices.map(d => row(d.me ? 'This device' : esc(d.name), 'Saved ' + A.ago(d.at))).join('')}${row('Space used', sizeT(s.bytes))}</div><div class="two">${s.tone === 'warn' ? btn('gauth', '1', 'Connect again', 'go1') : btn('drvnow', '', 'Sync now', 'go1')}${btn('drvoff', '', 'Turn off', 'go1 alt')}</div>`;
  if (s.allowed) return btn('drvon', '', 'Turn on', 'go1');
  if (!A.gOn()) return '<p class="exs">Connect Google Calendar first. One sign-in covers both.</p>';
  return `<ol class="stl"><li><b>Turn on the Drive API</b><span>Once for all your devices. Open the ${api} and press Enable.</span></li><li><b>Allow it on this device</b><span>The app only sees its own hidden folder, never your other files.</span></li></ol>${btn('gauth', '1', 'Allow Google Drive', 'go1')}`; };
const gooB = () => { const g = A.stG(), h = A.ui.gHide || {}, keys = id => `${id ? '<input class="fld" data-i="gc" placeholder="Client ID" aria-label="Client ID" autocomplete="off" autocapitalize="off" spellcheck="false">' : ''}<input class="fld" data-i="gs" placeholder="Client secret" aria-label="Client secret" autocomplete="off" autocapitalize="off" spellcheck="false">${btn('gkeys', '', 'Save', 'go1 alt')}`, a = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
  if (g.on) return `${A.gErr() ? `<p class="exs late">${esc(A.gErr())}</p>` : ''}<div class="fds">${g.cals.map(c => btn('ghide', c.id, `${dot(okC(c.color))}<span class="gr nm">${esc(c.name)}</span>${h[c.id] ? '' : ic('ok', 17)}`, 'fr' + (h[c.id] ? ' offc' : ''), '', `aria-pressed="${!h[c.id]}"`)).join('')}</div><div class="fds">${drop('New events go to', 'gdef', g.cals.filter(c => c.write).map(c => [c.id, dot(okC(c.color)) + esc(c.name)]), A.ui.gDefault || (g.cals.find(q => q.primary) || {}).id)}</div>${A.gAuto() ? '' : A.cfg.gSecret || A.gVia() ? `<p class="exs">One more sign-in, and this device stays connected.</p>${btn('gauth', '1', 'Connect once more', 'go1')}` : `<p class="exs">It asks you to connect again every hour. With your Life connector set up, or the Client secret from Google Cloud, it syncs on its own.</p>${keys(false)}${btn('gauth', '', 'Connect again', 'go1')}`}${btn('del', 'g:', 'Disconnect', 'go1 alt')}`;
  return `<ol class="stl"><li><b>Make a Google Cloud project</b><span>${a('https://console.cloud.google.com/projectcreate', 'Make the project')}, then turn on the ${a('https://console.cloud.google.com/apis/library/calendar-json.googleapis.com', 'Calendar API')} for it.</span></li><li><b>Set up the consent screen</b><span>External. Fill in the links under Branding, then Publish app under Audience, so the connection never runs out. Google calls the app unverified once: tap Advanced and go on.</span></li><li><b>Create a Web client</b><span>With this origin.</span>${copyB(location.origin)}</li><li><b>${A.cfg.gClient ? 'Connect' : 'Paste its ID and secret'}</b>${A.cfg.gClient ? btn('gauth', '1', 'Connect Google', 'go1') + btn('gforget', '', 'Change the Client ID', 'lnk') : keys(true)}</li></ol>`; };
/* the iPhone widget lives in the free app Scriptable, because a web app can't add one by itself. Both things it needs are copied from here */
const wdgB = () => A.widgetKey() ? `<ol class="stl"><li><b>Get Scriptable</b><span><a href="https://apps.apple.com/app/id1405459188" target="_blank" rel="noopener">Scriptable</a> is free and shows the widget.</span></li><li><b>Copy the widget</b><span>In Scriptable press +, paste, then name it Life at the top.</span>${btn('wcode', '', 'Copy the widget', 'go1 alt')}</li><li><b>Copy the sign-in</b><span>In Scriptable press Life, then Connect. It only reads your day, and the sign-in stays on this phone. Don\u2019t paste it anywhere else.</span>${btn('wkey', '', 'Copy the sign-in', 'go1 alt')}</li><li><b>Put it on your Home Screen</b><span>Hold the Home Screen, press Edit, Add Widget, Scriptable. Then hold the widget, press Edit Widget and pick Life. For the gym, type gym under Parameter.</span></li></ol>` : A.gAuto() && !A.cfg.gSecret ? `<p class="exs">The widget signs in by itself, so it needs the Client secret from Google Cloud.</p><input class="fld" data-i="gs" placeholder="Client secret" aria-label="Client secret" autocomplete="off" autocapitalize="off" spellcheck="false">${btn('gkeys', '', 'Save', 'go1 alt')}` : '<p class="exs">Connect Google Calendar and Google Drive on this phone first. The widget reads your day from there.</p>';
/* saving a video from another app's Share button: a Shortcut on the phone sends the link to the connector, with a key made here */
const shrB = () => A.gOn() ? `<ol class="stl"><li><b>Copy a key</b><span>Fill in the address of your Life connector first. A new key switches the old one off.</span><input class="sin" data-i="baddr" value="${esc(A.boxAt().replace('https://', ''))}" placeholder="life-connector.\u2026workers.dev" aria-label="Connector address" autocapitalize="off" autocomplete="off" spellcheck="false">${btn('bkey', '', 'Copy a new key', 'go1 alt')}</li><li><b>Add the shortcut</b><span>AirDrop the file Save to Life from your Mac to your iPhone, open it there and paste the key.</span></li><li><b>Share</b><span>In Instagram, tap Share, then Share to\u2026, then Save to Life. The video is in Finds the next time you open the app.</span></li></ol>` : '<p class="exs">Connect Google first. That is how the app knows the links are yours.</p>';
/* two choices sit side by side, more open a menu */
const setRow = (l, k, O, c) => O.length === 2 ? `<div class="fr sgr"><span class="gr">${l}</span>${seg('seto', O.map(([v, t]) => [k + '.' + v, t]), k + '.' + c)}</div>` : drop(l, k, O, c);
const setSw = (l, k) => btn('opt', k, `<span class="gr">${l}</span><i class="tsw"></i>`, 'fr tg', '', `role="switch" aria-checked="${LS[k] !== 0}"`);
/* [title, rows]. How it looks and moves is kept on this device, so the phone and the computer can differ */
const SETS = () => [['Look', setRow('Sky', 'sky', [['auto', 'Follows the day'], ['day', 'Always light'], ['night', 'Always dark']], LS.sky || 'auto') + setRow('Blob', 'blob', [['full', 'Playful'], ['calm', 'Calm'], ['still', 'Still']], LS.blob || 'full') + setSw('Slide between pages', 'slide') + setSw('Opening animation', 'boot')],
  ['Home', setRow('Opens on', 'openTo', [['home', 'Home'], ['calendar', 'Plan'], ...(PH ? [] : [['projects', 'Lists']]), ['gym', 'Gym']], A.cfg.openTo === 'today' ? 'calendar' : A.cfg.openTo || 'home') + setSw('Show what is next', 'next')],
  ['Days', setRow('Clock', 'h24', [['0', '12-hour'], ['1', '24-hour']], LS.h24 ? '1' : '0') + setRow('Week starts', 'wk0', [['0', 'Sunday'], ['1', 'Monday']], String(A.wk0())) + setSw('Finished to-dos on Today', 'done')],
  ['Gym', setRow('Weights', 'unit', [['lb', 'Pounds'], ['kg', 'Kilos']], A.unit()) + setRow('Rest between sets', 'rest', [['0', 'Off'], ['60', '1 min'], ['90', '1.5 min'], ['120', '2 min'], ['180', '3 min']], String(LS.rest))]];
/* how the AI talks, on a computer with the AI turned on */
const TALK = () => PH || !A.aiOn() ? [] : [['Voice', setSw('Answer out loud when you talk', 'aloud') + setRow('Voice', 'voice', [['heart', 'Female'], ['british', 'Male']], LS.voice || 'heart') + setSw('Keep listening after an answer', 'again')]];
const setC = L => L.map(([t, b]) => card(t, b, 'fds0')).join('');
const bakB = () => btn('save1', '', '<span class="gr">Save a backup</span>' + ic('tray', 17), 'fr') + `<label class="fr"><span class="gr">Bring a backup back</span>${ic('upl', 17)}<input type="file" accept="application/json,.json" data-file></label>` + (L => L.length ? drop('Go back to a day', 'goback', [['', 'Choose'], ...L], '') : '')(A.stDrive().copies);
/* what can be connected today: [key, name, icon, color, on, how it is going, needs a look] */
const links = () => { const g = A.stG(), d = A.stDrive(); return [['goo', 'Google Calendar', 'cal', '#3f7ff0', g.on, !g.on ? 'Not connected' : g.tone === 'warn' ? 'Connect again' : g.line, g.on && g.tone !== 'ok'], ['drv', 'Google Drive', 'drv', '#2aa596', d.on, d.line, d.left || d.on && d.tone !== 'ok']]; };
/* the AI, on a Mac only: its row is the computer's alone, since the phone can't reach it */
PATH.ai = 'M12 4l1.900 5.100L19 11l-5.100 1.900L12 18l-1.900-5.100L5 11l5.100-1.900zM19 16.500v4M17 18.500h4';
const aiR = () => { const a = A.stAI(); return ['ai', 'AI on this Mac', 'ai', '#c06c8a', a.on, a.line, a.tone === 'warn']; };
const aiB = () => { const a = A.stAI(); return a.on ? `${hasCl() ? `<div class="fds">${setRow('Answers come from', 'brain', [['local', 'Local'], ['claude', 'Claude']], brain())}</div><p class="exs">${{ login: 'Claude isn\u2019t signed in on this Mac yet. ', missing: 'Claude Code isn\u2019t on this Mac yet. ' }[a.claude] || ''}Claude counts toward your Claude plan. Your question, what is in the app and what it remembers go to Anthropic. What you say to Local stays on this Mac, also if you switch to Claude later.</p>` : ''}${a.knows.length ? `<div class="fds"><div class="fr"><span class="mu">What it remembers</span></div>${a.knows.map(l => `<div class="fr"><span class="gr">${esc(l.text)}</span>${btn('unlearn', l.id, ic('trash', 16), 'ib', 'Forget this')}</div>`).join('')}</div>` : ''}<div class="two">${btn('ailook', '', 'Check again', 'go1')}${btn('aioff', '', 'Turn off', 'go1 alt')}</div>` : `<p class="exs">Type or talk to it on Home, and it answers, out loud when you talked. It is free, and what you ask stays on this Mac unless you choose Claude. Chrome asks once if the app may reach it.</p>${btn('aion', '', 'Turn on', 'go1')}`; };
const svc = ([k, n, i, c, on, l, w], big) => `<i class="svi" style="--c:${c}">${ic(i, big ? 24 : 22)}</i><span class="gr"><b>${esc(n)}</b><span class="${w ? 'late' : 'mu'}">${esc(l)}</span></span>`;
const acc = (q, b) => { const o = S.acc === q[0]; return `<div class="acn${o ? ' opn' : ''}" data-f="${q[0]}">${btn('acc', q[0], svc(q) + ic('down', 17), 'acr', '', `aria-expanded="${o}"`)}<div class="acb"><div><div class="acp">${b}</div></div></div></div>`; };
Object.assign(Page, { set: () => { const [g, v] = links(), L = [...TALK(), ...SETS()]; return ['Settings', '', '', `<div class="g stg" style="grid-template-columns:1.2fr 1fr 1fr;gap:20px"><section class="card acs"><div class="scr">${acc(g, gooB())}${acc(v, drvB())}${A.stAI().can ? acc(aiR(), aiB()) : ''}${acc(['shr', 'Share button', 'mark', '#7a6fd0', 1, 'Save videos from your iPhone'], shrB())}${acc(['bak', 'Backup', 'tray', '#7d879c', 1, 'Save a copy or bring one back'], `<div class="fds">${bakB()}</div>`)}</div></section><div class="g st2">${setC(L.slice(0, 2))}</div><div class="g st2">${setC(L.slice(2))}</div></div>`]; } });
const phoneSet = () => `<header class="hd1 hs"><h1>Settings</h1></header><section class="card svl">${links().concat([['shr', 'Share button', 'mark', '#7a6fd0', 1, 'Save videos from other apps'], ['wdg', 'Widgets', 'wdg', '#e08a5b', 1, 'Your day on the Home Screen']]).map(q => btn('sh', q[0], svc(q) + ic('next', 16), 'r')).join('')}</section>${setC(SETS())}${card('Backup', bakB(), 'fds0')}${A.installed() ? '' : '<p class="exs">To keep it on your Home Screen: tap Share in Safari, then Add to Home Screen.</p>'}`;

/* ---------- the phone's pages: Home, Today, Calendar and Gym ---------- */
const hd = (t, s) => `<header class="hd1"><h1>${t}</h1><p>${s}</p></header>`, nil = t => `<p class="mu nil">${t}</p>`;
const tdr = (t, o = {}) => { const late = !t.done && t.due !== null && t.due < 0; return `<div class="r${t.done ? ' done' : ''}" role="button" tabindex="0" ${A1('op', 't:' + t.id)} ${o.d ? drg('t', t.id) : ''}><button type="button" class="ck${t.done ? ' on' : ''}" ${A1('tick', t.id)} aria-label="${t.done ? 'Not done' : 'Done'}: ${esc(t.t)}"><i>${ic('ok', 16)}</i></button><span class="x"><b data-n="${t.id}">${esc(t.t)}</b>${t.p && o.p !== 0 ? `<span>${dot(t.p.c)}${esc(t.p.n)}</span>` : ''}</span>${late ? `<span class="e late">${dueW(t)}</span>` : !t.done && o.w ? (t.due === null ? '' : `<span class="e">${dayName(t.due)}</span>`) : !t.done && t.time !== undefined ? `<span class="e">${T12(t.time)}</span>` : ''}</div>`; };
/* one thing an answer on Home is about. On the phone nothing leads to a page of its own: it opens right there */
const ansRow = (D, [q, id], i) => {
  if (q === 'h') return `<div class="gh">${esc(id)}</div>`; if (q === 'k') return `<div class="row li kl">${ic({ add: 'plus', del: 'trash' }[id.k] || 'next', 16)}<span class="gr nm">${esc((id.o ? DOES(id.o) : '') + id.n)}</span><span class="mu">${esc(id.w)}</span></div>`; if (q === 'c') return btn('choose', i, `<span class="gr nm">${esc(id)}</span>${ic('next', 14)}`, 'row li');
  if (q === 't') { const t = D.todo().find(x => x.id === id); return t ? PH ? tdr(t, { w: 1 }) : task(t, { d: 0 }) : ''; } if (q === 'e') { const e = evFind(id); return e ? evRow(e, S) : ''; }
  if (q === 'p') { const p = D.pj.find(x => x.id === id); return p ? btn('pj', id, `${ringP(share(p), p.c)}<span class="gr nm">${esc(p.n)}</span><span class="mu">${openS(p).length || 'Nothing'} open</span>`, 'row li') : ''; }
  if (q === 'f') { const f = D.finds.find(y => y.id === id); return f ? btn('op', 'f:' + id, `<span class="gr"><span class="nm">${esc(fName(f))}</span><span class="mu sub">${fSub(f)}</span></span>${verd(f)}`, 'row li') : ''; }
  const x = D.ideas.find(y => y.id === id); return x ? btn('op', 'i:' + id, `${ic(x.v ? 'mic' : 'idea', 17)}<span class="gr nm">${esc(x.t)}</span>${x.p ? `<span class="mu">${esc(x.p.n)}</span>` : ''}`, 'row li') : '';
};
/* what an answer says below its first line, and the two buttons of one that asks first */
const ansSay = n => n.say ? `<p class="aia${n.m ? '' : ' big'}">${esc(n.say)}</p>` : '', ansYes = n => n.go ? `<div class="two">${btn('aino', '', n.nw ? 'No' : 'Not now', 'go1 alt')}${n.nw ? btn('aiedit', '', 'Change', 'go1 alt') : ''}${btn('aiyes', '', n.yes, 'go1' + (n.red ? ' red' : ''))}</div>` : '';
/* Home's quiet middle: what is next, and a workout that is still going */
/* a running workout, one press away from every page but the gym, which has its own button */
const goBackW = () => { const w = live(); return w ? btn('sh', 'wo', `<i></i><b>${esc(w.name || 'Workout')}</b><span class="clk">${clockT((Date.now() - w.start) / 1000)}</span>${ic('next', 16)}`, 'wgo glass', 'Back to your workout') : ''; };
const nextUp = () => { const n = LS.next === 0 ? null : nextEv(); return (n ? btn('ev', evKey(n), `<b>${esc(n.t)}</b><span class="mu">${inT(n.s - NOW)}</span>`, 'nxt') : '') + goBackW(); };
/* The greeting knows your name and your day: a flight or an exam still ahead, a workout just finished. Otherwise it follows the clock, worded a little differently from day to day */
const NAME = 'Yam';
const hello = () => {
  const soon = timed(0).filter(e => e.s > NOW), has = (r, not) => soon.some(e => r.test(e.t) && !(not && not.test(e.t))), day = Math.round(T0 / 864e5), pick = L => L[day % L.length], wd = WD[T0.getDay()];
  const t = has(/\bflight\b|\bfly(ing)? to\b/i, /\b(book|pick|check|drop|cancel|change)/i) ? 'Have a good flight' : has(/\b(exam|midterm|finals|quiz|interview)\b/i, /\b(study|review|prep|book|sign up)/i) ? 'Good luck today' : A.live('workouts').some(w => w.end && Date.now() - w.end < 72e5) ? 'Nice workout'
    : NOW < 300 ? 'Up late' : NOW < 720 ? pick(['Good morning', 'Happy ' + wd, 'Morning']) : NOW < 1020 ? pick(['Good afternoon', 'Happy ' + wd]) : NOW < 1320 ? pick(['Good evening', 'Welcome back']) : 'Good night';
  return `<p class="grt">${PH ? t + ', ' + NAME : `<b>${t},</b><span class="mu">${NAME}</span>`}</p>`;
};
/* The next event's name on the phone: one line, a little smaller if that is enough. Otherwise two lines, split where a person would pause:
   brackets stay whole, and small words and numbers stay with what they belong to */
const NXW = 350, SMALL = /(^|\s)(a|an|and|at|by|for|from|in|of|on|or|the|to|with|w\/|&|dr\.?|st\.?|mr\.?|mrs\.?|ms\.?)$/i;
function fitNext(b) {
  if (!b) return; const t = b.textContent.trim().replace(/\s+/g, ' '), wide = q => { b.textContent = q; return b.offsetWidth; }, all = wide(t), px = w => Math.min(23, Math.floor(23 * NXW / w * 10) / 10);
  if (px(all) >= 20) { b.textContent = t; b.style.fontSize = px(all) + 'px'; return; }
  const cuts = []; for (let i = t.indexOf(' '); i > 0; i = t.indexOf(' ', i + 1)) {
    const l = t.slice(0, i), r = t.slice(i + 1), a = wide(l), w = Math.max(a, wide(r)), open = l.lastIndexOf('(') > l.lastIndexOf(')');
    cuts.push({ l, r, a, w, s: w + (open ? 200 : 0) + (SMALL.test(l) ? 80 : 0) + (/^\d/.test(r) ? 60 : 0) - (r[0] === '(' ? 60 : 0) - (/([:,;|]|\s[-\u2013\u2014])$/.test(l) ? 60 : 0) + (/^[-\u2013\u2014|&]\s/.test(r) ? 80 : 0) });
  }
  const ok = cuts.filter(c => px(c.w) >= 18).sort((a, b) => a.s - b.s)[0], c = ok || cuts.filter(c => px(c.a) >= 18).pop() || { l: t, r: '', w: all };
  b.textContent = ''; for (const q of [c.l.replace(/\s[-\u2013\u2014|]$/, ''), c.r]) if (q) b.append(el('span', '', esc(q)), ' '); b.style.fontSize = Math.min(21, Math.max(18, px(c.w))) + 'px';
}
const Phone = {
  home(D) {
    const n = S.ans, h = hd(WD[T0.getDay()], T0.getDate() + ' ' + MN[T0.getMonth()]);
    if (S.hear) return h + `<div class="say q" aria-live="polite">${esc(S.said || 'Listening')}</div>`;
    if (n) return h + `<section class="an" role="status"><div class="anh"><h2>${esc(n.m)}</h2></div>${ansSay(n)}${n.L && n.L.length ? card('', `<div class="scr">${n.L.map((q, i) => ansRow(D, q, i)).join('')}</div>`) : ''}${ansYes(n)}</section>`;
    return h + hello() + nextUp();
  },
  /* a week, which opens into the month in place. Below it the day you pick */
  cal(D) {
    const d = S.day, m = S.mon, E = on(d), [T, dn0] = dueOn(d), dn = LS.done === 0 ? [] : dn0, [mn, y] = mName(m).split(' '), w0 = Math.floor(d / 7) * 7, now = btn('mon', 0, 'Today', 'rb tdb');
    const arrow = btn('mo', '', `<svg width="22" height="9" viewBox="0 0 22 9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${S.mo ? 'M4 6.500 11 2.500 18 6.500' : 'M4 2.500 11 6.500 18 2.500'}"/></svg>`, 'hnd', S.mo ? 'Show the week' : 'Show the month', `aria-expanded="${!!S.mo}"`);
    const todo = T.length + dn.length ? card('To do', zone('t', d ? 'd' + d : 'today', T.map(t => tdr(t, { d: !d })).join('')) + (dn.length ? btn('dn', '', S.dn ? 'Hide done' : 'Show done', 'lnk') + (S.dn ? dn.map(t => tdr(t)).join('') : '') : '')) : '', none = E.length || todo ? '' : nil(d === 0 && NOCAL() ? 'Nothing planned. Connect your calendar in Settings.' : 'Nothing planned'), adde = btn('sh', 'add.ev', ic('plus', 18) + 'Add an event', 'lnk ad');
    if (!S.mo) return `<header class="hd1${w0 ? ' hc' : ''}"><h1>${WD[at0(d).getDay()]}</h1>${w0 ? now : ''}<p>${at0(d).getDate()} ${MN[at0(d).getMonth()]}</p></header><div class="days">${[0, 1, 2, 3, 4, 5, 6].map(i => w0 + i).map(i => btn('day', i, `${sW(i)[0]}<b>${at0(i).getDate()}</b>`, i === d ? 'on' : '', dayName(i))).join('')}</div>${arrow}` + none + card(E.length ? 'Schedule' : '', E.map(e => evRow(e, S)).join('') + adde) + todo;
    return `<header class="hd1 hc"><h1>${mn}</h1>${btn('mon', -1, ic('back', 20), 'rb', 'Month before')}${btn('mon', 1, ic('next', 20), 'rb', 'Month after')}<p>${y}</p></header><div class="mon">${wdays().map(w => `<span>${w[0]}</span>`).join('')}${mGrid(m).map(q => btn('day', q, `<b>${at0(q).getDate()}</b><u>${[...new Set(on(q).map(e => e.k))].slice(0, 4).map(c => `<i style="background:${c}"></i>`).join('')}</u>`, (mOf(at0(q)) === m ? '' : 'om ') + (q === 0 ? 'td ' : '') + (q === d ? 'on' : ''), dayName(q))).join('')}</div>${arrow}<div class="dhd"><h2>${dayName(d)}</h2>${d || m !== CM() ? now : ''}</div>` + none + card('', E.map(e => evRow(e, S)).join('') + adde, 'sch') + todo;
  },
  fi(D) {
    const n = toPick(D).length, L = fList(S, D);
    return `<header class="hd1"><h1>Finds</h1><p>${n ? n + ' to decide' : 'All decided'}</p></header><div class="fp0">${fSeg(S, D)}</div>${addTop('addf', 'Paste a link')}${D.finds.length ? search(S, 'Search finds') : ''}` + (L.length ? card('', fRows(S, L, f => btn('op', 'f:' + f.id, `<span class="gr"><span class="nm">${esc(fName(f))}</span><span class="mu sub">${fSub(f)}</span>${verd(f, S)}</span>${ic('next', 15)}`, 'row li')), 'fpl') : nil(S.q ? 'Nothing found' : FN[S.fs]));
  },
  gy: phoneGym, set: phoneSet
};

/* ---------- the blob: one drop of colored glass: a soft shape made of round lobes, light bending through it, bright edges. Call: (time, light time, what Star says, what Feel says, excitement) */
let ORBN = 0; /* 0 day, 1 night */
/* the canvas is this much wider than the blob's own square, so a hard pull never meets its edge */
const ROOM = 1.35;
function Orb(cv) {
  const g = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false }); if (!g) return () => { cv.style.background = `radial-gradient(circle closest-side,#fff,#ffb59c 34%,#f4694a 78%,transparent) center/${100 / ROOM}% ${100 / ROOM}% no-repeat`; };
  const V = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}', F = `precision highp float;uniform vec2 R;uniform float t,l,k,n;uniform vec3 m;uniform vec4 v,w4;uniform vec2 b,tl;uniform vec4 sg[12];uniform float sr[12];uniform float G;
float sm(float a,float b,float h){float q=max(h-abs(a-b),0.)/h;return min(a,b)-q*q*h*.25;}
vec3 c[5];float r[5];
float map(vec3 p){p.xy-=b;float vl=length(v.xy);if(vl>.001){vec2 q=v.xy/vl;float a=dot(p.xy,q);p.xy+=q*a*(1./(1.+vl)-1.)+(p.xy-q*a)*vl*.55;}float pz=1.+max(v.z,0.)*.28;p.xy*=1.-v.z*.07;p.z*=pz;
float d=length(p-c[0])-r[0];for(int i=1;i<4;i++)d=sm(d,length(p-c[i])-r[i],.62);if(m.z>.01)d=sm(d,length(p-c[4])-r[4],.6);
if(G>.004){vec3 q=p;float cy=cos(tl.y),sy=sin(tl.y),cx=cos(tl.x),sx=sin(tl.x);q.xz=mat2(cy,sy,-sy,cy)*q.xz;q.yz=mat2(cx,sx,-sx,cx)*q.yz;float e=9.;for(int i=0;i<12;i++){vec2 A=sg[i].xy,D=sg[i].zw-A;float h=clamp(dot(q.xy-A,D)/max(dot(D,D),1e-5),0.,1.);e=sm(e,length(q-vec3(A+D*h,0.))-sr[i]*mix(1.28,1.,min(1.,h*1.6)),.10);}d=sm(d,e,.16+G*(1.-G));}
if(w4.x>.002){float h=length(p-vec3(w4.zw,.7));d+=w4.x*.045*sin(h*9.-w4.y)*exp(-h*.9);}return d/pz;}
vec3 nor(vec3 p){vec2 e=vec2(.012,0.);return normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));}
float box(vec3 d,vec3 a,float w,float s){return smoothstep(w-s,w+s,dot(d,normalize(a)));}
vec3 ink(vec3 q){float a=.5+.5*sin(q.x*1.9+q.y*1.3+l*.55+1.5*sin(q.z*1.4+l*.3)),b=.5+.5*sin(q.y*2.1-q.z*1.5-l*.42+1.4*sin(q.x*1.6-l*.27));
vec3 A=mix(vec3(1.,.50,.38),vec3(1.,.76,.62),a);A=mix(A,vec3(.98,.55,.62),b*b*.6);A=mix(A,vec3(.66,.66,.98),smoothstep(.45,1.,a*b*1.35)*.75);return A;}
void main(){vec2 u=(2.*gl_FragCoord.xy-R)/R.y*${(1.42 * ROOM).toFixed(4)};vec2 w=u-m.xy;u-=w*m.z*.04*exp(-dot(w,w)*2.2);c[4]=vec3(m.xy,.25);r[4]=.12+.24*min(m.z,1.);
float Z=mix(1.,.13,G);c[0]=vec3(0.);r[0]=(.80+.02*sin(t*.5))*Z;
for(int i=1;i<4;i++){float f=float(i),a=f*2.094+t*.17+.38*sin(t*.23+f*1.9);c[i]=vec3(cos(a),sin(a),.35*sin(t*.31+f*2.))*(.52+.07*sin(t*.37+f*1.7)+.10*k);c[i]*=Z;r[i]=(.53+.05*sin(t*.43+f*2.4))*Z;}
vec3 o=vec3(u*.80,3.2),d=normalize(vec3(u*.055,-1.));float s=0.,h=1.,q=9.;for(int i=0;i<52;i++){h=map(o+d*s);q=min(q,h);if(h<.002){q=0.;break;}if(s>5.)break;s+=h*.8;}
float px=${(2.6 * ROOM).toFixed(4)}/R.y;float cov=1.-smoothstep(.002,.002+px*2.,q);if(cov<=0.){gl_FragColor=vec4(0.);return;}
vec3 p=o+d*s,N=nor(p);float nv=clamp(-dot(N,d),0.,1.),fr=pow(1.-nv,3.);
vec3 e=refract(d,N,.74);float th=1.75*pow(nv,.85)*mix(1.,.5,G);
vec3 C=vec3(0.);for(int i=0;i<5;i++)C+=ink(p+e*th*(float(i)+.5)/5.);C/=5.;C=mix(C,mix(vec3(.93,.47,.33),vec3(1.,.70,.55),.5+.5*sin(p.x*2.2-p.y*1.7+l*.5)),G*.55);
float ed=1.-nv;
vec3 T1=C;C=mix(mix(vec3(1.),T1,mix(mix(.62,.95,G),1.,n)),T1*vec3(1.02,.94,.93),smoothstep(.1,.95,ed));
vec2 g1=p.xy-vec2(.10*sin(l*.5),-.16+.08*cos(l*.4));float core=exp(-dot(g1-m.xy*.55*m.z,g1-m.xy*.55*m.z)*2.6);C=mix(C,vec3(1.,.55,.40),core*.62);C+=vec3(1.,.78,.6)*core*.10;
vec3 M=normalize(p+e*th*.8);C+=vec3(1.,.86,.74)*pow(clamp(dot(normalize(vec3(M.xy,.2)),normalize(vec3(.45,-.85,.1))),0.,1.),5.)*smoothstep(.25,.8,ed)*.38;
vec3 L=reflect(d,N);float hi=box(L,vec3(-.42+b.x*2.6,.86+b.y*1.6,.42),.90,.085)*.62*smoothstep(-.1,.9,N.y)+box(L,vec3(.72,-.66,.28),.95,.05)*.22;
C=mix(C,mix(vec3(1.),vec3(.98,.84,.82),n),fr*.62);C+=hi+k*.08;
float al=mix(mix(mix(.62,.86,G),mix(.80,.9,G),n),.97,smoothstep(.05,.9,ed));al=clamp(max(al,core*.86)+hi*.5,0.,1.)*cov;gl_FragColor=vec4(clamp(C,0.,1.)*al,al);}`;
  const sh = (T, s) => { const x = g.createShader(T); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(x)); return x; }, pr = g.createProgram(); g.attachShader(pr, sh(g.VERTEX_SHADER, V)); g.attachShader(pr, sh(g.FRAGMENT_SHADER, F)); g.linkProgram(pr); g.useProgram(pr);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(pr, 0, 'p'); const loc = g.getAttribLocation(pr, 'p'); g.enableVertexAttribArray(loc); g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0); const U = {}; ['R','t','l','k','n','m','v','w4','b','tl','sg','sr','G'].forEach(q => { U[q] = g.getUniformLocation(pr, q); });
  /* the drop reaches for the pointer with a lobe of its own. The star has no such lobe, which would look like one more arm: all of it leans over instead, long on the pointer's side and short on the other */
  const arms = new Float32Array(48), lean = (x, f) => { const o = Math.min(.85, f.lobe) * x.G * .27, X = f.x * o, Y = f.y * o, l = Math.hypot(X, Y) || 1; for (let i = 0; i < 48; i += 4) { const a = x.seg[i + 2], b = x.seg[i + 3], s = (a * X + b * Y) / l * .55; arms[i] = X * .3; arms[i + 1] = Y * .3; arms[i + 2] = a + X * (1 + s); arms[i + 3] = b + Y * (1 + s); } return arms; };
  return (t, lt, x, f, k) => { const W = cv.width, dr = Math.max(0, 1 - 1.6 * x.G); g.viewport(0, 0, W, W); g.uniform2f(U.R, W, W); g.uniform1f(U.t, t); g.uniform1f(U.l, lt * 2.4); g.uniform1f(U.k, k); g.uniform1f(U.n, ORBN); g.uniform3f(U.m, f.x * dr, f.y * dr, f.lobe * dr); g.uniform1f(U.G, x.G); g.uniform2f(U.tl, x.rx - f.by * 3 * x.G, x.ry + f.bx * 4 * x.G); g.uniform4fv(U.sg, lean(x, f)); g.uniform1fv(U.sr, x.r); g.uniform4f(U.v, f.sx, f.sy, f.press, 0); g.uniform4f(U.w4, f.amp, f.ph, f.hx, f.hy); g.uniform2f(U.b, f.bx, f.by); g.drawArrays(g.TRIANGLES, 0, 3); };
}

/* Claude's star: twelve arms that grow out of the blob one after the other while the ball in the middle shrinks, and melt back into it. Angle, length and thickness are measured from Claude's own logo.
   on: is Claude answering, k: excitement (a ripple runs around the arms) */
const RAYS = [[10, 1.07, .092], [50, 1.11, .12], [80, 1.07, .1], [114, 1.17, .12], [144.5, 1.09, .11], [176, 1.05, .081], [212, 1, .094], [235, 1.02, .087], [267, 1.025, .09], [301, 1.02, .1], [324, 1.07, .078], [349, 1.08, .096]].map(([a, l, w]) => [a * Math.PI / 180, l, w]);
function Star() {
  const a = Array(12).fill(0), v = Array(12).fill(0), s = { G: 0, rx: 0, ry: 0, seg: new Float32Array(48), r: new Float32Array(12).fill(.02) }; let g = 0, vg = 0, y = 0, vy = 0, was = 0, age = 9, spin = 0;
  return { s, busy: on => on !== was || age < 2.2, step(dt, on, t, k, calm) {
    if (on !== was) { was = on; age = 0; y = on ? -1.25 : .5; vy = 0; } age += dt; if (calm) { g = on; a.fill(on); y = vg = vy = 0; }
    else for (let n = Math.max(1, Math.ceil(dt / .012)), d = dt / n; n--;) { vg += ((on - g) * (on ? 46 : 60) - vg * (on ? 12 : 14)) * d; g += vg * d; vy += (-y * 22 - vy * 6.5) * d; y += vy * d; for (let i = 0; i < 12; i++) { const to = on && age > .06 + i * 5 % 12 * .016 ? 1 : 0; v[i] += ((to - a[i]) * 95 - v[i] * (on ? 10.5 : 17)) * d; a[i] += v[i] * d; } }
    s.G = Math.max(0, Math.min(1, g)); if (!on && s.G < .004 && age > 1) return s; const u = Math.min(1, k), m = calm ? 0 : 1, PI2 = 2 * Math.PI; if (on && u > .3 && m) spin += dt * u * .9; else spin += (Math.round(spin / PI2) * PI2 - spin) * (1 - Math.exp(-dt * 2.6));
    s.rx = m * .16 * Math.sin(t * .74); s.ry = m * .26 * Math.sin(t * .58 + 1) + y;
    RAYS.forEach(([q, l, w], i) => { const h = Math.max(0, a[i]), L = l * h * (1 + m * (.03 * Math.sin(t * 2.2 + i * 2.4) + u * .13 * Math.sin(t * 3 - i * 1.05))), A = q + spin + m * .05 * Math.sin(t * .8); s.seg[i * 4 + 2] = Math.cos(A) * L; s.seg[i * 4 + 3] = Math.sin(A) * L; s.r[i] = w * Math.min(1.1, .35 + .65 * h); });
    return s; } };
}

/* how the blob feels things: springs, so it reaches for the finger, stretches when it is pulled or flung, dents when pressed, sends a wave through itself when tapped, and settles with a small wobble.
   tx, ty: the pointer in the blob's own space (the edge is at about 1.1), on: is a pointer there, down: is it pressed */
const BLOB = () => ({ calm: .35, still: 0 })[LS.blob] ?? 1;
function Feel() {
  const s = { x: 0, y: 0, vx: 0, vy: 0, o: 0, vo: 0, bx: 0, by: 0, vbx: 0, vby: 0, qx: 0, qy: 0, dqx: 0, dqy: 0, p: 0, vp: 0, amp: 0, ph: 0, hx: 0, hy: 0 }, sp = (a, v, to, K, C, d) => { s[v] += ((to - s[a]) * K - s[v] * C) * d; s[a] += s[v] * d; }, c = (v, m) => Math.max(-m, Math.min(m, v));
  return { s, tap(x, y, a = 1) { a *= BLOB(); s.amp = Math.max(s.amp, a); s.ph = 0; const l = Math.max(1, Math.hypot(x, y)); s.hx = x / l; s.hy = y / l; }, kick(x, y) { x *= BLOB(); y *= BLOB(); s.dqx = c(s.dqx + x, 3.4); s.dqy = c(s.dqy + y, 3.4); },
    busy: () => Math.abs(s.vx) + Math.abs(s.vy) + Math.abs(s.vo) + Math.abs(s.dqx) + Math.abs(s.dqy) + Math.abs(s.vp) + Math.abs(s.vbx) + Math.abs(s.vby) > .03 || s.amp > .02,
    step(dt, tx, ty, on, down, live = 0) { const n = Math.max(1, Math.ceil(dt / .012)), d = dt / n, r = Math.hypot(tx, ty), near = on ? Math.max(0, Math.min(1, 2.3 - r * .8)) : 0, l = Math.max(1, r / .7), X = on ? tx / l : 0, Y = on ? ty / l : 0, le = on ? Math.min(.09, r * .07) / Math.max(.001, r) : 0;
      for (let i = 0; i < n; i++) { if (s.o < .05 && near) { s.x = X * .4; s.y = Y * .4; } sp('x', 'vx', X, 150, 13, d); sp('y', 'vy', Y, 150, 13, d); sp('o', 'vo', near * (down ? 1.15 : .8), 110, 11, d); sp('bx', 'vbx', tx * le, 90, 8, d); sp('by', 'vby', ty * le, 90, 8, d); sp('qx', 'dqx', 0, 150, 7, d); sp('qy', 'dqy', 0, 150, 7, d); sp('p', 'vp', down && near > .5 ? 1 : 0, 260, 12, d); }
      s.amp = Math.max(live, s.amp * Math.exp(-dt * 2.1)); s.ph += dt * 13; const o = Math.max(0, Math.min(1.2, s.o));
      return { x: s.x, y: s.y, lobe: o, sx: c(s.vx * .03 * o + s.qx, .15), sy: c(s.vy * .03 * o + s.qy, .15), press: c(s.p, 1.2), amp: s.amp, ph: s.ph, hx: s.hx, hy: s.hy, bx: s.bx, by: s.by }; } };
}

/* the logo in the blob's own glass: the same colors, light and edges */
function Glass(cv) {
  const g = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false }); if (!g) return null;
  const F = `precision highp float;
uniform vec2 R,C;uniform float S,P,l,n,W,aa,g,m,mt,jn,rm;uniform vec2 bp;uniform vec3 bc[4];uniform float br[4];
float near;
float sm(float a,float b,float h){float q=max(h-abs(a-b),0.)/h;return min(a,b)-q*q*h*.25;}
/* distance to a bent line, and how far along it (after iq) */
vec2 bz3(vec3 p,vec3 A,vec3 B,vec3 C){vec3 a=B-A,b=A-2.*B+C,c=a*2.,d=A-p;float kk=1./dot(b,b),kx=kk*dot(a,b),ky=kk*(2.*dot(a,a)+dot(d,b))/3.,kz=kk*dot(d,a);float p1=ky-kx*kx,p3=p1*p1*p1,q=kx*(2.*kx*kx-3.*ky)+kz,h=q*q+4.*p3;
if(h>=0.){h=sqrt(h);vec2 x=(vec2(h,-h)-q)/2.,uv=sign(x)*pow(abs(x),vec2(1./3.));float s=clamp(uv.x+uv.y-kx,0.,1.);vec3 e=d+(c+b*s)*s;return vec2(length(e),s);}
float z=sqrt(-p1),v=acos(q/(p1*z*2.))/3.,m=cos(v),o=sin(v)*1.732050808;vec2 s=clamp(vec2(m+m,-o-m)*z-kx,0.,1.);vec3 e=d+(c+b*s.x)*s.x,f=d+(c+b*s.y)*s.y;float E=dot(e,e),H=dot(f,f);return E<H?vec2(sqrt(E),s.x):vec2(sqrt(H),s.y);}
/* the drop: a plain ball in the logo (m 0), the app's own soft shape at the end (m 1). g: its size */
float blob(vec3 p){p=(p-vec3(bp,0.))/g;float d=length(p)-br[0];if(m>.001)for(int i=1;i<4;i++)d=sm(d,length(p-bc[i])-br[i],.62);return d*g;}
/* two free lines through space (kind 3 and up): smooth curves through q, x y z and thickness; the second one is q2 */
const int NQ=13;uniform vec4 q1[NQ],q2[NQ];uniform float js;
float quad(vec3 p,vec4 A,vec4 B,vec4 C){vec2 r=bz3(p,A.xyz,B.xyz+1e-4,C.xyz);float t=r.y,u=1.-t;vec3 T=2.*(u*(B.xyz-A.xyz)+t*(C.xyz-B.xyz));t=clamp(t+r.x*2.*(u*(B.w-A.w)+t*(C.w-B.w))/max(dot(T,T),1e-4),0.,1.);u=1.-t;/* the thickness changes along the line, so the nearest place shifts a little */return length(p-u*u*A.xyz-2.*u*t*B.xyz-t*t*C.xyz)-(u*u*A.w+2.*u*t*B.w+t*t*C.w);}
/* each pixel only looks at the pieces that can reach it, which keeps this quick */
float on1[NQ],on2[NQ];
float sg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/max(dot(d,d),1e-6),0.,1.));}
float reach(vec2 u){float M=.10+max(js,jn),n=0.;for(int i=1;i<NQ-1;i++){vec4 A=i==1?q1[0]:.5*(q1[i-1]+q1[i]),C=i==NQ-2?q1[NQ-1]:.5*(q1[i]+q1[i+1]);on1[i]=step(min(sg(u,A.xy,q1[i].xy),sg(u,q1[i].xy,C.xy))-max(A.w,max(q1[i].w,C.w)),M);A=i==1?q2[0]:.5*(q2[i-1]+q2[i]);C=i==NQ-2?q2[NQ-1]:.5*(q2[i]+q2[i+1]);on2[i]=step(min(sg(u,A.xy,q2[i].xy),sg(u,q2[i].xy,C.xy))-max(A.w,max(q2[i].w,C.w)),M);n+=on1[i]+on2[i];}return n;}
float lines(vec3 p){float a=9.,b=9.;for(int i=1;i<NQ-1;i++){if(on1[i]>.5){vec4 A=i==1?q1[0]:.5*(q1[i-1]+q1[i]),C=i==NQ-2?q1[NQ-1]:.5*(q1[i]+q1[i+1]);a=min(a,quad(p,A,q1[i],C));}if(on2[i]>.5){vec4 A=i==1?q2[0]:.5*(q2[i-1]+q2[i]),C=i==NQ-2?q2[NQ-1]:.5*(q2[i]+q2[i+1]);b=min(b,quad(p,A,q2[i],C));}}return sm(a,b,js);}
float map(vec3 p){
float b=blob(p);if(rm<=0.)return b;float a=lines(p);near=clamp(.5+(a-b)/.24,0.,1.);return sm(a,b,jn);
}
vec3 nor(vec3 p){vec3 n=vec3(0.);for(int i=0;i<4;i++){vec3 e=i==0?vec3(1.,-1.,-1.):i==1?vec3(-1.,-1.,1.):i==2?vec3(-1.,1.,-1.):vec3(1.);n+=e*map(p+e*.003);}return normalize(n);}
float box(vec3 d,vec3 a,float w,float s){return smoothstep(w-s,w+s,dot(d,normalize(a)));}
vec3 ink(vec3 q){float a=.5+.5*sin(q.x*1.9+q.y*1.3+l*.55+1.5*sin(q.z*1.4+l*.3)),b=.5+.5*sin(q.y*2.1-q.z*1.5-l*.42+1.4*sin(q.x*1.6-l*.27));
vec3 A=mix(vec3(1.,.50,.38),vec3(1.,.76,.62),a);A=mix(A,vec3(.98,.55,.62),b*b*.6);A=mix(A,vec3(.66,.66,.98),smoothstep(.45,1.,a*b*1.35)*.75);return A;}
vec4 glass(vec2 u,float sz,vec2 mid){near=0.;
if((rm<=0.||reach(u)<.5)&&length(u-bp)>1.6*g+.1)return vec4(0.);
vec3 o=vec3(u*(1.-3.2*P),3.2),d=normalize(vec3(u*P,-1.));float s=1.6,h=1.,q=9.;for(int i=0;i<70;i++){h=map(o+d*s);q=min(q,h);if(h<.0012){q=0.;break;}if(s>4.6)break;s+=h*.86;}
float px=aa;float cov=1.-smoothstep(0.,px,q);if(cov<=0.)return vec4(0.);
vec3 p=o+d*s;map(p);float wb=near;if(rm<=0.)wb=1.;sz=mix(sz,g,wb);mid=mix(mid,bp,wb);float f=mt*wb;vec3 N=nor(p);float nv=clamp(-dot(N,d),0.,1.),fr=pow(1.-nv,3.),ed=1.-nv;vec3 e=refract(d,N,.74);float th=1.75*pow(nv,.85)*sz;
vec3 I=vec3(0.);for(int i=0;i<5;i++)I+=ink(p+e*th*(float(i)+.5)/5.);I/=5.;
vec3 c=mix(mix(vec3(1.),I,mix(mix(.92,.62,f),1.,n)),I*mix(vec3(1.02,.84,.80),vec3(1.02,.94,.93),f),smoothstep(.1,.95,ed));
vec2 g1=(p.xy-mid)/sz-f*vec2(.10*sin(l*.5),-.16+.08*cos(l*.4))-(1.-f)*vec2(0.,-.10);float core=exp(-dot(g1,g1)*2.6)*W;c=mix(c,vec3(1.,.52,.37),core*mix(.72,.62,f));c+=vec3(1.,.78,.6)*core*.10*f;
vec3 M=normalize((p-vec3(mid,0.)+e*th*.8));c+=vec3(1.,.86,.74)*pow(clamp(dot(normalize(mix(N,vec3(M.xy,.2),f)),normalize(vec3(.45,-.85,.1))),0.,1.),5.)*smoothstep(.25,.8,ed)*mix(.30,.38,f);
vec3 L=reflect(d,N);float hi=box(L,vec3(-.42,.86,.42),.90,mix(.10,.085,f))*mix(.74,.62,f)*smoothstep(-.1,.9,N.y)+box(L,vec3(.72,-.66,.28),.95,.055)*mix(.17,.22,f);
c=mix(c,mix(vec3(1.),vec3(.98,.84,.82),n),fr*.55);c+=hi;
float al=mix(mix(mix(.84,.62,f),mix(.95,.80,f),n),.97,smoothstep(.05,.9,ed));al=clamp(max(al,core*.9)+hi*.5,0.,1.)*cov;return vec4(clamp(c,0.,1.)*al,al);}
void main(){vec2 u=(gl_FragCoord.xy-C)/S;vec4 r=vec4(0.);
r=glass(u,.42,vec2(0.,-.1));
gl_FragColor=r;}`;
  const sh = (T, s) => { const x = g.createShader(T); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(x)); return x; }, pr = g.createProgram();
  g.attachShader(pr, sh(g.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}')); g.attachShader(pr, sh(g.FRAGMENT_SHADER, F)); g.bindAttribLocation(pr, 0, 'p'); g.linkProgram(pr); g.useProgram(pr);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
  const U = {}, u = (k, ...v) => { U[k] = U[k] || g.getUniformLocation(pr, k); g['uniform' + v.length + 'f'](U[k], ...v); };
  /* s: size (pixels for one unit, as a share of the canvas), t and l: the clocks of the app's blob */
  const draw = q => { const w = cv.width, h = cv.height, S = q.s * h, t = q.t, c = [0, 0, 0], r = [.8 + .02 * Math.sin(t * .5) * q.m];
    for (let i = 1; i < 4; i++) { const a = i * 2.094 + t * .17 + .38 * Math.sin(t * .23 + i * 1.9), d = (.52 + .07 * Math.sin(t * .37 + i * 1.7)) * q.m; c.push(Math.cos(a) * d, Math.sin(a) * d, .35 * Math.sin(t * .31 + i * 2) * d); r.push((.53 + .05 * Math.sin(t * .43 + i * 2.4)) * (.2 + .8 * q.m)); }
    g.viewport(0, 0, w, h); u('C', w / 2, h / 2); u('S', S); u('P', q.P); u('l', q.l); u('n', q.night); u('W', 1); u('aa', 1.6 / S); u('g', q.g); u('m', q.m); u('mt', q.mt); u('jn', q.jn); u('rm', q.rm); u('js', q.js); u('bp', 0, q.by); const v = (k, f, a) => { U[k] = U[k] || g.getUniformLocation(pr, k); g[f](U[k], a); };
    v('q1', 'uniform4fv', q.q1.flat()); v('q2', 'uniform4fv', q.q2.flat()); v('bc', 'uniform3fv', c); v('br', 'uniform1fv', r); g.drawArrays(g.TRIANGLES, 0, 3); };
  draw.end = () => { const x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }; return draw;
}

/* ---------- the opening, once per launch: the logo's glass Y twirls into its drop, and the drop grows into the blob on Home ---------- */
/* the Y: 13 points for each of its two lines, from the foot to the tip: x, y, depth, thickness */
const NP = 13, sst = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, lp = (a, b, t) => a + (b - a) * t;
const TULIP = (() => { const B = (a, b, c, t) => { const v = 1 - t; return [0, 1].map(k => v * v * a[k] + 2 * v * t * b[k] + t * t * c[k]); }, tip = [.74, 1.05], k1 = [.80, .34], j = [.42, -.03], k2 = [.055, -.386], foot = [.03, -1.10];
  const f = sd => Array.from({ length: NP }, (_, i) => { const u = i / (NP - 1), a = u < .5, t = a ? u * 2 : u * 2 - 1, p = a ? B(foot, k2, j, t) : B(j, k1, tip, t); return [sd * p[0], p[1], 0, a ? lp(.050, .142, 1 - sst(0, 1, 1 - t)) : lp(.030, .142, 1 - Math.pow(t, 1.9))]; });
  return { q1: f(1), q2: f(-1), bp: .56, g: .345, m: .85, mt: .30 }; })();
/* it spins on the spot, its stem twists into a rope and its arms wrap round the drop. x: seconds since it let go, by: where the drop is */
const twirl = (x, by) => { const w = ez5(x / .8), go = (P, s) => P.map(([X, Y, , r], i) => { const u = i / (NP - 1), dy = Y - TULIP.bp, c = ez5((x - .75 - .35 * (1 - u)) / .75), R = lp(Math.abs(X), .02 + .055 * sst(0, .2, u) + .43 * sst(.42, .78, u), w) * (1 - c), a = (s > 0 ? 0 : Math.PI) + 9.4 * ez5((x - .18 * (1 - u)) / 1.7) + 5.4 * w * (u - .5); return [Math.cos(a) * R, by + lp(dy, dy * .78, w) * (1 - c), Math.sin(a) * R, lp(r, .072 * Math.pow(Math.sin(Math.PI * lp(.12, .93, u)), .5), w)]; }); return { q1: go(TULIP.q1, 1), q2: go(TULIP.q2, -1), js: lp(.20, .02, ez5(x / .5)) + .16 * ez5((x - 1.15) / .4) }; };
function opening() {
  try { if (still.matches || LS.boot === 0 || sessionStorage.getItem('dash-boot')) return null; sessionStorage.setItem('dash-boot', '1'); } catch (_) { return null; }
  const cv = el('canvas', 'orb logo'), BIG = 1.4, END = 3.5, D = G0.w * BIG; cv.width = cv.height = Math.round(Math.min(1000, D * Z * Math.min(2, devicePixelRatio || 1))); const draw0 = Glass(cv); if (!draw0) return null; cv.style.width = cv.style.height = D + 'px'; orb.after(cv); root.classList.add('boot');
  const cl = v => clamp(v, 0, 1), out = v => 1 - Math.pow(1 - cl(v), 4), spring = (x, a, w) => x <= 0 ? 0 : 1 - Math.exp(-a * x) * (Math.cos(w * x) + a / w * Math.sin(w * x)), at = (T, a, b) => (T - a) / (b - a), home = S.v === 'home', ui = PH ? home ? [['.hd1', -14], ['.tpa>.cog', -14], ['.grt', -14], ['.nxt', 14], ['.wgo', 14], ['.ask', 22], ['.tabs', 30], ['.plus', 30]] : [['.pg', 18], ['.tabs', 30], ['.plus', 30]] : home ? [['.caps', -18], ['.when', -18], ['.grt', -14], ['.nxt', 14], ['.wgo', 14], ['.app .ask', 26], ['.app .who', 26]] : [['.caps', -18], ['.when', -18], ['.stage', 18]];
  /* on Home the drop becomes the blob; on any other page the logo fades as the page comes in.
     index.html already shows the logo as a picture of its first moment (T .62), growing in: wait for that to end, then go on from it */
  const pic = document.getElementById('logo'), ver = document.getElementById('ver'), T0 = pic ? .62 : 0; let T = T0, sl = 0, skipped = 0, first = 1, wait = !!pic;
  const B = { skip() { if (T < END - .32) { T = END - .3; skipped = 1; } }, step(d) {
    if (wait) { if (first) cv.style.opacity = 0; else if (performance.now() - window.SKY.at < 640) return; else { wait = false; d = 0; pic.remove(); } } T += Math.min(.04, d); sl = sl * .8 + (d > .027 ? .2 : 0); if (sl > .6 && T > .1 && T < 3 && cv.width > 380) { cv.width = cv.height = Math.round(cv.width * .7); sl = 0; }
    const x = Math.max(0, T - .8), cx = G0.x + G0.w / 2, cy = G0.y + G0.w / 2, over = cl(at(T, END - .3, END)), z = lp(.9, 1, out(at(T, 0, .62)));
    cv.style.transform = `translate(${cx - D / 2}px,${cy - D / 2}px) scale(${z})`; cv.style.opacity = wait || over === 1 ? 0 : cl(T / .3) * (home ? 1 : 1 - cl(at(x, 1.25, 1.75))); t = 16 + T * .6; lt = 1.1 + T * .3;
    const m = ez5(at(x, .9, 2.2)), by = lp(TULIP.bp, 0, ez5(x / 1.2)), br = .010 * Math.sin(cl(at(T, .45, 1)) * Math.PI);
    if (over < 1) draw0({ s: .361 / BIG, night: ORBN, t, l: lt * 2.4, by, g: TULIP.g + br + (1 - TULIP.g) * spring(x - 1.15, 4.6, 5.4), m: lp(TULIP.m, 1, m), mt: lp(TULIP.mt, 1, m), P: lp(.0125, .0564, m), ...twirl(x, by), jn: Math.max(.0001, .40 * ez5((x - .9) / .5)), rm: x > 1.95 ? 0 : 1 });
    R0 = { ...G0 }; size(); orb.style.opacity = home ? over : 0; place(); if (home && over > 0 || first) blob(t, lt, ST.s, FL.step(d || .001, 0, 0, 0, 0, 0), 0);
    ui.forEach(([q, l], i) => { const e = Q(q), u = skipped ? over : out(at(x, 1.65 + i * .06, 2.35 + i * .06)); if (e) { e.style.transition = 'none'; e.style.opacity = u; e.style.translate = `0 ${(1 - u) * l}px`; } });
    if (ver && T > 1.9) ver.style.opacity = 0; /* the version leaves before the bar comes in */
    first = 0; if (T >= END) { if (pic) pic.remove(); if (ver) ver.remove(); keepOpen(); ui.forEach(([q]) => { const e = Q(q); if (e) e.style.transition = e.style.opacity = e.style.translate = ''; }); cv.remove(); draw0.end(); orb.style.opacity = ''; root.classList.remove('boot'); BOOT = null; gx = null; if (later) soon(); }
  } }; return B;
}

/* ---------- the sky: four pictures (sunrise, day, sunset, night) that melt into each other with the clock ---------- */
/* how the sky is mixed, and its pictures, live in index.html: that shows them before this file has loaded */
/* two neighbours at a time: the lower one is solid and the upper one fades over it. Gives back the colors at the very top, for the browser's own bar, and at the very bottom, for the strip a phone may show below the page */
function paintSky(el, m, sun) { const { mix, tops, feet } = window.SKY, w = mix(m, sun), lit = w[0] + w[1] > .5; root.classList.toggle('light', lit); const N = lit ? 0 : 1; if (ORBN !== N || !Q('.lg').style.backgroundImage) { ORBN = N; Q('.lg').style.backgroundImage = `url(${window.SKY.logo[N]})`; } let base = true; [...el.children].forEach((e, i) => { e.style.opacity = w[i] ? (base ? 1 : w[i].toFixed(3)) : 0; if (w[i]) base = false; }); return [tops, feet].map(C => `rgb(${[0, 1, 2].map(k => Math.round(w.reduce((s, v, i) => s + v * C[i][k], 0))).join()})`); }


/* ---------- styles, all inside this page's own box ---------- */
const PRESS = ':is(.pb,.ib,.rb,.go1,.plus,.cog,.mic,.ck,.pl,.cdot,button.chip,.tabs button)';
const CSS = String.raw`.lm{--other:#8b8f98;--late:#ffb866;position:absolute;left:0;top:0;transform-origin:0 0;overflow:hidden;font:400 15px/1.35 -apple-system,BlinkMacSystemFont,"SF Pro Text",Inter,system-ui,sans-serif;color:var(--ink);font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none}
.t1{--ink:#fff;background:#0b090e}
:where(.lm) *{box-sizing:border-box}:where(.lm) button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent}.lm button:focus-visible{outline:2px solid var(--acc);outline-offset:2px}:where(.lm) input,:where(.lm) textarea{all:unset;flex:1;min-width:0;font:inherit;color:var(--ink);cursor:text;user-select:text;-webkit-user-select:text}.lm textarea::placeholder,.lm input::placeholder{color:var(--mut)}
:where(.lm) h1,:where(.lm) h2,:where(.lm) p{margin:0;font-size:inherit;font-weight:inherit}:where(.lm) b{font-weight:500}:where(.lm) i,:where(.lm) u{font-style:normal;text-decoration:none}

.bgs{position:absolute;left:-2%;width:116%;top:0;height:100%;transition:transform .9s cubic-bezier(.32,.72,.1,1)}.bg{position:absolute;inset:0;overflow:hidden}.app{position:absolute;inset:0;display:flex;flex-direction:column;padding:0 var(--px) 28px}

.orb{opacity:0;visibility:hidden;transition:opacity .22s,visibility 0s .22s;position:absolute;left:0;top:0;transform-origin:0 0;pointer-events:none}
.ti{height:58px;flex:none;display:flex;align-items:center;gap:24px;margin-bottom:14px}.ti h1{font-weight:550;letter-spacing:-.028em;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ti h1 .dot{width:18px;height:18px;margin-right:14px;vertical-align:2px}.gr{flex:1;min-width:0}
.stage{flex:1;min-height:0;display:flex;flex-direction:column}main{flex:1;min-height:0;display:flex;flex-direction:column}main>*{flex:1;min-height:0}
.g{display:grid;gap:16px;min-height:0;min-width:0}.g>*{min-height:0;min-width:0}.c4{grid-template-columns:repeat(4,1fr)}
.card{background:var(--card);border-radius:var(--rad);padding:18px 20px;display:flex;flex-direction:column;min-height:0;min-width:0;overflow:hidden}
.card>header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;flex:none;min-height:26px}.lm .v{font-size:32px;font-weight:500;letter-spacing:-.025em;margin-right:10px}
.mu{color:var(--mut)}.late{color:var(--late)!important}.acct{color:var(--acc)!important}.sub{font-size:13.500px;display:flex;align-items:center;gap:6px}.nm{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.scr{overflow-y:auto;overflow-x:hidden;flex:1;min-height:0;margin-right:-10px;padding-right:10px;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
.row{display:flex!important;align-items:center;gap:12px;min-height:46px;padding:6px 0;border-bottom:1px solid var(--line);width:100%}.row:last-child{border-bottom:0}.row>.mu,.row>.late,.row>b{flex:none;white-space:nowrap}.amt{min-width:78px;text-align:right}  .big{gap:16px;border:0}
.li{border-radius:12px;padding:8px 12px!important;margin:0 -12px;width:calc(100% + 24px)!important;border-bottom:0;transition:background .2s}.scr>.li{margin:0;width:100%!important}aside .scr .li{min-height:54px}.li:hover{background:var(--in)}.li.on{background:var(--on)}
.dot{display:inline-block;width:10px;height:10px;border-radius:50%;flex:none}.h1 .dot{width:18px;height:18px;margin-right:14px}
.lm .ck{width:22px;height:22px;border-radius:50%;box-shadow:inset 0 0 0 1.500px var(--mut);display:grid;place-items:center;color:transparent;flex:none;transition:background .2s}.ck:hover{color:var(--mut)}.ck.on{background:var(--acc);box-shadow:none;color:#fff}.dn1 .nm{color:var(--mut);text-decoration:line-through}
.ic{fill:none;stroke:currentColor;stroke-width:1.700;stroke-linecap:round;stroke-linejoin:round;flex:none}
.seg{display:inline-flex;gap:2px;padding:3px;border-radius:12px;background:var(--in);flex:none}.seg button{padding:6px 14px;color:var(--mut);font-size:14px;transition:background .2s,color .2s;white-space:nowrap}.seg button.on{background:var(--on);color:var(--ink)}.ti .seg button{font-size:15px;padding:8px 18px}
.find,.add{display:flex;align-items:center;gap:10px;color:var(--mut);border-radius:12px;padding:0 14px;height:40px;flex:none}.find{width:280px;background:var(--card);box-shadow:inset 0 0 0 1px var(--edge)}.add{background:var(--in);margin-bottom:8px}
.tdt{font-size:17px}
.lm .pb{display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 18px;background:var(--card);box-shadow:inset 0 0 0 1px var(--edge);white-space:nowrap;align-self:flex-start}.card .pb,.det .pb{background:var(--in)}.lm .ib{width:40px;height:40px;display:grid;place-items:center;background:var(--card);box-shadow:inset 0 0 0 1px var(--edge)}.card .ib{width:28px;height:28px;background:var(--in);box-shadow:none}.nv{display:flex;gap:8px}.pb:hover,.ib:hover{background:var(--in)}
.none{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;flex:1;padding:18px;min-height:90px}.none b{font-size:18px}.none span{color:var(--mut);max-width:460px;line-height:1.450}.pad{padding:12px 4px}
.chip{display:inline-block;padding:4px 11px;border-radius:20px;background:var(--in);font-size:13.500px;white-space:nowrap}.chip.wn{color:var(--late);background:color-mix(in srgb,var(--late) 16%,transparent)}.chip.hi{color:var(--acc);background:color-mix(in srgb,var(--acc) 16%,transparent)}.chs{display:flex;gap:8px;margin-top:4px}
.h1{font-size:34px;font-weight:500;letter-spacing:-.025em;line-height:1.200;display:flex;align-items:center}.h2x{font-size:19px;font-weight:500;letter-spacing:-.01em;line-height:1.300}
.gh{color:var(--mut);font-size:14px;padding:16px 0 6px;display:flex;justify-content:space-between}aside .gh{padding-left:12px;padding-right:12px}.scr>.gh:first-child{padding-top:4px}
.lm .kv{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:8px 0;width:100%}.lm .kv.li{padding:9px 12px!important}
.det{display:flex;flex-direction:column;gap:14px}.det>.g,.det>.card{flex:1;min-height:0}.lead{color:var(--mut);font-size:17px}.det>.lead{padding:0 4px;margin-top:-8px}
.lk{display:inline-flex;gap:7px;align-items:center;margin:12px 18px 0 0}
.chw{flex:1;min-height:0;position:relative}.ch{position:absolute;left:0;top:0;display:block;overflow:visible}.ch text{font-size:13px;fill:var(--mut);font-weight:400}.gd{stroke:var(--line);stroke-width:1}.ln{fill:none;stroke-width:2.500;stroke-linejoin:round;stroke-linecap:round}.rf{fill:none;stroke:var(--mut);stroke-width:1.500;stroke-dasharray:1 6;stroke-linecap:round}.hit{fill:transparent}.pt line,.pt circle{opacity:0;stroke:var(--mut)}.pt circle{stroke:var(--card)}.pt:hover line,.pt:hover circle{opacity:1}
.sp{flex:none}.sp path{fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.two{align-items:center;flex:1;min-height:0}.two>div{flex:1;min-width:0}
.bd{flex:none;overflow:visible}.bd .pl{fill:var(--in)}.bd .ms{stroke:var(--card);stroke-width:1.200;transition:fill .3s}.t1 .bd .ms{stroke:rgba(30,20,35,.6)}.bd .ms:hover{stroke:var(--ink)}.mid{display:flex;justify-content:center;align-items:center;flex:1;min-height:0}.kvs .kv{padding:5px 0}
.th{min-height:30px;color:var(--mut);font-size:14px}.kt{display:flex;align-items:center;gap:10px;min-width:0}.kt b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tg{text-align:right;flex:none}.tg b{display:block}.tg .sub{justify-content:flex-end}
.task .nm{white-space:normal}.pln .gh{padding-top:12px}.ev.fr{overflow:visible;padding-right:0}.ev.fr b,.ev.fr span{overflow:visible}
.ev{position:absolute;padding:5px 9px 4px 12px;overflow:hidden;font-size:13.500px;line-height:1.250;background:color-mix(in srgb,var(--k) 30%,transparent);box-shadow:inset 3px 0 0 var(--k)}.t1 .ev{background:color-mix(in srgb,var(--k) 46%,transparent)}.ev b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ev span{color:var(--mut);display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.t1 .ev span{color:rgba(255,255,255,.82)}.ev.sm{padding-top:2px;padding-bottom:0}.ev.sm span{display:none}
.now{position:absolute;left:-2px;right:0;height:2px;background:var(--acc);border-radius:1px;z-index:2}.now::before{content:'';position:absolute;left:-4px;top:-4px;width:10px;height:10px;border-radius:50%;background:var(--acc)}
.wh,.mg{display:grid;grid-template-columns:repeat(7,1fr)}.wh{font-size:14px;flex:none}.mg{flex:1;min-height:0}.lm .md{display:flex;flex-direction:column;gap:3px;padding:7px 8px;min-width:0;min-height:0;overflow:hidden;border-radius:0}.md b{font-size:15px;width:26px;height:26px;display:grid;place-items:center}.md.td b{background:var(--acc);border-radius:50%}.om{opacity:.38}.ce{font-size:12.500px;line-height:19px;padding:0 7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;background:color-mix(in srgb,var(--k) 55%,transparent);flex:none}.more{font-size:12.500px;line-height:17px}.mcard{padding:14px 12px 10px}
.flt{display:flex;flex-wrap:wrap;gap:8px}.flt button{display:inline-flex;align-items:center;gap:8px;padding:7px 13px;border-radius:20px;background:var(--in);font-size:14px;transition:opacity .2s}.flt .off{opacity:.42}
.mm{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;padding:0 4px;text-align:center;flex:none}.mm>span{font-size:13px;padding-bottom:4px}.mm button{height:36px;display:grid;place-items:center;border-radius:11px;position:relative;font-size:14.500px}.mm button i{position:absolute;bottom:4px;width:4px;height:4px;border-radius:50%;background:var(--mut)}.mm button:hover{background:var(--in)}.mm .on{background:var(--on)}.mm .td{color:var(--acc);font-weight:550}
.idea{gap:10px;display:flex}.idea footer{display:flex;justify-content:space-between;font-size:13.500px;margin-top:6px}.idea p{color:var(--mut)}.wv{display:flex;align-items:center;gap:10px;color:var(--acc)}.wv span:nth-of-type(1){display:flex;align-items:center;gap:2px;flex:1;height:26px;overflow:hidden}.wv i{width:3px;border-radius:2px;background:currentColor;flex:none}
.tip{position:absolute;left:0;top:0;pointer-events:none;opacity:0;transition:opacity .15s;background:rgba(28,26,30,.96);color:#fff;border-radius:12px;padding:9px 13px;font-size:13.500px;display:flex;flex-direction:column;gap:2px;z-index:9;box-shadow:0 8px 24px rgba(0,0,0,.35);white-space:pre}.tip span,.tip i{color:#c3c1c8}.tip b{font-size:16px}
.ask{position:absolute;left:calc(50% - 340px);bottom:52px;width:680px;display:flex;align-items:center;gap:14px;padding:0 24px;color:var(--mut)}.ghost{pointer-events:none}.hg main{position:absolute;inset:0 0 0 204px;pointer-events:none}.hm .ask{pointer-events:auto}.stage.hg{position:static;flex:none!important}
/* backgrounds: a dark base, soft lights, and a little grain so the fades stay smooth */
.bg::after{content:'';position:absolute;inset:0;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)'/%3E%3C/svg%3E")}
.sky>div{position:absolute;inset:0;opacity:0;transition:opacity .5s linear}
.hm .ask input{font-size:18px}.todo{grid-template-columns:1fr 1fr 1.2fr 340px}.row>.ic{color:var(--mut)}
.wk{justify-content:space-evenly;padding:10px 14px}.lm .wk .li{padding:14px 14px!important;margin:0;width:100%!important;flex:1;border-bottom:1px solid var(--line);border-radius:14px}.wk .li:last-child{border-bottom:0}.sts{display:flex;gap:10px}.sts>span{display:flex;flex-direction:column;align-items:center;width:108px;padding:10px 0;border-radius:14px;background:var(--in)}.sts b{font-size:19px;letter-spacing:-.02em}.sts .mu{font-size:14px}
/* going back: an arrow by the lit name in the top row */
.ti{position:relative;z-index:4}
/* text you can edit in place */
.lm .ed{position:relative;display:inline-grid;max-width:100%;min-width:0;cursor:text}.ed>span,.ed>input,.ed>textarea{grid-area:1/1;min-width:0}.ed>span{visibility:hidden;white-space:pre;overflow:hidden}.lm .ed>input,.lm .ed>textarea{width:0;min-width:100%;height:100%;font:inherit;letter-spacing:inherit;line-height:inherit;color:inherit;border-radius:8px}.lm .ed::before{content:'';position:absolute;inset:-3px -9px;border-radius:10px;transition:background .2s;pointer-events:none}.lm .ed:hover::before{background:var(--in)}.lm .ed:focus-within::before{background:var(--on)}.lm .ed>input,.lm .ed>textarea{position:relative}
.lm .ed.ar{display:grid}.ed.ar>span{white-space:pre-wrap;overflow-wrap:anywhere}.lm .ed.ar>textarea{overflow:hidden;resize:none;white-space:pre-wrap;overflow-wrap:anywhere}.ti h1:has(.ed){overflow:visible;max-width:760px;display:flex}.lm .lead{justify-self:start}.det>.ed.lead{align-self:flex-start;margin:-10px 0 0;padding:0}.nt{min-height:64px;line-height:1.45}
/* the panel for one to-do or idea */
.stage{position:relative}.lm .pan{position:absolute;right:0;bottom:0;width:340px;z-index:3;border-radius:var(--rad);display:flex;flex-direction:column;padding:16px 18px 18px}.pan.new{animation:pan .38s cubic-bezier(.32,.72,.1,1)}@keyframes pan{from{transform:translateX(60px);opacity:0}}@media(prefers-reduced-motion:reduce){.pan.new{animation:none}}
.pan>header{display:flex;align-items:center;gap:8px;margin-bottom:16px;min-height:36px}.lm .pan .ib{width:36px;height:36px;background:var(--in);display:grid;place-items:center}.lm .pan .pb{height:36px;padding:0 14px;background:var(--in);box-shadow:none}.lm .pan .pb.yes{font-weight:500}.lm .pan .ib:hover,.lm .pan .pb:not(.yes):hover{background:var(--on)}.pb0{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;margin:0 -12px;padding:4px 12px;display:flex;flex-direction:column;gap:16px;scrollbar-width:thin;scrollbar-color:var(--line) transparent}.pb0>*{flex:none}.pt1{font-size:24px;font-weight:500;letter-spacing:-.02em;line-height:1.22}.pan .nt{font-size:16px;min-height:140px}.pan>footer{display:flex;gap:8px;padding-top:14px}.lm .pan>footer .pb{flex:1 1 auto;min-width:0;justify-content:center;height:42px;overflow:hidden;padding:0 8px;gap:6px;font-size:14px}
.fds{background:rgba(255,255,255,.07);padding:2px 14px}.lm .fr{display:flex;align-items:center;gap:10px;width:100%}.fds>*+*{border-top:1px solid var(--line)}.fr>.mu{width:74px;flex:none}.fv{flex:1;min-width:0;display:flex;align-items:center;gap:8px}.fr .ic{color:var(--mut);transition:transform .2s}.fd.op .fr .ic{transform:rotate(180deg)}.fb{padding:2px 0 14px}
/* an event's details: every value sits under its name, at the left */
.lm .evd .fr{position:relative;flex-direction:column;align-items:flex-start;justify-content:center;gap:1px;padding:9px 0;min-height:58px;text-align:left}.lm .evd .fr>.mu{width:auto;font-size:13.500px}.evd .fr>.fv,.evd .fr>input,.evd .fr>.ed{width:100%;flex:none}.evd .fr .wrap{padding:0}.evd .fr>.ic{position:absolute;right:0;top:calc(50% - 7px)}.duo{display:grid;grid-template-columns:1fr 1fr;column-gap:16px}.duo>.op{grid-column:1/-1}.lm .gst h3{margin:0 0 6px;font-weight:500}.gst>div{display:flex;flex-wrap:wrap;column-gap:10px;padding:5px 0;overflow-wrap:anywhere}.pb0>.lks{margin:0}
.qk{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:10px}.qk button{padding:7px 9px;border-radius:10px;background:var(--in);font-size:14px}.qk button:hover,.qk .on{background:var(--on)}.pk header{display:flex;align-items:center;justify-content:space-between;padding:4px 4px 8px 10px}.lm .pk .ib{width:28px;height:28px;border-radius:9px}.lm .pk .mm button{height:34px}
.pl2{overflow-y:auto;margin:0 -8px;scrollbar-width:thin;scrollbar-color:var(--line) transparent}.lm .mi{display:flex;align-items:center;gap:10px;width:100%;min-height:38px;padding:0 10px;border-radius:10px;white-space:nowrap}.lm .mi:hover,.lm .mi.on{background:var(--on)}
/* menus of a project */
.pp{position:relative;display:inline-flex}.menu{position:absolute;left:-6px;top:calc(100% + 8px);min-width:180px;padding:8px;z-index:6}.menu.pdue{width:310px;padding:14px}.menu.color{display:grid;grid-template-columns:repeat(6,34px);gap:8px;padding:14px}.lm .sw{width:34px;height:34px;border-radius:50%;transition:transform .15s}.lm .sw:hover{transform:scale(1.1)}.lm .sw.on{box-shadow:0 0 0 2px rgba(18,28,50,.9),0 0 0 4px #fff}.lm .cdot{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;margin-left:-10px}.lm .cdot:hover{background:var(--on)}.cdot .dot{width:18px;height:18px}.ti .chs{margin:0;align-items:center}.lm button.chip{display:inline-flex;align-items:center;gap:6px;padding:0 13px}.lm button.chip:hover{background:var(--on)}.lm .chip.fl{color:var(--mut)}
.lks{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.lks .lk{margin:0;height:30px;padding:0 11px}.lk button{color:var(--mut);display:grid}.lk button:hover{color:var(--ink)}.lm .nl2{cursor:text;color:var(--mut)}.lm .nl2 input{width:86px;flex:none}.lm .nl2:focus-within input{width:190px}
/* things you can open and drag */
.scr:has(>.zn){display:flex;flex-direction:column;margin-left:-10px;padding-left:10px}.scr.full:has(.ib4){margin:0;padding:0}.scr>*{flex:none}.zn{position:relative;min-height:46px}.zn.last{flex:1 0 auto}.zn>.pad{min-height:46px}.zn:has(>[data-d])>.pad,.zn:has(>[data-d])>.none{display:none}.lm .task{position:relative;cursor:pointer;border-bottom:0;outline-offset:-2px}.task::before{content:'';position:absolute;inset:0 -10px;border-radius:12px;transition:background .15s;pointer-events:none}.task>*{position:relative}.task:hover::before{background:var(--in)}.task.on::before{background:var(--on)}.task+.task::after{content:'';position:absolute;left:0;right:0;top:0;height:1px;background:var(--line)}.task:focus-visible{outline:none}.task:focus-visible::before{box-shadow:inset 0 0 0 2px var(--acc)}.hn .ic{display:block}
.ib4{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;min-height:100%}.ib4 .zn{display:flex;flex-direction:column;gap:16px}.lm .idea{cursor:pointer;flex:none;transition:background .2s;overflow:visible}.idea:hover{background:rgba(255,255,255,.13)}.idea.on{background:rgba(255,255,255,.2)}.idea:focus-visible{outline:2px solid var(--acc);outline-offset:2px}.idea p{white-space:pre-wrap;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden}.idea footer{color:var(--mut);gap:12px;align-items:center}.idea .kt{gap:7px}
.find.ad{width:220px}.held{opacity:.18!important}.drags,.drags *{cursor:grabbing!important}.flo{position:absolute;left:0;top:0;z-index:8;pointer-events:none}.lm .flo>*{margin:0!important;width:100%!important;height:100%;border-radius:14px!important;padding-left:12px!important;padding-right:12px!important;box-shadow:inset 0 0 0 1px rgba(255,255,255,.26),0 16px 40px rgba(0,0,0,.34);scale:1.015}.lm .flo.i>*{border-radius:var(--rad)!important;padding:18px 20px!important}.lm .flo.e>*{border-radius:6px!important;padding:0 7px!important}.flo .task::before,.flo .task::after{display:none}.ce{cursor:grab}
.toast{position:absolute;left:50%;bottom:28px;transform:translate(-50%,14px);z-index:7;display:flex;align-items:center;gap:16px;padding:0 8px 0 20px;border-radius:23px;opacity:0;pointer-events:none;transition:opacity .2s,transform .3s cubic-bezier(.32,.72,.1,1)}.hm .toast{top:84px;bottom:auto}.toast.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}.toast button{height:32px;padding:0 14px;border-radius:16px;font-weight:500;display:flex;align-items:center}.toast button:hover{background:rgba(255,255,255,.26)}
.ed>input{text-overflow:ellipsis}
/* are you sure */
.dlg{position:absolute;inset:0;z-index:10;display:grid;place-items:center;visibility:hidden;opacity:0;transition:opacity .16s,visibility 0s .16s}.dlg.on{visibility:visible;opacity:1;transition:opacity .16s}.scrim{position:absolute;inset:0;background:rgba(6,10,20,.5)}.box{position:relative;width:380px;padding:24px;transform:scale(.96);transition:transform .22s cubic-bezier(.32,.72,.1,1)}.dlg.on .box{transform:none}.lm .box h2{font-size:22px;letter-spacing:-.02em}.lm .box p{margin:8px 0 22px;color:var(--mut);font-size:16px;line-height:1.45;overflow-wrap:anywhere}.box p b{color:var(--ink)}.bs{display:grid;grid-template-columns:1fr 1fr;gap:10px}.lm .box .pb{justify-content:center;height:44px;width:100%;background:var(--in);font-weight:500}.lm .box .pb:hover{background:var(--on)}.lm .box .red{background:#e5484d;color:#fff;box-shadow:none}.lm .box .red:hover{background:#f05a5f}@media(prefers-reduced-motion:reduce){.dlg,.box{transition:none!important}}
/* the real app: settings, answers on Home, all-day events, recordings */
.cog i{position:absolute;right:6px;top:6px;width:8px;height:8px;border-radius:50%;background:var(--late)}.sets hr{border:0;border-top:1px solid var(--line);margin:6px 10px}

.ans{position:absolute;left:0;right:0;top:84px;bottom:124px;pointer-events:none}.wl{left:var(--side-x)}.wr{right:var(--side-x)}.wl,.wr{position:absolute;top:calc(var(--side-y) - 84px);width:var(--side-w);height:var(--side-h);box-sizing:border-box;display:flex;flex-direction:column;pointer-events:auto;border-radius:30px;padding:24px 26px;color:var(--ink)}.gone,.gone *{pointer-events:none!important}.ans .wl{padding:62px 0 0}.wr .scr{position:relative;margin:0 -14px!important;padding:0 14px 20px!important;scrollbar-width:none;-webkit-mask:linear-gradient(#000 calc(100% - 24px),transparent);mask:linear-gradient(#000 calc(100% - 24px),transparent)}.dy{display:grid;width:100%;text-align:left;grid-template-columns:86px 1fr;align-items:baseline;padding:9px 0;color:var(--mut);font-size:17px;line-height:1.35}.dy>div{min-width:0;overflow-wrap:anywhere}.dy time{font-size:15px;font-variant-numeric:tabular-nums}.dy time .ic{vertical-align:-4px}.dy.nw2{margin:6px -14px;width:calc(100% + 28px);padding:14px;border-radius:18px;background:var(--on);box-shadow:inset 0 0 0 1px var(--g2);color:var(--ink)}.dy b{display:block;font-weight:500;font-size:18px}.dy span{display:block;font-size:15px;color:var(--mut);margin-top:2px}.dl2 b{font-weight:400;text-decoration:line-through;text-decoration-thickness:1px;color:var(--mut)}.lm .dl2 span{color:var(--late)}.light .dy.nw2{background:rgba(255,255,255,.5)}.lm .ans .wr h2{font-size:21px;font-weight:400;letter-spacing:-.015em;padding:0 0 10px;margin:0}.dy+h2{margin-top:18px!important}.wr .ask1{margin:14px 0 0;color:var(--mut);font-size:16px}
.wt .scr{opacity:.55;transition:opacity .3s}.lm .ans h2{font-size:18px;font-weight:500;padding:2px 0 6px;text-align:left;overflow-wrap:anywhere}.lm .wl>.ib{z-index:1;position:absolute;right:16px;top:16px;width:32px;height:32px;border-radius:16px;background:var(--in);box-shadow:none}.ans .li{color:var(--ink)}
.lm .mic{display:grid;place-items:center;width:40px;height:40px;margin-right:-14px;border-radius:50%}.lm .mic:hover{color:var(--ink);background:var(--in)}.ask.rec{color:var(--ink);padding:0 8px;gap:12px}.lm .rec .ib{width:46px;height:46px;border-radius:50%;flex:none;background:none;box-shadow:none;color:var(--mut)}.lm .rec .ib:hover{background:var(--in);color:var(--ink)}.lm .rec .ib.yes,.lm .rec .ib.yes:hover{background:var(--pri);color:var(--prt)}.vl{flex:1;height:36px;-webkit-mask:linear-gradient(90deg,transparent,#000 45%);mask:linear-gradient(90deg,transparent,#000 45%)}.vl canvas{display:block;width:100%;height:100%}
.lm button.ce{display:block;max-width:100%;line-height:24px;font-size:13.5px;padding:0 10px}.ce.ad{background:color-mix(in srgb,var(--k) 78%,transparent)}.md{cursor:pointer}.ce:hover{filter:brightness(1.15)}.ev{cursor:pointer}.ev.on,.ev:hover{filter:brightness(1.18)}.ev:focus-visible,.md:focus-visible::before{outline:2px solid var(--acc);outline-offset:-2px}
.lm button.h1:hover .nm{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:6px}.flt button{max-width:100%}
.lm .pl{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--in);color:var(--acc);flex:none}.lm .pl:hover{background:var(--on)}.pl path{fill:currentColor}.wrap{white-space:normal!important;overflow-wrap:anywhere}.fr .wrap{padding:10px 0}.note{white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text;line-height:1.45}.lm a{color:inherit;text-decoration:none}.lk a{display:flex;align-items:center;gap:7px}.lk a:hover,a.lk:hover{text-decoration:underline}.lm a.chip{display:inline-flex;align-self:flex-start;max-width:100%;margin:0}
.bs.three{grid-template-columns:1fr 1fr 1fr}.lm .bs.three .pb{padding:0 6px}.toast.plain{padding-right:20px}.mid{overflow:hidden}.mid .bd{max-height:100%}.lm .wk .scr>.li{flex:1 0 auto}.wk .scr{display:flex;flex-direction:column}.sts{flex-wrap:wrap;justify-content:flex-end;max-width:72%}.row .sub .nm{display:inline}
/* ---- glass: the sky is bright by day, cards are a quiet frosted layer, and only the things you press are real glass ---- */
.lm{--glass:rgba(255,255,255,.1);--g1:rgba(255,255,255,.55);--g2:rgba(255,255,255,.16);--sh:0 10px 34px rgba(0,0,0,.28);--lens:rgba(255,255,255,.2);--sheet:rgba(36,40,66,.62);transition:color .4s}
.sky{filter:none!important}
.glass,.ask,.ti .seg,.lm .ti .find,.lm .ti .pb,.lm .ti .ib{background:linear-gradient(160deg,rgba(255,255,255,.16),transparent 46%),var(--glass)!important;-webkit-backdrop-filter:blur(18px) saturate(1.25);backdrop-filter:blur(18px) saturate(1.25);box-shadow:inset 1px 1px .5px var(--g1),inset -1px -1px .5px var(--g2),inset 0 0 14px var(--g2),var(--sh)!important}


.ti h1{font-size:38px}.card{box-shadow:inset 0 0 0 1px var(--edge)}
.lm .seg,.ti .seg button{border-radius:20px}.seg button{border-radius:17px}.seg button.on{box-shadow:0 1px 5px rgba(20,40,80,.14)}.lm .find,.lm .add,.lm .pb,.lm .ib,.card .ib{border-radius:20px}
.ask{height:62px;border-radius:31px}.hm .ask input{color:var(--ink)}.ask>.ic{color:var(--ink)}
.lm .pan,.menu,.box,.toast{background:var(--sheet)!important;color:var(--ink);-webkit-backdrop-filter:blur(34px) saturate(1.8);backdrop-filter:blur(34px) saturate(1.8);box-shadow:inset 1px 1px .5px var(--g1),inset -1px -1px .5px var(--g2),0 24px 60px rgba(10,20,50,.26)!important}.box{border-radius:32px}.lm .box .pb{border-radius:22px}.toast button{background:var(--in)}.light .scrim{background:rgba(60,90,140,.28)}.menu,.fds{border-radius:22px}.light .fds{background:rgba(255,255,255,.5)}.lm .pan .ib,.lm .pan .pb{border-radius:18px!important}
.lm .flo>*{background:var(--sheet)!important;-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px)}
.light .ev{background:color-mix(in srgb,var(--k) 24%,rgba(255,255,255,.55))}.light .ev span{color:var(--mut)}.ev{border-radius:11px}.ce{border-radius:8px}.past{opacity:.78}
.light .idea:hover{background:rgba(255,255,255,.7)}.light .idea.on{background:rgba(255,255,255,.85)}.light .acct{color:#b8341a!important}.light .mm .td{color:#b8341a}.light .om{opacity:.5}.light .lm .sw.on{box-shadow:0 0 0 2px #fff,0 0 0 4px #0f1728}
.light .cdot:hover,.light .li.on,.light .task.on::before{background:rgba(255,255,255,.8)}
.light .chip.hi{color:#a32c14}
.ph main.pg{display:block}.lm.ph{--b:0px;font-size:17px;border-radius:0;background:#0a0f26}
.ph .pg{position:absolute;overflow-y:auto;overflow-x:hidden;scrollbar-width:none}.pg::-webkit-scrollbar{display:none}
.pg.in{animation:pin .42s cubic-bezier(.32,.72,.1,1)}@keyframes pin{from{opacity:0;transform:translateX(calc(var(--dir)*46px))}}
.ph h1{font-weight:550;letter-spacing:-.028em;line-height:1.15}.ph .hd1{padding:0 4px;min-height:62px}.ph .hd1 p{color:var(--mut);font-size:17px}
.ph .card{overflow:visible}.ph h2{font-size:20px;font-weight:500;letter-spacing:-.018em}.ph .card>header{margin-bottom:4px;min-height:30px}
.ph .r{display:flex;align-items:center;gap:13px;width:100%;min-height:54px;padding:7px 0;position:relative}.ph .r+.r::before{content:'';position:absolute;right:0;top:0;height:1px;background:var(--line)}.r .x{flex:1;min-width:0}.r .x b,.r .x span{display:block}.r .x b{font-weight:400;line-height:1.25}.r .x span{font-size:15px;color:var(--mut)}.r .x span .dot{width:8px;height:8px;margin-right:6px}.r .e{color:var(--mut);font-size:15px;flex:none}.r .e.late{color:var(--late)}
.r.gone{opacity:.74}.ph .ck{width:44px;height:44px;margin:-6px -10px -6px -10px;box-shadow:none;background:none!important;color:transparent}.ck i{width:25px;height:25px;border-radius:50%;box-shadow:inset 0 0 0 1.700px var(--mut);display:grid;place-items:center;transition:background .2s,transform .3s cubic-bezier(.3,1.7,.5,1)}.ph .ck.on i{box-shadow:none;transform:scale(1.04)}.r.done b{color:var(--mut);text-decoration:line-through}
.lm .orb{width:320px;height:320px;left:0;top:0}.lm .obt{position:absolute;width:66px;height:66px;border-radius:50%;z-index:3}
.tabs{position:absolute;left:16px;bottom:calc(var(--b) + 22px);height:64px;width:286px;border-radius:32px;display:flex;padding:5px;z-index:4}.tabs>i{position:absolute;left:5px;top:5px;width:92px;height:54px;border-radius:27px;background:var(--lens);transition:transform .5s cubic-bezier(.3,1.3,.5,1),opacity .25s}.lm .tabs button{position:relative;width:92px;height:54px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:11px;color:var(--ink);opacity:.76;transition:opacity .2s}.lm .tabs button.on{opacity:1}
.lm .plus{position:absolute;right:16px;bottom:calc(var(--b) + 22px);width:64px;height:64px;border-radius:32px;display:grid;place-items:center;z-index:4;transition:transform .2s}
.lm .hnd{display:grid;place-items:center;width:88px;height:44px;margin:-22px auto -4px;color:var(--ink);opacity:.55;position:relative}.lm .mon+.hnd{margin-top:-8px}.hc .tdb{grid-column:2/4!important}
.fade{position:absolute;left:0;right:0;bottom:var(--b);height:120px;pointer-events:none;z-index:2;-webkit-backdrop-filter:blur(7px);backdrop-filter:blur(7px);-webkit-mask:linear-gradient(transparent,#000 62%);mask:linear-gradient(transparent,#000 62%)}.ph.hm .fade{display:none}
.ph .ask{left:16px;top:auto;width:358px;height:58px;border-radius:29px;padding:0 7px 0 22px;font-size:18px;z-index:4;pointer-events:auto}.ph .ask input{font-size:18px!important}.lm .ask .mic{width:44px;height:44px;border-radius:22px;display:grid;place-items:center;color:var(--ink)}
.say{position:absolute;left:28px;right:28px;top:520px;text-align:center;font-size:22px;font-weight:500;letter-spacing:-.018em;line-height:1.3;min-height:60px}.say.q{color:var(--mut)}
.days{display:grid;grid-template-columns:repeat(7,1fr);margin:0 0 14px;padding:5px;border-radius:30px}.lm .days button{display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:25px;font-weight:500}.days .on{background:var(--lens);box-shadow:inset 1px 1px .5px var(--g1),inset -1px -1px .5px var(--g2),0 2px 8px rgba(20,40,80,.12)}
.mon{display:grid;grid-template-columns:repeat(7,1fr);text-align:center}.mon>span{font-size:13px;color:var(--mut);font-weight:500;padding:4px 0 6px}.lm .mon button{display:flex;flex-direction:column;align-items:center;gap:2px;font-size:18px}.mon button b{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;font-weight:400}.mon .td b{font-weight:550}.light .mon .td b{color:#b8341a}.mon .on b{font-weight:550}.mon .om{opacity:.42}.mon u{display:flex}.mon u i{border-radius:50%}
.mhd{display:flex;align-items:center;gap:8px;margin-bottom:6px}.mhd h2{flex:1}.lm .rb{width:44px;height:44px;border-radius:22px;display:grid;place-items:center;background:var(--in);flex:none}
.lm .go1{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;font-size:18px;transition:transform .2s}
.exs{color:var(--mut);font-size:16px;line-height:1.45;margin-top:2px}.ph .chw{height:170px;flex:none}
.veil{position:absolute;background:rgba(20,40,80,.2);opacity:0;pointer-events:none;z-index:5}.veil.on{opacity:1;pointer-events:auto}
.sheet{position:absolute;left:8px;right:8px;bottom:calc(var(--b) + 8px);max-height:760px;border-radius:36px;z-index:6;display:flex;flex-direction:column;padding:10px 20px 20px;background:var(--sheet);-webkit-backdrop-filter:blur(34px) saturate(1.8);backdrop-filter:blur(34px) saturate(1.8);box-shadow:inset 1px 1px .5px var(--g1),inset -1px -1px .5px var(--g2),0 20px 60px rgba(10,20,50,.3);transform:translateY(calc(100% + 100px));visibility:hidden;transition:transform .5s cubic-bezier(.32,.72,.1,1),visibility 0s .5s}.sheet.on{transform:none;visibility:visible;transition:transform .5s cubic-bezier(.32,.72,.1,1)}.sheet .grab{width:38px;height:5px;border-radius:3px;background:var(--mut);opacity:.5;margin:0 auto 10px;flex:none}.sheet .sc{overflow-y:auto;min-height:0;scrollbar-width:none}.sheet .mhd h2{font-size:24px}
.ph .fld{display:flex;flex:none;width:100%;box-sizing:border-box;height:56px;border-radius:20px;background:var(--in);padding:0 18px;font-size:19px;margin:14px 0 4px}.ph .seg{border-radius:22px;display:flex}.ph .seg button{flex:1;text-align:center;height:40px;border-radius:19px;font-size:16px;font-weight:500;color:var(--ink);padding:0;line-height:40px}.ph .seg button.on{background:var(--on);box-shadow:0 1px 5px rgba(20,40,80,.14)}
.pcs{display:flex;flex-wrap:wrap;align-content:flex-start;gap:8px;height:120px;margin-top:10px;flex:none}.lm .pick{position:relative;flex:1 1 100%;min-width:0;height:56px;border-radius:20px;background:var(--in);padding:0 18px;display:flex;align-items:center;gap:10px;font-size:17px}.pcs.rp{height:184px}.lm .pick:has([type=time]),.lm .evp .pick:has([data-pick=d],[data-pick=r]){flex-basis:40%;padding:0 14px;gap:6px;font-size:16px}.pick .nm{flex:1;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pick:has(.ib:not(.off)) .nm{padding-right:26px}.pick .dot{margin-right:8px}.lm .pick input,.lm .pick [data-pick]{position:absolute;inset:0;width:100%;height:100%;min-width:0;margin:0;padding:0;opacity:0;font-size:16px;-webkit-appearance:none;appearance:none;cursor:pointer}.lm .pick .ib{position:absolute;right:4px;top:6px;width:44px;height:44px;color:var(--mut);background:none!important;box-shadow:none!important}.lm .pick .ib.off{display:none}.pick:focus-within{outline:2px solid var(--line)}.nwb{position:relative;flex:none}.lm .nwb .ib{position:absolute;right:6px;top:20px;width:44px;height:44px;border-radius:22px;background:none!important;box-shadow:none!important;color:var(--ink)}.nwb:has(.ib) .fld{padding-right:56px}.pks{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:10px -20px 0;padding:0 20px}.lm .pks button{display:flex;align-items:center;gap:8px;height:44px;padding:0 16px;border-radius:22px;background:var(--in);font-size:16px;white-space:nowrap;flex:none}.lm .pks button.on{background:var(--on);font-weight:500}
.sets{display:flex;gap:8px}.lm .sets button{flex:1;height:52px;border-radius:18px;background:var(--in);display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:17px;font-weight:500;transition:background .2s}.sets span{font-size:13px;font-weight:400}
@media(prefers-reduced-motion:reduce){.pg.in{animation:none}.ph *{transition:none!important}}
.lm .tdb{width:auto;padding:0 16px;font-size:16px;font-weight:500}
.sheet .r+.r::before{left:0}
/* ---- second version: pearl by day, graphite at night, one accent, and more air ---- */
.lm{--acc:#f26b4e;--food:#cf7a56;--out:#8a7cc6;--gas:#3f9a94;--apps:#5b86c9;--gear:#c2688f}
.t1{--card:rgba(255,255,255,.065);--edge:rgba(255,255,255,.07);--rad:30px;--line:rgba(255,255,255,.085);--in:rgba(255,255,255,.075);--on:rgba(255,255,255,.14);--mut:rgba(255,255,255,.64);--other:#9aa0ae;--late:#f0b476;--glass:rgba(255,255,255,.07);--g1:rgba(255,255,255,.34);--g2:rgba(255,255,255,.08);--sheet:rgba(30,33,45,.72);--csh:none}
.light{--mut:rgba(18,22,31,.62);--card:rgba(255,255,255,.68);--edge:rgba(255,255,255,.7);--in:rgba(18,30,60,.05);--on:rgba(18,30,60,.075);--line:rgba(18,30,60,.075);--other:#7d8595;--late:#a14d0c;--glass:rgba(255,255,255,.46);--g1:#fff;--g2:rgba(255,255,255,.7);--sh:0 1px 2px rgba(30,45,80,.05),0 12px 32px rgba(30,45,80,.1);--sheet:rgba(250,251,253,.84);--csh:0 1px 1px rgba(30,45,80,.03),0 16px 44px rgba(30,45,80,.065)}
.bg::after{opacity:.035}
.lm .card,.light .card,.light.ph .card{box-shadow:inset 0 0 0 1px var(--edge),var(--csh);padding:22px 24px}
.lm h2{font-weight:500;font-size:18px;letter-spacing:-.015em}.lm .nm,.lm .x b{letter-spacing:-.006em}
.big1{font-size:34px;font-weight:500;letter-spacing:-.032em;line-height:1.14;margin:3px 0 5px}.nx1{display:flex;justify-content:space-between;gap:16px;align-items:flex-start}.cd{text-align:right;flex:none}.cd b{display:block;font-size:34px;font-weight:400;letter-spacing:-.035em;line-height:1.14}
.ck,.ck i{--mut:color-mix(in srgb,var(--ink) 46%,transparent)}.lm .late{font-weight:400}
/* the day as one track */
.ln2{display:flex;justify-content:space-between;gap:14px;padding:9px 0;line-height:1.35}.ln2 .mu{flex:none}.ln2+.ln2{border-top:1px solid var(--line)}.ln3{display:flex;flex-direction:column;padding:8px 0}.ln3 b{font-weight:500}
.rp{flex:none}.rp circle{fill:none;stroke:var(--on);stroke-width:3;stroke-linecap:round}
.bd .ms{fill:color-mix(in srgb,var(--acc) calc(var(--f)*88%),var(--in))}.light .bd .pl{fill:rgba(18,30,60,.08)}.light .bd .ms{stroke:#fff!important}.t1:not(.light) .bd .ms{stroke:#1a1d27!important}
.lm .nxt{display:flex;flex-direction:column;align-items:center;gap:2px;position:absolute;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:17px}.nxt b{font-size:22px;font-weight:500;letter-spacing:-.02em}
/* computer */
.lm:not(.ph) .ti{height:64px;margin-bottom:16px}.lm:not(.ph) .ti h1{font-size:42px}.lm:not(.ph) .nxt{pointer-events:auto}
.ti .flt{gap:2px;margin-left:4px}.lm .ti .flt button{background:none;color:var(--ink);font-size:15px;padding:8px 11px}.lm .ti .flt button:hover{background:var(--in)}.ti .flt .dot{width:8px;height:8px}
.lm .add{background:var(--in);height:44px;border-radius:22px;padding:0 16px;margin-bottom:6px}.lm .li.on,.light .li.on,.light .task.on::before{background:var(--on)!important}.lm .row.li{border-radius:16px;border:0}.lm .card .scr>.li,.lm .zn>.li,.lm .card>.li{margin:0 -12px;width:calc(100% + 24px)!important}.lm .scr{margin-right:-14px;padding-right:14px}.lm .scr:has(>.zn){margin-left:-12px;padding-left:12px}.row>.ic{opacity:.7}

.lm .md{border-top:1px solid var(--line)}.lm .ce,.light .ce{background:none;padding:0 2px 0 13px;position:relative;font-size:13px;line-height:20px;text-align:left}.ce::before{content:'';position:absolute;left:2px;top:7px;width:6px;height:6px;border-radius:50%;background:var(--k)}.md b{font-weight:500}.lm .mcard{padding:18px 16px 12px}.more{padding-left:13px}.md.td b{color:#fff}
.sb{padding:18px 16px!important}.sb .gh{padding:16px 12px 4px}.sb .scr{margin:0;padding:0}.lm .sb .scr>.zn>.li{margin:0;width:100%!important}.lm .sb .scr:has(>.zn){margin-left:0;padding-left:0}.sb .li .mu,.sb .li .late{font-size:14px}
.lm .pd{padding:28px 32px}.ph1{display:flex;align-items:center;gap:14px;position:relative}.lm .ph1 h2{font-size:32px;font-weight:500;letter-spacing:-.03em;line-height:1.2}.ph1 .chs{margin:0;gap:4px}.ph1 h2 .ed{max-width:360px}.lm .ph1 .cdot{margin-left:-8px}.lm .pd>.lead{align-self:flex-start;margin:2px 0 20px}.pdg{grid-template-columns:1fr 290px;gap:40px!important;flex:1}.colm{display:flex;flex-direction:column;min-height:0}.colm h3{margin:0 0 8px;font-size:15px;font-weight:500;color:var(--mut)}.colm .lks+h3,.colm .ed+h3{margin-top:24px}.colm .lks{margin:0}.colm .nt{min-height:44px}
.lm .chip{font-size:14px}.lm button.chip{height:32px;background:none;color:var(--mut)}.lm button.chip.hi{background:none}.lm button.chip.wn{background:none}
.pln .big1{margin-bottom:12px}.lm .pln .li{min-height:52px;padding:6px 12px!important}.pln .zn{min-height:0}.pln b{font-weight:500}.lf1 .cd{display:flex;align-items:center;gap:14px}.lf1 .chw{margin-top:12px}.lm .lf1 .ib{width:36px;height:36px;border-radius:18px}.kvs{flex:1}

.vd{flex:none;font-size:14px;color:var(--mut)}.vd::before{content:'';display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:8px;background:var(--mut);vertical-align:1px}.vd.good::before{background:#3f9a78}.vd.mixed::before{background:#d59a3a}.vd.bad::before{background:#cf5a4e}.vd.go::before{background:#5a86d6;animation:vdg 1.6s ease-in-out infinite}@keyframes vdg{50%{opacity:.25}}.fth{display:flex;flex-direction:column;gap:14px;margin:20px 0 6px}.fth a{color:var(--ink);text-decoration:underline;text-underline-offset:3px;overflow-wrap:anywhere}.fpk{padding:0 6px;align-self:center}.lm .sin{display:block;width:100%;box-sizing:border-box;margin:10px 0;padding:11px 14px;border-radius:14px;background:var(--lens)}.lm .fal{align-self:center;margin:0}.ph .pt1{overflow-wrap:anywhere}.ph1 .ib,.pan header .ib{flex:none}.fno{margin:14px 0 0}.wt1 .nm{color:var(--mut)}
.fsm{margin:22px 0 4px}.fsm h3{margin:0 0 6px;font-size:16px;font-weight:500}.fsm p{line-height:1.55;white-space:pre-line;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text}.fsm+*{margin-top:18px}.ph .pt1+.fsb1{margin-top:-10px}.ph .fsm{margin-top:4px}.fc h3 .vd{float:right;margin:1px 0 0;font-weight:400}.ph1 .pb{flex:none}.lm button.fca.fca{padding:0;background:none;display:inline-flex;align-items:center;gap:7px;margin-top:12px;color:var(--mut)}.fag{margin:16px 12px 6px;font-size:13px}.ph .fag{margin:16px 0 4px;font-size:14px}.flt.fk{gap:4px;margin:0 0 10px}.lm .fk button{background:none;padding:6px 11px;color:var(--mut)}.lm .fk button.on{background:var(--on);color:var(--ink)}.fs{font-size:18px;line-height:1.5;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text}.fp{margin:16px 0 0;padding:0 0 0 20px;line-height:1.5}.fp li+li{margin-top:7px}.fc{margin:22px 0 0;padding:16px 18px;border-radius:20px;background:var(--in);line-height:1.5}.lm .fc h3{margin:0 0 6px;font-size:16px;font-weight:500;color:var(--ink)}.fc h3::before{content:'';display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:9px;background:var(--mut);vertical-align:1px}.fc.good h3::before{background:#3f9a78}.fc.mixed h3::before{background:#d59a3a}.fc.bad h3::before{background:#cf5a4e}.fi0{display:flex;gap:20px;align-items:flex-start}.fi0 p{margin-top:4px;line-height:1.5;overflow-wrap:anywhere}.ph .fp0{margin:14px 0 12px}.ph .pg .find{width:100%;margin:0 0 12px}.ph .fpl .row{height:auto;padding:12px 0}.ph .fpl .nm{white-space:normal;line-height:1.3}.ph .fpl .vd{margin:7px 0 0}.fqs{display:flex;flex-direction:column;gap:16px;margin:22px 0 0}.fq{display:grid;grid-template-columns:170px 1fr;gap:18px;line-height:1.5}.ph .fq{display:block}.fq p{overflow-wrap:anywhere}.fqs+.lks{margin:20px 0 6px}.lm .pb.pri,.lm a.pb.pri{background:var(--pri)!important;color:var(--prt)}.lm .fc .fs{font-size:17px}.th0{--h:215;position:relative;width:104px;height:138px;flex:none;border-radius:18px;display:grid;place-items:center;color:#fff;background:linear-gradient(160deg,hsl(var(--h) 45% 66%),hsl(calc(var(--h) + 50) 42% 44%))}.th0 .ic path{fill:currentColor}.th0 span{position:absolute;right:9px;bottom:7px;font-size:13px}.jb{display:flex;align-items:center;gap:16px}.lm .jb .pb{align-self:center}.vs{font-size:14px;flex:none}.fi0+.fc{margin-top:20px}.fc+.fc{margin-top:12px}.lm .fc h3:not(:is(.good,.mixed,.bad,.unsure) h3)::before{display:none}.fd1 .scr>.nt{margin-top:20px}.lm:not(.ph) .card .fc h3{margin:0 0 6px;font-size:16px;color:var(--ink)}.lm .sb.fsb .scr>.li{margin:0;width:100%!important;border-radius:16px;border:0}.fd1>footer{display:flex;gap:8px;padding-top:16px}.lm .fd1 .ph1 h2{font-size:28px;overflow-wrap:anywhere}.lm a.pb{border-radius:20px;color:var(--ink)}
/* phone */
.ph .hd1{margin-bottom:12px}.ph h1{font-size:36px}.ph .card{border-radius:30px;margin-bottom:14px;padding:20px 20px}.lm.ph h2{font-size:21px;margin-bottom:2px}.ph .big1{font-size:29px}.ph .cd b{font-size:27px}.ph .nxt{width:358px;text-align:center}.ph .nxt b{font-size:23px;width:max-content;max-width:none}.ph .nxt b span{display:block;max-width:358px;overflow:hidden;text-overflow:ellipsis;line-height:1.22}.grt{position:absolute;left:16px;right:16px;top:var(--gt);text-align:center;font-size:27px;font-weight:500;line-height:34px;letter-spacing:-.026em;white-space:nowrap;transition:opacity .2s}
.ph .days{padding:0;margin:0 0 16px}.lm .days button{height:64px;gap:4px;color:var(--mut);font-size:13px}.days b{width:42px;height:42px;border-radius:21px;display:grid;place-items:center;font-size:19px;color:var(--ink);font-weight:400}.lm .days .on{background:none;box-shadow:none;color:var(--ink)}.days .on b{background:var(--pri);color:var(--prt);font-weight:500}
.ph .sub{font-size:15px}.lm .lnk{font-size:16px}.nil{padding:14px 4px}
.ph .r+.r::before{left:0}.r .ck+.x{margin-left:0}.ph .r:has(.ck)+.r::before{left:38px}.ph .r .w{width:66px;text-align:right;font-weight:500;flex:none}
.mon .on b{background:var(--pri)!important;color:var(--prt)!important}.mon u i{background:var(--mut)}.mon .td b{color:#c9472b}.t1:not(.light) .mon .td b{color:var(--acc)}.mon{margin:0 -4px}
.lm .go1{background:var(--pri);color:var(--prt);margin-top:16px}.ph .ln2{padding:10px 0}.ph .ln3 .mu{font-size:15px}
.lm .sets .on,.ph .ask .mic.on{background:var(--pri);color:var(--prt)}.ph .ck.on i,.lm .ck.on{background:var(--pri);color:var(--prt)}
.lm .ti .seg button.on{background:var(--lens)}
.ph1{z-index:2}.lm .seg button.on,.light.ph .seg button.on{background:var(--lens)}
/* ---- third version: clean rows, four ways to show what is next, and the phone's gym ---- */
.rw{display:flex;align-items:center;gap:12px;min-height:48px;padding:5px 0}.rw .cb{width:4px;height:30px;border-radius:2px;flex:none;margin:0}.rw .nm,.rw .sub{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rw .nm{font-weight:400}.rw .gr{flex:1;min-width:0}.rw .sub{font-size:13.500px}.rw .at{flex:none;font-size:14.500px}.rw.past{opacity:.6}

.lm:not(.ph) .card h3{margin:18px 0 4px;font-size:15px;font-weight:500;color:var(--mut)}
/* phone */
.ph .rw{gap:14px;min-height:54px}.ph .rw .cb{height:34px}.ph .rw .sub{font-size:15px}.ph .rw .at{font-size:16px}.ph .rw .ck{margin:-6px -9px -6px -10px}.sch{padding:9px 20px!important}.ph .hd1.hc{display:grid;grid-template-columns:1fr 44px 44px;column-gap:6px;align-items:center}.hc p{grid-column:1}.hc .rb{grid-row:1;grid-column:2}.hc .rb+.rb{grid-column:3}.dhd{display:flex;align-items:center;justify-content:space-between;min-height:44px;margin:6px 4px 8px}.dhd h2{font-size:22px!important;margin:0!important}
.mon u{gap:3px!important;height:6px!important}.mon u i{width:6px!important;height:6px!important}.lm .mon button{height:50px}
.gc{touch-action:pan-y;padding:14px 16px 18px!important}.rts{display:flex;gap:0;overflow-x:auto;scrollbar-width:none;margin:0 -16px;padding:0 10px}.lm .rts button{height:42px;padding:0 11px;border-radius:21px;font-size:15.500px;font-weight:500;white-space:nowrap;flex:1 0 auto;color:var(--mut)}.bdw{display:flex;justify-content:center;padding:16px 0 10px}.bdw .bd path[data-a]{cursor:pointer}
.lm .gx{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;width:100%;font-size:16px;line-height:1.35;color:var(--mut);text-align:left;padding:0 4px;margin:0}.gx span{flex:1;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.gc .go1{margin-top:10px}
.g2>.seg{margin-bottom:12px}.lh{display:flex;align-items:center;gap:10px;height:40px}.lh>b{font-size:18px;font-weight:500;white-space:nowrap}.lh .mu{font-size:15px}.lm .lsel{display:flex;align-items:center;gap:6px;height:44px;min-width:0}.lsel b{font-size:18px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lsel .ic{transform:rotate(90deg);flex:none}.lch{height:210px;display:flex;touch-action:pan-y}.lch .hv circle,.lch .hv line{opacity:1!important}.lm .rb.sm{width:40px;height:40px}
.hm1{display:grid;grid-template-columns:repeat(7,1fr);justify-items:center;height:178px;align-content:space-between;margin-top:4px}.hm1>*{width:32px;height:28px;display:grid;place-items:center;font-size:15px;color:var(--mut)}.lm .hm1 button{border-radius:14px;width:36px;font-size:15px;font-weight:500;color:var(--ink);background:color-mix(in srgb,var(--k) 42%,var(--in));position:relative}.hm1 button::after{content:'';position:absolute;inset:-6px -5px}.hm1 .om{opacity:0}.hm1 .td{font-weight:550;color:var(--ink)}.hk{display:flex;justify-content:center;gap:16px;font-size:14px;color:var(--mut);height:28px;align-items:flex-end}.hk .dot{margin-right:6px}
.sheet.tall{height:790px;max-height:790px}.sheet .sc{flex:1;margin:0 -10px;padding:0 10px}.ttl{flex:1;min-width:0;font-size:24px!important;font-weight:500;letter-spacing:-.02em;background:none;border:0;height:44px;padding:0}.clk{font-size:18px;color:var(--mut);margin-right:4px}
.wi+.wi:not(.op){border-top:1px solid var(--line)}.wi.op{border-radius:22px;background:var(--in);margin:4px -8px 8px;padding:2px 8px 4px}.wi.op+.wi{border-top:0}.lm .wih{display:flex;align-items:center;gap:10px;width:100%;min-height:50px;text-align:left;font-size:17px}.wih b{flex:1;font-weight:500}.wi.op .wih b{font-size:19px;font-weight:500}.wih .mu{font-size:15px}.dk{width:22px;height:22px;border-radius:50%;display:grid;place-items:center}
.ws{display:grid;grid-template-columns:28px 1fr 82px 74px 40px;gap:8px;align-items:center;height:54px;font-size:17px}.ws>span:first-child{color:var(--mut);text-align:center}.wsh{height:26px;font-size:14px;color:var(--mut)}.wsh span:nth-child(n+3){text-align:center}.ws .mu{font-size:15.500px;white-space:nowrap}
.ws input,.gg input{width:100%;box-sizing:border-box;height:44px;border-radius:15px;border:0;background:var(--fi);text-align:center;font-size:19px!important;font-weight:500;color:var(--ink);padding:0;transition:box-shadow .2s}.lm{--fi:rgba(255,255,255,.1)}.light{--fi:#fff}.ws input:focus,.gg input:focus{box-shadow:0 0 0 2px var(--pri);outline:0}.ws input::placeholder{color:color-mix(in srgb,var(--ink) 38%,transparent);font-weight:400}.ws.ok input{background:none}.ph .ws .ck{margin:0 -2px}
.wsa{display:flex;gap:16px}.ph .lnk{gap:6px;font-size:15px}.ds{color:var(--mut)}
.gg{display:grid;grid-template-columns:1fr 62px 72px 36px;gap:8px;align-items:center;min-height:56px}.gg b{font-weight:400}.gh1{min-height:28px;font-size:14px;color:var(--mut)}.gh1 span:nth-child(n+2){text-align:center}.gg input{background:var(--in)}
.hi{padding:11px 0}.hi+.hi{border-top:1px solid var(--line)}.hi b,.hi span{display:block}.hi b{font-weight:500}.hi .mu{font-size:15.500px}.r[hidden]{display:none!important}.sheet .r .e{white-space:nowrap}
.wh{padding:2px 0 8px!important}.wh span{padding-left:11px}
/* a workout that is still going, on Home */
.lm .wgo{position:absolute;left:50%;top:606px;transform:translateX(-50%);display:flex;align-items:center;gap:10px;height:48px;padding:0 14px 0 18px;border-radius:24px;white-space:nowrap;font-size:17px;z-index:4}.wgo i{width:8px;height:8px;border-radius:50%;background:var(--acc)}.wgo b{font-weight:500;max-width:170px;overflow:hidden;text-overflow:ellipsis}.wgo .clk{margin:0;font-size:17px;font-variant-numeric:tabular-nums}
/* ---- the day's events side by side in one panel like every other panel ---- */


.lfs .find,.lm .lfs .find{height:36px;width:190px;border-radius:18px;background:var(--in);box-shadow:none}.lfs>header{margin-bottom:6px}
/* ---- real glass: more color in the sky, thinner panels that let it through, and light along the edges ---- */
.gl{--card:rgba(255,255,255,.075);--mut:rgba(255,255,255,.72)}.gl.light{--card:rgba(255,255,255,.36);--in:rgba(255,255,255,.4);--line:rgba(20,34,70,.11);--fi:rgba(255,255,255,.7);--late:#8c3d00;--sheet:rgba(240,244,251,.72)}
.gl .sky .p1{background:var(--sky1)!important}
.gl .sky .p0{background:var(--sky0)!important}
.gl .sky .p2{background:var(--sky2)!important}
.gl .sky .p3{background:var(--sky3)!important}
.lm.gl .card,.lm.gl.ph .card{background:linear-gradient(150deg,rgba(255,255,255,.09),transparent 40%),var(--card);-webkit-backdrop-filter:blur(26px) saturate(1.15);backdrop-filter:blur(26px) saturate(1.15);box-shadow:inset 1px 1px 0 rgba(255,255,255,.2),inset -1px -1px 0 rgba(255,255,255,.07),0 14px 40px rgba(0,0,0,.16)}
.lm.gl.light .card,.lm.gl.light.ph .card{background:linear-gradient(150deg,rgba(255,255,255,.4),rgba(255,255,255,.04) 46%,rgba(255,255,255,.16)),var(--card);box-shadow:inset 1.500px 1.500px .5px rgba(255,255,255,.95),inset -1px -1px .5px rgba(255,255,255,.6),inset 0 0 22px rgba(255,255,255,.28),0 14px 36px rgba(50,70,130,.12)}
.gl.light .bd .pl{fill:rgba(255,255,255,.5)}.gl.light .bd .ms{fill:color-mix(in srgb,var(--acc) calc(var(--f)*88%),rgba(255,255,255,.55))}.gl .bg::after{opacity:.02}
.gl.light .card{-webkit-backdrop-filter:blur(26px) saturate(1.45)!important;backdrop-filter:blur(26px) saturate(1.45)!important}.gl .menu,.gl .fds .menu{background:rgb(38,40,58)!important}.gl.light .menu{background:rgb(246,248,253)!important}.lm.gl .menu{-webkit-backdrop-filter:none;backdrop-filter:none}.gl .rw.past{opacity:.72}

.bd .ol{fill:none;stroke:color-mix(in srgb,var(--ink) 58%,transparent);stroke-width:10;stroke-linejoin:round;pointer-events:none}
/* ---- the real app on top of the design ---- */
:host{position:fixed;left:0;right:0;top:0;height:100%;overflow:hidden;overflow:clip;z-index:1;touch-action:manipulation}@media (display-mode:standalone){:host{height:100vh;height:100lvh}}
.safe{position:absolute;visibility:hidden;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)}
.lm{-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}.sky{background:none}
/* the sky is smooth, so a panel needs no blur to look like glass: much lighter for a phone to draw */
.lm.gl .card,.lm.gl.light .card{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
.lm:not(.ph) main{height:auto}.lm:not(.ph) .stage{height:auto;flex:1}.tpd{position:absolute;inset:0;pointer-events:none;z-index:4;overflow:hidden}.tpd>*{pointer-events:auto}
.lm .cog{position:relative;width:42px;height:42px;border-radius:21px!important;display:grid!important;place-items:center;padding:0!important;color:var(--ink);opacity:1}.cog.wn::after,.caps button>i{content:'';position:absolute;right:7px;top:7px;width:8px;height:8px;border-radius:50%;background:var(--late)}
.lm:not(.ph) .grt,.lm:not(.ph) .nxt{left:calc(50% - var(--cw) / 2);right:auto;width:var(--cw);height:44px;transform:none;display:flex;flex-direction:row;align-items:center;justify-content:center;gap:.36em;font-size:28px;font-weight:400;line-height:44px;letter-spacing:-.022em;white-space:nowrap;color:var(--ink)}.lm:not(.ph) .nxt{top:var(--nx)}.lm:not(.ph) .nxt b,.lm:not(.ph) .grt b{font:inherit;letter-spacing:inherit;min-width:0;overflow:hidden;text-overflow:ellipsis}.lm:not(.ph) .nxt .mu,.lm:not(.ph) .grt .mu{flex:none;font-size:inherit;color:var(--ink);opacity:.55}.lm:not(.ph) .wgo{top:calc(var(--nx) + 48px);pointer-events:auto}.lm:not(.ph) .ask{bottom:46px}
.aia{margin:0;font-size:16px;line-height:1.5;color:var(--mut);white-space:pre-line;overflow-wrap:anywhere;padding:0 50px 8px 0;flex:0 1 auto;min-height:0;overflow-y:auto}.aia.big{color:var(--ink);font-size:18px;padding-top:4px}.ph .aia{padding:0 8px;text-align:center}.ans .two,.an .two{display:flex;gap:10px;padding:10px 0 4px;flex:none}.ans .two{gap:8px;padding:14px 0 0;margin-top:auto}.lm.gl .ans .two .go1{flex:1;width:auto!important;min-width:0;white-space:nowrap;margin:0;height:46px!important;border-radius:23px;padding:0 10px;font-size:16px;font-weight:400;box-shadow:none}.lm .an .two .go1{flex:1;margin:0;height:46px;font-size:16px;font-weight:400}.lm .go1.red{background:rgba(214,64,52,.14);color:#a82318}.lm:not(.light) .go1.red{background:rgba(255,120,104,.2);color:#ffc0b6}.lm .kl{cursor:default}.lm .kl>.mu{max-width:60%;white-space:normal;text-align:right}.ans.th h2{animation:thk 2.4s ease-in-out infinite}@keyframes thk{50%{opacity:.45}}@media (prefers-reduced-motion:reduce){.ans.th h2{animation:none}}
.lm.gl .who{position:absolute;left:calc(50% + 352px);bottom:46px;width:132px;height:62px;border-radius:31px;display:flex;align-items:center;gap:8px;padding:0 0 0 14px;color:var(--ink);font-size:16px;pointer-events:auto}.who i{width:38px;height:38px;flex:none}.who b{font-weight:400}.mini{display:block;width:47.5px;height:47.5px;margin:-4.75px}
.ans .cv{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;overflow-y:auto;overscroll-behavior:contain;padding:0 26px 24px;scrollbar-width:none;-webkit-mask:linear-gradient(transparent,#000 22px);mask:linear-gradient(transparent,#000 22px)}.cv>*{flex:none}.cv>:first-child{margin-top:auto!important}.cv .aia,.cv .aia.big,.cv .it{overflow:visible;margin:0 0 24px;padding:0;color:var(--ink);font-size:18px;line-height:1.5;overflow-wrap:anywhere;white-space:pre-line}.cv .you{align-self:flex-end;max-width:84%;box-sizing:border-box;margin:0 0 16px;padding:10px 17px;border-radius:22px;background:var(--on);color:var(--ink);font-size:17px;line-height:1.45;overflow-wrap:anywhere;white-space:pre-line}.light .cv .you{background:rgba(255,255,255,.5)}.cv>:last-child{margin-bottom:0}.lm .mic{color:var(--ink)}
.lm .pan{top:80px}.lm.hm .pan{right:var(--side-x);top:var(--side-y);bottom:auto;width:var(--side-w);height:var(--side-h);box-sizing:border-box}.lm .pan .pb.yes{background:var(--pri);color:var(--prt)}.lm:not(.ph) .find input,.lm:not(.ph) .add input{height:100%}

.lm .rw{width:100%;text-align:left;cursor:pointer;border-radius:14px;transition:background .2s}.lm:not(.ph) .rw{margin:0 -8px;padding:5px 8px;width:calc(100% + 16px)}.lm:not(.ph) .rw:hover{background:var(--in)}.lm:not(.ph) .rw.on{background:var(--on)}
.li b.amt{font-weight:500}.zn:empty{min-height:0}.drags .zn:empty{min-height:46px}.pa,.pf{display:flex;gap:8px;align-items:center;flex:none}.pf{margin-top:14px}.lm:not(.ph) .pf .go1{flex:1;width:auto;height:44px;border-radius:22px;margin:0;font-size:16px}.lm .pf .ib,.lm .pa .ib{width:44px;height:44px;border-radius:22px}.lm .pa .ib{width:36px;height:36px}
.mgs{display:flex;flex-wrap:wrap;gap:8px}.lm .mgs button{height:44px;padding:0 17px;border-radius:22px;background:var(--in);font-size:16px}.bd [data-a]{cursor:pointer}
.lm .cd .ib{width:36px;height:36px;border-radius:18px}.lfs .li .sp{margin-right:6px}.lm .late{color:var(--late)}.toast{max-width:min(600px,calc(100% - 32px));height:auto;min-height:46px;padding-top:6px;padding-bottom:6px}.toast span{line-height:1.3}
/* the sheet: at the right on a computer, from the bottom on a phone */
.lm .ttl{height:44px;border-radius:12px}.mhd{flex:none}.lm .sheet .add,.sheet .fld{flex:none}.lm:not(.ph) .sheet{left:auto;right:var(--px);top:92px;bottom:28px;width:430px;height:auto;max-height:none;border-radius:32px;padding:20px 22px;font-size:16px;transform:translateX(calc(100% + var(--px) + 40px));z-index:5}.lm:not(.ph) .sheet.on{transform:none}.lm:not(.ph) .grab{display:none}.sheet .sc{padding-bottom:8px}
.lm .fr{min-height:50px;font-size:inherit}.lm .fr>.mu{width:auto}.pan .fr>.mu{width:74px}.fr>.ic{flex:none}.lm .sheet .fr .late{color:var(--late)}.sheet .fds{margin-top:14px;padding:2px 16px;background:var(--in)}.light .sheet .fds,.light .pan .fds{background:rgba(255,255,255,.5)}.sheet .sc>.exs{margin:14px 2px}.lm .offc{color:var(--mut)}.fr input[type=file]{position:absolute;width:1px;height:1px;opacity:0;flex:none}
.stl{list-style:none;counter-reset:s;margin:8px 0 0;padding:0}.stl li{counter-increment:s;position:relative;padding:12px 0 12px 40px}.stl li::before{content:counter(s);position:absolute;left:0;top:11px;width:26px;height:26px;border-radius:13px;background:var(--in);display:grid;place-items:center;font-size:14px;font-weight:500}.stl b{display:block}.stl li>span{display:block;color:var(--mut);line-height:1.42;margin-top:3px}.lm .stl a{color:var(--ink);text-decoration:underline;text-underline-offset:3px}.stl .fld{margin:10px 0 0!important;height:50px!important;font-size:16px!important}.stl .go1{height:48px}
.cmd{display:flex;align-items:center;gap:10px;margin-top:10px;padding:8px 8px 8px 14px;border-radius:18px;background:var(--in)}.cmd code{flex:1;min-width:0;font:400 13px/1.4 ui-monospace,Menlo,monospace;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text}.lm .cmd .pb{height:36px;border-radius:18px;padding:0 14px;background:var(--on);box-shadow:none}
.lab{margin:18px 2px 10px!important;color:var(--mut)}.recl{align-items:center;gap:12px}.recl>i{width:10px;height:10px;border-radius:50%;background:#e5484d;animation:rec 1.4s infinite}@keyframes rec{50%{opacity:.35}}.lm .recl .rb{background:none;margin-right:-12px}.lm .lnk{display:flex;align-items:center;gap:6px;height:44px;color:var(--mut)}.ph .lnk.ad{color:var(--ink);height:52px;font-size:inherit}.lm .mk0 .nm{white-space:nowrap}
.lm .go1.alt{background:var(--in);color:var(--ink);box-shadow:none;margin-top:10px}.sheet .gg{grid-template-columns:1fr 52px 78px 70px}.lm .gn{text-align:left;min-height:44px;display:flex;align-items:center;line-height:1.25;font-weight:400}.sheet .gg+.wsa{margin:-2px 0 6px}.lm .ws .ck{width:40px;height:44px;margin:0 -2px}.sheet .pls .r{min-height:50px;cursor:pointer}.sheet .pls .sp{flex:none}.sheet .r .w{min-width:76px;text-align:right;font-weight:500;flex:none;width:auto!important}
.ws input:disabled{opacity:1}.wi .wih .mu{white-space:nowrap}.lm .wih b{min-width:0}.lm .rb{color:var(--ink)}.lm .clk{white-space:nowrap}
/* phone */
.lm.ph{width:auto;height:auto}.pga,.tpa{position:absolute;left:var(--x);top:0;width:390px;height:100%}.tpa{pointer-events:none;z-index:3}.tpa>*{pointer-events:auto}.tpa .fade{pointer-events:none;bottom:0;height:calc(120px + var(--b));left:calc(-1*var(--x));right:calc(-1*var(--x))}.ph .bgs{height:100%;left:-6%;width:122%}
.ph .rts{overscroll-behavior-x:contain}.ph .pg{inset:0;height:100%;overscroll-behavior-x:none;padding:var(--t) 16px calc(var(--b) + 122px);overscroll-behavior-y:contain;-webkit-overflow-scrolling:touch}.ph .pg,.ph .ask,.ph .ask input,.ph .tabs{touch-action:pan-y}.ph.hm .pg{overflow:hidden}.ph .hd1{padding-right:76px}.ph .hd1.hc{padding-right:76px}
.ph .obt{left:314px;top:calc(var(--t) - 6px)}.hm .obt{left:0;top:0}.ph:not(.hm) .obt{transform:none!important}.ph:not(.hm) .tpa>.cog,.ph:not(.hm) .ask,.sug{visibility:hidden;opacity:0;pointer-events:none}.tpa>.cog{position:absolute!important;right:16px;top:calc(var(--t) - 2px);width:44px;height:44px;border-radius:22px!important;z-index:3}.lm .tpa>.cog{position:absolute}
.ph .ask{bottom:var(--ab);transition:opacity .25s}.ph.kbd .tabs,.ph.kbd .plus{visibility:hidden}.ph.asking .sug{visibility:visible;opacity:1;pointer-events:auto}.sug{position:absolute;left:0;right:0;bottom:calc(var(--ab) + 68px);margin:0!important;padding:0 16px!important;z-index:4;transition:opacity .2s}.lm .sug button{background:var(--glass);box-shadow:inset 1px 1px .5px var(--g1),inset -1px -1px .5px var(--g2)}.ph.asking .nxt,.ph.asking .grt,.ph.asking .wgo{opacity:0;pointer-events:none}.ph .nxt,.ph .wgo{transition:opacity .2s}.ph.boot .nxt,.ph.boot .grt,.ph.boot .wgo{transition:none}
.ph .nxt{top:var(--nt)}.ph .wgo{top:calc(var(--nt) + 84px);z-index:2}.ph .pga>.wgo{top:auto;bottom:calc(var(--b) + 100px)}.pga:has(>.wgo) .pg{padding-bottom:calc(var(--b) + 172px)}.lm.ph:has(.pga>.wgo) .toast{bottom:calc(var(--b) + 160px)}.ph .say{top:var(--nt)}.an{position:absolute;left:16px;right:16px;top:calc(var(--nt) - 4px);bottom:calc(var(--ab) + 70px);display:flex;flex-direction:column;gap:10px}.ph .an h2{font-size:22px;text-align:center;overflow-wrap:anywhere;line-height:1.25;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}.ph .an .card{min-height:0;flex:0 1 auto;margin:0;padding:8px 18px}.ph .an .scr{margin:0;padding:0;scrollbar-width:none}.ph.asking .an{bottom:calc(var(--ab) + 124px)}
.ph .row.li,.lm.ph .li{min-height:54px;margin:0;width:100%!important;padding:6px 0!important;border-radius:0;border-bottom:1px solid var(--line)}.ph .row.li:last-child{border-bottom:0}.ph .li:hover{background:none}.ph .gh{padding:14px 0 4px}
.ph .r{cursor:pointer;outline-offset:-2px}.ph .zn{min-height:0}.ph .rw:hover{background:none}
.lm.ph .gx{cursor:pointer}.lm.ph p.gx{justify-content:center;text-align:center}.lm .pln0{display:inline-flex;align-items:center;gap:5px;color:var(--mut);font-size:17px;min-height:32px;margin:-4px 0}.lm .rts .nr0{flex:none;padding:0 10px;display:grid;place-items:center}.ph .bd{max-width:100%}
.ph .sheet{bottom:var(--sb);max-height:calc(100% - var(--sb) - var(--t));transition:transform .5s cubic-bezier(.32,.72,.1,1),visibility 0s .5s}.ph .sheet.on{transition:transform .5s cubic-bezier(.32,.72,.1,1)}.ph .sheet.tall{height:calc(100% - var(--sb) - var(--t));max-height:none}.veil{inset:0 calc(-1*var(--x));transition:opacity .3s}.sheet .r[data-a]{text-align:left}.ph .sheet .sc,.ph .sheet .pb0{overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.ph .sheet .pan{position:static!important;width:auto!important;height:auto;min-height:0;background:none!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;padding:0;border-radius:0;animation:none!important;display:flex}.ph .pan>header{margin-bottom:10px}.lm.ph .pan .ib{width:44px;height:44px;border-radius:22px!important}.lm.ph .pan .pb{height:44px;border-radius:22px!important;padding:0 16px}.ph .pan .pt1{font-size:25px}.ph .pan .nt{min-height:84px;font-size:17px}.ph .qk button{height:42px;padding:0 15px;border-radius:21px;font-size:16px}.lm.ph .pk .ib{width:40px;height:40px}.lm.ph .pk .mm button{height:42px;font-size:17px}.lm.ph .mi{min-height:48px}.pl2{max-height:none}.ph .pan .chip.lk{height:40px;align-items:center;border-radius:20px;padding:0 15px;font-size:16px}
.ph .toast{bottom:calc(var(--b) + 98px);width:max-content;font-size:16px}.lm.ph.hm .toast{top:auto;bottom:calc(var(--ab) + 70px)}.ph.kbd .toast{bottom:calc(var(--kb) + 80px)}.lm.ph .toast button{height:40px;border-radius:20px}.ph .box{width:min(340px,calc(100% - 40px))}.lm.ph .box .pb{height:50px;border-radius:25px}.ph .flo .r{height:100%}.lm.ph .flo>*{border-radius:18px!important}
/* the white clock of the Home Screen app needs a deeper blue behind it by day */
.ph.inst.light .sky::before{content:'';position:absolute;left:0;right:0;top:0;height:calc(var(--sat)*2.4);background:linear-gradient(rgba(62,104,164,.6),rgba(62,104,164,.44) 22%,rgba(62,104,164,.2) 48%,rgba(62,104,164,.06) 74%,rgba(62,104,164,0));z-index:1}
.logo{pointer-events:none;will-change:transform}.hm .orb{opacity:1;visibility:visible;transition:opacity .34s}.boot .orb{visibility:visible;transition:none!important}.boot .app,.boot .tpa,.boot .pga,.boot .tpd{pointer-events:none}
@media (hover:none){.lm .card .li:hover,.lm .pb:hover,.lm .ib:hover{background:revert-layer}}
@media (prefers-reduced-motion:reduce){.sheet,.toast,.tabs>i,.bgs{transition:none!important}.recl>i{animation:none}}
/* settings */
.caps button{position:relative}.svi{width:46px;height:46px;border-radius:14px;flex:none;display:grid;place-items:center;color:#fff;background:linear-gradient(160deg,color-mix(in srgb,var(--c) 72%,#fff),var(--c));box-shadow:inset 0 1px 0 rgba(255,255,255,.45)}.svi+.gr{display:flex;flex-direction:column;gap:2px;min-width:0;line-height:1.25}.svi+.gr>b{font-weight:500}.svi+.gr>span{font-size:.88em}
.stg{align-items:start}.st2{align-content:start;grid-template-rows:auto auto}.fds0 .fr:last-child{border-bottom:0}.fds0 .fr{width:100%;text-align:left;cursor:pointer}
.sheet .fds+.two{margin-top:14px}.two{display:flex;gap:10px}.two .go1.go1{flex:1;margin-top:0}.fr>.gr{white-space:nowrap}.lm:not(.ph) .two .go1{height:48px;border-radius:24px;font-size:16px;width:100%}
.svl{padding:6px 18px!important;min-height:0!important}.svl .r{width:100%;display:flex;align-items:center;gap:14px;min-height:76px;text-align:left}.svl .r+.r{border-top:1px solid var(--line)}.hs{margin-bottom:6px}
.tpa>.veil:not(.on),.tpa>.sheet:not(.on),.tpa>.fade{pointer-events:none}
/* nothing but the lists may scroll: a box being typed in must never push the whole page aside */
.lm,.bgs,.pga,.tpd{overflow:clip}.pga{overflow:visible}

.ph .ask .mic{margin-right:-2px}.ph .ask{padding-right:8px}.li>.ic{flex:none}.li>.mu{flex:none;max-width:45%;overflow:hidden;text-overflow:ellipsis}
.lm .rts button{text-align:center;justify-content:center}
.lm.ph .an .row.li{margin:0!important;width:100%!important;padding:6px 0!important;box-sizing:border-box}
/* ---- lighter: thin type, quiet highlights and softer buttons ---- */
.t1{--pri:rgba(240,243,250,.9);--prt:#171b26;--lens:rgba(255,255,255,.13);--sel:rgba(255,255,255,.09);--rim:rgba(255,255,255,.16)}.gl{--on:rgba(255,255,255,.1)}
.light{--ink:#1a2132;--pri:#2c3550;--prt:#fff;--lens:rgba(255,255,255,.58);--sel:rgba(255,255,255,.26);--rim:rgba(255,255,255,.62)}.gl.light{--on:rgba(255,255,255,.34);--mut:rgba(20,28,48,.72)}
.lm .tabs button.on{font-weight:500!important}.lm .tabs button{font-weight:450}
.tabs>i,.lm .seg button.on,.lm .ti .seg button.on{box-shadow:inset 0 0 0 1px var(--rim),0 1px 4px rgba(30,45,80,.05)!important}
.lm h1,.lm .ti h1{font-weight:500!important;letter-spacing:-.03em!important}
.lm .md{position:relative;isolation:isolate;outline:none}.md::before{content:'';position:absolute;inset:4px 2px;border-radius:14px;z-index:-1;transition:background .2s,box-shadow .2s}.md:hover::before{background:var(--in)}.lm .md.on::before{background:var(--sel);box-shadow:inset 0 0 0 1px var(--rim)}.lm .md.dropon::before{background:var(--on);box-shadow:inset 0 0 0 2px var(--acc)}.lm .md b{font-weight:450}.lm .md.td b,.light .md.td b{background:rgba(255,122,92,.24);color:#ffc3b3;font-weight:500}.light .md.td b{background:rgba(214,84,54,.15);color:#a33a1e}
.lm .li.on,.light .li.on,.light .task.on::before,.lm:not(.ph) .rw.on{box-shadow:inset 0 0 0 1px var(--rim)}
.lm .go1{height:50px;border-radius:25px;font-weight:500;box-shadow:0 4px 14px rgba(25,35,65,.1)}
.lm .days .on b,.lm .mon .on b{background:var(--lens)!important;color:var(--ink)!important;box-shadow:inset 0 0 0 1px var(--rim),0 1px 4px rgba(30,45,80,.06);font-weight:500}
.lm .rts .on,.lm .mgs .on,.lm .sets .on{background:var(--lens);color:var(--ink);box-shadow:inset 0 0 0 1px var(--rim)}
.lm:not(.ph) .ck.on,.lm .ck.on i,.dk{background:color-mix(in srgb,var(--ink) 13%,transparent)!important;color:var(--ink)!important;box-shadow:none!important}.lm.ph .ck.on{background:none!important}
/* settings: rows that fold, and switches */
.acs{padding:4px 24px!important;max-height:100%}.acn+.acn{border-top:1px solid var(--line)}.lm .acr{width:100%;display:flex;align-items:center;gap:14px;min-height:76px;text-align:left}.acr>.ic{color:var(--mut);transition:transform .4s cubic-bezier(.32,.72,.1,1)}.opn>.acr>.ic{transform:rotate(180deg)}.acb{display:grid;grid-template-rows:0fr;visibility:hidden;transition:grid-template-rows .4s cubic-bezier(.32,.72,.1,1),visibility 0s .4s}.opn>.acb{grid-template-rows:1fr;visibility:visible;transition:grid-template-rows .4s cubic-bezier(.32,.72,.1,1)}.acb>div{min-height:0;overflow:hidden}.acb .acp{padding:2px 0 22px}.acb .fds{margin:0 0 14px;padding:0 16px;background:var(--in)}.acb .exs{margin:0 0 14px;color:var(--mut);line-height:1.45}.acb .exs.late{color:var(--late)}.lm .acb .fld{width:100%;box-sizing:border-box;padding:0 16px;border-radius:16px;background:var(--in)}.lm .acb .go1{height:46px;border-radius:23px;font-size:16px;width:100%}.acb .fr{width:100%;text-align:left}
.tsw{width:46px;height:28px;border-radius:14px;background:color-mix(in srgb,var(--ink) 15%,transparent);position:relative;flex:none;transition:background .25s}.tsw::after{content:'';position:absolute;left:3px;top:3px;width:22px;height:22px;border-radius:11px;background:#fff;box-shadow:0 1px 4px rgba(20,30,60,.2);transition:transform .3s cubic-bezier(.32,.72,.1,1)}[aria-checked=true]>.tsw{background:color-mix(in srgb,var(--acc) 56%,transparent)}[aria-checked=true]>.tsw::after{transform:translateX(18px)}
.lm .stg .st2{gap:20px}
/* Home's words and ask box stay in one place, also while Home comes and goes */
.lm:not(.ph) .ask input{font-size:18px!important}
@media (prefers-reduced-motion:reduce){.acb,.opn>.acb,.acr>.ic,.tsw,.tsw::after{transition:none}}
/* what is chosen in a pill, the days and the month is lit by a layer of its own under the words, so it can slide there (see touches) */
.seg,.rts,.days,.mon{isolation:isolate}.lm.lm.gl :is(.caps,.seg,.rts)>.on,.lm.lm.gl :is(.days,.mon)>.on b{position:relative;background:none!important;box-shadow:none!important}
.lm :is(.caps,.seg,.rts)>.on::before,.lm :is(.days,.mon)>.on b::before{content:'';position:absolute;inset:0;z-index:-1;border-radius:inherit;background:var(--lens);box-shadow:inset 0 0 0 1px var(--rim),0 1px 4px rgba(30,45,80,.05)}.lm .rts>.on::before{box-shadow:inset 0 0 0 1px var(--rim)}
/* above the keyboard a sheet may reach up to the clock, so nothing in it gets squeezed */
.ph.kbd .sheet:not(.tall){max-height:calc(100% - var(--sb) - max(var(--sat) - 12px,10px))}.sheet>.go1{flex:none}
/* dropdowns */
.lm .ddr .nm{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ddr .nm .dot,.ddm .dot{display:inline-block;margin-right:9px}.ddr[aria-expanded=true]>.ic{transform:rotate(180deg)}
.ddv{position:absolute;inset:0;z-index:8}.lm .ddm{left:auto;z-index:9;min-width:200px;max-width:calc(100% - 20px);padding:6px;border-radius:22px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none}.lm .ddm.day{width:320px;padding:12px}
.lm .menu .mi{border-radius:16px;padding:0 14px;min-height:42px}.ddm .mi .gr{overflow:hidden;text-overflow:ellipsis}
.lm .sgr .seg{flex:none;display:flex;padding:3px}.lm .sgr .seg button{flex:none;height:36px;line-height:36px;padding:0 14px;font-size:15px;font-weight:400}
/* buttons give a little when pressed */
.lm ${PRESS}{transition:scale .38s cubic-bezier(.3,1.5,.5,1),background .2s,color .2s,opacity .2s}.lm ${PRESS}:active{scale:.94;transition-duration:.09s,.2s,.2s,.2s}
/* the sheet itself follows the finger, so the browser must not take that move for scrolling; the lists inside still scroll */
.lm.ph .sheet{touch-action:none}.sheet :is(.sc,.pb0){touch-action:pan-y}
.gone1{position:absolute!important;margin:0!important;pointer-events:none;z-index:1}
@media (prefers-reduced-motion:reduce){.lm ${PRESS}{transition:none}.lm ${PRESS}:active{scale:none}}
/* years of workouts: only the rows you can see are drawn */
.lng>.li{content-visibility:auto;contain-intrinsic-size:auto 46px}`;

/* ---------- the phone's own look, over the glass: lighter text, no boxes and no pills. Glass is only on the bar at the bottom, which holds the tabs, the + and on Home the box to ask. § stands for the phone, strong enough to win over the rules above ---------- */
/* the calmer look over it, first what the phone and the computer share: indigo, a softer sky, and the logo, faint in its corner. § stands for the kind of device */
const BOTH = String.raw`§{font-variant-numeric:normal}§ *{letter-spacing:normal!important}§ :is(.mon,.days,.mg,.mm,.ws,.clk,.lch){font-variant-numeric:tabular-nums}
§.light{--acc:#5b69b4;--acc-t:#46539f}§:not(.light){--acc:#a6b2f0;--acc-t:#a6b2f0}§ .sky::after{content:'';position:absolute;inset:0;background:rgba(247,249,253,.42);opacity:1!important}§:not(.light) .sky::after{background:rgba(14,17,28,.35)}
§ .ck i{box-shadow:inset 0 0 0 1.25px var(--mut)}§ .ic{stroke-width:1.45}§ .lg{position:absolute;inset:0;margin:auto;width:23px;height:32px;background:center/contain no-repeat;opacity:.7;transition:opacity .25s}§ .obt:hover .lg{opacity:1}§.boot .lg{opacity:0}
/* anything opened: a find, a to-do, an event, an idea. What you can press is a word, not a pill */
§ .pan :is(.pb,.ib,.fc,.fds,.chip,.qk button){background:none!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}§ .pan>header .pb{padding:0;font-size:15.5px;color:var(--acc-t)}§ .pan .ib{width:40px}§ .pan>header .ib:last-child{margin-right:-10px}§ .pan .nt{font-size:16px}
§ .pan .fc{padding:0;margin:8px 0 0;border-radius:0}§ .fc h3,§ .fsm h3{font-size:13.5px;font-weight:500;color:var(--mut)}§ .fc h3::before{display:none}§ .fc .vd{font-size:13.5px}§ .fs{font-size:17px}§ .fc.jb{display:block}§ .fc.jb h3{font-size:16px;color:var(--ink)}§ .fc.jb .pb{padding:0;margin-top:4px;font-size:16px;color:var(--acc-t)}
§ .pan>footer{gap:0;padding-top:6px;border-top:1px solid var(--line)}§ .pan>footer .pb{font-size:15.5px;border-radius:0!important;color:var(--ink)}§ .pan>footer .pb.pri{color:var(--acc-t);font-weight:500}§ .pan>footer :is(.pb,.fpk)+.pb{box-shadow:-1px 0 var(--line)!important;clip-path:inset(12px 0 12px -1px)}
§ .pan .lks{display:block}§ .pan .chip.lk{display:flex;width:100%;max-width:none;box-sizing:border-box;height:46px;padding:0;margin:0;border-radius:0;border-bottom:1px solid var(--line);font-size:15.5px}
§ .pan .fds{padding:0;border-radius:0}§ .qk button{padding:0;margin-right:20px;font-size:15.5px;color:var(--mut)}§ .qk button.on{color:var(--acc-t)}
`;
const PCSS = String.raw`§{font-size:16px;line-height:1.35}
§.light{--haze:rgba(228,235,249,.88);--sheet:rgba(238,242,251,.95)}§:not(.light){--haze:rgba(13,16,27,.9);--sheet:rgba(28,32,48,.95)}
§.hm .lg{opacity:0;transition:none}§ .fade{height:132px;background:linear-gradient(transparent,var(--haze) 58%)}
/* nothing behind these: words and thin lines are enough */
§ :is(.card,.seg,.seg button.on,.rts .on,.mhd .ib,.rb,.cog,.tabs>i,.wi.op,.gx,.plus,.ask,.pg .find,.fld,.pick){background:none!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}§ :is(.seg,.rts)>.on::before,§ :is(.days,.mon)>.on b::before{display:none!important}
/* titles and rows */
§ h1{font-size:28px;font-weight:400!important;line-height:34px}§ .hd1{min-height:56px;margin-bottom:10px}§ .hd1 p{font-size:14px}§ .pln0{font-size:14px;min-height:24px;margin:0}§ .grt{font-size:21px;font-weight:400;line-height:28px}§ .nxt{font-size:14px;gap:3px}§ .nxt b{font-size:18px;font-weight:400}§ .say{font-size:19px;font-weight:400}§ .hm1>*{font-size:13.5px;font-weight:400}§ .hm1 button{border-radius:9px}§ .tdb{color:var(--acc);padding:0 6px}
§ h2{font-size:16px!important;font-weight:500;margin-bottom:4px}§ .dhd h2{font-size:18px!important}§ .sheet .mhd h2,§ .ttl,§ .pt1{font-size:20px!important}§ .card{padding:0 4px!important;margin-bottom:26px}§ .gc{padding:0!important}§ .card>header{min-height:0;margin-bottom:6px}§ .card h2{font-size:13.5px!important;color:var(--mut)}
§ :is(.r,.rw){min-height:50px;padding:6px 0}§ .r+.r::before{opacity:.6}§ .r:has(.ck)+.r::before{left:36px}§ .rw{gap:12px}§ .rw .cb{width:2px;height:28px;border-radius:1px}§ :is(.r .x span,.sub){font-size:13.5px;line-height:18px}§ :is(.r .e,.rw .at){font-size:13.5px}§ .ck i{width:21px;height:21px}§ .nil{font-size:15px}§ .lnk{font-size:14px}§ .cog{width:42px;height:42px}§ .svl .r{min-height:62px}§ .svi{width:36px;height:36px;border-radius:11px}
/* the week and the month: the day you pick is a soft square */
§ .days{margin-bottom:12px}§ .days button{height:56px;gap:3px;font-size:11.5px;font-weight:400}§ .days b{width:36px;height:36px;font-size:16.5px}§ .mon button{font-size:16px;height:46px}§ .mon button b{width:34px;height:34px}§ .mon>span{font-size:11.5px;font-weight:400}§ .mon u i{width:4px!important;height:4px!important}§ :is(.days,.mon) .on b{font-weight:500;background:color-mix(in srgb,var(--ink) 7%,transparent)!important;box-shadow:none!important;border-radius:12px}§.light .mon .td b,§.light .mm .td{color:var(--acc)}§ .mm .on{background:color-mix(in srgb,var(--ink) 7%,transparent)}
/* choices in a line: the chosen one is only darker */
§ .seg{padding:0;gap:22px;justify-content:flex-start}§ .sheet .seg{margin:0 2px}§ .g2>.seg{margin-bottom:0}§ .fp0{margin:2px 4px 4px}§ .rts{gap:20px;margin:0 -4px;padding:0 4px}§ :is(.seg,.rts) button{flex:none!important;height:44px;line-height:44px;font-size:15.5px;font-weight:400!important;color:var(--mut)}§ .rts button{padding:0!important}§ :is(.seg,.rts) .on{color:var(--ink)}§ .rts .nr0{width:32px}
/* boxes to type in: a line under them */
§ :is(.fld,.pick,.pg .find){border-radius:0!important;border-bottom:1px solid var(--line);margin:0;height:50px;padding:0 2px!important}§ .fld{font-size:17px}§ .pg .find{height:44px;padding:0 4px!important;margin-bottom:6px}§ .pcs{gap:0 16px}§ .pick{font-size:15.5px}§ .pick:focus-within{outline:none;border-color:var(--ink)}§ .pick:has(.ib:not(.off)) .nm{padding-right:34px}§ .pick .ib{top:3px;right:-12px}§ .pks button{font-size:14.5px;height:42px}§ .sug button{background:none!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;padding:0 10px;font-size:15.5px;color:var(--mut)}§ .sheet{border-radius:32px}
/* gym */
§ .gx{font-size:14px;line-height:1.4}§ .bdw{padding:12px 0 6px}§ .go1{height:46px!important;font-size:16px!important;font-weight:500;box-shadow:none;border-radius:16px;background:color-mix(in srgb,var(--acc) 15%,transparent)!important;color:var(--acc-t)!important}§ .exs{font-size:14.5px}§ .chw text{font-size:11.5px}§ :is(.lh>b,.lsel b){font-size:16px;font-weight:500}§ .lh .mu{font-size:13.5px}
§ .wi.op{margin:0;padding:0 0 8px}§ .wih,§ .wih b{font-size:16px;font-weight:400}§ .wi.op .wih b{font-weight:500}§ .ws{font-size:15px;height:50px}§ .wsh{height:28px;font-size:13px}§ .clk{font-size:15px}§ :is(.wih .mu,.ws .mu){font-size:14px}§ :is(.ws,.gg) input{font-size:16.5px!important;font-weight:400;background:color-mix(in srgb,var(--ink) 4%,transparent)!important;border-radius:10px;height:42px}
§ .sheet .gg{grid-template-columns:1fr 36px 50px 52px;gap:5px;min-height:52px}§ .gn{font-size:15.5px;min-width:0}§ .gn.lg{font-size:13.75px}§ .gn:not([aria-expanded="true"]){display:block;line-height:44px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* the bar */
§ .tabs{left:12px;width:366px;height:62px;border-radius:24px;padding:7px 78px 7px 6px;z-index:3;box-shadow:inset 0 0 0 1px rgba(255,255,255,.55),0 6px 22px rgba(40,55,95,.09)!important;transition:height .4s cubic-bezier(.32,.72,.1,1),padding .4s cubic-bezier(.32,.72,.1,1)}§:not(.light) .tabs{box-shadow:inset 0 0 0 1px rgba(255,255,255,.1),0 6px 22px rgba(0,0,0,.2)!important}§ .tabs button{flex:1;width:auto;height:48px;font-size:10.5px;font-weight:400;gap:1px;opacity:.5}§ .tabs button.on{font-weight:500!important;opacity:1}
§ .plus{width:56px;height:62px;right:18px}§ .plus::before{content:'';position:absolute;left:-6px;top:18px;height:26px;width:1px;background:var(--line)}
§.hm .tabs{height:118px;padding-top:63px}§ .ask{left:12px;width:366px;height:54px;margin-bottom:-14px;padding:0 12px 0 22px;font-size:16px}§ .ask input{font-size:16px!important}§ .ask .mic{width:40px;height:40px}§ .ask::after{content:'';position:absolute;left:20px;right:20px;bottom:-1px;height:1px;background:var(--line)}§.kbd.ph .ask{background:var(--sheet)!important;border-radius:20px;margin-bottom:0}§.kbd .ask::after{display:none}
`;
/* the computer: the menu at the left on the sky, the page on one quiet sheet beside it */
const DCSS = String.raw`§.light{--page:rgba(236,241,250,.6);--edge:rgba(60,80,130,.05)}§:not(.light){--page:rgba(19,22,34,.62);--edge:rgba(255,255,255,.05)}
§ .app{padding:12px var(--px) 12px calc(192px + var(--px))}§ .top{position:absolute;left:0;top:92px;bottom:0;width:204px;box-sizing:border-box;display:flex;flex-direction:column;padding:0 14px 26px;z-index:5}§ .obt{left:14px;top:26px;width:110px;height:52px;border-radius:14px}§ .lg{margin:auto 14.5px}§ .wm{position:absolute;left:48px;top:14.5px;width:52px;height:22px;fill:var(--ink);opacity:.72;transition:opacity .25s}§ .obt:hover .wm{opacity:1}§.boot .wm{opacity:0}
§ .caps{isolation:isolate;display:flex;flex-direction:column;gap:2px}§ .caps button{height:38px;display:flex;align-items:center;gap:6px;padding:0 14px;border-radius:11px;font-size:15.5px;color:var(--mut);transition:background .2s,color .2s}§ .caps button:hover{color:var(--ink)}§ .caps .on{color:var(--ink);font-weight:500}§ .caps .on::before{background:color-mix(in srgb,var(--ink) 7%,transparent);box-shadow:none}§ .up{margin-left:-6px}§ .when{margin-top:auto;padding:0 14px;font-size:13.5px;color:var(--mut)}
§ .stage:not(.hg){background:var(--page);border-radius:18px;padding:18px 28px 24px;box-shadow:0 0 0 1px var(--edge),0 8px 30px rgba(50,70,120,.05);overflow:clip}§ .ghost.stage:not(.hg){position:absolute;left:calc(192px + var(--px));right:var(--px);top:12px;bottom:12px;box-sizing:border-box}
§ .toast{left:calc(50% + 102px)}§ .stage:not(.hg) .pan{top:16px;right:16px;bottom:16px;z-index:5}§ .pan,§ .sheet{border-radius:20px}§ .sheet{top:28px;bottom:28px;right:calc(var(--px) + 16px)}§ .wi.op{background:none!important;box-shadow:none!important;border-radius:0;margin:0;padding:0 0 8px}
/* nothing behind these: words and thin lines are enough */
§ :is(.app .card,.seg,.seg button.on,.ti .find,.ti .pb,.ti .ib,.add,.app .card .ib,.app .card .pb,.fc,.flt button,.fk button.on,.chip,.app .card .find){background:none!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}§ .seg>.on::before{display:none!important}
§ h1{font-size:32px;font-weight:400!important}§ .grt,§ .nxt{font-weight:400}§ .ask{border-radius:22px}§ .ti{margin-bottom:16px}§ .ti h1{flex:none}
§ .seg{padding:0;gap:6px;margin-left:10px}§ .seg button{color:var(--mut);font-weight:400!important}§ .seg .on{color:var(--ink)}
§ :is(.ti .find,.add,.card .find){border-radius:0!important;border-bottom:1px solid var(--line);padding:0 2px!important}§ .ti .find{width:190px}§ .ti .find.ad{width:160px}§ .ti .pb{padding:0 10px;color:var(--acc-t);font-weight:400}§ .ti .ib{width:32px}
/* the parts of a page, side by side with a thin line between */
§ .app .card{border-radius:0;padding:0!important}§ .card h2{font-size:14px;font-weight:500;color:var(--mut)}§ :is(.fd1 h2,.pd .ph1 *){color:var(--ink)}§ :is(.fd1 .ph1 h2,.pd .ph1 h2,.pd .ph1 .ed,.pd .ph1 .ed *){font-size:26px!important;font-weight:500}§ .pd .ph1 :is(.chs,.menu,.pp) *{color:inherit}
§ main .g{gap:30px!important}§ main .g[style*="columns"]>*+*,§ .pdg>*+*{border-left:1px solid var(--line);padding-left:30px!important}§ main .g[style*="rows"]>*+*{border-top:1px solid var(--line);padding-top:22px!important}§ .st2{border-top:0}§ .st2>*+*{border-top:1px solid var(--line);padding-top:22px!important}§ main>.g:has(>.mcard){grid-template-columns:1fr 330px!important}
§ .li.on{border-radius:12px;border:0!important;background:color-mix(in srgb,var(--ink) 6%,transparent)!important;box-shadow:none!important}§ .li.on *{position:relative}§ .md.on{outline:0!important;border-color:transparent!important;border-radius:14px;background:color-mix(in srgb,var(--ink) 6%,transparent)!important;box-shadow:none!important}§ .md.td b{background:none!important;color:var(--acc-t)!important}§ .rw .cb{width:2px}§ .row.li svg circle:first-child{stroke:color-mix(in srgb,var(--ink) 14%,transparent)!important}
§ .fc{padding:0;margin-top:14px}§ .fc h3::before{display:none}§ :is(.fc,.fsm) h3{font-size:14px;font-weight:500;color:var(--mut)}§ .fd1>footer{border-top:1px solid var(--line)}§ .app .card .pb{padding:0 22px 0 0;font-weight:400}§ .app .card .pb.pri{color:var(--acc-t)!important}§ .chip.lk{padding-left:0}
§ .go1{border-radius:14px;background:color-mix(in srgb,var(--acc) 15%,transparent)!important;color:var(--acc-t)!important;box-shadow:none!important;font-weight:500}§ .pln .go1+*,§ .card.pln footer{margin-top:0}§ .pln :is(footer,.acts){padding-top:10px}
`;
const LOOK = (BOTH + (PH ? PCSS : DCSS)).replace(/§/g, PH ? '.lm.ph.gl.gl.gl' : '.lm:not(.ph).gl.gl.gl');

/* ---------- the app: its parts, state, and size ---------- */
const host = document.createElement('div'); host.id = 'glass'; document.body.appendChild(host);
const shade = host.attachShadow({ mode: 'open' }), root = document.createElement('div'); /* a finger leaves no hover behind: on a touch screen the same look shows only while it presses */
shade.innerHTML = '<style>' + (matchMedia('(hover: none)').matches ? CSS.replace(/:hover/g, ':active') : CSS) + LOOK + '</style><div class="safe"></div>'; shade.appendChild(root);
const LS = Object.assign({ off: (A.store.get('ws-desk-cfg', {}) || {}).off || {}, rest: 90 }, A.store.get('ws-glass-cfg', {})), saveLS = () => A.store.set('ws-glass-cfg', LS);
const HASH = { home: 'home', today: 'cal', calendar: 'cal', projects: 'li', todos: 'li', ideas: 'li', finds: 'fi', gym: 'gy', settings: 'set' }, h0 = location.hash.slice(1), v0 = HASH[h0] || 'home';
/* v page, op the to-do, idea or event that is open, sh the sheet that is open, ask what a delete is about, ans Home's answer. The rest belongs to one page or sheet */
const S = { v: PH && v0 === 'li' ? 'home' : v0, tab: h0 === 'todos' ? 'to' : h0 === 'ideas' ? 'id' : 'pj', q: '', day: 0, cd: 0, mon: CM(), off: LS.off, pj: '', path: [], fs: 'new', fk: '', fi: '', op: '', ex: '', pop: '', pm: CM(), fresh: 0, acc: '', ask: '', rg: 'all', ans: null, tq: '',
  sh: '', qf: '', dn: 0, dir: 0, hear: 0, said: '', rt: '', mg: [], gt: 'p', gm: CM(), lf: '', gx: -1, wop: 0, nx: { n: '', m: '', k: 'w' }, kind: 'to', ad: 0, adx: 0, ts: null, te: null, prj: '', nw: '', rp: '', un: null };
const el = (t, c, h = '') => { const e = document.createElement(t); e.className = c; e.innerHTML = h; return e; }, act$ = () => shade.activeElement, typing = () => { const a = act$(); return !!a && a.matches('input,textarea'); };
const LV = PH ? '.pg:not(.ghost)' : '.stage:not(.ghost)', bgs = el('div', 'bgs'), sky = el('div', 'bg sky', '<div class="p0"></div><div class="p1"></div><div class="p2"></div><div class="p3"></div>'), app = el('div', PH ? 'pga' : 'app'), orb = el('canvas', 'orb'), top = el('div', PH ? 'tpa' : 'tpd'), tp = el('div', 'tip'), toast = el('div', 'toast'), dlg = el('div', 'dlg'), sheet = el('section', PH ? 'sheet' : 'sheet ph');
root.className = 'lm t1 gl' + (PH ? ' ph' : '') + (A.installed() ? ' inst' : ''); orb.setAttribute('aria-hidden', 'true'); toast.setAttribute('role', 'status'); sheet.setAttribute('role', 'dialog'); bgs.append(sky); for (const e of sky.children) { e.style.transition = 'none'; setTimeout(() => { e.style.transition = ''; }, 400); }
/* the app's name beside the logo, drawn as a shape so no font has to load (Quicksand's letters) */
const IYAM = 'M3.2 19.3Q3.2 19.6 2.9 19.8Q2.7 20 2.5 20Q2.2 20 2 19.8Q1.8 19.6 1.8 19.3V8.7Q1.8 8.5 2 8.2Q2.2 8 2.5 8Q2.8 8 3 8.2Q3.2 8.5 3.2 8.7ZM2.5 6.5Q2 6.5 1.7 6.3Q1.5 6.1 1.5 5.6V5.4Q1.5 5 1.8 4.8Q2 4.6 2.5 4.6Q2.9 4.6 3.2 4.8Q3.4 5 3.4 5.4V5.6Q3.4 6.1 3.2 6.3Q2.9 6.5 2.5 6.5ZM16.7 3.8Q17 3.8 17.2 4Q17.4 4.2 17.4 4.5Q17.4 4.6 17.3 4.7Q17.3 4.8 17.2 4.9L11.8 12.4L12.1 11.5V19.3Q12.1 19.6 11.9 19.8Q11.7 20 11.4 20Q11.1 20 10.9 19.8Q10.7 19.6 10.7 19.3V11.6L10.8 12.2L5.5 5Q5.5 4.9 5.4 4.7Q5.4 4.6 5.4 4.5Q5.4 4.2 5.6 4Q5.8 3.8 6.1 3.8Q6.4 3.8 6.7 4.1L11.6 10.9L11.3 10.8L16.1 4.1Q16.3 3.8 16.7 3.8ZM28.5 8.2Q28.8 8.2 29 8.5Q29.2 8.7 29.2 9V19.3Q29.2 19.6 29 19.8Q28.8 20 28.5 20Q28.2 20 28 19.8Q27.8 19.6 27.8 19.3V16.6L28.2 16.4Q28.2 17 27.8 17.7Q27.5 18.4 26.9 18.9Q26.2 19.5 25.4 19.9Q24.6 20.2 23.6 20.2Q22 20.2 20.8 19.4Q19.6 18.6 18.9 17.2Q18.2 15.8 18.2 14.1Q18.2 12.3 18.9 10.9Q19.6 9.5 20.8 8.8Q22 8 23.6 8Q24.6 8 25.4 8.3Q26.3 8.7 26.9 9.3Q27.6 9.9 27.9 10.6Q28.3 11.4 28.3 12.2L27.8 11.9V9Q27.8 8.7 28 8.5Q28.2 8.2 28.5 8.2ZM23.7 18.9Q24.9 18.9 25.9 18.3Q26.8 17.7 27.4 16.6Q27.9 15.4 27.9 14.1Q27.9 12.7 27.4 11.6Q26.8 10.5 25.9 9.9Q24.9 9.3 23.7 9.3Q22.5 9.3 21.6 9.9Q20.6 10.5 20.1 11.6Q19.5 12.7 19.5 14.1Q19.5 15.4 20.1 16.6Q20.6 17.7 21.6 18.3Q22.5 18.9 23.7 18.9ZM38.1 8.2Q39.5 8.2 40.5 8.9Q41.5 9.7 41.9 11.1L41.6 11.2L41.7 10.8Q42 10.1 42.7 9.5Q43.4 8.9 44.3 8.5Q45.2 8.2 46.1 8.2Q47.6 8.2 48.5 8.8Q49.4 9.4 49.8 10.4Q50.2 11.5 50.2 12.8V19.3Q50.2 19.6 50 19.8Q49.8 20 49.5 20Q49.2 20 49 19.8Q48.8 19.6 48.8 19.3V12.9Q48.8 11.9 48.5 11.1Q48.2 10.4 47.5 9.9Q46.9 9.4 45.8 9.4Q44.9 9.4 44 9.9Q43.1 10.4 42.6 11.1Q42.1 11.9 42.1 12.9V19.3Q42.1 19.6 41.9 19.8Q41.7 20 41.4 20Q41.1 20 40.9 19.8Q40.7 19.6 40.7 19.3V12.8Q40.7 11.9 40.4 11.1Q40.1 10.3 39.5 9.9Q38.9 9.4 37.8 9.4Q36.9 9.4 36.1 9.9Q35.2 10.3 34.7 11.1Q34.2 11.9 34.2 12.8V19.3Q34.2 19.6 34 19.8Q33.8 20 33.5 20Q33.2 20 33 19.8Q32.8 19.6 32.8 19.3V9Q32.8 8.7 33 8.5Q33.2 8.3 33.5 8.3Q33.8 8.3 34 8.5Q34.2 8.7 34.2 9V11.1L33.6 12Q33.6 11.3 34 10.6Q34.4 9.9 35 9.4Q35.6 8.8 36.4 8.5Q37.2 8.2 38.1 8.2Z';
if (PH) top.innerHTML = `<button type="button" class="obt" data-a="orb" aria-label="Talk"><i class="lg"></i></button><div class="fade"></div>${btn('go', 'set', ic('set', 21), 'cog glass', 'Settings')}<div class="sug pks">${[['my to-dos?', 'To-dos'], ['my ideas?', 'Ideas'], ['my projects?', 'Projects'], ['what is next', 'What\u2019s next']].map(([q, t]) => btn('say1', q, t)).join('')}</div><div class="ask"><input data-i="ask" placeholder="Ask or add anything" aria-label="Ask or add anything" autocomplete="off" enterkeyhint="go">${btn('mic', '', ic('mic', 24), 'mic', 'Talk')}</div><nav class="tabs glass"><i></i>${TABS.slice(1).map(([k, n, i]) => btn('go', k, ic(i, 25) + `<span>${n}</span>`)).join('')}</nav>${btn('sh', 'add', ic('plus', 27), 'plus glass', 'Add something')}<div class="veil" data-a="sh" data-x=""></div>`;
else top.innerHTML = `<button type="button" class="obt" data-a="go" data-x="home" aria-label="iYam, Home"><i class="lg"></i><svg class="wm" viewBox="0 0 52 22" aria-hidden="true"><path d="${IYAM}"/></svg></button>`;
top.append(sheet); root.append(bgs, app, orb, top, tp, toast, dlg);
const still = matchMedia('(prefers-reduced-motion: reduce)'), IX = k => k === 'set' && PH ? 4 : TABS.findIndex(t => t[0] === k), Q = s => root.querySelector(s); let last = null, TALL = 0, k = 0, W = 1440, H = 900, Z = 1, X0 = 0, TT = 24, BB = 0, KB = 0, SAT = 0;

/* a computer page is drawn at least 1440 wide and 820 tall and scaled to the window; a larger window gets more room first, then larger text.
   A phone page is one column, 390 wide */
/* On an iPhone's Home Screen the app has the whole screen, but iOS can say otherwise while it opens: a page as much too short as the
   status bar is tall, and no room kept for the clock. So there the screen itself decides, and iOS's own numbers win once they arrive */
const IOS = PH && navigator.standalone === true;
function edges() {
  const c = getComputedStyle(shade.querySelector('.safe')), w = innerWidth; let t = parseFloat(c.paddingTop) || 0, b = parseFloat(c.paddingBottom) || 0, full = 0;
  if (IOS && w <= Math.min(screen.width, screen.height) + 1) { full = Math.max(screen.width, screen.height); const gap = full - innerHeight; if (full >= 812) { t = t || (gap > 19 && gap < 80 ? gap : 54); b = b || 34; } else t = t || 20; }
  return { w, t, b, full };
}
function measure() {
  const { w, t, b, full } = edges(), px = full ? full + 'px' : ''; if (host.style.height !== px) { host.style.height = px; for (const e of [document.documentElement, document.body]) e.style.height = px; } const h = host.clientHeight || innerHeight;
  if (PH) { Z = Math.min(w / 390, 1.3, Math.max(.6, h / 600)); SAT = t / Z; TT = SAT ? Math.round(SAT + 9) : 24; BB = Math.max(0, Math.round(b / Z) - 26); }
  else Z = clamp(Math.min(w / 1440, h / 820), .3, Math.max(1, Math.min(1.35, w / 1800, h / 1020)));
  W = Math.round(w / Z); H = Math.round(h / Z); TALL = H - 900; X0 = PH ? Math.round((W - 390) / 2) : Math.max(12, (W - SIDE - 1840) / 2);
  const s = root.style; s.width = W + 'px'; s.height = H + 'px'; s.transform = Z === 1 ? '' : `scale(${Z})`; s.setProperty('--px', X0 + 'px'); s.setProperty('--x', X0 + 'px'); s.setProperty('--t', TT + 'px'); s.setProperty('--b', BB + 'px'); s.setProperty('--sat', SAT + 'px'); for (const q in FIT) delete FIT[q]; geo(); if (dd) ddPlace(); keepOpen();
}
/* the computer's menu at the left is this wide. Home is centered in what is left beside it */
const SIDE = 204;
/* where Home's blob sits and how big it is: it fills what the words, the ask bar and the keyboard leave free */
let G0 = { x: 420, y: 84, w: 600 };
/* where the opening's logo stands, kept so that index.html can show it there next time before anything has loaded */
let openT = 0; const keepOpen = () => { clearTimeout(openT); openT = setTimeout(() => { if (KB || S.ans || BOOT || document.hidden) return keepOpen(); const o = { w: innerWidth, h: PH ? screen.height : innerHeight, x: (G0.x + G0.w / 2) * Z, y: (G0.y + G0.w / 2) * Z, d: G0.w * 1.4 * Z, H: host.clientHeight, s: SAT * Z, on: LS.boot !== 0 }; if (JSON.stringify(o) !== JSON.stringify(A.store.get('ws-open', null))) A.store.set('ws-open', o); }, 1500); };
/* the places left and right of the blob: a panel on Home stands there, and so do an event's details */
let P0 = { w: 400, h: 540, x: 40, y: 0 };
const sides = () => { const area = H - 84 - 124, r = G0.w * .46, mid = (W - SIDE) / 2, w = Math.round(clamp(mid - 28 - r - 34, 260, 430)), h = Math.min(area, 660); P0 = { w, h, x: Math.max(28, mid - r - 130 - w), y: clamp(G0.y + G0.w / 2 - 84 - h / 2, 0, area - h) }; for (const [q, v] of [['--side-w', P0.w], ['--side-h', P0.h], ['--side-x', P0.x], ['--side-y', P0.y + 84]]) root.style.setProperty(q, Math.round(v) + 'px'); };
function geo() {
  if (!PH) { const w = Math.min(560, H - 340); G0 = { x: (W + SIDE - w) / 2, y: 128 + Math.max(0, (H - 340 - w) / 2), w }; /* the greeting and what is next sit as far above the blob as below it */ const mid = G0.y + w / 2, off = w / 2 + 12; root.style.setProperty('--gt', Math.round(mid - off - 22) + 'px'); root.style.setProperty('--nx', Math.round(mid + off - 22) + 'px'); root.style.setProperty('--cw', Math.round(w * .92) + 'px'); sides(); return; }
  const a = S.ans && S.v === 'home', top0 = TT + (a || KB ? 64 : 106), bot = KB ? KB + 126 : BB + 160, av = H - bot - top0, w = a ? clamp(av * .3, 70, 170) : clamp(av - (KB ? 20 : 160), 110, 320), y = top0 + (a ? -8 : KB ? Math.max(0, (av - w) / 2) : Math.max(0, (av - w - 130) * .6));
  G0 = { x: X0 + (390 - w) / 2, y, w }; const s = root.style; s.setProperty('--gt', Math.round(y - 36) + 'px'); s.setProperty('--nt', Math.round(y + w + 10) + 'px'); s.setProperty('--kb', KB + 'px'); s.setProperty('--sb', (KB ? KB + 2 : BB + 8) + 'px'); s.setProperty('--ab', (KB ? KB + 10 : BB + 102) + 'px');
  const o = Q('.obt'); o.style.transform = S.v === 'home' ? `translate(${Math.round(195 - w * .375)}px,${Math.round(y + w * .125)}px)` : ''; o.style.width = o.style.height = S.v === 'home' ? Math.round(w * .75) + 'px' : ''; root.classList.toggle('kbd', KB > 0);
}
/* the phone's keyboard covers the page instead of resizing it, and may push it up: put the page back and lift what you are typing in */
const vv = window.visualViewport; let kt = 0, vh0 = 0, vw0 = 0;
/* older browsers scroll them anyway, so they are put back at once */
for (const e of [document.scrollingElement, host, root]) (e === document.scrollingElement ? document : e).addEventListener('scroll', () => { if (e.scrollTop || e.scrollLeft) e.scrollTop = e.scrollLeft = 0; });
/* The phone tells the page about its keyboard only once that has nearly arrived. So its height is remembered per kind of keyboard, and the page
   leaves together with it (`soonKb`); what the phone says afterwards wins. The layout changes once, and from there things only glide (`lift`) */
const KEYS = 'input:not([type=time]):not([type=file]),textarea', kbKind = e => (e.inputMode || e.type) + innerWidth, GLIDE = 'cubic-bezier(.38,.7,.125,1)'; let guess = 0, calm = 0, off0 = 0;
const lift = n => {
  if (n === KB) return; const L = [sheet.classList.contains('on') && sheet, ...['.ask', '.sug', '.toast'].map(q => Q(q))].filter(Boolean), y = L.map(e => e.getBoundingClientRect().top); KB = n; calm = performance.now() + 400; geo(); if (!n && scrollY) scrollTo(0, 0);
  if (!still.matches) { L.forEach(e => { if (e.gl) e.gl.cancel(); }); const y1 = L.map(e => e.getBoundingClientRect().top); L.forEach((e, i) => { const d = (y[i] - y1[i]) / Z; if (Math.abs(d) > 1) e.gl = e.animate([{ translate: `0 ${d}px` }, { translate: '0 0' }], { duration: 380, easing: GLIDE }); }); }
  if (dd) ddPlace(); clearTimeout(kt); kt = setTimeout(() => { const a = act$(); if (KB && a && sheet.contains(a)) a.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' }); }, sheet.classList.contains('tall') ? 0 : 390);
};
const kbd = () => {
  if (!PH || !vv) return; vh0 = vv.width === vw0 ? Math.max(vh0, vv.height) : vv.height; vw0 = vv.width; const h = vh0 - vv.height, there = h > 120 && vv.scale < 1.05, up = typing() && there, n = up ? Math.round(h / Z) : 0; const o = there && vv.offsetTop > 1 ? vv.offsetTop : 0;
  /* if iOS pushes the page up after all, it says so at once but moves there slowly: go back at the same pace */
  if (o !== off0) { host.style.transition = Math.abs(o - off0) > 40 && !still.matches ? 'transform .38s ' + GLIDE : ''; host.style.transform = o ? `translateY(${o}px)` : ''; off0 = o; }
 
  if (up) { const a = act$(), q = kbKind(a); if (a.matches(KEYS) && (LS.kb || {})[q] !== n) { LS.kb = { ...LS.kb, [q]: n }; saveLS(); } } else if (typing() && performance.now() < guess) return;
  lift(n);
};
/* a full-height sheet only gets shorter, behind the keyboard, so that one waits */
const soonKb = a => { const n = PH && vv && a.matches(KEYS) && (LS.kb || {})[kbKind(a)]; if (!n || sheet.classList.contains('on') && sheet.classList.contains('tall')) return; guess = performance.now() + 900; lift(n); /* no keyboard came, one of its own is connected: don't expect it next time */ setTimeout(() => { if (typing() && act$() === a && vh0 - vv.height < 120) { delete LS.kb[kbKind(a)]; saveLS(); } kbd(); }, 920); };
if (vv) { vh0 = vv.height; vw0 = vv.width; vv.addEventListener('resize', kbd); vv.addEventListener('scroll', kbd); }

/* the clock drives the sky, the time at the top and what counts as now */
const when = () => `${WD[T0.getDay()].slice(0, 3)} ${T0.getDate()} ${MN[T0.getMonth()].slice(0, 3)}, ${LS.h24 ? T12(NOW) : (Math.floor(NOW / 60) % 12 || 12) + ':' + String(NOW % 60).padStart(2, '0') + (NOW < 720 ? ' AM' : ' PM')}`, meta = document.querySelector('meta[name="theme-color"]');
const clock = () => {
  const d = new Date(), t = A.today(); if (t !== TD) { settleAll(); TD = t; T0 = A.parseDay(t); D = null; EV = new Map(); GK = ''; S.day = 0; S.mon = S.pm = S.gm = CM(); if (S.op[0] === 'e') S.op = ''; }
  NOW = d.getHours() * 60 + d.getMinutes(); const [c, foot] = paintSky(sky, { day: 720, night: 0 }[LS.sky] ?? NOW, window.SKY.times(d)); const e = document.documentElement.style, tint = IOS && root.classList.contains('light') ? 'rgb(104,142,198)' : c; e.background = `linear-gradient(${foot},${foot}) ${tint}`; if (meta && meta.content !== c) meta.content = c; const w = app.querySelector('.when'); if (w) w.textContent = when();
};

/* which way to slide, and whether the title goes along: pages follow the order of the top row, an opened thing comes from the right and leaves the same way */
const way = () => { const wo = S.path.length && S.path[S.path.length - 1][0] === 'wo' ? data().wo.findIndex(w => w.id === S.path[S.path.length - 1][1]) : 0, n = { v: S.v, in: S.path.length, tab: S.v === 'fi' ? Object.keys(FTB).indexOf(S.fs) : ['pj', 'to', 'id'].indexOf(S.tab), mon: S.v === 'cal' ? S.mon : 0, wo }, o = last; last = n; if (!o) return [0, 0]; if (o.v !== n.v) return [Math.sign(IX(n.v) - IX(o.v)), 1]; for (const q of ['tab', 'in', 'wo', 'mon']) if (o[q] !== n[q]) return [Math.sign(n[q] - o[q]), 0]; return [0, 0]; };
/* something is open on top of a page: the lit name in the top row gets an arrow, and pressing it goes one step back */
const deep = () => S.v === 'gy' && S.path.length;

/* ---------- drawing ---------- */
/* beside the blob, only while there is something to show: the conversation at the left, and at the right a draft inside the day it is for, or the things an answer is about. `floats` gives both their place */
/* where a change lands: its day (null is no day), start, end, and the to-do or event it is about. Nothing for changes that have no day, such as an idea or a setting */
const landsOn = ({ o = {} }) => {
  const day = okDay(o.date) ? dN(o.date) : null, tm = v => okTime(v) ? A.hm2m(v) : null, s = tm(o.start), z = tm(o.end), t = tm(o.time);
  if (o.op === 'add_event') return { d: day, s, z: s === null ? null : z !== null && z > s ? z : Math.min(s + 60, 1439), ev: 1 };
  if (o.op === 'add_todo') return { d: day ?? (t !== null ? 0 : null), s: t }; if (!/^(move|edit|done|undone|delete)$/.test(o.op)) return null;
  const q = thing(o.id), x = q && q[1]; if (!q || q[0] === 'i') return null; const mv = o.op === 'move';
  if (q[0] === 't') { const d = !mv ? x.due : o.date === '' ? null : day ?? x.due ?? 0; return { d, s: d === null ? null : (mv ? t : null) ?? x.time ?? null, was: mv && x.due !== null ? [x.due, x.time ?? null] : null }; }
  const s0 = x.ad ? null : x.s0, s1 = (mv ? t : null) ?? s0; return { d: mv ? day ?? x.d : x.d, s: s1, z: s1 === null ? null : mv && z !== null && z > s1 ? z : s1 + (x.ad ? 60 : x.len), ev: 1, id: x.id, was: mv ? [x.d, s0] : null };
};
const dayHd = n => (n > -2 && n < 2 ? dayName(n) + ', ' + sW(n) : WD[at0(n).getDay()]) + ' ' + sD(n);
const inDay = L => {
  const all = L.map(k => ({ k, at: landsOn(k) })), days = [...new Set(all.filter(q => q.at).map(q => q.at.d))].sort((a, b) => (a ?? 1e9) - (b ?? 1e9)), rest = all.filter(q => !q.at), P = s => s === null ? '' : T12(s);
  const note = ({ k, at }) => { const o = k.o, w = at && at.was, from = w ? [w[0] !== at.d ? low(w[0]) : '', w[1] !== null && w[1] !== at.s ? T12(w[1]) : ''].filter(Boolean).join(', ') : '', end = at && at.ev && at.z !== null ? 'Until ' + T12(at.z) : '';
    if (o.op === 'delete') return 'Delete' + (k.w === 'Every day' ? ', every time' : ''); if (o.op === 'add_event') return [end, o.repeats && o.repeats !== 'none' ? k.w.match(/(?:daily|weekly|monthly)(?: until [^,]*)?/)?.[0] : '', txt(o.place)].filter(Boolean).join(', ') || 'New'; if (o.op === 'add_todo') return 'New to-do' + (k.x || '');
    if (o.op === 'move') return [end, from ? (end ? 'moved from ' : 'Moved from ') + from : end ? '' : 'Moved here', /every time$/.test(k.w) ? 'every time' : ''].filter(Boolean).join(', '); return o.op === 'edit' ? 'Change: ' + k.w : k.w; };
  const row = (h, n, w, c = '') => `<div class="dy${c}"><time>${h}</time><div>${n}${w}</div></div>`, mine = q => row(!q.at ? ic({ add: 'plus', del: 'trash' }[q.k.k] || 'next', 18) : q.at.s !== null ? P(q.at.s) : q.at.ev ? 'All day' : 'To-do', `<b>${esc((q.at || q.k.k === 'add' && q.k.o.op !== 'learn' ? '' : DOES(q.k.o)) + q.k.n)}</b>`, `<span>${esc(note(q))}</span>`, ' nw2' + (q.k.k === 'del' ? ' dl2' : ''));
  /* what is already on those days shows around it. With several days only while everything still fits, so that no change hides below */
  const ids = new Set(all.map(q => q.at && q.at.id)), one = days.length === 1, near = d => d === null ? [] : on(d).filter(e => !ids.has(e.id) && (one || !e.ad)), fits = one || all.length + days.reduce((n, d) => n + near(d).length, 0) <= 6, around = d => fits ? near(d) : [];
  return days.map(d => { const M = all.filter(q => q.at && q.at.d === d), old = around(d), R = [...M.map(q => [q.at.s ?? -1, mine(q)]), ...old.map(e => [e.ad ? -1 : e.s, row(e.ad ? 'All day' : e.d > e.d0 ? '' : P(e.s0), esc(e.t), '')])].sort((a, b) => a[0] - b[0]);
    return `<h2>${d === null ? 'No day' : dayHd(d)}</h2>${R.map(q => q[1]).join('')}`; }).join('') + (rest.length ? (days.length ? '<h2>Also</h2>' : '') + rest.map(mine).join('') : '');
};
/* the events an answer is about, each inside its day. A press opens one */
const daysOf = L => {
  const E = L.filter(q => q[0] === 'e').map(q => evFind(q[1])).filter(Boolean), days = [...new Set(E.map(e => e.d))].sort((a, b) => a - b), ids = new Set(E.map(evKey));
  return days.map(d => `<h2>${dayHd(d)}</h2>` + (days.length > 3 ? E.filter(e => e.d === d) : on(d)).map(e => { const hit = ids.has(evKey(e)); return `<button type="button" class="dy${hit ? ' nw2' : ''}" ${evA(e)}><time>${e.ad ? 'All day' : e.d > e.d0 ? '' : T12(e.s0)}</time><div>${hit ? `<b>${esc(e.t)}</b><span>${[e.ad ? '' : 'Until ' + T12(e.s0 + e.len), esc(e.w)].filter(Boolean).join(', ')}</span>` : esc(e.t)}</div></button>`; }).join('')).join('');
};
const work = (D, n) => {
  const d = n.th && n.was ? n.was : n, L = (d.L || []).map((q, i) => [q, i]), row = ([q, i]) => ansRow(D, q, i), of = f => L.filter(([q]) => f(q[0])), ks = of(q => q === 'k').map(([q]) => q[1]), ch = d === n ? of(q => q === 'c') : [], more = of(q => q !== 'k' && q !== 'c'), T = n.ai ? turns(n) : [], own = n.did || !more.length;
  const foot = d.go ? `${d.ai ? '' : `<p class="ask1">${esc(d.m)}</p>`}${d === n ? ansYes(n) : ''}` : '', right = S.op[0] === 'e' ? '' : /* its details stand here */ ks.length || d.go ? `<div class="scr">${ks.length ? inDay(ks) : L.map(row).join('')}</div>${foot}` : own ? '' : `<div class="scr">${daysOf(more.map(([q]) => q))}${more.filter(([q]) => q[0] !== 'e').map(row).join('')}</div>`;
  const m = n.m && (n.th || !n.go) && !(n.did && T.length), left = T.length || n.q || m || n.say || ch.length || n.did;
  return `<section class="ans${n.th ? ' th' : ''}" role="status">${left ? `<div class="wl glass">${btn('hush', '', ic('x', 16), 'ib', n.th ? 'Stop' : 'Close')}<div class="cv">${T.map(h => `<p class="you">${esc(h.q)}</p><p class="it">${esc(h.s)}</p>`).join('')}${n.q ? `<p class="you nq">${esc(n.q)}</p>` : ''}${m ? `<h2>${esc(n.m)}</h2>` : ''}${n.told ? '' : ansSay(n)}${n.go && n.ai && n.m ? `<p class="it">${esc(n.m)}</p>` : ''}${n.did ? more.map(row).join('') : ''}${ch.map(row).join('')}</div></div>` : ''}${right ? `<div class="wr glass${d === n ? '' : ' wt'}">${right}</div>` : ''}</section>`;
};
/* the computer's Home: what is next, the last answer, and the box to type in */
function home(D) {
  const n = S.ans, rec = A.recording(), ai = A.aiOn(), cl = hasCl() && brain() === 'claude';
  return `${hello()}${nextUp()}${n ? work(D, n) : ''}${rec ? `<div class="ask rec">${btn('nomic', '', ic('x', 18), 'ib', 'Throw it away')}<span class="vl" role="img" aria-label="${ai ? 'Listening' : 'Recording an idea'}"></span>${btn('mic', '', ic(ai ? 'up' : 'ok', 20), 'ib yes', ai ? 'Stop and send' : 'Stop and save')}</div>` : `<div class="ask"><input data-i="ask" value="${esc(S.tq)}" placeholder="${cl ? 'Ask Claude anything' : 'Ask or add anything'}" aria-label="Ask or add anything" autocomplete="off">${btn('mic', '', ic('mic', 22), 'mic', ai ? 'Talk to the AI' : 'Record an idea')}</div>`}${hasCl() ? btn('who', '', `<i></i><b>${cl ? 'Claude' : 'Local'}</b>`, 'who glass', cl ? 'Claude answers. Switch to the local AI' : 'The local AI answers. Switch to Claude') : ''}`;
}
const draw = D => {
  CK = [S.v, S.path.length ? 'l' : ''].join('') + ':'; CN = 0; const [t, l, r, b] = S.v === 'home' ? ['', '', '', home(D)] : Page[S.v](S, D);
  app.innerHTML = `<nav class="top"><div class="caps">${TABS.map(([q, n]) => btn('go', q, (q === S.v && deep() ? `<svg class="ic up" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATH.back}"/></svg>` : '') + n + (q === 'set' && warn() ? '<i></i>' : ''), q === S.v ? 'on' : '', '', q === S.v ? 'aria-current="page"' : '')).join('')}</div><span class="when">${when()}</span></nav><div class="stage${t ? '' : ' hg'}">${t ? `<div class="ti"><h1>${esc(t)}</h1>${l}<span class="gr"></span>${r}</div>` : ''}<main>${b}</main>${S.v !== 'home' || S.op[0] === 'e' ? panel(S, D) : ''}</div>`;
};
const warn = () => { const g = A.stG(); return g.on && g.tone !== 'ok' || ['err', 'warn'].includes(A.stDrive().tone); };
/* the box you are in, by what it is for, so it can be found again after a redraw */
const mark = f => { if (!f || !f.dataset) return null; for (const q of ['i', 'g', 's', 'q']) if (f.dataset[q] !== undefined) return [`[data-${q}="${f.dataset[q]}"]`, f.selectionStart, f.selectionEnd]; return f.dataset.a ? [`[data-a="${f.dataset.a}"][data-x="${window.CSS.escape(f.dataset.x)}"]`] : null; };
const refocus = (box, m) => { const e = m && box.querySelector(m[0]); if (!e) return; e.focus({ preventScroll: true }); if (m[1] != null) try { e.setSelectionRange(m[1], m[2]); } catch (_) {} };
let key0 = '', later = false, sent = null, cleared = false, want = '';

/* ---------- small touches: every press draws the page again, so this looks at where things are before and after, and moves them from one to the other.
   Nothing waits for it, and the next press goes on from wherever things are. Only what is chosen slides on its own; the rest moves after a press (`why`), never while you type, drag or sync ---------- */
let dd = null, why = null, moving = 0, state0 = {}; const now1 = () => ({ v: S.v, mo: S.mo, mon: S.mon, day: S.day, gm: S.gm, lf: S.lf, pop: S.pop });
const EASE = 'cubic-bezier(.32,.72,.1,1)', DROP = 'cubic-bezier(.2,.85,.25,1)', SPRING = 'cubic-bezier(.3,1.5,.5,1)', move = (e, k, duration, o) => e.animate(k, { duration, easing: EASE, fill: 'backwards', ...o });
const tagOf = e => e.dataset.a + '|' + e.dataset.x, seen1 = (L, f) => { const n = {}, m = new Map(); L.forEach(e => { const k = f(e), i = n[k] = (n[k] || 0) + 1; m.set(k + '#' + i, e); }); return m; };
const grow = (e, at) => { if (still.matches) return; e.style.transformOrigin = at; move(e, [{ opacity: 0, transform: 'scale(.72)' }, { opacity: 1, transform: 'none' }], 300); };
function look1(state) {
  const pg = app.querySelector(LV), all = q => pg ? [...pg.querySelectorAll(q)] : [], sh = q => [...sheet.querySelectorAll(q)], o = { ...state, key: key0, sk: sheet.k, pg }, ar = pg && pg.querySelector('.hnd'); if (ar) o.ar = ar.getBoundingClientRect().top / Z;
  /* what is lit in each group, measured from the group's first button, which moves along when the row scrolls */
  o.lit = seen1([...app.querySelectorAll('.caps'), ...all('.seg,.rts,.days,.mon'), ...sh('.seg')], g => g.classList[0] + g.querySelector('[data-a]').dataset.a); o.sc = new Map();
  o.lit.forEach((g, k) => { const e = g.querySelector(':scope>.on'), b = e && (g.matches('.days,.mon') ? e.querySelector('b') : e); if (g.matches('.rts')) o.sc.set(k, g.scrollLeft); if (!b) return o.lit.delete(k); const z = g.querySelector('[data-a]').getBoundingClientRect(), r = b.getBoundingClientRect(), c = getComputedStyle(b, '::before'), q = s => parseFloat(c[s]) || 0; o.lit.set(k, { g, b, x: e.dataset.x, i: [...g.children].indexOf(e), off: Math.abs(q('left')) + Math.abs(q('right')), l: (r.left - z.left) / Z + q('left'), r: (r.right - z.left) / Z - q('right'), t: (r.top - z.top) / Z + q('top'), b0: (r.bottom - z.top) / Z - q('bottom') }); });
  if (!why) return o;
  const cards = all('.card:not(.idea)'), at1 = e => { const c = e.parentElement.closest('.card'), i = cards.indexOf(c), a = (i < 0 ? pg : c).getBoundingClientRect(), r = e.getBoundingClientRect(); return { e, i, x: r.left / Z, y: r.top / Z, cx: (r.left - a.left) / Z, cy: (r.top - a.top) / Z, w: r.width / Z, h: r.height / Z, vis: r.bottom > a.top - 60 && r.top < a.bottom + 60 && r.bottom > -60 && r.top < innerHeight + 60 }; };
  o.cards = cards; o.rows = new Map([...seen1(all('.task,.r[data-a="op"],.idea,.rw,.lnk[data-a="dn"]'), tagOf)].map(([k, e]) => [k, at1(e)]));
  o.ck = new Map([...seen1([...all('.ck'), ...sh('.ck')], tagOf)].map(([k, e]) => [k, [e, e.classList.contains('on')]]));
  o.tall = new Map([...(PH ? seen1(all(':scope>.card'), e => 'c' + (e.querySelector('h2') || { textContent: e.className }).textContent) : []), ...seen1([...all('.fd'), ...sh('.fd')], e => 'f' + e.querySelector('.fr').dataset.x), ...seen1(sh('.wi'), () => 'w')].map(([k, e]) => [k, [e, e.getBoundingClientRect().height / Z]]));
  o.sw = new Map([...seen1([...all('.tg'), ...sh('.tg')], tagOf)].map(([k, e]) => { const c = e.querySelector('.tsw'); return [k, [c, getComputedStyle(c).backgroundColor, getComputedStyle(c, '::after').transform]]; }));
  o.bd = all('.bd').map(s => [...s.querySelectorAll('.ms')].map(p => [p, p.style.getPropertyValue('--f')]));
  return o;
}
function touches(o) {
  const w = why; if (still.matches) return; const n = look1(now1()), same = o.v === n.v; let slid = false;
  const from = (L, d) => { slid = true; L.forEach(e => move(e, [{ opacity: .1, transform: `translateX(${d * 18}px)` }, { opacity: 1, transform: 'none' }], 280)); }, after1 = g => { const L = []; for (let e = g.nextElementSibling; e; e = e.nextElementSibling) if (!e.matches('.lnk,.hnd')) L.push(e); return L; };
  n.sc.forEach((x, k) => { const x0 = o.sc.get(k), g = n.lit.get(k); if (same && g && x0 !== undefined && Math.abs(x0 - x) > 1) { g.g.scrollLeft = x0; g.g.scrollTo({ left: x, behavior: 'smooth' }); } });
  /* the pill: its front edge leaves first, so it stretches like a drop. In the days and the month it stays round */
  n.lit.forEach((b, k) => {
    const a = o.lit.get(k); if (!a || !same && !k.startsWith('caps') || k.startsWith('mon') && o.mon !== n.mon || a.b === b.b || a.x === b.x && a.off < 1) return; const right = b.l > a.l, round = /^(days|mon)/.test(k), go = (p, v, d, e) => Math.abs(v) > .5 && b.b.animate([{ [p]: v + 'px' }, { [p]: '0px' }], { duration: d, easing: e, fill: 'backwards', pseudoElement: '::before' });
    if (round || k.startsWith('caps')) move(b.b, [{ transform: `translate(${a.l - b.l}px,${a.t - b.t}px)` }, { transform: 'none' }], 320, { pseudoElement: '::before' }); else { go('left', a.l - b.l, right ? 430 : 250, DROP); go('right', b.r - a.r, right ? 250 : 430, DROP); }
    /* and what it chose comes in from that side */
    if (a.x === b.x) return; const d = Math.sign(b.i - a.i); if (k.startsWith('segkind')) sheet.querySelectorAll('.pcs').forEach(e => from([e], d)); else if (round || k.startsWith('seggt')) from(after1(b.g), d);
  });
  /* the week opens into the month and back: what is below glides along with the arrow */
  const hn = same && o.mo !== n.mo && n.pg && n.pg.querySelector('.hnd'); if (hn && o.ar !== undefined) { const e = hn, y = o.ar - n.ar; slid = true; move(e.previousElementSibling, [{ opacity: 0, clipPath: `inset(0 0 ${Math.max(0, -y)}px)` }, { opacity: 1, clipPath: 'inset(0)' }], 340); for (let q = e; q; q = q.nextElementSibling) move(q, [{ transform: `translateY(${y}px)` }, { transform: 'none' }], 340); }
  else if (same && n.pg) { if (o.mon !== n.mon && PH) from(n.pg.querySelectorAll('.mon,.hc h1'), Math.sign(n.mon - o.mon)); else if (!PH && S.v === 'cal' && o.mon === n.mon && o.day !== n.day) from(n.pg.querySelectorAll('.scr'), Math.sign(n.day - o.day)); if (o.gm !== n.gm) from(n.pg.querySelectorAll('.hm1'), Math.sign(n.gm - o.gm)); }
  if (!w || !o.rows) return;
  /* the button you pressed was drawn again: it springs back from there */
  if (w.b && !w.b.isConnected && w.b.matches(PRESS) && !w.b.matches('.ck')) { const e = [n.pg, sheet].flatMap(q => q ? [...q.querySelectorAll(PRESS)] : []).find(e => e.dataset.a === w.b.dataset.a && (e.dataset.x === w.b.dataset.x || e.ariaLabel && e.ariaLabel === w.b.ariaLabel)); if (e) move(e, [{ scale: .94 }, { scale: 1 }], 380, { easing: SPRING }); }
  /* checks draw themselves, and whatever has to move waits until they have */
  const page = o.key === key0, tick = c => { const p = c.querySelector('path'), i = c.querySelector('i') || c, l = p.getTotalLength(); move(p, [{ strokeDasharray: l, strokeDashoffset: l }, { strokeDasharray: l, strokeDashoffset: 0 }], 230); move(i, [{ scale: .8 }, { scale: 1 }], 320, { easing: SPRING }); };
  let delay = 0; const pressed = w.b && w.b.matches('.ck') && !w.b.classList.contains('on') ? tagOf(w.b) : null;
  n.ck.forEach(([e, on], k) => { const a = o.ck.get(k); if (on && (a ? !a[1] && a[0] !== e : pressed && k.startsWith(pressed + '#'))) { tick(e); if (pressed) delay = 300; } });
  if (S.pop && o.pop !== n.pop) n.pg.querySelectorAll('.menu').forEach(e => grow(e, '26px 0'));
  if (page && !slid) {
    /* a row that changes cards fades from one to the other, since a card hides what leaves it */
    const went = k => { const a = o.rows.get(k), b = n.rows.get(k); return !b || a.i !== b.i; }, gone = [...o.rows].filter(([k, r]) => r.vis && went(k) && !r.e.matches('.lnk')), kept = [...n.rows.keys()].some(k => o.rows.has(k)); if (pressed && gone.some(([, a]) => a.e.contains(w.b))) delay = 300;
    n.rows.forEach((b, k) => { const a = o.rows.has(k) && !went(k) ? o.rows.get(k) : null, x = a && a.cx - b.cx, y = a && a.cy - b.cy; if (a && (a.vis || b.vis) && Math.abs(x) + Math.abs(y) > 1) move(b.e, [{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], 300, { delay }); else if (!a && b.vis && kept) move(b.e, [{ opacity: 0 }, { opacity: 1 }], 240, { delay }); });
    gone.forEach(([, a]) => { const box = a.i < 0 ? n.pg : n.cards.length === o.cards.length ? n.cards[a.i] : null; if (!box || !a.e.dataset) return; const e = a.e, c = e.querySelector('.ck'); for (const q of ['d', 'k', 'a']) e.removeAttribute('data-' + q); e.inert = true; e.classList.add('gone1'); e.style.cssText += `;left:${a.cx + box.scrollLeft}px;top:${a.cy + box.scrollTop}px;width:${a.w}px;height:${a.h}px`; box.append(e); if (getComputedStyle(box).position === 'static') box.style.position = 'relative'; if (pressed && c === w.b) { c.classList.add('on'); tick(c); } const out = () => e.remove(); move(e, [{ opacity: 1 }, { opacity: 0 }], 170, { delay: delay && delay - 40, fill: 'both' }).finished.then(out, out); });
  }
  /* rows that open or close, and on a phone the card around a list, grow and shrink to their new height */
  let dy = 0; const W1 = new Map(); n.tall.forEach(([e, b], k) => {
    if (k[0] === 'w' && o.sk === sheet.k) { const a = o.tall.get(k), h = a && a[0] !== e ? a[1] - b : 0; if (Math.abs(dy) > 1) W1.set(e, dy); if (h < -1) move(e, [{ clipPath: `inset(0 -20px ${-h}px)` }, { clipPath: 'inset(0 -20px 0)' }], 320); dy += h; if (!e.nextElementSibling || !e.nextElementSibling.matches('.wi')) for (let q = e.nextElementSibling; q && Math.abs(dy) > 1; q = q.nextElementSibling) W1.set(q, dy); return; }
    const a = o.tall.get(k); if (!a || a[0] === e || Math.abs(a[1] - b) < 2 || (k[0] === 'c' ? !page || slid : o.sk !== sheet.k && !n.pg.contains(e))) return; e.style.overflow = 'hidden'; const out = () => { e.style.overflow = ''; }; move(e, [{ height: a[1] + 'px' }, { height: b + 'px' }], 320, { delay: k[0] === 'c' ? delay : 0 }).finished.then(out, out);
  });
  /* in a workout nothing has to be laid out again on the way: everything under the exercise you open or close is moved by the browser */
  W1.forEach((y, e) => move(e, [{ transform: `translateY(${y}px)` }, { transform: 'none' }], 320));
  n.sw.forEach(([e, c, t], k) => { const a = o.sw.get(k); if (!a || a[0] === e || a[1] === c && a[2] === t) return; move(e, [{ backgroundColor: a[1] }, { backgroundColor: c }], 280); move(e, [{ transform: a[2] }, { transform: t }], 320, { pseudoElement: '::after' }); });
  /* muscles melt from one routine's colors into the next one's, and a newly picked lift draws its line */
  if (same) n.bd.forEach((L, i) => { const M = o.bd[i], c = f => `color-mix(in srgb,var(--acc) ${f * 100}%,var(--in))`; if (M && M.length === L.length) L.forEach(([p, f], j) => { if (M[j][0] !== p && M[j][1] !== f) move(p, [{ fill: c(M[j][1]) }, { fill: c(f) }], 420, { easing: 'ease' }); }); });
  if (same && o.lf !== n.lf) n.pg.querySelectorAll('.ch').forEach(s => { const l = s.querySelector('.ln'), f = s.querySelector('path[fill^="url"]'), d = s.querySelector(':scope>circle'); if (!l) return; const z = l.getTotalLength(), delay = PH ? 160 : 0; move(l, [{ strokeDasharray: z, strokeDashoffset: z }, { strokeDasharray: z, strokeDashoffset: 0 }], 620, { delay }); for (const q of [f, d]) if (q) move(q, [{ opacity: 0 }, { opacity: 1 }], 360, { delay: delay + (q === d ? 480 : 260) }); });
  /* news from another device waits until this is over, or it would cut it short */
  moving = performance.now() + delay + 340; setTimeout(() => { if (later && !busy()) soon(); }, delay + 360);
}

const render = () => {
  const seen0 = still.matches ? null : look1(state0);
  flushEvent(); const back0 = commit(); if (sent) { if (back0) { const b = back0; UN = () => goBack(b); if (sent.m) say(sent.m); } sent = null; } later = false;
  if (S.op && !(S.op[0] === 'e' ? evFind(S.op.slice(2)) : item())) S.op = S.ex = ''; let D = data(); if (S.pj && !proj()) S.pj = ''; if (S.v === 'li' && !S.pj && D.pj[0]) S.pj = D.pj[0].id; curve.n = OLN = 0;
  if (PH) drawPhone(D); else { drawDesk(D); beside(); }
  drawSheet(D); cleared = false; S.fresh = 0; askFirst(); tp.style.opacity = 0; geo(); bgs.style.transform = `translateX(${-1.6 * IX(S.v)}%)`; root.classList.toggle('hm', S.v === 'home'); const hash = '#' + { home: 'home', cal: 'calendar', gy: 'gym', set: 'settings', fi: 'finds', li: { pj: 'projects', to: 'todos', id: 'ideas' }[S.tab] }[S.v]; if (location.hash !== hash) history.replaceState(null, '', hash);
  if (seen0) touches(seen0); if (dd) { ddDraw(); ddPlace(); } why = null; state0 = now1();
};
/* what the pill and the conversation on the computer's Home need after a redraw: the small blob back in its place, a new name gliding in, and the newest question in view */
let who0 = '', talk0 = null, FT = {};
/* the two panels beside the blob always stand in the same place and have the same size. They come out from behind the blob when there is something to show, and go back when it is done */
const floats = a => {
  const n = S.ans, home = a && a.parentNode || S.v === 'home' && app.querySelector(LV + ' main'), hid = d => ({ transform: `translateX(${-d * 90}px) scale(.94)`, opacity: 0 });
  for (const [c, dir] of [['wl', -1], ['wr', 1]]) {
    const e = a && a.querySelector('.' + c), o = FT[c];
    if (!e) { if (o && home && !still.matches) { const g = el('div', 'ans gone'); g.inert = true; g.append(o.e); home.append(g); move(o.e, [{ transform: 'none', opacity: 1 }, hid(dir)], 300, { fill: 'both', easing: 'cubic-bezier(.4,0,.7,.2)' }).finished.then(() => g.remove(), () => g.remove()); } delete FT[c]; continue; }
    const z = dir > 0 && e.querySelector('.scr'), key = z ? z.textContent : '', nw = z && z.querySelector('.nw2');
    if (z) { z.scrollTop = o && o.key === key ? o.y : nw ? Math.max(0, nw.offsetTop - z.clientHeight * .4) : 0; z.onscroll = () => { if (FT[c]) FT[c].y = z.scrollTop; }; }
    if (!still.matches) { if (!o) { move(e, [hid(dir), { transform: 'none', opacity: 1 }], 520); FL.kick(dir * 1.3, .2); } else if (o.key !== key) z.querySelectorAll('.nw2').forEach(b => move(b, [{ opacity: 0 }, { opacity: 1 }], 380)); }
    FT[c] = { e, key, y: z ? z.scrollTop : 0 };
  }
};
const beside = () => {
  const h = S.v === 'home' && app.querySelector(LV), w = h && h.querySelector('.who'), c = h && h.querySelector('.cv'), n = S.ans;
  if (w) { w.querySelector('i').append(wob); const b = brain(); if (who0 && who0 !== b && !still.matches) move(w.querySelector('b'), [{ opacity: 0, transform: 'translateY(9px)' }, { opacity: 1, transform: 'none' }], 420); who0 = b; }
  const v = h && h.querySelector('.vl'); if (v) { v.append(vline); vline.ink = getComputedStyle(v).color; if (!lineOn && !still.matches) { move(v, [{ opacity: 0 }, { opacity: 1 }], 420); v.parentNode.querySelectorAll('.ib').forEach(e => move(e, [{ opacity: 0, scale: .7 }, { opacity: 1, scale: 1 }], 380, { easing: SPRING })); } } lineOn = !!v;
  floats(h && h.querySelector('.ans')); if (!c) { talk0 = null; return; } const q = c.querySelector('.nq'); c.scrollTop = talk0 && talk0.n === n ? talk0.y : q ? q.offsetTop - 6 : c.scrollHeight; talk0 = { n, y: c.scrollTop }; c.onscroll = () => { if (talk0) talk0.y = c.scrollTop; };
};
let pgH = '', bkH = '';
/* the light behind a name in the bar. There is none for Home (the blob) and Settings: then it fades where it is */
const lens = (i, x = i, o = 1) => { const e = Q('.tabs>i').style; e.opacity = i < 0 || i > 2 ? 0 : o; if (i >= 0 && i < 3) e.transform = `translateX(${clamp(x, 0, 2) * 92}px)`; };
const logoAt = y => { Q('.obt').style.translate = S.v === 'home' ? '' : `0 ${-y}px`; };
function drawPhone(D) {
  const key = S.v, p0 = app.querySelector(LV), same = p0 && key0 === key && !S.reset, y = same ? p0.scrollTop : 0, sc = same && p0.querySelector('.scr'), y2 = sc ? sc.scrollTop : 0, was = key0 && key0.slice(0, 2) !== key.slice(0, 2), f = act$(), m = f && app.contains(f) ? mark(f) : null; S.reset = 0; CK = 'ph' + S.v + ':'; CN = 0;
  /* after a swipe the page that came along is the new page, when nothing on it changed: then the phone has nothing to build */
  const h = Phone[S.v](D), bk = S.v === 'home' || S.v === 'gy' ? '' : goBackW(), nb = SLID && SLID.h0 === h ? SLID : null; if (nb) { nb.className = 'pg'; nb.inert = false; nb.removeAttribute('style'); nb.style.setProperty('--dir', S.dir); app.querySelectorAll('.wgo').forEach(e => e.remove()); app.insertAdjacentHTML('beforeend', bk); }
  /* a press in a sheet mostly changes nothing on the page behind it: then that page stays as it is */
  else if (same && h === pgH && bk.replace(/clk">[^<]*/, '') === bkH && !p0.querySelector('input,textarea,.hv')) ;
  else app.innerHTML = `<main class="pg${was && !still.matches && LS.slide !== 0 && !SLID && S.v !== 'home' ? ' in' : ''}" style="--dir:${S.dir}">${h}</main>${bk}`; pgH = h; bkH = bk.replace(/clk">[^<]*/, ''); const pg = app.querySelector(LV); pg.scrollTop = y; if (y2) { const s = pg.querySelector('.scr'); if (s) s.scrollTop = y2; } key0 = key; logoAt(y); refocus(app, m); fitNext(pg.querySelector('.nxt b'));
  const i = IX(S.v) - 1; lens(i); top.querySelectorAll('.tabs button').forEach((b, j) => { b.classList.toggle('on', i === j); if (i === j) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const o = pg.querySelector('.rts'), b = o && o.querySelector('.on'); if (b) o.scrollLeft = b.offsetLeft - (o.offsetWidth - b.offsetWidth) / 2;
  Q('.ask .mic').classList.toggle('on', !!S.hear); Q('.tpa>.cog').classList.toggle('wn', !!warn()); const a = Q('.ask input'); if (a.value !== S.tq) a.value = S.tq; a.placeholder = S.ans && S.ans.pd ? 'Type it here' : 'Ask or add anything'; Q('.obt').setAttribute('aria-label', S.v === 'home' ? 'Talk' : 'Home');
}
function drawDesk(D) {
  const key = [S.v, S.tab, S.v === 'fi' ? S.fs + S.fi : '', S.pj, S.path.join('/'), S.v === 'cal' ? S.mon : ''].join(), keep = key === key0, sc = keep ? [...app.querySelectorAll('.stage .scr')].map(e => e.scrollTop) : [], f = act$(), inApp = f && app.contains(f), m = inApp ? mark(f) : null, fv = inApp && f.dataset.i && f.dataset.ed === undefined && f.value, [dir, whole] = way(); let ghost = null; app.querySelectorAll('.ghost').forEach(e => e.remove());
  if (dir && !still.matches && LS.slide !== 0) { const s = app.querySelector('.stage'); if (s) { const c = s.cloneNode(true); s.querySelectorAll('.scr').forEach((e, i) => { c.querySelectorAll('.scr')[i].dataset.t = e.scrollTop; }); c.querySelectorAll('.pan,.menu').forEach(e => e.remove()); c.classList.add('ghost'); c.inert = true; ghost = c; } }
  root.classList.toggle('hm', S.v === 'home'); draw(D); let redo = false; app.querySelectorAll('.stage .chw').forEach(e => { const z = [e.offsetWidth, e.offsetHeight]; if (z[0] > 40 && z[1] > 40 && z.join() !== e.dataset.s) { FIT[e.dataset.c] = z; redo = true; } }); if (redo) draw(D); const st = app.querySelector('.stage');
  if (keep) st.querySelectorAll('.scr').forEach((e, i) => { e.scrollTop = sc[i] || 0; });
  /* to another page: the sheet stays where it is and what is on it changes. It fades itself only to and from Home. Inside a page, deeper or to another month, the part under the title slides */
  if (ghost) {
    st.after(ghost); ghost.querySelectorAll('.scr').forEach(e => { e.scrollTop = +e.dataset.t; }); const hm = S.v === 'home', all = hm || ghost.matches('.hg'), kids = e => [...e.querySelectorAll(':scope>.ti,:scope>main')], ez = 'cubic-bezier(.32,.72,.1,1)', L = []; if (!all) ghost.style.background = ghost.style.boxShadow = 'none';
    const go = (E, K, o) => E.forEach(e => L.push(e.animate(K, { easing: ez, fill: 'both', ...o })));
    if (whole) { go(all ? [ghost] : kids(ghost), [{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-out' }); go(all ? [st] : kids(st), [{ opacity: 0, transform: hm ? 'none' : 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 70 }); }
    else { const t = ghost.querySelector('.ti'); if (t) t.style.visibility = 'hidden'; go([st.querySelector('main')], [{ transform: `translateX(${dir * W}px)` }, { transform: 'none' }], { duration: 620 }); go([ghost.querySelector('main')], [{ transform: 'none' }, { transform: `translateX(${-dir * W}px)` }], { duration: 620 }); }
    Promise.all(L.map(a => a.finished)).then(() => { ghost.remove(); L.forEach(a => a.cancel()); if (later) soon(); }).catch(() => {});
  }
  if (m) { const e = st.querySelector(m[0]); if (e && fv && !e.value && !cleared) e.value = fv; refocus(st, m); if (!e) refocus(app, m); } key0 = key;
}
/* the one sheet: from the bottom on a phone, at the right on a computer. What you typed in a box that isn't saved yet stays */
function drawSheet(D) {
  const op = PH && S.op, [n, x] = op ? ['op', S.op] : S.sh.split(/\.(.*)/s); let h = n ? op ? panel(S, D) : Sh[n] ? Sh[n](x) : '' : ''; if (n && !h) { S.sh = ''; if (op) S.op = ''; }
  const key = h ? op ? S.op : S.sh : '', fresh = key !== sheet.k, was = sheet.classList.contains('on');
  if (h && (fresh || sheet.h !== h)) {
    const sc = sheet.querySelector('.sc,.pb0'), y = sc && !fresh ? sc.scrollTop : 0, f = act$(), m = f && sheet.contains(f) ? mark(f) : null, V = fresh ? [] : [...sheet.querySelectorAll('[data-i]:not([data-ed]),[data-q]')].map(e => [mark(e)[0], e.value]);
    sheet.innerHTML = '<div class="grab"></div>' + h; sheet.h = h; V.forEach(([q, v]) => { const e = sheet.querySelector(q); if (e && v && !e.value && !cleared) e.value = v; }); if (sheet.querySelector('[data-q]')) filter(); const s2 = sheet.querySelector('.sc,.pb0'); if (s2) s2.scrollTop = y; if (m) refocus(sheet, m);
    const t = sheet.querySelector('h2,.ttl'); sheet.setAttribute('aria-label', t ? t.textContent || t.value || 'Workout' : 'Details');
  }
  sheet.k = key; if (PH && was !== !!h) calm = performance.now() + 520; sheet.classList.toggle('on', !!h); sheet.classList.toggle('tall', ['wo', 'lp', 'ep'].includes(n)); sheet.inert = !h; if (PH) { Q('.veil').classList.toggle('on', !!h); app.inert = !!h; for (const q of ['.tabs', '.plus', '.ask', '.obt', '.tpa>.cog']) Q(q).inert = !!h; }
  if (h && fresh) { const e = n === 'add' && !PH && sheet.querySelector('[data-i="new"]') || n === 'rt' && !rout0(x) && sheet.querySelector('.ttl'); if (e) e.focus({ preventScroll: true }); else if (was || typing()) act$() && act$().blur(); }
  if (want) { const e = sheet.querySelector(`[data-s="${want}"]`); want = ''; if (e) { e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest' }); } }
}
const rout0 = id => { const r = A.get('routines', id); return r && (r.name || rItems(r).length); };
/* the lists you can search inside a sheet: rows that don't match are only hidden, so the keyboard stays */
const filter = () => { const b = sheet.querySelector('[data-q]'), v = b.value.trim(), W = v.toLowerCase().split(/\s+/); S.qf = v; sheet.querySelectorAll('.pls .r').forEach(r => { const t = r.textContent.toLowerCase(); r.hidden = !W.every(w => t.includes(w)); }); const m = sheet.querySelector('.mk0 .nm'); if (m) m.textContent = v ? `Make \u201c${v}\u201d` : 'Make your own exercise'; };

/* something changed elsewhere: another device, Google, a recording. Never redraws under your hands */
const busy = () => held || performance.now() < moving || !!BOOT || !!app.querySelector('.ghost') || typing() || !!dd || root.matches(':active');
let soonT = 0; const soon = () => { clearTimeout(soonT); soonT = setTimeout(() => { if (busy()) { later = true; return; } settleAll(); D = null; EV = new Map(); render(); }, 60); };
root.addEventListener('focusout', () => { if (PH) setTimeout(() => { if (KB && !typing()) lift(0); }); }); root.addEventListener('focusout', () => setTimeout(() => { kbd(); if (!typing()) root.classList.remove('asking'); if (later && !busy()) soon(); }, 250));
root.addEventListener('focusin', e => { if (!PH && e.target.dataset.i === 'ask') A.aiWarm(brain(), ahead); if (PH && e.target.dataset.i === 'ask') root.classList.add('asking'); if (e.target.matches(KEYS)) soonKb(e.target); });

/* gym pages open on top of each other, so back always returns to the one you came from */
const into = (q, x) => { const i = S.path.findIndex(p => p[0] === q && p[1] === x); S.path = i >= 0 ? S.path.slice(0, i + 1) : [...S.path, [q, x]]; };
/* the thing that is open, and one step of undo: a message with an Undo button, or Command Z */
const item = () => { const d = data(), id = S.op.slice(2); return S.op[0] === 't' ? d.todo().find(t => t.id === id) : S.op[0] === 'i' ? d.ideas.find(i => i.id === id) : S.op[0] === 'f' ? d.finds.find(f => f.id === id) : null; }, proj = () => data().pj.find(p => p.id === S.pj), openEv = () => S.op[0] === 'e' ? evFind(S.op.slice(2)) : null; let UN = null, tt = 0, held = false, SLID = 0, PULL = false;
const say = (m, un = true) => { toast.innerHTML = `<span>${esc(m)}</span>${un ? btn('undo', '', 'Undo') : ''}`; toast.classList.toggle('plain', !un); toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), un ? 6000 : Math.max(3500, m.length * 70)); }, undoable = m => { sent = { m }; clearTimeout(tt); toast.classList.remove('on'); };
/* events save by themselves, so their way back comes from the save */
const changeEvent = (e, o, m, save = saveEvent) => { const [at, un] = save(e, o); D = null; if (S.op[0] === 'e') S.op = 'e:' + at; UN = un; if (m && un) say(m); return at; };
const drag = dragging(root, app, d => { if (d) dropAt(...d); render(); }, b => { held = b; tp.style.opacity = 0; if (!b && later) soon(); });
function dropAt(q, id, z, ids) {
  k = Math.max(k, .5); if (q === 'e') { const e = evFind(id), d = +z.slice(1); if (e && d !== e.d) { const by = d - e.d; if (S.op.slice(2) !== id) S.op = ''; const op = S.op; changeEvent(e, { d0: e.d0 + by, d1: e.d1 + by }, 'Moved to ' + dayName(d)); if (!op) S.op = ''; } return; }
  if (q === 'x') { const r = rout(), was = rItems(r); setR0(r.id, { items: ids.map(i => was[+i]) }); UN = () => setR0(r.id, { items: was }); say('New order saved'); return; }
  undoable(); sent.m = dropped(data(), S, q, id, z, ids);
}

/* every delete asks first. Cancel is the one in focus, so Enter by accident is safe */
let shown = ''; const askFirst = () => {
  if (S.ask === shown) return; shown = S.ask; app.inert = top.inert = !!shown; dlg.classList.toggle('on', !!shown); if (!shown) { if (PH && sheet.classList.contains('on')) app.inert = true; return; } const d = data(), q = shown[0], id = shown.slice(2);
  const x = q === 't' ? d.todo().find(y => y.id === id) : q === 'i' ? d.ideas.find(y => y.id === id) : q === 'f' ? d.finds.find(y => y.id === id) : q === 'p' ? d.pj.find(y => y.id === id) : q === 'e' ? evFind(id) : q === 'l' ? proj().links[+id] : q === 'r' ? A.get('routines', id) : q === 'w' || q === 'd' ? A.get('workouts', id) : {}; if (!x) { S.ask = shown = ''; app.inert = top.inert = false; dlg.classList.remove('on'); return; }
  const name = esc(q === 'f' ? fName(x) : q === 'p' ? x.n : q === 'l' ? x.t || host1(x.u) : 'rwd'.includes(q) ? x.name || (q === 'r' ? 'No name' : 'Workout') : x.t || ''), n = q === 'p' ? x.steps.length : 0, many = q === 'e' && x.rep, will = (w, more = '') => `${w}, <b>${name}</b>, will be deleted${more}.`;
  const m = { t: () => will('This to-do'), i: () => will('This idea'), f: () => will('This find'), l: () => will('This link'), p: () => will('This project', n ? `, along with its ${n === 1 ? 'to-do' : n + ' to-dos'}` : ''), e: () => many ? `This event, <b>${name}</b>, repeats. Delete only this day, or every day?` : will('This event', x.g ? ', also from Google Calendar' : ''), r: () => will('This routine') + ' Your past workouts stay.', w: () => will('This workout'), d: () => `This workout, <b>${name}</b>, will not be saved.`, g: () => 'Google Calendar and Drive sync stop on this device. Everything stays saved here and in Google.', b: () => `What you deleted or changed since <b>${esc(((A.stDrive().copies.find(c => c[0] === id) || [])[1] || id).replace(/^[EY]/, c => c.toLowerCase()))}</b> goes back to how it was. New things stay.` }[q]();
  dlg.innerHTML = `<div class="scrim" ${A1('no')}></div><div class="box" role="alertdialog" aria-modal="true" aria-labelledby="dq" aria-describedby="dw"><h2 id="dq">Are you sure?</h2><p id="dw">${m}</p><div class="bs${many ? ' three' : ''}">${btn('no', '', 'Cancel', 'pb')}${many ? btn('yes', 'one', 'This day', 'pb red') + btn('yes', '', 'Every day', 'pb red') : btn('yes', '', q === 'd' ? 'Discard' : 'mg'.includes(q) ? 'Disconnect' : q === 'b' ? 'Go back' : 'Delete', 'pb red')}</div></div>`; dlg.querySelector('.bs button').focus({ preventScroll: true });
};
/* Home's box: does what the sentence says, or answers */
/* you turned a suggestion down: only that goes, the conversation stays */
const notNow = () => { fate('Not done'); return !PH && S.ans && S.ans.ai && TALKS.length ? { ai: 1, m: '', say: LEFT, told: 1 } : null; };
/* what counts as a yes to a draft, and to one that deletes: there a "thanks" or "great" is not enough */
const YES = ['|yahoo|yeah hoo|perfect|great|good|sounds good|looks good|that[\'\u2019]s (?:good|right|it)|add it|save it|thanks', '|(?:delete|remove)(?: it| this| that| them| these| all)?'].map(more => new RegExp('^(?:(?:yes|yeah|yea|yah?|yep|yup|sure|ok|okay|correct|do it|do that|go ahead|please|please do' + more + ')(?: |$))+$', 'i'));
const answer = r => { if (!r) { S.ans = null; return; } if (r.ask) { S.ans = null; S.ask = r.ask; return; } if (r.ai && (r.did || r.told)) r = goOn(r); S.ans = r; if (r.did) { S.ans = { ...r, un: 1 }; say(r.m); return; } if (r.un) { undoable(); sent.m = r.m; S.ans = { ...r }; } if (r.ev) { const e = evFind(r.ev); UN = e && dropLater(e); if (UN) say(r.m); } }, ASKED = () => ({ ...S.ans, m: 'What should I change?' }), told = (v, said) => {
  S.tq = ''; A.aiQuiet(); const go = S.ans && S.ans.go, w = v.replace(/[\s,.!?-]+/g, ' ').trim(); /* a short "yeah" is sometimes heard as "yahoo" */
  if (go && YES[S.ans.red ? 1 : 0].test(w)) { fate('Done'); const x = { ...go(), ai: 1 }; answer(x); if (said) speak(x); return; }
  if (go && S.ans.nw && /^(?:no )?(?:edit|change|fix)(?: it| that| this)?$/i.test(w)) { answer(ASKED()); if (said) speak(S.ans); return; }
  if (go && /^(?:no|nope|nah|not now|no thanks|cancel|never mind|don['\u2019]t)$/i.test(w) && !(/^(?:no|nope|nah)$/i.test(w) && /\bwhich project\b/i.test(S.ans.say || ''))) /* that no is about the project, not about the draft */ return answer(notNow());
  const p = S.ans && S.ans.pd, draft = S.ans && (brain() !== 'claude' || S.ans.tk && S.ans.tk.by === 'claude') ? S.ans.ops : null; if (p) return answer(p(v)); TH = null; A.aiStop(); WAIT.set('');
  /* only a link: it is something to look at later, so it goes to Finds without asking anyone */
  if (!said && linkIn(v) && v.trim().length === v.trim().match(/https?:\S+/i)[0].length) { const u = linkIn(v), x = addFind(data(), u); return answer({ m: 'Saved to Finds', L: [['f', x.id]], un: 1 }); }
  if (!PH && A.aiOn() && !PAGE.test(tidy(v))) return answer(think(v, said, draft)); const r = talk(v, goTo); if (!r || !r.no || PH || !A.stAI().can) return answer(r);
  answer({ ...r, L: [['c', 'Ask the AI on this Mac', () => { A.aiSet(true); return think(v); }]] });
};
const dropLater = e => () => { dropEvent(e); }, goTo = v => PH && v === 'li' ? talk('my to-dos?') : (act.go(v), null);

/* ---------- talking on the phone: it turns speech into text. Where it can't, the keyboard's own microphone does ---------- */
let SR0 = null, srT = 0;
const hush = () => { const r = SR0; SR0 = null; clearTimeout(srT); S.hear = 0; if (r) try { r.abort(); } catch (_) {} };
function hear() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, keys = () => { say('Use the mic on your keyboard', false); Q('.ask input').focus({ preventScroll: true }); };
  if (S.hear) { const r = SR0; try { r && r.stop(); } catch (_) {} clearTimeout(srT); srT = setTimeout(() => { if (SR0 === r) { hush(); render(); } }, 1800); return; }
  if (!SR || A.store.get('ws-look-nosr', 0)) return keys(); let r; try { r = new SR(); r.lang = navigator.language || 'en-US'; r.interimResults = true; } catch (_) { return keys(); }
  SR0 = r; S.hear = 1; S.said = ''; S.ans = null; k = 1; const end = m => { if (SR0 !== r) return; const t = S.said.trim(); hush(); k = 1.2; if (t && !m) told(t); else say(m || 'I didn\u2019t hear anything', false); render(); };
  r.onresult = e => { S.said = [...e.results].map(q => q[0].transcript).join(''); k = 1; const s = app.querySelector('.say'); if (s) s.textContent = S.said; };
  r.onerror = e => { const x = e.error; if (x === 'service-not-allowed' || x === 'language-not-supported') { A.store.set('ws-look-nosr', 1); end('Use the mic on your keyboard'); } else end(x === 'not-allowed' || x === 'audio-capture' ? 'The microphone didn\u2019t open' : x === 'network' ? 'Talking needs a connection' : ''); }; r.onend = () => end();
  try { r.start(); } catch (_) { end('The microphone didn\u2019t open'); }
}

/* ---------- presses ---------- */
const shut = { op: '', ex: '', pop: '', sh: '' };
/* a workout: the set you tick takes last time's numbers for what you left empty, and one you typed in counts as done when you finish */
let RST = 0; const setAt = x => { const [i, j] = x.split('.').map(Number), w = live(), it = w && w.items[i]; return { w, it, s: it && it.sets[j], i, j }; }, firstOpen = w => Math.max(0, (w.items || []).findIndex(it => it.sets.some(q => !q.done)));
const pickTo = (to, id) => { if (to === 'w') { const w = live(); if (!w) return; quiet(() => A.addExTo(w.id, id, false)); S.sh = 'wo'; S.wop = live().items.length - 1; } else { quiet(() => A.addExTo(to.slice(2), id, true)); S.sh = 'rt.' + to.slice(2); } };
/* a tab as it is when you come to it */
const anew = v => ({ v, q: '', path: [], pj: '', mon: CM(), day: 0, mo: 0, ans: TH ? { ai: 1, m: 'Thinking', th: 1 } : S.ans && S.ans.nu ? { ...S.ans, nu: v !== 'home' } : null, tq: '' });
/* saves the link in what was typed or pasted. False when there is none */
const saveFind = v => { const u = linkIn(v) || (/^[\w-]+(\.[\w-]+)+\/\S+$/.test(v.trim()) ? A.safeUrl('https://' + v.trim()) : ''); if (!u) { say('That link doesn\u2019t look right', false); return false; } undoable('Saved to Finds'); S.fi = addFind(data(), u).id; S.fs = 'new'; S.fk = S.q = ''; return true; };
const act = {
  fs: x => { S.fs = x; S.fi = S.q = ''; }, fk: x => { S.fk = x; S.fi = ''; }, fi: x => { S.fi = x; },
  fpk: x => { const [id, w] = x.split(':'), f = data().finds.find(q => q.id === id); if (!f) return; undoable({ keep: 'Kept', drop: 'Dropped' }[w] || 'Back in To decide'); f.pick = w; if (S.op[0] === 'f') S.op = ''; },
  ftry: x => { const d = data(), f = d.finds.find(q => q.id === x); if (!f) return; undoable(f.p ? 'Added to ' + f.p.n : 'Added to your to-dos'); addTask(d, f.ck && f.ck.todo || (f.t ? 'Try ' + f.t : 'Look at ' + srcOf(f.u)), f.p, { lk: (f.ck && f.ck.lks.find(l => l.u) || {}).u || f.u }); f.pick = 'try'; if (S.op[0] === 'f') S.op = ''; },
  fver: x => { quiet(() => A.findCheck(x)); }, fstop: x => { quiet(() => A.patch('finds', x, { want: 0 })); }, fall: () => { quiet(() => toPick(data()).filter(f => !f.ck && !f.want).forEach(f => A.findCheck(f.id))); },
  go: x => { if (x === S.v && deep()) { act.close(); return; } if (x === S.v) S.reset = 1; else { S.dir = Math.sign(IX(x) - IX(S.v)); hush(); } Object.assign(S, shut, anew(x)); }, tab: x => Object.assign(S, shut, { tab: x, q: '' }), close: () => { S.path = S.path.slice(0, -1); Object.assign(S, shut); },
  orb: () => { if (S.v === 'home') hear(); else act.go('home'); }, say1: x => { act$() && act$().blur(); told(x); }, dn: () => { S.dn = !S.dn; },
  wo: x => into('wo', x), wos: x => { S.path = [...S.path.slice(0, -1), ['wo', x]]; }, lift: x => into('lift', x), rg: x => { S.rg = x; }, sel: x => { S.lf = x; }, lf: x => { S.lf = x; S.sh = ''; },
  day: x => { S.day = +x; S.mon = mOf(at0(+x)); look(); }, mo: () => { S.mo = !S.mo; S.mon = mOf(at0(S.day)); look(); }, mon: x => { if (+x) { S.mon += +x; /* on the phone the picked day goes along, so the week opens on it and not on today */ if (PH) S.day = Math.min(dOff(mStart(S.mon)) + at0(S.day).getDate(), dOff(mStart(S.mon + 1))) - 1; } else { S.mon = CM(); S.day = 0; } look(); }, off: x => { S.off = LS.off = { ...S.off, [x]: !S.off[x] }; saveLS(); },
  pj: x => { const [p, t] = x.split('|'); if (PH) { const q = data().pj.find(y => y.id === p); if (S.v !== 'home') act.go('home'); Object.assign(S, shut); if (q) S.ans = one(q); return; } Object.assign(S, shut, { v: 'li', tab: 'pj', pj: p, q: '', op: t ? 't:' + t : '', fresh: 1 }); },
  op: x => { S.sh = ''; if (!PH && S.v === 'home') { Object.assign(S, shut, { v: 'li', tab: x[0] === 't' ? 'to' : 'id', q: '', op: x }); return; } S.fresh = !S.op; S.op = S.op === x ? '' : x; S.ex = ''; }, ev: x => { const d = evCut(x)[1]; S.sh = ''; if (S.v === 'cal' && !PH) { S.day = d; S.mon = mOf(at0(d)); } S.fresh = !S.op; S.op = S.op === 'e:' + x ? '' : 'e:' + x; S.ex = ''; }, shut: () => { S.op = S.ex = ''; },
  ex: x => { S.ex = S.ex === x ? '' : x; const t = item(), e = openEv(); if (x === 'due') S.pm = mOf(at0(e ? e.rep ? e.fr : e.d0 : t && t.due || 0)); if (x === 'until' && e) { const u = e.g ? (ruleOf(e) || {}).until : e.un; S.pm = mOf(at0(u ? dN(u) : e.d0)); } }, seto: x => { const i = x.indexOf('.'); setO(x.slice(0, i), x.slice(i + 1)); }, ddo: x => { const k = dd.k, v = DD[k].O[+x][0]; ddShut(); setO(k, v); }, ddd: x => { const u = dd.k === 'u'; ddShut(); if (u) S.un = +x; else { S.ad = +x; S.adx = 1; } }, nolast: () => { S.un = null; }, pop: x => { S.pop = S.pop === x ? '' : x; const p = proj(); if (p) S.pm = mOf(at0(p.due || 0)); }, pm: x => { S.pm += +x; },
  due: x => { const v = x === '' ? null : +x, e = openEv(); if (e) { const by = v - (e.rep ? e.fr : e.d0); changeEvent(e, { d0: e.d0 + by, d1: e.d1 + by }, (e.rep ? 'Starts ' : 'Moved to ') + dayName(v)); S.ex = ''; const n = openEv(); if (n && S.v === 'cal') { S.day = n.d; S.mon = mOf(at0(n.d)); } return; } undoable(); if (S.pop) { proj().due = v; S.pop = ''; } else { const t = item(); t.due = v; if (v === null) t.time = undefined; S.ex = ''; } },
  rep: x => { changeEvent(openEv(), { rep: x }, '', saveRepeat); S.ex = ''; }, until: x => { changeEvent(openEv(), { un: x === '' ? '' : dS(+x) }, x === '' ? 'No last day' : 'Last day changed', saveRepeat); S.ex = ''; }, allday: () => { const e = openEv(); changeEvent(e, e.ad ? { ad: false, s0: 540, len: 60, d1: e.d0 } : { ad: true }); },
  setp: x => { undoable(); const d = data(), t = item(), p = d.pj.find(q => q.id === x) || null; if (S.op[0] === 'i') t.p = p; else if (t.p !== p) { const L = t.p ? t.p.steps : d.life; L.splice(L.indexOf(t), 1); t.p = p; const N = p ? p.steps : d.life; t.o = maxO(N); N.push(t); } S.ex = ''; }, set: x => { undoable(); const i = x.indexOf('|'); proj()[x.slice(0, i)] = x.slice(i + 1); S.pop = ''; }, unlink: x => { S.ask = 'l:' + x; },
  mk: x => {
    const d = data(), i = item(); if (!i) return; undoable(x === 'to' ? 'Made a to-do' : 'Started a project'); d.ideas.splice(d.ideas.indexOf(i), 1); S.op = S.ex = S.q = ''; const id = i.v ? newId() : i.id;
    /* a recording stays saved: the voice idea is only marked as used */
    if (i.v) d.used = i.id;
    if (x === 'to') { addTask(d, i.t, i.p, { id, no: i.no }); if (!PH) S.tab = 'to'; S.op = 't:' + id; S.fresh = 1; } else { const p = addProj(d, i.t, { notes: i.no }); p.log.push({ id: newId(), t: 'Started from an idea', d: 0 }); if (!PH) { S.tab = 'pj'; S.pj = p.id; } }
  },
  del: x => { S.ask = x; }, no: () => { S.ask = ''; }, yes: x => {
    const q = S.ask, d = data(), id = q.slice(2), T = q[0]; S.ask = ''; if (!q) return;
    if (T === 'e') { UN = dropEvent(evFind(id), x === 'one'); D = null; S.op = S.ex = ''; say('Deleted'); return; }
    if (T === 'g') { A.gDisconnect(); EV = new Map(); return; }
    if (T === 'b') { A.goBack(id).then(un => { if (!un) return say('Nothing has changed since then', false); settleAll(); D = null; EV = new Map(); UN = un; render(); say('Everything is back to that day'); }, e => say(e.message, false)); return; }
    if ('rwd'.includes(T)) { const c = T === 'r' ? 'routines' : 'workouts', put = v => quiet(() => A.patch(c, id, { deleted: v })); put(true); UN = () => put(false); if (S.path.some(p => p[1] === id)) S.path = S.path.filter(p => p[1] !== id); S.sh = ''; say(T === 'd' ? 'Workout discarded' : 'Deleted'); return; }
    undoable('Deleted'); if (T === 'l') { proj().links.splice(+id, 1); return; } if (T === 't') { const t = d.todo().find(y => y.id === id), L = t.p ? t.p.steps : d.life; L.splice(L.indexOf(t), 1); } else if (T === 'i') d.ideas = d.ideas.filter(y => y.id !== id); else if (T === 'f') d.finds = d.finds.filter(y => y.id !== id); else { d.pj = d.pj.filter(y => y.id !== id); d.ideas.forEach(i => { if (i.p && i.p.id === id) i.p = null; }); S.pj = ''; } S.op = S.ex = '';
  },
  undo: () => { if (UN) { const f = UN; UN = null; settleAll(); f(); D = null; EV = new Map(); toast.classList.remove('on'); if (S.ans && S.ans.un) S.ans = null; } }, tick: x => { undoable(); const t = data().todo().find(q => q.id === x); if (t) { t.done = !t.done; t.jt = t.done; } }, play: x => { A.togglePlay(x); setTimeout(soon, 400); },
  unlearn: id => { A.aiLearn({ forget: id }); },
  mic: () => { if (PH) return hear(); if (A.recording()) A.recStop(); else if (A.aiOn()) listen(); else A.recStart(); }, nomic: () => A.recCancel(), who: () => { LS.brain = brain() === 'claude' ? 'local' : 'claude'; saveLS(); A.aiWarm(brain(), ahead); if (S.ans && S.ans.hold) S.ans = null; }, hush: () => { if (!(S.ans && S.ans.th)) TALKS = []; S.ans = null; TH = null; A.aiStop(); A.aiQuiet(); WAIT.set(''); }, aiedit: () => { answer(ASKED()); setTimeout(() => { const e = Q('.ask input'); if (e) e.focus({ preventScroll: true }); }, 60); }, aiyes: () => { const f = S.ans && S.ans.go; if (f) { fate('Done'); answer({ ...f(), ai: 1 }); } }, aino: () => answer(notNow()), aion: () => A.aiSet(true), aioff: () => { TH = null; WAIT.set(''); if (S.ans && S.ans.ai) S.ans = null; A.aiSet(false); }, ailook: () => { A.aiPing(); }, choose: x => { const f = S.ans.L[+x][2]; answer(f()); },
  /* sheets. One that adds things starts empty, and a routine you left without a name or an exercise was never made */
  sh: x => {
    const kind = x === 'add.ev' ? 'ev' : 'to'; if (kind === 'ev') x = 'add'; if (!PH && x && x === S.sh) x = ''; if (PH && S.sh === 'add' && x !== 'add' && A.recording()) A.recStop(); if (S.sh.startsWith('rt.') && !x) { const id = S.sh.slice(3); if (!rout0(id) && A.get('routines', id)) { quiet(() => A.patch('routines', id, { deleted: true })); if (S.rt === id) S.rt = ''; } }
    if (x === 'add') Object.assign(S, { kind, ad: S.v === 'cal' ? S.day : 0, adx: 0, ts: null, te: null, prj: '', nw: '', rp: '', un: null }); if (x === 'wo' && S.sh.slice(0, 2) !== 'ep') { const w = live(); if (w) S.wop = firstOpen(w); } Object.assign(S, { sh: x, op: '', ex: '', gx: -1, qf: '' });
  },
  kind: x => { S.kind = x; if (x === 'ev' && S.ad === null) S.ad = 0; }, adday: x => { S.ad = x === '' ? null : +x; S.adx = 1; }, mic2: () => { act$() && act$().blur(); if (A.recording()) { A.recStop(); S.sh = ''; } else A.recStart(); },
  save: () => {
    const v = S.nw.trim(), b = sheet.querySelector('[data-i="new"]'); if (!v) return b && b.focus(); const p = data().pj.find(q => q.id === S.prj) || null; cleared = true; k = 1.2;
    if (S.kind === 'fi' || S.kind !== 'ev' && linkIn(v) === v) { if (!saveFind(v)) return; }
    else if (S.kind === 'ev') { const z = addPlan(S), at = addEvent({ t: cap(z.n || v), d0: z.d, d1: z.d, s0: z.s, len: z.e - z.s, rep: S.rp, un: z.un === null ? '' : dS(z.un) }), e = evFind(at); UN = e && dropLater(e); D = null; if (UN) say('Added for ' + low(e.d)); }
    else if (S.kind === 'id') { undoable('Saved to ' + (p ? p.n : 'ideas')); addIdea(data(), cap(v), p); } else { const z = addPlan(S), due = z.d; addTask(data(), cap(z.n || v), p, { due, time: due === null ? undefined : z.t }); undoable(due === null ? 'Added' : 'Added for ' + low(due)); }
    S.sh = S.nw = S.prj = ''; act$() && act$().blur();
  },
  /* the gym */
  rt: x => { S.rt = x; }, mg: x => { if (rout()) return; S.mg = S.mg.includes(x) ? S.mg.filter(g => g !== x) : [...S.mg, x]; }, gt: x => { S.gt = x; }, gm: x => { S.gm += +x; },
  newr: () => { const id = newId(); quiet(() => A.put('routines', { id, name: '', items: [], order: Math.max(0, ...A.routinesList().map(r => r.order || 0)) + 10, createdAt: A.now() })); act.sh('rt.' + id); S.rt = id; },
  start: () => { if (!live()) { const r = rout(); quiet(() => { A.startWorkout(r ? r.id : ''); if (!r) A.patch('workouts', live().id, { name: S.mg.length ? S.mg.join(', ') : 'Workout' }); }); RST = 0; S.wop = 0; } act.sh(live().items.length ? 'wo' : 'ep.w'); },
  wop: x => { S.wop = S.wop === +x ? -1 : +x; }, sadd: x => { const { w, it } = setAt(x); it.sets.push({ w: '', r: '', done: false }); putW(w); }, sdel: x => { const { w, it } = setAt(x); if (it.sets.length > 1) it.sets.pop(); putW(w); },
  wdel: x => { const { w, i } = setAt(x), was = w.items; w.items = was.filter((_, n) => n !== i); putW(w); UN = () => { const q = live(); if (q) { q.items = was; putW(q); } }; say('Removed'); S.wop = firstOpen(w); },
  sok: x => {
    const { w, it, s, i, j } = setAt(x); if (!s) return; if (s.done) { s.done = false; putW(w); return; } const t = kd(it.ex), L = lastS(it.ex, w), q = L[j] || L[L.length - 1], n = v => A.num(v) > 0, str = v => String(A.num(v));
    if (t === 't') { if (!n(s.t) && q && n(q.t)) s.t = str(q.t); if (!n(s.t)) { want = `${i}.${j}.t`; return; } } else { if ((s.w ?? '') === '') { const p = planW(w, it.ex); s.w = p ? str(p) : q && n(q.w) ? str(q.w) : ''; } if (!n(s.r) && q && n(q.r)) s.r = str(q.r); if (!n(s.r)) { want = `${i}.${j}.${t === 'w' && s.w === '' ? 'w' : 'r'}`; return; } }
    s.done = true; RST = Date.now(); putW(w); if (it.sets.every(q => q.done) && w.items.some(q => q.sets.some(z => !z.done))) S.wop = firstOpen(w);
  },
  fin: () => {
    const w = live(); if (!w) return; const was = JSON.parse(JSON.stringify(w)); w.items.forEach(it => it.sets.forEach(q => { if (!q.done && A.num(kd(it.ex) === 't' ? q.t : q.r) > 0) q.done = true; })); if (!w.items.some(it => it.sets.some(q => q.done))) { S.ask = 'd:' + w.id; return; }
    quiet(() => A.finishWorkout(w.id)); RST = 0; k = 1.2; UN = () => quiet(() => A.put('workouts', was)); Object.assign(S, shut); if (PH) S.sh = 'wd.' + w.id; else Object.assign(S, { v: 'gy', path: [['wo', w.id]] }); say('Workout saved');
  },
  pick: x => { const i = x.indexOf('|'); pickTo(x.slice(0, i), x.slice(i + 1)); }, newx: to => { S.nx = { n: S.qf, m: to === 'w' && S.mg.length === 1 ? S.mg[0] : '', k: 'w' }; S.sh = 'nx.' + to; }, nxm: x => { S.nx.m = x; }, nxk: x => { S.nx.k = x; },
  nxs: to => { const n = cap(S.nx.n.trim()); if (!n) { const e = sheet.querySelector('[data-i="nxn"]'); return e && e.focus(); } if (!S.nx.m) return say('Pick what it trains first', false); const id = newId(); quiet(() => A.put('exercises', { id, name: n, muscle: S.nx.m, kind: S.nx.k, createdAt: A.now() })); pickTo(to, id); },
  gx: x => { S.gx = S.gx === +x ? -1 : +x; }, gmv: x => { const [i, d] = x.split('.').map(Number), id = S.sh.slice(3), L = rItems(A.get('routines', id)).slice(); L.splice(i + d, 0, L.splice(i, 1)[0]); S.gx = i + d; setR0(id, { items: L }); }, gdel: x => { const id = S.sh.slice(3), was = rItems(A.get('routines', id)); setR0(id, { items: was.filter((_, n) => n !== +x) }); S.gx = -1; UN = () => setR0(id, { items: was }); say('Removed'); },
  /* settings */
  drvnow: () => A.driveNow(), drvon: () => A.driveSet(true), drvoff: () => A.driveSet(false),
  opt: x => { LS[x] = LS[x] === 0 ? 1 : 0; saveLS(); },
  gkeys: () => { const v = q => { const b = Q(`[data-i="${q}"]`); return b ? b.value.trim() : null; }, m = A.gKeys(v('gc'), v('gs')); if (m) return say(m, false); cleared = true; say('Saved', false); act$() && act$().blur(); }, gauth: x => A.gAuth(!!x), gforget: () => A.gForget(), ghide: x => { A.ui.gHide = { ...(A.ui.gHide || {}), [x]: !(A.ui.gHide || {})[x] }; A.saveUi(); EV = new Map(); },
  /* the widget's text is fetched after the tap: iOS only allows that when the copy itself starts right away */
  bkey: () => { const a = root.querySelector('[data-i="baddr"]').value.trim(); if (!a) { say('Fill in the address first', false); return; } const get = A.boxKey(a).then(k => { if (!k) throw 0; return k; }), ok = () => say('Copied. Paste it when the shortcut asks', false), no = () => say('That didn\u2019t work. Check the address and your connection', false); try { navigator.clipboard.write([new ClipboardItem({ 'text/plain': get.then(k => new Blob([k], { type: 'text/plain' })) })]).then(ok, no); } catch { get.then(k => navigator.clipboard.writeText(k)).then(ok, no); } },
  wcode: () => { const ok = () => say('Copied. Now paste it in Scriptable', false), no = () => say('It couldn\u2019t be copied. Check your connection', false), get = fetch('widget.js', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }); try { navigator.clipboard.write([new ClipboardItem({ 'text/plain': get.then(t => new Blob([t], { type: 'text/plain' })) })]).then(ok, no); } catch { get.then(t => navigator.clipboard.writeText(t)).then(ok, no); } },
  wkey: () => { const k = A.widgetKey({ h24: LS.h24 ? 1 : 0, sky: LS.sky || 'auto' }), no = () => say('It couldn\u2019t be copied', false); if (k && navigator.clipboard) navigator.clipboard.writeText(k).then(() => say('Copied. Now run Life in Scriptable', false), no); else no(); },
  copy: x => { const ok = () => say('Copied', false); navigator.clipboard ? navigator.clipboard.writeText(x).then(ok, () => say('Press and hold the text to copy it', false)) : say('Press and hold the text to copy it', false); }, save1: () => A.exportFile()
};
/* the app only loads Google events around the month on screen */
const look = () => { const d = S.mon === CM() ? '' : dS(dOff(mStart(S.mon))); if ((A.ui.calDay || '') !== d) { A.ui.calDay = d; A.gRefresh(); } };
let noClick = 0; const quietTap = () => { noClick = 1; setTimeout(() => { noClick = 0; }, 60); };
/* folding moves the row itself, without drawing the page again */
const fold = x => { S.acc = S.acc === x ? '' : x; root.querySelectorAll('.stage:not(.ghost) .acn').forEach(e => { const on = e.dataset.f === S.acc; e.classList.toggle('opn', on); e.querySelector('.acr').setAttribute('aria-expanded', on); }); };
root.addEventListener('click', e => {
  if (BOOT) return BOOT.skip(); if (noClick) return; const t = e.target, b = t.closest('[data-a]'), out = !b && !t.closest('input,textarea,label,a,.menu,.pan,.dlg,.ans,.sheet'); if (t.closest('a')) return; if (dd && !t.closest('.ddm')) return ddShut(); if (b && b.dataset.a === 'dd') return drops(b.dataset.x, !e.detail); if (b && !t.closest('.menu') && b.dataset.a !== 'pop') S.pop = ''; if (b && b.dataset.a === 'acc') return fold(b.dataset.x);
  if (out && !PH && (S.op || S.pop || S.sh && !/^(wo|ep|nx)/.test(S.sh))) { if (S.sh) act.sh(''); S.op = S.ex = S.pop = ''; render(); } else if (b && act[b.dataset.a]) { const n = b.dataset.a; why = { b }; act[n](b.dataset.x); k = Math.max(k, n === 'tick' || n === 'sok' ? 1 : .5); render(); } else if (PH && S.v === 'home' && out && (S.ans || S.hear)) { hush(); S.ans = null; render(); }
});
/* ---------- dropdowns: one glass menu that grows out of the row you pressed. It lies above everything, since cards and sheets cut off what reaches past them ---------- */
const setO = (k, v) => {
  if (k === 'p') S.prj = v; else if (k === 'r') S.rp = v; else if (k.startsWith('plan.')) { const days = A.gyPlan().days.slice(); days[+k.slice(5)] = v; quiet(() => A.savePlan({ mode: 'days', days })); }
  else if (k === 'rest') { LS.rest = +v; saveLS(); } else if (['sky', 'blob', 'h24'].includes(k)) { LS[k] = k === 'h24' ? +v : v; saveLS(); clock(); } else if (k === 'brain') { LS.brain = v; saveLS(); if (S.ans && S.ans.hold) S.ans = null; } else if (k === 'voice') { LS.voice = v; saveLS(); A.aiSay('Hey, this is how I sound.', v); } else if (k === 'goback') { if (v) S.ask = 'b:' + v; } else if (k === 'gdef') { A.ui.gDefault = v; A.saveUi(); } else { A.cfg[k] = k === 'wk0' ? +v : v; A.saveCfg(); GK = ''; D = null; }
};
const ddRow = () => [...root.querySelectorAll(`[data-a="dd"][data-x="${dd.k}"]`)].find(e => !e.closest('.ghost'));
const ddDraw = () => { const o = DD[dd.k], e = dd.e, m = e.contains(act$()) ? mark(act$()) : null; e.innerHTML = o.O ? o.O.map(([v, t], i) => btn('ddo', i, `<span class="gr">${t}</span>${v === o.c ? ic('ok', 16) : ''}`, 'mi' + (v === o.c ? ' on' : ''), '', `role="option" aria-selected="${v === o.c}"`)).join('') : pickDay(S, o.day, 'ddd'); dd.at = ''; refocus(e, m); };
/* below the row if it fits, else on the side with more room, measured where its row will be once the sheet has stopped gliding */
const ddPlace = () => {
  const a = ddRow(); if (!a) return ddShut(); const f = a.closest('.pick') || a, b = root.getBoundingClientRect(), r = f.getBoundingClientRect(), g = sheet.contains(a) && parseFloat(getComputedStyle(sheet).translate.split(' ')[1]) || 0, y0 = (r.top - b.top) / Z - g, y1 = (r.bottom - b.top) / Z - g, x1 = (r.right - b.left) / Z, key = [y0, y1, x1, W, H].join(); if (key === dd.at) return; dd.at = key;
  const e = dd.e, c = e.style; c.maxHeight = ''; const h = Math.min(e.offsetHeight, DD[dd.k].O ? 330 : 420), dn = H - BB - 8 - y1, up = y0 - TT, low1 = dn >= h || dn >= up; c.maxHeight = Math.min(h, Math.max(120, low1 ? dn : up)) + 'px'; c.right = clamp(W - x1 - 8, 10, Math.max(10, W - e.offsetWidth - 10)) + 'px'; c.top = low1 ? y1 - 4 + 'px' : 'auto'; c.bottom = low1 ? 'auto' : H - y0 - 4 + 'px'; dd.o = 'calc(100% - 26px) ' + (low1 ? '0' : '100%');
};
function drops(k, kb) {
  const o = DD[k]; if (dd) ddShut(); if (!o || o.O && !o.O.length) return; if (o.O === undefined) S.pm = mOf(at0(o.day || 0));
  const v = el('div', 'ddv'), e = el('div', 'menu ddm' + (o.O ? '' : ' day')); e.setAttribute('role', o.O ? 'listbox' : 'dialog'); e.setAttribute('aria-label', o.l); dd = { k, kb, e, v }; root.append(v, e); if (PH && typing()) { act$().blur(); lift(0); } calm = performance.now() + 340; ddDraw(); ddPlace(); const a = ddRow(), on = e.querySelector('.on') || e.querySelector('button'); if (!dd) return; a.setAttribute('aria-expanded', 'true');
  if (o.O) e.scrollTop = on.offsetTop - (e.clientHeight - on.offsetHeight) / 2; if (!PH) on.focus({ preventScroll: true }); grow(e, dd.o); setTimeout(() => { if (dd && dd.e === e) ddPlace(); }, 420);
}
function ddShut() {
  calm = performance.now() + 170; const { e, v, kb, o } = dd, a = ddRow(), out = () => e.remove(); dd = null; v.remove(); e.inert = true; if (a) { a.setAttribute('aria-expanded', 'false'); if (kb) a.focus({ preventScroll: true }); }
  if (still.matches) out(); else { e.style.transformOrigin = o; e.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.8)' }], { duration: 150, easing: 'ease-in', fill: 'forwards' }).finished.then(out, out); } setTimeout(() => { if (later && !busy()) soon(); }, 200);
}
const ddKey = e => {
  const L = [...dd.e.querySelectorAll('button')], i = L.indexOf(act$()), day = !DD[dd.k].O, n = { ArrowDown: day ? 7 : 1, ArrowUp: day ? -7 : -1, ArrowRight: day ? 1 : 0, ArrowLeft: day ? -1 : 0, Home: -999, End: 999 }[e.key]; dd.kb = true;
  if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); ddShut(); return true; } if (!n) return false; e.preventDefault(); L[clamp(i + n, 0, L.length - 1)].focus(); return true;
};
/* ---------- typing ---------- */
/* Add: only the rows change while you type or turn a wheel. Drawing the sheet again would close the wheel */
const addShow = () => { const T = document.createElement('div'), o = '[data-pick]'; sheet.h = ''; T.innerHTML = addRows(S); T.querySelectorAll(o).forEach(n => { const w = sheet.querySelector(`[data-pick="${n.dataset.pick}"]`); if (!w) return; const x = w.parentNode.querySelector('.ib'); w.parentNode.querySelector('.nm').innerHTML = n.parentNode.querySelector('.nm').innerHTML; if (x) x.className = n.parentNode.querySelector('.ib').className; if (w !== act$() && w.value !== n.value) w.value = n.value; }); };
const typedNew = v => { if (S.kind !== 'id') { const a = readQ(S.nw), b = readQ(v); if (b.day !== null && b.day !== a.day) S.adx = 0; if (b.time !== null && (b.time !== a.time || b.end !== a.end)) S.ts = S.te = null; } S.nw = v; addShow(); };
const picked = (p, v) => { if (!v) S[p === 's' ? 'ts' : 'te'] = null; else if (p === 'e') S.te = A.hm2m(v); else { const z = addPlan(S); S.ts = A.hm2m(v); if (z.bye) S.te = Math.min(1439, S.ts + z.e - z.s); } addShow(); };
/* a phone opens the wheel from anywhere on the button, other browsers only when asked */
sheet.addEventListener('click', e => { const b = e.target; if (b.dataset.pick && b.matches('input') && !('standalone' in navigator) && b.showPicker) try { b.showPicker(); } catch (_) {} });
root.addEventListener('input', e => {
  const b = e.target, d = b.dataset, i = d.i; k = Math.max(k, .25); if (i === 'ask') { S.tq = b.value; FL.tap(0, -1, .5); } else if (d.ed !== undefined || i === 'time') typed(b); else if (i === 'q') { S.q = b.value; render(); } else if (i === 'new') typedNew(b.value); else if (d.pick) picked(d.pick, b.value); else if (i === 'nxn') S.nx.n = b.value; else if (d.q !== undefined) filter();
  else if (d.g) { if (d.g === 'wn') { const w = live(); if (w) { w.name = b.value; putW(w); } return; } const id = S.sh.slice(3), r = A.get('routines', id); if (!r) return; if (d.g === 'n') return void setR0(id, { name: b.value }); const [f, n] = d.g.split('.'), v = b.value.trim(); setR0(id, { items: rItems(r).map((q, m) => m === +n ? { ...q, [f]: f === 'sets' ? clamp(Math.round(A.num(v)), 1, 20) : v } : q) }); }
  else if (d.s) { const [i, j, f] = d.s.split('.'), { w, s } = setAt(i + '.' + j); if (s) { s[f] = b.value.trim().replace(',', '.'); if (s.done && !(A.num(f === 'r' || f === 't' ? s[f] : 1) > 0)) s.done = false; putW(w); } }
});
/* typing changes the thing at once, here and wherever else it shows, without redrawing the page. It is saved after a short pause */
let saveT = 0; const settleAll = () => { clearTimeout(saveT); flushEvent(); commit(); };
const typed = b => {
  const i = b.dataset.i, v = b.value, each = (s, f) => app.querySelectorAll(LV + ' ' + s).forEach(f); if (b.dataset.ed !== undefined) b.previousElementSibling.textContent = (v || b.placeholder) + (b.tagName === 'TEXTAREA' ? '\u200b' : ''); if (i[0] === 'e') return;
  const x = i === 'fnote' ? data().finds.find(f => f.id === (S.fi || (app.querySelector(LV + ' .fd1 [data-a="del"]') || { dataset: { x: '' } }).dataset.x.slice(2))) : 'name note time'.includes(i) ? item() : proj(); if (!x) return; UN = null; toast.classList.remove('on'); clearTimeout(saveT); saveT = setTimeout(commit, 500);
  if (i === 'name') { if (v.trim()) { x.t = v.trim(); each(`[data-n="${x.id}"]`, e => { e.textContent = x.t; }); } } else if (i === 'note') { const had = !!x.no; x.no = v; if (PH || had === !!v) each(`[data-no="${x.id}"]`, e => { e.textContent = v; }); else render(); } else if (i === 'pname') { if (v.trim()) x.n = v.trim(); } else if (i === 'what') x.what = v; else if (i === 'pnote') x.notes = v; else if (i === 'fnote') x.no = v;
  else if (i === 'time') { const t = readT(v); if (!v.trim()) x.time = undefined; else if (t !== null) { x.time = t; if (x.due === null) { x.due = 0; if (!PH) { render(); return; } } } each(`[data-w="${x.id}"]`, e => { if (x.due >= 0) e.textContent = x.time !== undefined ? T12(x.time) : dayName(x.due); }); }
};
/* an event is saved when you leave the box, because Google gets every change */
function flushEvent(b = act$()) {
  const i = b && b.dataset && b.dataset.i, e = i && ['ename', 'enote', 'ewhere', 'efrom', 'eto'].includes(i) && openEv(); if (!e) return; const v = b.value.trim(), t = readT(b.value); let o = null;
  if (i === 'ename') { if (v && v !== e.t) o = { t: v }; } else if (i === 'enote') { if (b.value !== plain(e.no)) o = { no: b.value }; } else if (i === 'ewhere') { if (v !== e.w) o = { w: v }; } else if (t !== null && i === 'efrom') { if (t !== e.s0) o = { s0: t, len: Math.min(e.len, 1439 - t) }; } else if (t !== null && t !== (e.s0 + e.len) % 1440) o = { len: t > e.s0 ? t - e.s0 : t + 1440 - e.s0 };
  if (o) changeEvent(e, o);
}
root.addEventListener('change', e => {
  const b = e.target, d = b.dataset, i = d.i;
  if (d.file !== undefined) { A.importFile(b.files[0]); return; } if (d.g && d.g.startsWith('sets.') && !(A.num(b.value) > 0)) { b.value = 1; return; }
  if (!i) return; if (i[0] === 'e') { flushEvent(b); if (openEv()) later = true; return; } if (i === 'time') { const t = item(); if (t) b.value = t.time !== undefined ? T12(t.time) : ''; } if ((i === 'name' || i === 'pname') && !b.value.trim()) { const x = i === 'name' ? item() : proj(); if (x) { b.value = i === 'name' ? x.t : x.n; b.previousElementSibling.textContent = b.value; } }
});
/* the boxes that add something: Enter adds it and leaves the box ready for the next one */
const ADD = {
  ask: v => { told(v); if (PH && !(S.ans && S.ans.pd)) act$() && act$().blur(); }, add: v => { undoable(); const q = readQ(v), d = S.v === 'cal' ? Math.max(0, S.day) : 0, t = addTask(data(), cap(q.title || v), null, { due: q.day ?? d, time: q.time ?? undefined }); if (t.due !== (S.v === 'cal' ? S.day : 0)) sent.m = 'Added for ' + low(t.due); S.q = ''; }, adds: v => { undoable(); const q = readQ(v), due = q.day ?? (q.time !== null ? 0 : null); addTask(data(), cap(q.title || v), proj(), { due, time: q.time ?? undefined }); }, addi: v => { undoable(); addIdea(data(), cap(v), null); S.q = ''; },
  addf: v => { saveFind(v); },
  adde: v => { const at = lineEvent(v, S.v === 'cal' ? S.day : 0), e = evFind(at); UN = e && dropLater(e); if (e && S.v === 'cal') { S.day = e.d; S.mon = mOf(at0(e.d)); } S.fresh = 1; S.op = 'e:' + at; S.ex = ''; D = null; if (UN) say('Added for ' + low(e.d)); },
  addp: v => { undoable(); const p = addProj(data(), v); p.log.push({ id: newId(), t: 'Started', d: 0 }); S.pj = p.id; S.q = ''; }, addl: v => { undoable(); const p = proj(); p.log.unshift({ id: newId(), t: v, d: 0 }); }, addk: v => { const u = A.safeUrl(v) || A.safeUrl('https://' + v); if (!u || !/\./.test(v)) return say('That link doesn\u2019t look right', false); undoable(); proj().links.push({ t: '', u }); }
};
/* Enter in a set: weight, then reps, then the set is done and the next one is ready */
const nextSet = x => { const [i, j, f] = x.split('.'), n = +i; if (f === 'w') { want = `${i}.${j}.r`; return; } if (f === 't' && !A.num(setAt(i + '.' + j).s.t)) return; if (!setAt(i + '.' + j).s.done) act.sok(i + '.' + j); if (want) return; const it = live().items[S.wop], q = it ? it.sets.findIndex(s => !s.done) : -1; if (q >= 0) { const K = kd(it.ex); want = `${S.wop}.${q}.${K === 't' ? 't' : K === 'b' && n === S.wop ? 'r' : 'w'}`; } else act$() && act$().blur(); };
/* a link pasted into Finds is saved at once, without Enter */
root.addEventListener('paste', e => { const b = e.target, v = (e.clipboardData.getData('text') || '').trim(); if (b.dataset.i !== 'addf' || /\s/.test(v) || !linkIn(v)) return; e.preventDefault(); b.value = ''; b.blur(); cleared = true; k = 1; saveFind(v); render(); });
root.addEventListener('keydown', e => {
  const b = e.target, d = b.dataset, i = d.i; if ((e.key === 'Enter' || e.key === ' ') && b.matches('div[data-a]')) { e.preventDefault(); b.click(); return; } if (e.isComposing || e.key !== 'Enter') return;
  if (d.s) { e.preventDefault(); nextSet(d.s); k = 1; render(); return; } if (d.g) { e.preventDefault(); const L = [...sheet.querySelectorAll('.gg input')], n = L[L.indexOf(b) + 1]; if (n && L.includes(b)) n.focus(); else b.blur(); return; } if (d.q !== undefined) { const L = [...sheet.querySelectorAll('.pls .r')].filter(r => !r.hidden); if (b.value.trim() && L.length === 1) L[0].click(); else if (b.value.trim() && !L.length && sheet.querySelector('.mk0')) sheet.querySelector('.mk0').click(); return; }
  const go = { new: 'save', gs: 'gkeys' }[i]; if (go) { e.preventDefault(); act[go](); render(); return; } if (['name', 'pname', 'what', 'time', 'ename', 'efrom', 'eto', 'ewhere', 'nxn', 'gc'].includes(i)) { e.preventDefault(); b.blur(); return; } if (ADD[i] && b.value.trim()) { e.preventDefault(); /* or the same press would also answer a question that opens now */ const v = b.value.trim(); b.value = ''; cleared = true; k = 1; ADD[i](v); render(); }
});
app.addEventListener('pointermove', e => { const h = e.pointerType !== 'touch' && e.target.closest('[data-tip]'); if (!h || held) { tp.style.opacity = 0; return; } const b = root.getBoundingClientRect(), f = b.width / root.offsetWidth, x = (e.clientX - b.left) / f, y = (e.clientY - b.top) / f, L = h.dataset.tip.split('|').filter(Boolean); if (tp.k !== h.dataset.tip) { tp.k = h.dataset.tip; tp.innerHTML = `<span>${esc(L[0])}</span>${L.slice(1).map((l, i) => i ? `<i>${esc(l)}</i>` : `<b>${esc(l)}</b>`).join('')}`; tp.wh = [tp.offsetWidth, tp.offsetHeight]; } const [w, ht] = tp.wh; tp.style.transform = `translate(${clamp(x - w / 2, 12, root.offsetWidth - w - 12)}px,${y - ht - 16 < 8 ? y + 22 : y - ht - 16}px)`; tp.style.opacity = 1; }); app.addEventListener('pointerleave', () => { tp.style.opacity = 0; });
document.addEventListener('keydown', e => { if (dd && ddKey(e)) return; const t = e.composedPath()[0], ty = t.matches && t.matches('input,textarea'); if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key === 'z' && UN && !S.ask && !ty) { e.preventDefault(); act.undo(); render(); return; } if (e.key !== 'Escape') return; if (BOOT) return BOOT.skip(); if (drag.busy()) return drag.drop(); if (S.ask) S.ask = ''; else if (S.pop) S.pop = ''; else if (S.ex) S.ex = ''; else if (S.op) S.op = ''; else if (S.sh) act.sh(/^(ep\.w|nx\.w)/.test(S.sh) && live() ? 'wo' : ''); else if (S.path.length) act.close(); else if (S.hear) hush(); else if (S.ans) S.ans = null; else return; if (ty) t.blur(); render(); });

/* ---------- fingers: swipe the body card to change routine, slide along the chart to read it, pull the sheet down to close it ---------- */
if (PH) {
  let sw = null; app.addEventListener('pointerdown', e => { sw = e.target.closest('.gc') && !e.target.closest('.rts') ? [e.clientX, e.clientY] : null; }); app.addEventListener('pointercancel', () => { sw = null; });
  /* swipe sideways to the next tab: the page follows the finger, its neighbor comes along, and so do the lit tab and the blob. The chart, and a row of routines or events that scrolls, keep their own sideways moves.
     On the body card a swipe changes the routine, and past the first one it leads back to Calendar */
  let q = null, stop = null;
  const nowX = () => performance.now(), slides = () => !still.matches && LS.slide !== 0, to = d => TABS[IX(S.v) + (d < 0 ? 1 : -1)], shift = (e, x) => { e.style.transform = `translateX(${x}px)`; };
  const beside = v => { const keep = { ...S }, ck = [CK, CN]; let h = ''; try { Object.assign(S, shut, anew(v)); curve.n = OLN = CN = 0; CK = 'ph' + v + ':'; h = Phone[v](data()); } finally { Object.assign(S, keep); [CK, CN] = ck; } const e = el('main', 'pg ghost', h); e.h0 = h; e.inert = true; app.prepend(e); fitNext(e.querySelector('.nxt b')); return e; };
  const follow = () => {
    const t = to(q.d), i = IX(S.v), d = t ? clamp(q.d, -W, W) : q.d * .22; if (!slides()) return; shift(q.pg, d); for (const s of [-1, 1]) { const on = t && s === -Math.sign(d); if (on && !q.near[s]) q.near[s] = beside(t[0]); if (q.near[s]) { q.near[s].style.visibility = on ? '' : 'hidden'; shift(q.near[s], d + s * W); } }
    const f = Math.abs(d) / W, j = S.v === 'home' ? 0 : i - 1; Q('.tabs>i').style.transition = 'none'; lens(j, j - (S.v === 'home' ? 0 : d / W), S.v === 'home' ? (t ? f : 0) : t && t[0] === 'home' ? 1 - f : 1); const hf = S.v === 'home' ? t ? f : 0 : t && t[0] === 'home' ? 1 - f : 1; if (hf < 1) fadeOrb(Math.max(0, 1 - hf * 2)); else if (PULL) fadeOrb(); if (S.v === 'home') for (const e of ['.ask', '.tpa>.cog']) Q(e).style.opacity = t ? Math.max(0, 1 - f * 3) : '';
  };
  const slideTo = (a, b) => { const o = { duration: 340, easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'both' }, L = [...a, ...b].map(([e, x, y]) => e.animate([{ transform: `translateX(${x}px)` }, { transform: `translateX(${y}px)` }], o)); let done = false; stop = () => { if (done) return; done = true; stop = null; L.forEach(m => m.cancel()); a.forEach(([e]) => { e.style.transform = ''; }); b.forEach(([e]) => e.remove()); if (later) soon(); }; L[0].finished.then(stop, () => {}); };
  const letGo = ok => {
    const g = q; q = null; if (!g || !g.on) return; quietTap(); const t = to(g.d), i = Math.sign(g.d), v = g.P.length > 1 ? (g.P[g.P.length - 1][1] - g.P[0][1]) / Math.max(1, g.P[g.P.length - 1][0] - g.P[0][0]) * i : 0, late = nowX() - g.P[g.P.length - 1][0] > 90, go = ok && t && (!late && v > .3 && Math.abs(g.d) > 16 || Math.abs(g.d) > W * .4 && !(v < -.2)), vis = slides(), x = t ? clamp(g.d, -W, W) : g.d * .22;
    held = false; fadeOrb(); Q('.tabs>i').style.transition = ''; for (const e of ['.ask', '.tpa>.cog']) Q(e).style.opacity = '';
    if (!go) { lens(IX(S.v) - 1); if (vis) slideTo([[g.pg, x, 0]], [-1, 1].filter(s => g.near[s]).map(s => [g.near[s], x + s * W, s * W])); else if (later) soon(); return; }
    const top0 = g.pg.scrollTop; if (g.near[i]) g.near[i].remove(); act.go(t[0]); SLID = g.near[-i] || 1; render(); SLID = 0;
    if (vis) { const n = app.querySelector(LV); g.pg.classList.remove('in'); g.pg.classList.add('ghost'); g.pg.inert = true; g.pg.style.transform = ''; if (!g.pg.isConnected) { app.append(g.pg); g.pg.scrollTop = top0; } slideTo([[n, x - i * W, 0]], [[g.pg, x, i * W]]); }
  };
  root.addEventListener('touchstart', e => { if (q) { letGo(false); return; } const t = e.target, row = t.closest('.rts'); if (e.touches.length > 1 || BOOT || held || typing() || S.v === 'set' || t.closest('.lch,.obt,.ddm,.ddv,.sheet,.veil,.dlg,.sug,.toast,.pg input,textarea,select') || row && row.scrollWidth > row.clientWidth + 2) return; const f = e.touches[0]; q = { x: f.clientX, y: f.clientY, body: !!t.closest('.gc') && !t.closest('.rts'), near: {}, P: [], d: 0 }; }, { passive: true });
  root.addEventListener('touchmove', e => {
    if (!q) return; if (q.own) { if (e.cancelable) e.preventDefault(); return; } const f = e.touches[0], dx = f.clientX - q.x, dy = f.clientY - q.y;
    if (!q.on) {
      if (held) { q = null; return; } if (Math.hypot(dx, dy) < 9) { if (Math.abs(dx) > Math.abs(dy) && e.cancelable) e.preventDefault(); return; } if (Math.abs(dx) < Math.abs(dy) * 1.3) { q = null; return; }
      if (q.body) { const c = rout(), L = A.routinesList(); if (dx < 0 || (c ? L.length && L[0].id !== c.id : L.length)) { q.own = 1; if (e.cancelable) e.preventDefault(); return; } }
      sw = null; if (stop) stop(); q.on = held = true; q.x = f.clientX; q.pg = app.querySelector(LV); q.pg.classList.remove('in');
    }
    if (e.cancelable) e.preventDefault(); q.d = (f.clientX - q.x) / Z; q.P.push([nowX(), q.d]); while (q.P.length > 2 && nowX() - q.P[0][0] > 90) q.P.shift(); follow();
  }, { passive: false });
  root.addEventListener('touchend', () => letGo(true)); root.addEventListener('touchcancel', () => letGo(false));
  app.addEventListener('pointerup', e => { if (!sw) return; const x = e.clientX - sw[0], y = e.clientY - sw[1]; sw = null; if (Math.abs(x) < 44 || Math.abs(y) > Math.abs(x)) return; const O = [...A.routinesList().map(r => r.id), 'own'], r = rout(), i = O.indexOf(r ? r.id : 'own'); S.rt = O[clamp(i - Math.sign(x), 0, O.length - 1)]; quietTap(); render(); });
  let rd = null; const read = e => { const c = e.target.closest('.lch'); if (!c) return; if (!rd || rd.c !== c || e.type === 'pointerdown') { const P = [...c.querySelectorAll('.pt')]; rd = { c, P, R: P.map(p => p.querySelector('.hit').getBoundingClientRect().right), n: -1 }; } const P = rd.P, l = data().lifts.find(q => q.x === c.dataset.l); if (!P.length || !l) return; const i = rd.R.findIndex(r => e.clientX < r), n = i < 0 ? P.length - 1 : i; if (n === rd.n) return; rd.n = n; const v = l.V[l.V.length - P.length + n]; P.forEach((p, j) => p.classList.toggle('hv', j === n)); app.querySelector('[data-val]').textContent = fmtV(l, v.v); app.querySelector('[data-day]').textContent = dayName(v.d); }; app.addEventListener('pointerdown', read); app.addEventListener('pointermove', read);
  let g = null, SP = []; sheet.addEventListener('pointerdown', e => { if (e.target.closest('.sc,.pb0,button,input,textarea,.pks')) return; g = e.clientY; SP = [[performance.now(), 0]]; sheet.setPointerCapture(e.pointerId); sheet.style.transition = Q('.veil').style.transition = 'none'; }); sheet.addEventListener('pointermove', e => { if (g === null) return; const d = Math.max(0, (e.clientY - g) / Z), t = performance.now(); SP.push([t, d]); while (SP.length > 2 && t - SP[0][0] > 90) SP.shift(); sheet.style.transform = `translateY(${d}px)`; Q('.veil').style.opacity = Math.max(0, 1 - d / Math.max(1, sheet.offsetHeight)); });
  /* a long pull closes it, and so does a short quick one */
  const end = e => { if (g === null) return; const d = (e.clientY - g) / Z, a = SP[0], z = SP[SP.length - 1], v = performance.now() - z[0] < 90 ? (z[1] - a[1]) / Math.max(1, z[0] - a[0]) : 0, vl = Q('.veil').style; g = null; sheet.style.transition = sheet.style.transform = vl.transition = vl.opacity = ''; if (e.type === 'pointerup' && (d > 90 || v > .45 && d > 12)) { act$() && act$().blur(); act.sh(''); render(); } }; sheet.addEventListener('pointerup', end); sheet.addEventListener('pointercancel', end);
}
/* A tap on a box focuses it here, without scrolling. Left to itself, iOS pushes the whole page up to show the box, and the page then has to push back: that was a visible jump.
   Its own tap must not follow either, since that focuses the box a second time, with the scrolling. So the click is sent by hand */
if (PH) {
  let t0 = null; root.addEventListener('touchstart', e => { const f = e.touches[0]; t0 = e.touches.length === 1 && e.target.matches(KEYS) && e.target !== act$() ? [e.target, f.clientX, f.clientY, performance.now()] : null; }, { passive: true });
  root.addEventListener('touchend', e => {
    const f = e.changedTouches[0], q = t0; t0 = null; if (!q || noClick || held || !e.cancelable || !q[0].isConnected || performance.now() - q[3] > 400 || Math.hypot(f.clientX - q[1], f.clientY - q[2]) > 8) return;
    e.preventDefault(); try { q[0].setSelectionRange(q[0].value.length, q[0].value.length); } catch (_) {} q[0].focus({ preventScroll: true }); q[0].click();
  });
}
/* the phone's logo in the corner scrolls away with its page */
if (PH) app.addEventListener('scroll', e => { if (e.target.classList.contains('pg')) logoAt(e.target.scrollTop); }, true);

/* ---------- the blob: it lives on Home and fades when you leave. It feels the pointer ---------- */
const M = { x: -999, y: -999, on: 0, dn: 0, go: null, drag: 0 }, at = e => { const b = root.getBoundingClientRect(); M.x = (e.clientX - b.left) / Z; M.y = (e.clientY - b.top) / Z; }, inOrb = r => { const x = (2 * (M.x - R0.x) / R0.w - 1) * 1.42, y = (1 - 2 * (M.y - R0.y) / R0.w) * 1.42; return r ? Math.hypot(x, y) < 1.35 : [x, y]; };
root.addEventListener('pointermove', e => { at(e); M.on = 1; if (M.dn && M.go && Math.hypot(e.clientX - M.go[0], e.clientY - M.go[1]) > 14) M.drag = 1; });
root.addEventListener('pointerdown', e => { at(e); M.on = 1; M.drag = 0; const o = S.v === 'home' && (PH ? e.target.closest('.obt') : !e.target.closest('button,input,.sheet,.ans')); if (o && inOrb(1)) { M.dn = 1; M.go = [e.clientX, e.clientY]; FL.tap(...inOrb()); k = Math.max(k, .5); if (PH) try { e.target.setPointerCapture(e.pointerId); } catch (_) {} } });
const lift1 = e => { if (M.dn && M.drag && PH) { quietTap(); FL.tap(...inOrb(), .7); } M.dn = 0; if (e.pointerType !== 'mouse' || e.type === 'pointerleave') M.on = 0; }; for (const q of ['pointerup', 'pointercancel', 'pointerleave']) root.addEventListener(q, lift1);
const FL = Feel(), ST = Star(), claudeOn = () => hasCl() && brain() === 'claude' ? 1 : 0, BW = PH ? 320 : 600; orb.style.width = orb.style.height = BW * ROOM + 'px'; let blob = Orb(orb), R0 = { x: 0, y: 0, w: BW }, l0 = 0, t = 16, lt = 1.1, gx = null, fine = 1, slow = 0, pv = S.v, drew = 0, sec = '';
orb.addEventListener('webglcontextlost', e => e.preventDefault()); orb.addEventListener('webglcontextrestored', () => { blob = Orb(orb); });
const ez5 = v => { v = clamp(v, 0, 1); return v * v * v * (v * (v * 6 - 15) + 10); };
const size = () => { const q = Math.round(Math.min(PH ? 720 : 1000, BW * Z * (devicePixelRatio || 1)) * fine * ROOM); if (orb.width !== q) orb.width = orb.height = q; };
/* R0 is the blob's own square; the canvas reaches past it on every side */
const place = () => { const o = R0.w * (ROOM - 1) / 2; orb.style.transform = `translate(${(R0.x - o).toFixed(2)}px,${(R0.y - o).toFixed(2)}px) scale(${(R0.w / BW).toFixed(4)})`; };
/* while a finger moves between Home and its neighbor, the blob fades along, v from 0 to 1, and the logo makes room. Without v it goes back to what the page says */
const fadeOrb = v => { PULL = v !== undefined; const s = orb.style; s.transition = PULL ? 'none' : ''; s.visibility = PULL ? 'visible' : ''; s.opacity = PULL ? v : ''; Q('.lg').style.opacity = PULL ? 0 : ''; };
const loop = n => {
  requestAnimationFrame(loop); const home = S.v === 'home'; tock(); if (!home && !PULL && !BOOT) { pv = S.v; gx = null; return; }
  const awake = !!BOOT || PULL || k > .02 || S.hear || FL.busy() || ST.busy(claudeOn()) || M.on, under = PH && sheet.classList.contains('on');
  if (home && vline.isConnected) voice(n); if (still.matches && drew && !awake) return; /* while the keyboard, a menu or a sheet moves, the blob holds its shape: the phone draws only what moves */
  const rest = !BOOT && !S.hear && n < calm; if (under && KB) return; if (n - l0 < (under ? 90 : awake ? 11 : 30)) return; const real = Math.min(.4, (n - l0) / 1000), dt = Math.min(.05, real); l0 = n;
  /* a slow device gets a slightly softer picture, never a slow one */
  if (awake && !under && n > calm) { slow = slow * .9 + (real > .022 ? .1 : 0); if (slow > .7 && fine > .5) { fine *= .8; slow = 0; } }
  if (S.hear || TH || A.recording() || A.aiTalking()) k = Math.max(k, .45 + .25 * Math.sin(n / 160)); if (!still.matches && (BLOB() || S.hear)) { const u = k * Math.max(.35, BLOB()); t += dt * (.5 + u * 1.4); lt += dt * (.26 + u * 1.5); } k *= Math.exp(-dt * 2.1);
  if (pv !== S.v) { FL.kick(2.4, .7); pv = S.v; }
  if (BOOT) { BOOT.step(dt); if (BOOT) return; }
  const q = still.matches || !gx ? 1 : 1 - Math.exp(-dt * 8); if (!gx) gx = { ...G0 }; for (const z of ['x', 'y', 'w']) gx[z] += (G0[z] - gx[z]) * q; R0 = { ...gx }; place();
  if (drew && (rest || PULL && n - drew < 24)) return; drew = n; size();
  const live = S.hear ? .34 + .3 * Math.abs(Math.sin(n / 210) * Math.sin(n / 83)) : 0, [x, y] = inOrb(); const now = [t, lt, ST.step(real, claudeOn(), t, k, still.matches), FL.step(real, x, y, M.on && M.x > -900 && BLOB() === 1, M.dn, live), k]; blob(...now); if (home && wob.isConnected) small(now);
};
/* the pill beside the ask box shows the same blob, small. One picture that moves along when the page is drawn again, so it never blinks.
   It draws itself: copying the big one makes the page wait for the graphics chip on every frame. Drawn larger than shown, so its edge and the star's rays stay thin */
const wob = el('canvas', 'mini'); let wdraw = null; wob.addEventListener('webglcontextlost', e => { e.preventDefault(); wdraw = null; });
const small = a => { const q = Math.round(Math.min(300, 47.5 * 3 * Z * (devicePixelRatio || 1))); if (wob.width !== q) wob.width = wob.height = q; wdraw ||= Orb(wob); wdraw(...a); };
/* your voice while the ask box listens: a line that runs to the left, dots when it is quiet. It moves along when the page is drawn again, like the small blob */
const vline = el('canvas', ''); let lineOn = false, lineAt = 0, lineN = 0;
const voice = n => {
  const L = A.levels(), f = Z * (devicePixelRatio || 1), w = vline.clientWidth, h = vline.clientHeight, W1 = Math.round(w * f), H1 = Math.round(h * f), g = vline.getContext('2d'); if (!g || !w) return; if (vline.width !== W1 || vline.height !== H1) { vline.width = W1; vline.height = H1; }
  lineAt = still.matches ? L.length : clamp(lineAt + Math.min(.2, (n - lineN) / 1000) * 10, L.length - 1.5, L.length); lineN = n; /* ten levels a second, moved evenly in between */
  g.setTransform(f, 0, 0, f, 0, 0); g.clearRect(0, 0, w, h); g.fillStyle = vline.ink;
  for (let i = Math.ceil(lineAt), x; (x = w - 3 - (lineAt - i + 1) * 5) > -3; i--) { const v = Math.pow(L[i - 1] || 0, .6) * clamp(lineAt - i + 1, 0, 1), y = 3 + (h - 3) * clamp(v * 1.15 - .1, 0, 1); g.globalAlpha = .36 + .5 * clamp(v * 2.5 - .3, 0, 1); g.beginPath(); g.roundRect(x, (h - y) / 2, 3, y, 1.5); g.fill(); }
};
/* the workout's time, and how long you still rest, both in the same quiet spot */
const tock = () => { const w = live0(); if (!w) return; const r = LS.rest - (Date.now() - RST) / 1000, x = RST && LS.rest && r > 0 ? 'Rest ' + clockT(Math.ceil(r)) : clockT((Date.now() - w.start) / 1000); if (x === sec) return; sec = x; root.querySelectorAll('.clk').forEach(c => { c.textContent = x; }); };
let lw = null, lwT = 0; const live0 = () => { const n = Date.now(); if (n - lwT > 900) { lwT = n; lw = live(); } return lw && !lw.end && !lw.deleted ? lw : null; };

/* ---------- start ---------- */
/* every few seconds, and at once when the window comes back: the sky and the time. The page is redrawn when the minute changes, but never while you type or a page slides */
let drawn = 0; const tick = () => { if (document.hidden) return; const d = TD; clock(); if ((NOW !== drawn && ['home', 'cal'].includes(S.v) || d !== TD) && !busy()) { drawn = NOW; render(); } }; setInterval(tick, 5000); setInterval(waiting, 15000);
document.addEventListener('visibilitychange', () => { if (document.hidden) { hush(); settleAll(); } else { tick(); waiting(); } }); addEventListener('pagehide', () => { settleAll(); for (const key of [...gone.keys()]) reallyGone(key); });
let fitT = 0; const size0 = () => { const { w, t, b, full } = edges(); return [w, full || host.clientHeight, t, b].join(); }; let sz = '';
/* measured again whenever something moved: iOS doesn't always say so, which is why it's also asked a few times after opening */
const refit = () => { const n = size0(); if (n === sz) return; sz = n; measure(); clearTimeout(fitT); fitT = setTimeout(() => { if (!held && !(PH && typing())) render(); }, 80); };
addEventListener('resize', refit); addEventListener('pageshow', refit); addEventListener('orientationchange', () => setTimeout(refit, 300)); document.addEventListener('visibilitychange', refit);
if (PH && window.ResizeObserver) { const ro = new ResizeObserver(refit); ro.observe(host); ro.observe(shade.querySelector('.safe'), { box: 'border-box' }); } if (PH) for (const q of [60, 250, 700, 1500, 3000]) setTimeout(refit, q);
/* a window that turns into a phone's size, or back, gets the other layout */
WIDE.addEventListener('change', () => { if (A.recording()) return; settleAll(); location.reload(); });
sz = size0(); measure(); clock(); drawn = NOW; let BOOT = opening(); render(); if (BOOT) BOOT.step(0); else for (const k of ['logo', 'ver']) { const e = document.getElementById(k); if (e) e.remove(); } requestAnimationFrame(loop); requestAnimationFrame(() => setTimeout(() => { const e = document.getElementById('sky'); if (e) e.remove(); }, 60)); if (!PH) A.aiLook();

return { changed() { if (!own) soon(); }, toast(m, f) { if (f) UN = () => f(); say(m, !!f); }, busy: () => busy() || !!S.ask || !!TH || A.recording() || !!S.hear || S.sh === 'add', state: S };
};
