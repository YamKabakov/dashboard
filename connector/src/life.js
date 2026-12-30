/* Does the work, one request at a time, so two changes can never overwrite each other. It keeps nothing but the way back
   for the last few changes (for Undo, one day at most). The data itself lives in the owner's Google Drive and Calendar. */
import { DurableObject } from 'cloudflare:workers';
import { Book, No, DAY, merge, fromFile, toFile, dayOf, timeOf, msOf, addDays, okDay, okTime, plusMin } from './data.js';

const API = 'https://www.googleapis.com/', DRIVE = API + 'drive/v3/files', UP = API + 'upload/drive/v3/files', CAL = API + 'calendar/v3';
const DEV_RE = /^data-([a-z0-9]+)-(.+)\.json$/, OWN = 'data-claude-Claude.json', KEEP = 2 * DAY;
/* the app's own calendar with copies of the to-dos that have a time: that is how they ring (see remSync in app.js) */
const REM_TAG = 'dashboard:todo-reminders';
const enc = encodeURIComponent, isRem = c => String(c.description || '').includes(REM_TAG);
const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + '.' + s.length.toString(36); };

export class Life extends DurableObject {
  files = new Map(); own = null; cals = null; line = Promise.resolve();

  /* one after the other. A thing that can't be done comes back as words, never as a crash */
  run(name, args, token) {
    const job = this.line.then(async () => {
      try { return { ok: await this[{ look: 'look', events: 'events', gym: 'gym', search: 'search', add: 'add', change: 'change', remove: 'remove', week: 'week', undo: 'undo' }[name]](args, token) }; }
      catch (e) { if (e instanceof No) return { no: e.message }; console.error(name, e.message); return { no: 'Something went wrong and it may not have been saved. Read the app again before trying once more.' }; }
    });
    this.line = job.catch(() => {}); return job;
  }

  /* ---------- Google ---------- */
  async google(token, url, opt = {}) {
    for (let n = 0; ; n++) {
      const r = await fetch(url, { ...opt, headers: { Authorization: 'Bearer ' + token, ...(opt.body && !opt.headers ? { 'Content-Type': 'application/json' } : {}), ...opt.headers }, signal: AbortSignal.timeout(20000) });
      if (r.ok) return r.status === 204 ? null : opt.text ? r.text() : r.json();
      const body = await r.text(); let e = {}; try { e = JSON.parse(body).error || {}; } catch {}
      if (n < 2 && (r.status === 429 || r.status >= 500 || /rateLimit/i.test(body))) { await new Promise(f => setTimeout(f, 400 * 2 ** n)); continue; }
      if (r.status === 401) throw new No('Google wants a new sign-in. Disconnect this connector in Claude’s settings and connect it again.');
      throw Object.assign(new Error('Google ' + r.status + ' ' + (e.status || '')), { status: r.status });
    }
  }
  async calendars(token) {
    if (!this.cals || Date.now() - this.cals.at > 5 * 6e4) {
      const L = (await this.google(token, CAL + '/users/me/calendarList?maxResults=250')).items || [];
      this.cals = { at: Date.now(), tz: L.find(c => c.primary)?.timeZone || 'America/Los_Angeles', rem: L.filter(c => isRem(c) && c.accessRole === 'owner').map(c => c.id).sort()[0] || '',
        L: L.filter(c => !isRem(c)).map(c => ({ id: c.id, name: c.summaryOverride || c.summary || c.id, primary: !!c.primary, write: ['owner', 'writer'].includes(c.accessRole), on: c.selected !== false })) };
    }
    return this.cals;
  }

