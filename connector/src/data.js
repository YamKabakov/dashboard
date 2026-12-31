/* The app's data, without any network: the same lists, merging and rules as app.js and glass.js. */
export const COLLS = ['projects', 'steps', 'ideas', 'log', 'events', 'exercises', 'routines', 'workouts'];
export const INBOX = 'inbox', LIFE = 'life', PLAN_ID = 'gym-plan', DAY = 864e5, TOMB_DAYS = 30;
export const STATUS = ['doing', 'next', 'someday', 'done'], PRIORITY = ['low', 'med', 'high', 'urgent'];
export const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Legs', 'Arms', 'Core', 'Cardio'];
export const DOW = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const SWATCH = ['#c7744d', '#b85450', '#c06c8a', '#8a5c9e', '#8b85c9', '#5b7bb5', '#3e5c8a', '#3e8e8a', '#6f9a6a', '#8f8a45', '#c19a3e', '#7d7a74'];
/* the exercises built into the app (LIB in app.js; a test checks that they are the same) */
export const LIB = [
  ['bench', 'Bench press', 'Chest', 'w'], ['incdb', 'Incline dumbbell press', 'Chest', 'w'], ['dbbench', 'Dumbbell bench press', 'Chest', 'w'], ['fly', 'Cable fly', 'Chest', 'w'], ['pushup', 'Push-up', 'Chest', 'b'], ['dip', 'Dip', 'Chest', 'b'],
  ['dead', 'Deadlift', 'Back', 'w'], ['pullup', 'Pull-up', 'Back', 'b'], ['chinup', 'Chin-up', 'Back', 'b'], ['latpd', 'Lat pulldown', 'Back', 'w'], ['bbrow', 'Barbell row', 'Back', 'w'], ['cablerow', 'Seated cable row', 'Back', 'w'], ['csrow', 'Chest-supported row', 'Back', 'w'], ['facepull', 'Face pull', 'Back', 'w'],
  ['ohp', 'Overhead press', 'Shoulders', 'w'], ['dbsp', 'Dumbbell shoulder press', 'Shoulders', 'w'], ['latraise', 'Lateral raise', 'Shoulders', 'w'], ['reardelt', 'Rear delt fly', 'Shoulders', 'w'],
  ['squat', 'Back squat', 'Legs', 'w'], ['fsquat', 'Front squat', 'Legs', 'w'], ['rdl', 'Romanian deadlift', 'Legs', 'w'], ['legpress', 'Leg press', 'Legs', 'w'], ['bss', 'Bulgarian split squat', 'Legs', 'w'], ['legcurl', 'Leg curl', 'Legs', 'w'], ['legext', 'Leg extension', 'Legs', 'w'], ['hipthrust', 'Hip thrust', 'Legs', 'w'], ['calf', 'Calf raise', 'Legs', 'w'], ['lunge', 'Walking lunge', 'Legs', 'w'],
  ['bbcurl', 'Barbell curl', 'Arms', 'w'], ['dbcurl', 'Dumbbell curl', 'Arms', 'w'], ['hammer', 'Hammer curl', 'Arms', 'w'], ['pushdown', 'Triceps pushdown', 'Arms', 'w'], ['ohtri', 'Overhead triceps extension', 'Arms', 'w'], ['skull', 'Skull crusher', 'Arms', 'w'],
  ['plank', 'Plank', 'Core', 't'], ['hlr', 'Hanging leg raise', 'Core', 'b'], ['crunch', 'Cable crunch', 'Core', 'w'], ['abwheel', 'Ab wheel', 'Core', 'b'],
  ['run', 'Run', 'Cardio', 't'], ['bike', 'Bike', 'Cardio', 't'], ['row', 'Rowing machine', 'Cardio', 't'], ['swim', 'Swim', 'Cardio', 't'], ['stairs', 'Stair climber', 'Cardio', 't']
].map(([id, name, muscle, kind]) => ({ id: 'x-' + id, name, muscle, kind }));
const LIBM = Object.fromEntries(LIB.map(x => [x.id, x]));

/* ---------- days and times, always in the owner's time zone: the server itself runs on UTC ---------- */
export const pad = n => String(n).padStart(2, '0');
const fmts = new Map();
/* the wall clock in a time zone, as if it were UTC */
function wall(ms, tz) {
  let f = fmts.get(tz);
  if (!f) fmts.set(tz, f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
  const p = Object.fromEntries(f.formatToParts(ms).map(x => [x.type, +x.value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}
const iso = ms => new Date(ms).toISOString();
export const dayOf = (ms, tz) => iso(wall(ms, tz)).slice(0, 10);
export const timeOf = (ms, tz) => iso(wall(ms, tz)).slice(11, 16);
/* a day and a time there, as a moment. The second pass settles the hours around a clock change */
export function msOf(day, hm, tz) {
  const want = Date.parse(`${day}T${hm || '00:00'}:00Z`); let t = want;
  for (let i = 0; i < 2; i++) t += want - wall(t, tz);
  return t;
}
export const addDays = (day, n) => iso(Date.parse(day + 'T00:00:00Z') + n * DAY).slice(0, 10);
export const weekday = day => new Date(day + 'T00:00:00Z').getUTCDay();
export const okDay = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z')) && addDays(s, 0) === s;
export const okTime = s => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const hm2m = s => +s.slice(0, 2) * 60 + +s.slice(3), m2hm = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
export const plusMin = (hm, n) => m2hm(Math.min(1439, hm2m(hm) + n));

/* ---------- the files the devices share ---------- */
export const empty = () => Object.fromEntries(COLLS.map(c => [c, {}]));
export function fromFile(o) {
  const d = empty();
  if (o && typeof o === 'object') for (const c of COLLS) for (const x of Array.isArray(o[c]) ? o[c] : Object.values(o[c] || {})) if (x && x.id) d[c][x.id] = x;
  return d;
}
export const toFile = d => ({ version: 2, ...Object.fromEntries(COLLS.map(c => [c, Object.values(d[c]).sort((a, b) => a.id < b.id ? -1 : 1)])) });
/* the newer updatedAt wins, as in the app. The first one given wins a tie */
export function merge(all, now = Date.now()) {
  const out = empty(), cut = now - TOMB_DAYS * DAY;
  for (const c of COLLS) {
    for (const d of all) for (const id in d[c]) { const x = d[c][id], y = out[c][id]; if (!y || (x.updatedAt || 0) > (y.updatedAt || 0)) out[c][id] = x; }
    for (const id in out[c]) if (out[c][id].deleted && (out[c][id].updatedAt || 0) < cut) delete out[c][id];
  }
  return out;
}

export const uid = () => Date.now().toString(36).slice(-5) + [...crypto.getRandomValues(new Uint8Array(5))].map(b => (b % 36).toString(36)).join('');
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : 0; };
const fmtN = n => String(Math.round(num(n) * 100) / 100);
const line = (s, n = 300) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
/* something Claude asked for that can't be done, in words it can act on */
export class No extends Error {}

/* One look at the data, and the changes made to it. Every change remembers how the thing was, for Undo */
export class Book {
  constructor(D, tz, now = Date.now()) { Object.assign(this, { D, tz, now, today: dayOf(now, tz), back: [], touched: new Map() }); }
  live(c) { return Object.values(this.D[c]).filter(x => !x.deleted); }
  get(c, id) { const x = Object.hasOwn(this.D[c], id) ? this.D[c][id] : null; return x && !x.deleted ? x : null; }
  day(ms) { return ms ? dayOf(ms, this.tz) : ''; }

  put(c, id, f) {
    const old = Object.hasOwn(this.D[c], id) ? this.D[c][id] : null, x = { ...(old || { id, createdAt: this.now }), ...f, updatedAt: Math.max(this.now, (old?.updatedAt || 0) + 1) };
    this.back.push([c, id, old ? Object.fromEntries(Object.keys(f).map(k => [k, old[k] ?? (k === 'deleted' ? false : null)])) : { deleted: true }]);
    this.D[c][id] = x; this.touched.set(c + '/' + id, [c, id]);
    if (c === 'steps' || c === 'log') for (const p of new Set([old?.project, x.project])) this.touch(p);
    return x;
  }
  touch(pid) { const p = pid && this.get('projects', pid); if (p) { this.D.projects[pid] = { ...p, updatedAt: Math.max(this.now, (p.updatedAt || 0) + 1) }; this.touched.set('projects/' + pid, ['projects', pid]); } }
  /* what this device's file needs: only the things changed here */
  changed() { const d = empty(); for (const [c, id] of this.touched.values()) d[c][id] = this.D[c][id]; return d; }

  /* ---------- reading ---------- */
  projects() { return this.live('projects').sort((a, b) => (a.order || 0) - (b.order || 0) || (a.createdAt || 0) - (b.createdAt || 0)); }
  pname(id) { return this.get('projects', id)?.name || ''; }
  tasks() { return this.live('steps').filter(s => s.project === LIFE || this.get('projects', s.project)).sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : (a.due || '9') > (b.due || '9') ? 1 : (a.order || 0) - (b.order || 0)); }
  ideas() { return this.live('steps').filter(s => s.project === INBOX && !s.done).sort((a, b) => (a.order || 0) - (b.order || 0)).concat(this.live('ideas').filter(i => !i.done)); }
  exercises() { return LIB.concat(this.live('exercises').filter(x => x.kind !== 'meta')); }
  ex(id) { return LIBM[id] || (Object.hasOwn(this.D.exercises, id) && this.D.exercises[id]) || { id, name: 'Exercise', kind: 'w' }; }
  routines() { return this.live('routines').sort((a, b) => (a.order || 0) - (b.order || 0) || (a.createdAt || 0) - (b.createdAt || 0)); }
  workouts() { return this.live('workouts').filter(w => w.end).sort((a, b) => b.start - a.start); }
  plan() { const p = this.get('exercises', PLAN_ID); return Array.from({ length: 7 }, (_, i) => { const r = (p?.days || [])[i]; return r && p.mode === 'days' && this.get('routines', r) ? r : ''; }); }

  vTask(s) { const p = this.pname(s.project); return { id: s.id, text: s.text || 'Untitled', ...(s.due ? { due: s.due } : {}), ...(s.due && s.time ? { time: s.time } : {}), ...(p ? { project: p } : {}), ...(s.notes ? { notes: s.notes } : {}), ...(s.link ? { link: s.link } : {}), ...(s.done ? { done: this.day(s.doneAt) || true } : s.due && s.due < this.today ? { late: true } : {}) }; }
  vIdea(i) { const p = this.pname(i.about); return { id: i.id, text: i.text || (i.audio ? 'Voice idea (a recording, no words)' : 'Untitled idea'), ...(i.notes ? { notes: i.notes } : {}), ...(p ? { about: p } : {}), saved: this.day(i.createdAt) }; }
  vProject(p, logs = 5) {
    const L = this.live('log').filter(l => l.project === p.id).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return { id: p.id, name: p.name || 'Untitled', status: STATUS.includes(p.status) ? p.status : 'next', ...(p.area ? { area: p.area } : {}), ...(p.priority ? { priority: p.priority } : {}), ...(p.mark ? { mark: p.mark } : {}), ...(p.target ? { due: p.target } : {}), ...(p.summary ? { summary: p.summary } : {}), ...(p.notes ? { notes: p.notes } : {}), ...(p.links?.length ? { links: p.links.map(l => l.u) } : {}), log: L.slice(0, logs).map(l => ({ on: this.day(l.createdAt || l.updatedAt), text: l.text })) };
  }
  vRoutine(r) { return { id: r.id, name: r.name || 'Routine', exercises: (r.items || []).map(i => ({ exercise: this.ex(i.ex).name, sets: i.sets, ...(i.reps ? { reps: i.reps } : {}), ...(i.w ? { weight: i.w } : {}) })) }; }
  /* sets read like 135x8; a timed one like 20 min */
  vWorkout(w) { return { id: w.id, date: this.day(w.start), name: w.name || 'Workout', minutes: Math.max(1, Math.round((w.end - w.start) / 6e4)), exercises: (w.items || []).map(i => { const e = this.ex(i.ex); return e.name + ': ' + (i.sets || []).filter(s => s.done).map(s => e.kind === 't' ? fmtN(s.t) + ' min' + (num(s.d) ? ', distance ' + fmtN(s.d) : '') : (num(s.w) ? fmtN(s.w) : 'body') + 'x' + fmtN(s.r)).join(', '); }), ...(w.notes ? { notes: w.notes } : {}) }; }
  overview() {
    const T = this.tasks(), days = this.plan(), going = this.live('workouts').find(w => !w.end);
    return {
      todos: T.filter(s => !s.done).map(s => this.vTask(s)), finished_last_7_days: T.filter(s => s.done && s.doneAt > this.now - 7 * DAY).map(s => this.vTask(s)),
      projects: this.projects().map(p => this.vProject(p, 3)), ideas: this.ideas().map(i => this.vIdea(i)),
      gym: { week: Object.fromEntries(DOW.map((d, i) => [d, days[i] ? this.get('routines', days[i]).name : 'rest'])), routines: this.routines().map(r => this.vRoutine(r)), last_workouts: this.workouts().slice(0, 5).map(w => this.vWorkout(w)), ...(going ? { going_now: going.name || 'Workout' } : {}) }
    };
  }
  gym(from, to, exercise) {
    const q = line(exercise).toLowerCase(), has = i => this.ex(i.ex).name.toLowerCase().includes(q);
    const L = this.workouts().filter(w => { const d = this.day(w.start); return d >= from && d <= to && (!q || (w.items || []).some(has)); });
    return { workouts: L.slice(0, 150).map(w => this.vWorkout(q ? { ...w, items: w.items.filter(has) } : w)), ...(L.length > 150 ? { left_out: L.length - 150 } : {}), exercises_you_can_use: this.exercises().map(e => e.name) };
  }
  search(text) {
    const q = line(text).toLowerCase().split(' ').filter(Boolean), hit = (...s) => { const t = s.join(' ').toLowerCase(); return q.every(w => t.includes(w)); }, top = L => L.slice(0, 40);
    if (!q.length) throw new No('Give at least one word to look for.');
    return {
      todos: top(this.tasks().filter(s => hit(s.text, s.notes, s.link, this.pname(s.project))).sort((a, b) => !!a.done - !!b.done || (b.doneAt || 0) - (a.doneAt || 0))).map(s => this.vTask(s)), ideas: top(this.ideas().filter(i => hit(i.text, i.notes))).map(i => this.vIdea(i)),
      projects: top(this.projects().filter(p => hit(p.name, p.summary, p.notes, p.area))).map(p => this.vProject(p, 40)),
      log: top(this.live('log').filter(l => this.pname(l.project) && hit(l.text))).map(l => ({ id: l.id, project: this.pname(l.project), on: this.day(l.createdAt), text: l.text })),
      workouts: top(this.workouts().filter(w => hit(w.name, w.notes, ...(w.items || []).map(i => this.ex(i.ex).name)))).slice(0, 10).map(w => this.vWorkout(w))
    };
  }

  /* ---------- changing ---------- */
  project(q) { const p = q && (this.get('projects', q) || this.projects().find(x => same(x.name, q))); if (!p) throw new No(`There is no project "${line(q, 60)}". Projects: ${this.projects().map(x => x.name).join(', ') || 'none yet'}.`); return p; }
  routine(q) { const r = q && (this.get('routines', q) || this.routines().find(x => same(x.name, q))); if (!r) throw new No(`There is no routine "${line(q, 60)}". Routines: ${this.routines().map(x => x.name).join(', ') || 'none yet'}.`); return r; }
  need(v, what) { v = line(v); if (!v) throw new No(`${what} is missing.`); return v; }
  dayIn(v) { if (!okDay(v)) throw new No(`"${line(v, 30)}" is not a day. Use YYYY-MM-DD.`); return v; }
  timeIn(v) { if (!okTime(v)) throw new No(`"${line(v, 30)}" is not a time. Use 24 hour HH:MM.`); return v; }
  /* an exercise by name, made new when there is none */
  exIn(i) {
    const n = this.need(i.exercise, 'The exercise name'), e = this.exercises().find(x => x.id === i.exercise || same(x.name, n)); if (e) return e;
    return this.put('exercises', uid(), { name: n.slice(0, 60), muscle: MUSCLES.includes(i.muscle) ? i.muscle : 'Core', kind: { weight: 'w', bodyweight: 'b', time: 't' }[i.type] || 'w' });
  }
  rItems(L) { if (!L?.length) throw new No('A routine needs its exercises.'); return L.map(i => { const e = this.exIn(i), w = num(i.weight); return { ex: e.id, sets: Math.max(1, Math.min(20, Math.round(typeof i.sets === 'number' ? i.sets : 3))), reps: e.kind === 't' ? '' : line(i.reps, 12), ...(w > 0 ? { w: String(w) } : {}) }; }); }
  wItems(L) {
    const out = (L || []).map(i => { const e = this.exIn(i), n = v => num(v) > 0 ? String(num(v)) : ''; return { ex: e.id, target: '', sets: (i.done_sets || []).map(s => e.kind === 't' ? { t: n(s.minutes), d: n(s.distance), done: true } : { w: n(s.weight), r: n(s.reps), done: true }).filter(s => e.kind === 't' ? s.t : s.r) }; }).filter(i => i.sets.length);
    if (!out.length) throw new No('A workout needs exercises with done_sets: reps (and weight) for each set, or minutes for a timed exercise.'); return out;
  }
  add(o) {
    const notes = typeof o.notes === 'string' ? o.notes.slice(0, 4000) : '', S = this.live('steps');
    const step = (project, f) => { const O = S.filter(s => s.project === project).map(s => s.order || 0), id = uid(); this.put('steps', id, { project, done: false, doneAt: 0, due: '', notes, link: '', order: project === INBOX ? Math.min(0, ...O) - 10 : Math.max(0, ...O) + 10, ...f }); return id; };
    switch (o.kind) {
      case 'todo': { const text = this.need(o.text, 'The to-do text'), time = o.time ? this.timeIn(o.time) : '', due = o.date ? this.dayIn(o.date) : time ? this.today : '', id = step(o.project ? this.project(o.project).id : LIFE, { text, due, time, link: /^https?:\/\//.test(o.link || '') ? o.link.slice(0, 2000) : '' }); return { did: 'Added to-do', id, text, due, time }; }
      case 'idea': { const text = this.need(o.text, 'The idea'), id = step(INBOX, { text, about: o.project ? this.project(o.project).id : '' }); return { did: 'Saved idea', id, text }; }
      case 'project': {
        const name = this.need(o.text, 'The project name'), all = this.projects(), id = uid(); if (all.some(p => same(p.name, name))) throw new No(`There already is a project "${name}".`);
        this.put('projects', id, { name, color: SWATCH[all.length % 12], status: o.status || 'next', area: line(o.area, 40), priority: o.priority || '', mark: '', target: o.date ? this.dayIn(o.date) : '', summary: line(o.summary, 400), notes, links: [], pinned: false, tags: [], now: '', start: '', order: Math.min(0, ...all.map(p => p.order || 0)) - 10 });
        this.put('log', uid(), { project: id, text: 'Started' }); return { did: 'Added project', id, name };
      }
      case 'log': { const p = this.project(o.project), text = line(o.text, 600); this.need(text, 'The log text'); const [, m, d] = this.today.split('-'), said = `${+d} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[m - 1]}: ${text}`; this.put('projects', p.id, { notes: (p.notes ? p.notes.trimEnd() + '\n' : '') + said }); return { did: 'Added to the notes of ' + p.name, id: p.id, text: said }; } /* the app shows no log of its own, so it goes where it can be read */
      case 'routine': { const name = this.need(o.text, 'The routine name'), id = uid(); this.put('routines', id, { name, items: this.rItems(o.exercises), order: Math.max(0, ...this.routines().map(r => r.order || 0)) + 10 }); return { did: 'Added routine', id, name }; }
      case 'workout': {
        const r = o.routine ? this.routine(o.routine) : null, name = line(o.text, 120) || r?.name || 'Workout', min = Math.max(1, Math.min(600, Math.round(o.minutes || 60))), d = o.date ? this.dayIn(o.date) : this.today; if (d > this.today) throw new No('A finished workout can’t be in the future.');
        const start = o.time ? msOf(d, this.timeIn(o.time), this.tz) : d === this.today ? this.now - min * 6e4 : msOf(d, '18:00', this.tz), id = uid();
        this.put('workouts', id, { name, routine: r ? r.id : '', start, end: start + min * 6e4, items: this.wItems(o.exercises), notes }); return { did: 'Saved workout', id, name, date: d };
      }
      case 'start_workout': {
        const r = this.routine(o.routine), id = uid(); if (this.live('workouts').some(w => !w.end)) throw new No('A workout is already going.');
        this.put('workouts', id, { name: r.name, routine: r.id, start: this.now, end: 0, items: (r.items || []).map(i => ({ ex: i.ex, target: i.reps || '', sets: Array.from({ length: Math.max(1, +i.sets || 3) }, () => ({ w: '', r: '', done: false })) })), notes: '' }); return { did: 'Started workout', id, name: r.name };
      }
    }
    throw new No('Unknown kind.');
  }
  /* what an id belongs to */
  find(id) {
    const s = this.get('steps', id); if (s) return [s.project === INBOX ? 'idea' : 'todo', 'steps', s];
    for (const [k, c] of [['idea', 'ideas'], ['project', 'projects'], ['routine', 'routines'], ['workout', 'workouts'], ['log', 'log']]) { const x = this.get(c, id); if (x) return [k, c, x]; }
    const e = this.get('exercises', id); if (e && e.kind !== 'meta') return ['exercise', 'exercises', e];
    throw new No(`Nothing has the id "${line(id, 60)}". Read the app again for the current ids.`);
  }
  edit(o) {
    const [k, c, x] = this.find(o.id), f = {}, text = o.text === undefined ? null : this.need(o.text, 'The new text'), allow = { todo: ['text', 'notes', 'date', 'time', 'done', 'project', 'link'], idea: ['text', 'notes', 'project', 'done'], project: ['text', 'notes', 'date', 'status', 'priority', 'area', 'summary'], routine: ['text', 'exercises'], workout: ['text', 'notes', 'exercises'], log: ['text'], exercise: ['text'] }[k];
    const odd = Object.keys(o).filter(q => q !== 'id' && o[q] !== undefined && !allow.includes(q)); if (odd.length) throw new No(`A ${k} has no ${odd.join(', ')}.`);
    if (k === 'workout' && !x.end) throw new No('That workout is still going. Finish it in the app first.');
    if (text !== null) f[['project', 'routine', 'workout', 'exercise'].includes(k) ? 'name' : 'text'] = text;
    if (o.notes !== undefined) f.notes = o.notes.slice(0, 4000);
    if (k === 'todo') {
      if (o.date !== undefined) { f.due = o.date === '' ? '' : this.dayIn(o.date); if (!f.due) f.time = ''; }
      if (o.time !== undefined) { f.time = o.time === '' ? '' : this.timeIn(o.time); if (f.time && !(f.due ?? x.due)) f.due = this.today; }
      if ('due' in f && f.due !== (x.due || '')) { f.todayO = null; f.listO = null; } /* on another day the old places mean nothing */
      if (o.link !== undefined) f.link = /^https?:\/\//.test(o.link) ? o.link.slice(0, 2000) : '';
      if (o.project !== undefined) f.project = o.project === '' ? LIFE : this.project(o.project).id;
    }
    if (k === 'idea' && o.project !== undefined) f.about = o.project === '' ? '' : this.project(o.project).id;
    if (o.done !== undefined) { f.done = o.done; f.doneAt = o.done ? this.now : 0; }
    if (k === 'project') { if (o.date !== undefined) f.target = o.date === '' ? '' : this.dayIn(o.date); for (const q of ['status', 'priority']) if (o[q]) f[q] = o[q]; if (o.area !== undefined) f.area = line(o.area, 40); if (o.summary !== undefined) f.summary = line(o.summary, 400); }
    if (o.exercises) f.items = k === 'routine' ? this.rItems(o.exercises) : this.wItems(o.exercises);
    for (const q in f) if (JSON.stringify(f[q]) === JSON.stringify(x[q] ?? '')) delete f[q];
    if (!Object.keys(f).length) return { did: 'Nothing to change', id: x.id, name: x.name || x.text || '' };
    this.put(c, x.id, f); return { did: 'Changed ' + k, id: x.id, name: f.name || f.text || x.name || x.text || '', now: Object.fromEntries(Object.entries(f).filter(([q]) => !['items', 'doneAt', 'todayO', 'listO', 'project', 'about'].includes(q))) };
  }
  remove(id) {
    const [k, c, x] = this.find(id), name = x.name || x.text || ''; let more = '';
    if (k === 'project') {
      const S = this.live('steps').filter(s => s.project === id), L = this.live('log').filter(l => l.project === id);
      for (const s of S) this.put('steps', s.id, { deleted: true }); for (const l of L) this.put('log', l.id, { deleted: true });
      for (const i of ['steps', 'ideas']) for (const s of this.live(i)) if (s.about === id) this.put(i, s.id, { about: '' });
      if (S.length) more = ` and its ${S.length} to-do${S.length === 1 ? '' : 's'}`;
    }
    this.put(c, id, { deleted: true }); return { did: 'Deleted ' + k + more, name };
  }
  planWeek(days) {
    const was = this.plan(), next = was.map((v, i) => days[DOW[i]] === undefined ? v : /^(rest|)$/i.test(days[DOW[i]].trim()) ? '' : this.routine(days[DOW[i]]).id);
    if (next.every((v, i) => v === was[i])) return { did: 'Nothing to change' };
    const p = this.get('exercises', PLAN_ID), base = p || { goal: 0, mode: 'any', days: ['', '', '', '', '', '', ''] };
    /* past versions stay, so changing the plan never rewrites which past days were planned */
    const hist = (p ? p.hist?.length ? p.hist : [{ from: this.day(p.updatedAt), mode: p.mode, goal: p.goal, days: p.days || [] }] : []).filter(h => h.from < this.today).slice(-30).concat({ from: this.today, mode: 'days', goal: +base.goal || 0, days: next });
    this.put('exercises', PLAN_ID, { goal: +base.goal || 0, mode: 'days', days: next, hist, name: 'Gym plan', muscle: '', kind: 'meta', deleted: false });
    return { did: 'Planned the gym week', week: Object.fromEntries(DOW.map((d, i) => [d, next[i] ? this.get('routines', next[i]).name : 'rest'])) };
  }
  undo(back) { for (const [c, id, f] of back.slice().reverse()) if (Object.hasOwn(this.D[c], id)) this.put(c, id, f); }
}