  /* ---------- the app's data: every device's file, put together like the app does it ---------- */
  async book(token) {
    const [cals, list] = await Promise.all([this.calendars(token), this.google(token, `${DRIVE}?spaces=appDataFolder&pageSize=1000&fields=${enc('files(id,name,md5Checksum,modifiedTime)')}`)]);
    const files = (list.files || []).filter(f => DEV_RE.test(f.name)), mine = f => f.name === OWN;
    await Promise.all(files.filter(f => !(mine(f) && this.own) && this.files.get(f.id)?.md5 !== f.md5Checksum).map(async f => {
      let d; try { d = fromFile(JSON.parse(await this.google(token, `${DRIVE}/${f.id}?alt=media`, { text: true }))); } catch (e) { if (e.status === 404 || e instanceof SyntaxError) return; throw e; }
      this.files.set(f.id, { md5: f.md5Checksum, d });
    }));
    for (const id of this.files.keys()) if (!files.some(f => f.id === id)) this.files.delete(id);
    if (!this.own) { const M = files.filter(mine); this.own = { id: M[0]?.id || '', d: merge(M.map(f => this.files.get(f.id)?.d).filter(Boolean)) }; for (const f of M) this.files.delete(f.id); }
    if (!files.some(f => !mine(f))) throw new No('The app has not saved anything to Google Drive yet. Open the app, connect Google in Settings, and wait until it says Synced.');
    this.others = [...this.files.entries()].filter(([id]) => !files.some(f => f.id === id && mine(f))).map(x => x[1].d);
    return new Book(merge([...this.others, this.own.d]), cals.tz);
  }
  /* writes this connector's own file: what it changed, until every other device surely has it */
  async save(B, token) {
    if (!B.touched.size) return;
    const d = merge([B.changed(), this.own.d]), now = Date.now();
    for (const c in d) for (const id in d[c]) if (now - d[c][id].updatedAt > KEEP && this.others.some(o => (o[c][id]?.updatedAt || 0) >= d[c][id].updatedAt)) delete d[c][id];
    const body = JSON.stringify(toFile(d)), put = async id => {
      if (id) return this.google(token, `${UP}/${id}?uploadType=media&fields=id`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body });
      const b = 'life' + crypto.randomUUID();
      return this.google(token, `${UP}?uploadType=multipart&fields=id`, { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body: `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: OWN, parents: ['appDataFolder'] })}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--` });
    };
    let f; try { f = await put(this.own.id); } catch (e) { if (e.status !== 404 || !this.own.id) { this.own = null; throw e; } f = await put(''); }
    this.own = { id: f.id, d };
  }
  /* a to-do with a time rings 10 minutes before, through its copy in the app's reminder calendar. The app does this too, but only while it is open */
  async ring(B, token) {
    const cal = this.cals.rem; if (!cal) return;
    const at = `${CAL}/calendars/${enc(cal)}/events`;
    for (const [c, id] of B.touched.values()) {
      if (c !== 'steps') continue;
      const s = B.D.steps[id], eid = 'dt' + [...id].map(x => x.charCodeAt(0).toString(16).padStart(2, '0')).join(''), on = !s.deleted && !s.done && s.due && s.time && s.project !== 'inbox', ms = on ? msOf(s.due, s.time, B.tz) : 0, u = String(s.updatedAt);
      try {
        if (on && ms > B.now) {
          const end = ms + 15 * 6e4, body = JSON.stringify({ summary: s.text || 'To-do', start: { dateTime: `${s.due}T${s.time}:00`, timeZone: B.tz }, end: { dateTime: `${dayOf(end, B.tz)}T${timeOf(end, B.tz)}:00`, timeZone: B.tz }, transparency: 'transparent', status: 'confirmed', reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 10 }] }, extendedProperties: { private: { s: id, u, h: fnv([s.text, s.due, s.time].join('|')), tz: B.tz } } });
          try { await this.google(token, `${at}/${eid}`, { method: 'PUT', body }); } catch (e) { if (e.status !== 404) throw e; await this.google(token, at, { method: 'POST', body: JSON.stringify({ id: eid, ...JSON.parse(body) }) }); }
        } else if (B.back.some(([c2, i, f]) => c2 === 'steps' && i === id && f.time)|| !on && s.time) {
          await this.google(token, `${at}/${eid}`, { method: 'PATCH', body: JSON.stringify({ extendedProperties: { private: { u } } }) });
          await this.google(token, `${at}/${eid}`, { method: 'DELETE' });
        }
      } catch (e) { if (![404, 410].includes(e.status)) console.error('reminder', e.message); } /* the app sets it right when it opens */
    }
  }

  /* ---------- calendar events ---------- */
  async list(from, to, q, token) {
    if (!okDay(from) || !okDay(to) || to < from) throw new No('Give from and to as YYYY-MM-DD, from first.');
    if (Date.parse(to) - Date.parse(from) > 400 * DAY) throw new No('That is too long. Ask for 400 days at most.');
    const { L, tz } = await this.calendars(token), out = [];
    const range = `timeMin=${enc(new Date(msOf(from, '', tz)).toISOString())}&timeMax=${enc(new Date(msOf(addDays(to, 1), '', tz)).toISOString())}`;
    await Promise.all(L.filter(c => c.on).map(async c => {
      let pt = ''; for (let i = 0; i < 3; i++) {
        const j = await this.google(token, `${CAL}/calendars/${enc(c.id)}/events?singleEvents=true&orderBy=startTime&maxResults=1000&${range}${q ? '&q=' + enc(q) : ''}${pt ? '&pageToken=' + enc(pt) : ''}`);
        for (const e of j.items || []) if (e.status !== 'cancelled' && e.start && !(e.attendees || []).some(a => a.self && a.responseStatus === 'declined')) out.push([e, c]);
        if (!(pt = j.nextPageToken)) break;
      }
    }));
    const key = e => e.start.date ? e.start.date : dayOf(Date.parse(e.start.dateTime), tz) + timeOf(Date.parse(e.start.dateTime), tz);
    out.sort((a, b) => key(a[0]) < key(b[0]) ? -1 : 1);
    return { events: out.slice(0, 400).map(([e, c]) => this.view(e, c, tz)), ...(out.length > 400 ? { left_out: out.length - 400 } : {}) };
  }
  view(e, c, tz) {
    const all = !!e.start.date, s = all ? 0 : Date.parse(e.start.dateTime), z = all ? 0 : Date.parse(e.end?.dateTime || e.start.dateTime), d0 = all ? e.start.date : dayOf(s, tz), d1 = all ? addDays(e.end?.date || addDays(d0, 1), -1) : dayOf(z, tz), who = (e.attendees || []).filter(a => !a.self && !a.resource);
    return { id: `g|${c.id}|${e.id}`, title: e.summary || '(No title)', date: d0, ...(d1 > d0 ? { end_date: d1 } : {}), ...(all ? { all_day: true } : { start: timeOf(s, tz), end: timeOf(z, tz) }), ...(e.location ? { place: e.location } : {}), ...(e.description ? { notes: e.description.slice(0, 1500) } : {}), calendar: c.name, ...(who.length ? { with: who.slice(0, 20).map(a => a.displayName || a.email) } : {}), ...(e.recurringEventId ? { repeats: true } : {}), ...(!c.write || e.eventType === 'fromGmail' ? { read_only: true } : {}) };
  }
  /* an event by its id, with its calendar. every: the whole series instead of the one day */
  async event(id, every, token) {
    const m = /^g\|(.+)\|([^|]+)$/.exec(id), { L } = await this.calendars(token), c = m && L.find(x => x.id === m[1]); if (!c) throw new No(`There is no event with the id "${id.slice(0, 80)}". Read the calendar again.`);
    const url = i => `${CAL}/calendars/${enc(c.id)}/events/${enc(i)}`; let e;
    try { e = await this.google(token, url(m[2])); if (every && e.recurringEventId) e = await this.google(token, url(e.recurringEventId)); } catch (x) { if ([404, 410].includes(x.status)) throw new No('That event isn’t there any more.'); throw x; }
    if (e.status === 'cancelled') throw new No('That event isn’t there any more.');
    if (!c.write || e.eventType === 'fromGmail') throw new No(`"${e.summary}" is in a calendar that can only be read.`);
    return { e, c, url: url(e.id) };
  }
  times(date, end, start, stop, tz) {
    if (!okDay(date)) throw new No('An event needs a date, YYYY-MM-DD.');
    if (end && (!okDay(end) || end < date)) throw new No('end_date must be a day on or after date.');
    if (!start) return { start: { date, dateTime: null, timeZone: null }, end: { date: addDays(end || date, 1), dateTime: null, timeZone: null } };
    if (!okTime(start) || stop && !okTime(stop)) throw new No('Times are 24 hour HH:MM.');
    const s = msOf(date, start, tz); let z = stop ? msOf(end || date, stop, tz) : s + 36e5; if (z <= s) z = end ? s + 36e5 : msOf(addDays(date, 1), stop, tz);
    return { start: { dateTime: `${date}T${start}:00`, timeZone: tz, date: null }, end: { dateTime: `${dayOf(z, tz)}T${timeOf(z, tz)}:00`, timeZone: tz, date: null } };
  }
  async addEvent(o, token) {
    const { L, tz } = await this.calendars(token), title = String(o.text || '').trim(); if (!title) throw new No('An event needs text, its title.');
    const c = o.calendar ? L.find(x => x.name.toLowerCase() === o.calendar.toLowerCase()) : L.find(x => x.primary) || L.find(x => x.write); if (!c || !c.write) throw new No(`Can’t add to that calendar. These work: ${L.filter(x => x.write).map(x => x.name).join(', ')}.`);
    if (o.repeats_until && (!o.repeats || !okDay(o.repeats_until) || o.repeats_until < o.date)) throw new No('repeats_until needs repeats, and a day on or after date.');
    const t = this.times(o.date, o.end_date, o.time, o.end_time, tz), last = !o.repeats_until ? '' : ';UNTIL=' + (o.time ? new Date(msOf(o.repeats_until, '23:59', tz)).toISOString().replace(/[-:]|\.\d+/g, '') : o.repeats_until.replace(/-/g, '')), bare = x => Object.fromEntries(Object.entries(x).filter(q => q[1] !== null));
    const run = async () => {
      const e = await this.google(token, `${CAL}/calendars/${enc(c.id)}/events`, { method: 'POST', body: JSON.stringify({ summary: title.slice(0, 300), location: o.place || '', description: o.notes || '', start: bare(t.start), end: bare(t.end), ...(o.repeats ? { recurrence: ['RRULE:FREQ=' + o.repeats.toUpperCase() + last] } : {}), ...(o.time ? {} : { reminders: { useDefault: false, overrides: [] } }) }) });
      return [{ did: 'Added event', ...this.view(e, c, tz) }, { cal: c.id, id: e.id, gone: true }];
    };
    return run;
  }
  async editEvent(o, token) {
    const { e, c, url } = await this.event(o.id, o.every_time, token), { tz } = await this.calendars(token), b = {}, was = this.view(e, c, tz), odd = Object.keys(o).filter(q => o[q] !== undefined && !['id', 'text', 'notes', 'place', 'date', 'end_date', 'time', 'end_time', 'every_time'].includes(q));
    if (odd.length) throw new No(`An event has no ${odd.join(', ')}.`);
    if (o.text !== undefined) { if (!o.text.trim()) throw new No('The title can’t be empty.'); b.summary = o.text.trim().slice(0, 300); } if (o.notes !== undefined) b.description = o.notes; if (o.place !== undefined) b.location = o.place;
    if ([o.date, o.end_date, o.time, o.end_time].some(x => x !== undefined)) {
      if (e.recurrence && (o.date !== undefined || o.end_date !== undefined || o.time === '' || was.all_day)) throw new No('For a whole repeating event only the times, the words and the place can change here. Change one day of it, or delete it and add a new one.');
      const date = o.date ?? was.date, time = o.time ?? was.start ?? '', by = o.date && okDay(o.date) ? Math.round((Date.parse(o.date) - Date.parse(was.date)) / DAY) : 0;
      let end = o.end_date ?? (was.end_date ? addDays(was.end_date, by) : ''), stop = o.end_time ?? '';
      if (time && !stop) { /* it keeps its length */ if (was.start) { const z = msOf(date, okTime(time) ? time : '00:00', tz) + Date.parse(e.end.dateTime) - Date.parse(e.start.dateTime); stop = timeOf(z, tz); end = dayOf(z, tz); } else { stop = okTime(time) ? plusMin(time, 60) : ''; end = ''; } }
      Object.assign(b, this.times(date, end, time, stop, tz)); if (!was.start !== !time) b.reminders = time ? { useDefault: true } : { useDefault: false, overrides: [] };
    }
    if (!Object.keys(b).length) throw new No('Say what should change.');
    const old = { summary: e.summary || '', description: e.description || '', location: e.location || '', reminders: e.reminders, ...(b.start ? { start: { date: null, dateTime: null, timeZone: null, ...e.start }, end: { date: null, dateTime: null, timeZone: null, ...e.end } } : {}) };
    return async () => { const n = await this.google(token, url, { method: 'PATCH', body: JSON.stringify(b) }); return [{ did: 'Changed event', ...this.view(n, c, tz) }, { cal: c.id, id: e.id, f: Object.fromEntries(Object.keys(b).map(k => [k, old[k]])) }]; };
  }
  async dropEvent(id, every, token) {
    const { e, c, url } = await this.event(id, every, token);
    return async () => { await this.google(token, url, { method: 'DELETE' }); return [{ did: every && e.recurrence ? 'Deleted event, every time' : 'Deleted event', name: e.summary || '' }, { cal: c.id, id: e.id, f: { status: 'confirmed' } }]; };
  }

  /* ---------- what Claude can call ---------- */
  async look(_, token) {
    const B = await this.book(token), E = await this.list(addDays(B.today, -1), addDays(B.today, 14), '', token);
    return { now: `${B.today} ${timeOf(B.now, B.tz)}`, weekday: new Date(B.today + 'T00:00:00Z').toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }), time_zone: B.tz, calendar_next_14_days: E.events, calendars: this.cals.L.filter(c => c.on).map(c => c.name + (c.write ? '' : ' (read only)')), ...B.overview() };
  }
  events(a, token) { return this.list(a.from, a.to, a.search || '', token); }
  async gym(a, token) { const B = await this.book(token), from = a.from || addDays(B.today, -90), to = a.to || B.today; if (!okDay(from) || !okDay(to)) throw new No('Days are YYYY-MM-DD.'); return B.gym(from, to, a.exercise || ''); }
  async search(a, token) { return (await this.book(token)).search(a.text); }

  /* everything is checked first, so either all of it happens or none of it. Then the app's data goes in one save, and the calendar after it */
  async make(L, plan, token) {
    const B = await this.book(token), out = [], later = [], bad = [];
    for (const [i, o] of L.entries()) try { const r = await plan(B, o); if (typeof r === 'function') { later.push([i, r]); out[i] = null; } else out[i] = r; } catch (e) { if (!(e instanceof No)) throw e; bad.push(`${L.length > 1 ? `Number ${i + 1}: ` : ''}${e.message}`); }
    if (bad.length) throw new No('Nothing was changed. ' + bad.join(' '));
    await this.save(B, token);
    const ev = []; let fail = 0;
    if (B.back.length) await this.note({ back: B.back });
    for (const [i, run] of later) try { const [r, un] = await run(); out[i] = r; ev.push(un); } catch (e) { console.error('event', e.message); fail++; out[i] = { did: 'FAILED: Google Calendar did not take this one' }; }
    if (ev.length) await this.note({ ev }, B.back.length > 0);
    await this.ring(B, token);
    return { results: out, ...(fail ? { note: 'Some of it did not work, tell the user which.' } : {}) };
  }
  add(a, token) { return this.make(a.items, (B, o) => o.kind === 'event' ? this.addEvent(o, token) : B.add(o), token); }
  change(a, token) { return this.make(a.changes, (B, o) => o.id.startsWith('g|') ? this.editEvent(o, token) : B.edit(o), token); }
  remove(a, token) { return this.make(a.ids, (B, id) => id.startsWith('g|') ? this.dropEvent(id, a.every_time, token) : B.remove(id), token); }
  week(a, token) { return this.make([a], (B, o) => B.planWeek(o), token); }

  /* the way back, for the last ten changes of today */
  async note(n, join) {
    const L = ((await this.ctx.storage.get('undo')) || []).filter(x => Date.now() - x.at < DAY);
    if (join && L.length) Object.assign(L[L.length - 1], n); else L.push({ at: Date.now(), ...n });
    await this.ctx.storage.put('undo', L.slice(-10)); await this.ctx.storage.setAlarm(Date.now() + DAY);
  }
  /* ---------- links saved from the phone's Share button, until the app has fetched them. These live in an object of their own ("box"),
     which the alarm below never clears. Only the fingerprints of the two keys are kept */
  async box(job, a) {
    const S = this.ctx.storage;
    if (job === 'key') { await S.put({ key: a.key, read: a.read }); return true; }
    if (job === 'may') return !!a && a === await S.get('read');
    if (job === 'put') {
      const k = await S.get('key'); if (!k || k !== a.key) return 'key';
      const L = await S.list({ prefix: 'l:' }); if ([...L.values()].some(x => x.url === a.url)) return 'ok'; if (L.size >= 300) return 'full';
      const id = 'l:' + String(Date.now()).padStart(15, '0') + crypto.randomUUID().slice(0, 8); await S.put(id, { id, url: a.url, at: Date.now() }); return 'ok';
    }
    if (job === 'drop') { await S.delete(a.filter(i => i.startsWith('l:')).slice(0, 100)); return true; }
    return { links: [...(await S.list({ prefix: 'l:', limit: 100 })).values()] };
  }
  async alarm() { await this.ctx.storage.deleteAll(); }
  async undo(_, token) {
    const L = ((await this.ctx.storage.get('undo')) || []).filter(x => Date.now() - x.at < DAY), n = L.pop(); if (!n) throw new No('There is nothing left to undo. Undo reaches back one day.');
    if (n.back) { const B = await this.book(token); B.undo(n.back); await this.save(B, token); await this.ring(B, token); }
    let fail = 0;
    for (const x of n.ev || []) { const url = `${CAL}/calendars/${enc(x.cal)}/events/${enc(x.id)}`; try { await this.google(token, url, x.gone ? { method: 'DELETE' } : { method: 'PATCH', body: JSON.stringify(x.f) }); } catch (e) { if (!(x.gone && [404, 410].includes(e.status))) fail++; } }
    await this.ctx.storage.put('undo', L);
    if (fail) throw new No('Undone, except for ' + fail + ' calendar event(s) that Google did not take back.');
    return { did: 'Undone', more_to_undo: L.length };
  }
}
