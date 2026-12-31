/* Runs the real connector in Cloudflare's own runtime, with a made-up Google, a made-up person and the official MCP client.
   npm test */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Miniflare, Response as MR, convertV4MiniflareOptions as v4 } from 'miniflare';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { google } from './google.js';
import { LIB, Book, fromFile, merge, msOf, dayOf, timeOf } from '../src/data.js';

const SITE = 'https://life.test', BACK = 'https://claude.ai/api/mcp/auth_callback', TZ = 'America/Los_Angeles', T0 = Date.now() - 1e6;
const today = dayOf(Date.now(), TZ), day = n => new Date(Date.parse(today + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const step = (id, project, text, o = {}) => ({ id, project, text, done: false, doneAt: 0, due: '', notes: '', link: '', order: 10, createdAt: T0, updatedAt: T0, ...o });
const phone = { version: 2, projects: [{ id: 'gd', name: 'Garden', status: 'doing', order: 1, summary: 'Beds', createdAt: T0, updatedAt: T0 }], steps: [step('s1', 'gd', 'Buy seeds', { due: day(-1) }), step('s2', 'life', 'Call grandma', { due: day(1), time: '11:00' }), step('s3', 'inbox', 'A lamp that hums', { about: 'gd' }), step('s4', 'life', 'Old words', { updatedAt: T0 - 5 })],
  log: [{ id: 'l1', project: 'gd', text: 'Started', createdAt: T0, updatedAt: T0 }], routines: [{ id: 'r1', name: 'Push day', items: [{ ex: 'x-bench', sets: 3, reps: '8' }], order: 1, createdAt: T0, updatedAt: T0 }],
  workouts: [{ id: 'w1', name: 'Push day', routine: 'r1', start: T0 - 864e5, end: T0 - 864e5 + 36e5, items: [{ ex: 'x-bench', sets: [{ w: '135', r: '8', done: true }] }], createdAt: T0, updatedAt: T0 }] };
const mac = { version: 2, steps: [step('s4', 'life', 'New words'), step('s5', 'life', 'Gone', { deleted: true })] };
const ev = (id, title, d, a, b, o = {}) => ({ id, cal: 'owner@example.com', status: 'confirmed', summary: title, start: { dateTime: new Date(msOf(d, a, TZ)).toISOString(), timeZone: TZ }, end: { dateTime: new Date(msOf(d, b, TZ)).toISOString(), timeZone: TZ }, ...o });

let bundle; const open = [];
before(() => { const dir = mkdtempSync(join(tmpdir(), 'life-')); execFileSync('npx', ['wrangler', 'deploy', '--dry-run', '--outdir', dir], { cwd: new URL('..', import.meta.url), stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }); bundle = join(dir, 'index.js'); });
after(() => Promise.all(open.map(m => m.dispose())));

const up = (g, vars = {}) => { const mf = new Miniflare(v4({ modules: [{ type: 'ESModule', path: bundle }], modulesRoot: join(bundle, '..'), compatibilityDate: '2026-12-01', compatibilityFlags: ['global_fetch_strictly_public'], kvNamespaces: ['OAUTH_KV'], durableObjects: { LIFE: { className: 'Life', useSQLite: true } }, bindings: { OWNER_EMAIL: 'Owner@example.com', GOOGLE_CLIENT_ID: 'gid', GOOGLE_CLIENT_SECRET: 'gsecret', ...vars },
  outboundService: async r => { const a = await g.fetch(r); return new MR(a.body && await a.text(), { status: a.status, headers: Object.fromEntries(a.headers) }); } })); open.push(mf); return mf; };
const ask = (mf, path, o = {}) => mf.dispatchFetch(path.startsWith('http') ? path : SITE + path, { redirect: 'manual', ...o });
const cookies = r => r.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
const s256 = async v => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))).toString('base64url');

/* what Claude and the person do to connect. Gives the last answer, and the tokens when it worked */
async function connect(mf, { back = BACK, say = '1', cookie = true } = {}) {
  const reg = await ask(mf, '/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_name: 'Claude', redirect_uris: [back], token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'] }) }); if (reg.status !== 201) return { r: reg };
  const id = (await reg.json()).client_id, v = 'v'.repeat(50), q = new URLSearchParams({ response_type: 'code', client_id: id, redirect_uri: back, scope: 'life', state: 'st', code_challenge: await s256(v), code_challenge_method: 'S256', resource: SITE + '/mcp' });
  let r = await ask(mf, '/authorize?' + q); if (r.status !== 200) return { r }; const html = await r.text(), c1 = cookies(r);
  r = await ask(mf, '/authorize?' + q, { method: 'POST', headers: { Cookie: c1, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ handle: /name="handle" value="([^"]+)"/.exec(html)[1], ok: say }).toString() }); if (say !== '1' || r.status !== 302) return { r, html };
  const to = new URL(r.headers.get('location')), c2 = cookies(r); r = await ask(mf, '/callback?' + new URLSearchParams({ code: 'gcode', state: to.searchParams.get('state') }), { headers: cookie ? { Cookie: c2 } : {} }); if (r.status !== 302) return { r, to, html };
  const back2 = new URL(r.headers.get('location')), form = b => ask(mf, '/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: id, ...b }).toString() });
  r = await form({ grant_type: 'authorization_code', code: back2.searchParams.get('code'), redirect_uri: back, code_verifier: v, resource: SITE + '/mcp' }); return { r, to, back: back2, html, form, tok: await r.json() };
}
async function claude(g, vars) {
  const mf = up(g, vars), c = await connect(mf); assert.equal(c.r.status, 200, JSON.stringify(c.tok));
  const cl = new Client({ name: 'test', version: '1' }); await cl.connect(new StreamableHTTPClientTransport(new URL(SITE + '/mcp'), { fetch: (u, o) => mf.dispatchFetch(String(u), { ...o, signal: undefined, body: o?.body ?? undefined }), requestInit: { headers: { Authorization: 'Bearer ' + c.tok.access_token } } }));
  const use = async (name, args = {}) => { const r = await cl.callTool({ name, arguments: args }); return r.isError ? { no: r.content[0].text } : JSON.parse(r.content[0].text); };
  return { mf, cl, use, c };
}
const world = (o = {}) => google({ files: { 'data-aa1-iPhone.json': phone, 'data-bb2-Mac.json': mac }, ...o });
const shared = g => merge([...g.files.values()].map(f => fromFile(JSON.parse(f.text)))), own = g => fromFile(JSON.parse([...g.files.values()].find(f => f.name === 'data-claude-Claude.json')?.text || '{}'));

test('the exercises are the same as the app’s', () => { const src = readFileSync(new URL('../../app.js', import.meta.url), 'utf8'), a = src.indexOf('const LIB = ['), z = src.indexOf('\nconst LIBM', a); assert.deepEqual(LIB, new Function(src.slice(a, z) + ';return LIB')()); });
test('days and times around a clock change', () => {
  for (const [d, h] of [['2026-03-08', '09:00'], ['2026-03-08', '01:30'], ['2026-11-01', '09:00'], ['2026-07-04', '23:59'], ['2026-12-31', '00:00']]) { const t = msOf(d, h, TZ); assert.equal(dayOf(t, TZ) + timeOf(t, TZ), d + h); }
  assert.equal(new Date(msOf('2026-12-27', '13:00', TZ)).toISOString(), '2026-12-27T21:00:00.000Z');
});

test('signing in', async t => {
  await t.test('works for the owner, and asks Google for the right things', async () => {
    const g = world(), mf = up(g), c = await connect(mf); assert.equal(c.r.status, 200); assert.equal(c.back.origin + c.back.pathname, BACK); assert.equal(c.back.searchParams.get('state'), 'st');
    assert.equal(c.to.searchParams.get('redirect_uri'), SITE + '/callback'); assert.match(c.to.searchParams.get('scope'), /drive\.appdata/); assert.doesNotMatch(decodeURIComponent(String(c.to)), /owner@|login_hint/); assert.match(c.to.searchParams.get('prompt'), /consent/); assert.match(c.html, /claude\.ai/); assert.ok(g.last.get('code_verifier'));
    assert.ok(c.tok.expires_in <= 3480 && c.tok.refresh_token); const r = await (await c.form({ grant_type: 'refresh_token', refresh_token: c.tok.refresh_token })).json(); assert.ok(r.access_token); assert.equal(g.refreshes, 1);
    const kv = await mf.getKVNamespace('OAUTH_KV'), L = await kv.list(); for (const k of L.keys) assert.doesNotMatch(k.name + await kv.get(k.name), /g-token|g-refresh|gsecret/);
    g.dead = true; assert.equal((await (await c.form({ grant_type: 'refresh_token', refresh_token: r.refresh_token })).json()).error, 'invalid_grant');
  });
  await t.test('keeps everyone else out', async () => {
    const g = world({ email: 'someone@example.com' }), mf = up(g); assert.equal((await connect(mf)).r.status, 403);
    assert.equal((await connect(mf, { back: 'https://evil.example/cb' })).r.status, 400);
    g.email = 'owner@example.com'; assert.equal((await connect(mf, { cookie: false })).r.status, 400);
    g.scope = 'openid email'; assert.equal((await connect(mf)).r.status, 403);
    const no = await connect(mf, { say: '0' }); assert.match(no.r.headers.get('location'), /error=access_denied/);
    for (const h of [{}, { Authorization: 'Bearer 1234:x:y' }]) { const r = await ask(mf, '/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: '{}' }); assert.equal(r.status, 401); assert.match(r.headers.get('www-authenticate'), /resource_metadata=/); }
    assert.equal(g.log.filter(x => x.includes('www.googleapis.com')).length, 0);
  });
  await t.test('says so when it isn’t set up', async () => { assert.equal((await ask(up(world(), { OWNER_EMAIL: '' }), '/')).status, 503); });
});

test('reading', async () => {
  const g = world({ events: [ev('e1', 'Dentist', day(2), '15:00', '16:00', { attendees: [{ displayName: 'Dr. Levy' }] }), ev('e2', 'Declined', day(2), '12:00', '13:00', { attendees: [{ self: true, responseStatus: 'declined' }] })] }), { cl, use } = await claude(g);
  const { tools } = await cl.listTools(); assert.deepEqual(tools.filter(x => x.annotations.readOnlyHint).map(x => x.name), ['read_app', 'read_calendar', 'read_workouts', 'search_app']); assert.ok(tools.find(x => x.name === 'delete').annotations.destructiveHint);
  const o = await use('read_app'); assert.equal(o.time_zone, TZ); assert.equal(o.now.slice(0, 10), today);
  assert.deepEqual(o.todos.map(x => x.text), ['Buy seeds', 'Call grandma', 'New words']); assert.ok(o.todos[0].late); assert.equal(o.todos[0].project, 'Garden'); assert.equal(o.ideas[0].about, 'Garden'); assert.equal(o.gym.last_workouts[0].exercises[0], 'Bench press: 135x8');
  assert.deepEqual(o.calendar_next_14_days.map(e => [e.title, e.start, e.end, e.with[0]]), [['Dentist', '15:00', '16:00', 'Dr. Levy']]);
  assert.equal((await use('search_app', { text: 'seeds' })).todos.length, 1); assert.equal((await use('read_workouts', { exercise: 'bench' })).workouts.length, 1); assert.match((await use('read_calendar', { from: 'soon', to: day(1) })).no, /YYYY/);
  assert.ok(![...g.files.values()].some(f => f.name.includes('claude')), 'reading writes nothing');
});

test('changing the app’s data', async () => {
  const g = world(), { use } = await claude(g), add = (...items) => use('add', { items }), first = async (...i) => (await add(...i)).results[0];
  const a = await first({ kind: 'todo', text: 'Water plants', date: day(1), time: '09:30', project: 'garden' }), s = shared(g).steps[a.id]; assert.equal(s.project, 'gd'); assert.equal(s.due, day(1)); assert.ok(own(g).projects.gd, 'its project counts as touched');
  assert.equal(Object.keys(own(g).steps).length, 1, 'only what changed is in its own file');
  const rem = [...g.rem.values()][0]; assert.equal(rem.start.dateTime, `${day(1)}T09:30:00`); assert.equal(rem.extendedProperties.private.s, a.id); assert.equal(rem.extendedProperties.private.u, String(s.updatedAt));
  await use('change', { changes: [{ id: a.id, done: true }] }); assert.ok(shared(g).steps[a.id].done); assert.equal([...g.rem.values()][0].status, 'cancelled'); await use('undo'); assert.equal(shared(g).steps[a.id].done, false); assert.equal([...g.rem.values()][0].status, 'confirmed');
  await use('undo'); assert.ok(shared(g).steps[a.id].deleted); assert.match((await use('undo')).no, /nothing left/);
  /* all or nothing */
  const bad = await add({ kind: 'todo', text: 'Fine' }, { kind: 'log', text: 'x', project: 'Nowhere' }); assert.match(bad.no, /Nothing was changed.*Number 2.*Nowhere.*Garden/); assert.ok(!Object.values(shared(g).steps).some(x => x.text === 'Fine'));
  const p = await first({ kind: 'project', text: 'Boat', status: 'next', summary: 'Fix it' }); await add({ kind: 'todo', text: 'Sand the hull', project: 'Boat' }, { kind: 'idea', text: 'Name it', project: 'Boat' }, { kind: 'log', text: 'Bought paint', project: 'Boat' });
  /* a log line lands at the end of the project's notes, with the date, and Undo takes only that away */
  const nt = () => shared(g).projects[p.id].notes, n1 = nt(); assert.match(n1, /^\d{1,2} [A-Z][a-z]{2}: Bought paint$/); await add({ kind: 'log', text: 'Sold it', project: p.id }); assert.match(nt(), /^\d{1,2} \w{3}: Bought paint\n\d{1,2} \w{3}: Sold it$/); await use('undo'); assert.equal(nt(), n1); assert.ok(!Object.values(shared(g).log).some(x => /paint|Sold/.test(x.text)));
  await use('change', { changes: [{ id: p.id, text: 'Old boat', status: 'doing', date: day(9) }, { id: 's2', date: day(3), notes: 'After lunch' }] }); let D = shared(g); assert.equal(D.projects[p.id].name, 'Old boat'); assert.equal(D.projects[p.id].target, day(9)); assert.equal(D.steps.s2.time, '11:00'); assert.equal(D.steps.s2.notes, 'After lunch');
  assert.match((await use('delete', { ids: [p.id] })).results[0].did, /1 to-do$/); D = shared(g); assert.ok(D.projects[p.id].deleted && Object.values(D.steps).find(x => x.text === 'Sand the hull').deleted); assert.equal(Object.values(D.steps).find(x => x.text === 'Name it').about, ''); await use('undo'); D = shared(g); assert.ok(!D.projects[p.id].deleted && !Object.values(D.steps).find(x => x.text === 'Sand the hull').deleted);
  /* gym */
  const r = await first({ kind: 'routine', text: 'Pull day', exercises: [{ exercise: 'pull-up', sets: 4, reps: '6-8' }, { exercise: 'Rope climb', muscle: 'Back', type: 'bodyweight' }] }); D = shared(g); assert.equal(D.routines[r.id].items[0].ex, 'x-pullup'); assert.equal(D.exercises[D.routines[r.id].items[1].ex].name, 'Rope climb');
  const w = await first({ kind: 'workout', routine: 'Pull day', date: day(-1), minutes: 45, exercises: [{ exercise: 'Barbell row', done_sets: [{ weight: 135, reps: 8 }, { weight: 145, reps: 6 }] }, { exercise: 'Run', done_sets: [{ minutes: 20 }] }] }); D = shared(g); assert.equal(D.workouts[w.id].end - D.workouts[w.id].start, 45 * 6e4); assert.deepEqual(D.workouts[w.id].items[0].sets[1], { w: '145', r: '6', done: true });
  assert.equal((await use('plan_gym_week', { monday: 'Push day', friday: 'pull day' })).results[0].week.friday, 'Pull day'); assert.deepEqual(shared(g).exercises['gym-plan'].days, ['', 'r1', '', '', '', r.id, '']);
  assert.match((await use('delete', { ids: ['constructor'] })).no, /Nothing has the id/);
  /* the phone changed something meanwhile, and that is seen and kept */
  const f = [...g.files.entries()].find(x => x[1].name.includes('iPhone')), P = JSON.parse(f[1].text); P.steps.push(step('s9', 'life', 'From the phone', { updatedAt: Date.now() })); f[1].text = JSON.stringify(P); assert.ok((await use('read_app')).todos.some(x => x.text === 'From the phone'));
  /* many at the same moment: none is lost */
  await Promise.all(Array.from({ length: 8 }, (_, i) => add({ kind: 'todo', text: 'Same time ' + i }))); assert.equal(Object.values(shared(g).steps).filter(x => /^Same time/.test(x.text)).length, 8); assert.equal(g.clash, false); assert.equal([...g.files.values()].filter(x => x.name.includes('claude')).length, 1);
  /* the app threw the connector's file away after weeks: it makes a new one */
  for (const [id, x] of g.files) if (x.name.includes('claude')) g.files.delete(id); await add({ kind: 'todo', text: 'Again' }); assert.ok(Object.values(own(g).steps).some(x => x.text === 'Again'));
});

test('changing the calendar', async () => {
  const g = world({ events: [ev('e1', 'Dentist', day(2), '15:00', '15:45'), { ...ev('m1', 'Class', day(1), '10:00', '11:00'), recurrence: ['RRULE:FREQ=WEEKLY'] }, ev('m1_1', 'Class', day(1), '10:00', '11:00', { recurringEventId: 'm1' }), ev('h1', 'New Year', day(5), '00:00', '01:00', { cal: 'hol#x@group.v.calendar.google.com' })] }), { use } = await claude(g), id = x => 'g|owner@example.com|' + x, E = x => g.events.get(x), at = x => dayOf(Date.parse(x.dateTime), TZ) + ' ' + timeOf(Date.parse(x.dateTime), TZ), local = x => /Z$/.test(x.dateTime) ? at(x) : x.dateTime.slice(0, 16).replace('T', ' ');
  const add = async o => (await use('add', { items: [{ kind: 'event', ...o }] })), a = (await add({ text: 'Lunch', date: day(1), time: '12:00', place: 'Cafe' })).results[0]; assert.equal(a.end, '13:00'); await use('undo'); assert.equal(E(a.id.split('|')[2]).status, 'cancelled');
  const cls = (await add({ text: 'Pottery', date: day(1), time: '15:00', repeats: 'weekly', repeats_until: day(60) })).results[0]; assert.match(E(cls.id.split('|')[2]).recurrence[0], /^RRULE:FREQ=WEEKLY;UNTIL=\d{8}T\d{6}Z$/); await use('undo'); const bad = await add({ text: 'Pottery', date: day(9), repeats: 'weekly', repeats_until: day(1) }); assert.match(JSON.stringify(bad), /repeats_until needs/);
  const t = (await add({ text: 'Trip', date: day(3), end_date: day(5) })).results[0]; assert.ok(t.all_day); assert.equal(t.end_date, day(5)); assert.equal(E(t.id.split('|')[2]).end.date, day(6));
  assert.equal((await add({ text: 'Party', date: day(3), time: '22:00', end_time: '01:00' })).results[0].end_date, day(4)); assert.match((await add({ text: 'x', date: day(1), calendar: 'Holidays' })).no, /Personal/);
  await use('change', { changes: [{ id: id('e1'), date: day(4), time: '09:00' }] }); assert.equal(local(E('e1').start), day(4) + ' 09:00'); assert.equal(local(E('e1').end), day(4) + ' 09:45'); await use('undo'); assert.equal(local(E('e1').start), day(2) + ' 15:00'); assert.equal(local(E('e1').end), day(2) + ' 15:45');
  await use('change', { changes: [{ id: id('e1'), time: '' }] }); assert.equal(E('e1').start.date, day(2)); assert.ok(!E('e1').start.dateTime); await use('undo'); assert.ok(!E('e1').start.date);
  await use('change', { changes: [{ id: id('m1_1'), time: '11:00', every_time: true }] }); assert.equal(local(E('m1').start), day(1) + ' 11:00'); assert.match((await use('change', { changes: [{ id: id('m1_1'), date: day(2), every_time: true }] })).no, /whole repeating/);
  await use('delete', { ids: [id('m1_1')] }); assert.equal(E('m1_1').status, 'cancelled'); assert.equal(E('m1').status, 'confirmed'); await use('undo'); assert.equal(E('m1_1').status, 'confirmed');
  assert.match((await use('delete', { ids: ['g|hol#x@group.v.calendar.google.com|h1'] })).no, /only be read/); assert.match((await use('delete', { ids: [id('nope')] })).no, /isn’t there/);
  g.fail = (m, p) => m === 'POST' && p.includes('/calendars/owner'); const half = await use('add', { items: [{ kind: 'todo', text: 'Pack' }, { kind: 'event', text: 'Flight', date: day(6) }] }); assert.match(half.results[1].did, /FAILED/); assert.ok(half.note); g.fail = null;
  g.fail = (m, p) => p.startsWith('/upload'); assert.match((await use('add', { items: [{ kind: 'todo', text: 'Lost' }] })).no, /may not have been saved/); g.fail = null; assert.ok(!(await use('read_app')).todos.some(x => x.text === 'Lost'));
});

test('the Share button: a link waits until the app fetches it, and only the owner gets in', async () => {
  const g = google(), mf = up(g), key = 'k'.repeat(43), read = 'r'.repeat(43), U = 'https://www.instagram.com/reel/abc/?igsh=1', H = (t, o = 'https://yamkabakov.github.io') => ({ Origin: o, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' });
  const save = o => ask(mf, '/save', { method: 'POST', body: typeof o === 'string' ? o : JSON.stringify(o) }), bx = (method, h, b) => ask(mf, '/box', { method, headers: h, ...(b ? { body: JSON.stringify(b) } : {}) }), G = H('g-token'), R = H(read), is = async (r, s, why) => assert.equal((await r).status, s, why);
  await is(save({ key, url: U }), 403, 'no key was set yet'); await is(bx('GET', R), 401, 'no reading key yet');
  for (const b of [{ key }, { key, read: 'short' }, { key, read: key }]) await is(bx('POST', G, b), 400);
  await is(bx('POST', H('other-token'), { key, read }), 401); g.email = 'else@example.com'; await is(bx('POST', G, { key, read }), 401, 'someone else’s Google account'); g.email = 'owner@example.com'; g.aud = 'another-app'; await is(bx('POST', G, { key, read }), 401, 'a token made for another app'); g.aud = '';
  await is(bx('POST', G, { key, read }), 200);
  const r = await save({ key, url: 'Look at this ' + U }); assert.equal(r.status, 200); assert.equal(await r.text(), 'Saved to Finds');
  await save({ key, url: U }); let j = await (await bx('GET', R)).json(); assert.equal(j.links.length, 1, 'twice the same link is one'); assert.equal(j.links[0].url, U);
  for (const [o, s] of [[{ key: 'x'.repeat(43), url: U }, 403], [{ key: read, url: U }, 403], [{ url: U }, 403], [{ key: 5, url: U }, 403], [{ key, url: 'javascript:alert(1)' }, 400], [{ key, url: '' }, 400], ['nope', 403], [{ key, url: U + 'a'.repeat(9000) }, 403]]) await is(save(o), s, JSON.stringify(o).slice(0, 60));
  await is(ask(mf, '/save'), 405); await is(bx('GET', H(read, 'https://evil.example')), 403); for (const t of ['', key, 'g-token', 'z'.repeat(43)]) await is(bx('GET', H(t)), 401, 'the Share key can’t read'); await is(bx('PUT', R), 400);
  await is(bx('OPTIONS', { Origin: G.Origin }), 204);
  await bx('DELETE', R, { ids: [j.links[0].id, 'key'] }); j = await (await bx('GET', R)).json(); assert.deepEqual(j, { links: [] }); await is(save({ key, url: U }), 200, 'the key can’t be deleted that way');
  await bx('POST', G, { key: 'n'.repeat(43), read: 'm'.repeat(43) }); await is(save({ key, url: U }), 403, 'the old key is dead'); await is(bx('GET', R), 401);
});

test('keeping the app signed in', async () => {
  const g = google(), mf = up(g), O = 'https://yamkabakov.github.io', post = (b, o = O) => ask(mf, '/google', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(o ? { Origin: o } : {}) }, body: typeof b === 'string' ? b : JSON.stringify(b) });
  let r = await post({ code: 'pcode' }), j = await r.json(); assert.equal(r.status, 200); assert.equal(r.headers.get('access-control-allow-origin'), O); assert.equal(r.headers.get('cache-control'), 'no-store'); assert.deepEqual([j.access_token, j.refresh_token, j.expires_in], ['g-token', 'g-refresh', 3599]); assert.match(j.scope, /drive\.appdata/); assert.doesNotMatch(JSON.stringify(j), /gsecret|id_token/);
  g.back = O; assert.equal((await post({ code: 'pcode' })).status, 200, 'the other way Google may name the window');
  r = await post({ refresh: 'g-refresh' }); j = await r.json(); assert.equal(j.access_token, 'g-token'); assert.equal(g.last.get('refresh_token'), 'g-refresh'); assert.equal(g.refreshes, 1);
  for (const b of ['nope', {}, { code: '' }, { code: 5 }, { code: 'a', refresh: 'b' }, { refresh: 'x'.repeat(3000) }]) assert.equal((await post(b)).status, 400, JSON.stringify(b).slice(0, 40));
  const n = g.log.length; for (const o of ['https://evil.example', 'null', '']) assert.equal((await post({ refresh: 'g-refresh' }, o)).status, 403); assert.equal(g.log.length, n, 'nothing reached Google');
  assert.equal((await ask(mf, '/google', { headers: { Origin: O } })).status, 405); assert.equal((await ask(mf, '/google', { method: 'OPTIONS', headers: { Origin: O } })).status, 204);
  g.email = 'else@example.com'; r = await post({ code: 'pcode' }); assert.equal(r.status, 403); assert.deepEqual(await r.json(), { error: 'not_owner' }); g.email = 'owner@example.com';
  g.dead = true; r = await post({ refresh: 'g-refresh' }); assert.equal(r.status, 400); assert.deepEqual(await r.json(), { error: 'invalid_grant' });
  const kv = await mf.getKVNamespace('OAUTH_KV'); assert.equal((await kv.list()).keys.length, 0, 'nothing is kept');
  for (const p of ['/privacy', '/terms']) assert.equal((await ask(mf, p)).status, 200);
});

test('numbers from Buffer: only read, and nothing is kept', async () => {
  const g = google(), mf = up(g), O = 'https://yamkabakov.github.io', K = 'b'.repeat(40), post = (k = K, o = O, method = 'POST') => ask(mf, '/buffer', { method, headers: { Origin: o, Authorization: 'Bearer ' + k } });
  let r = await post(), j = await r.json(); assert.equal(r.status, 200); assert.equal(r.headers.get('access-control-allow-origin'), O); assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.deepEqual(j.accounts, [{ on: 'instagram', name: 'me.ig', ok: true }, { on: 'tiktok', name: 'me.tt', ok: false }, { on: 'youtube', name: 'Me', ok: true }], 'only the three, and which need a new sign-in');
  assert.equal(j.posts.length, 2, 'both pages'); assert.deepEqual(j.posts[0], { on: 'instagram', at: Date.parse('2026-12-30T17:00:00Z'), link: 'https://www.instagram.com/reel/abc/', seen: Date.parse('2026-12-31T05:00:00Z'), n: { v: 900, l: 40 } }); assert.deepEqual([j.posts[1].link, j.posts[1].seen, j.posts[1].n], ['', 0, {}]);
  assert.ok(g.asked.every(q => /^query/.test(q)), 'it never changes anything'); assert.equal((await (await mf.getKVNamespace('OAUTH_KV')).list()).keys.length, 0);
  const n = g.asked.length; assert.equal((await post(K, 'https://evil.example')).status, 403); assert.equal((await post('short')).status, 401); assert.equal((await post(K, O, 'GET')).status, 405); assert.equal(g.asked.length, n, 'nothing reached Buffer');
  assert.deepEqual(await (await post('x'.repeat(40))).json(), { error: 'key' });
  for (const [b, s, why] of [[{ errors: [{ extensions: { code: 'FORBIDDEN' } }], data: null }, 200, 'allow'], [{ errors: [{ extensions: { code: 'RATE_LIMIT_EXCEEDED' } }] }, 200, 'later'], [{}, 429, 'later'], [{}, 500, 'site'], [{ data: {} }, 200, 'site']]) { g.buf = [b, s]; assert.deepEqual(await (await post()).json(), { error: why }); }
});

test('numbers from Instagram: only read, renewed on request, and nothing is kept', async () => {
  const g = google(), mf = up(g), O = 'https://yamkabakov.github.io', K = 'i'.repeat(60), post = (b = {}, k = K, o = O) => ask(mf, '/instagram', { method: 'POST', headers: { Origin: o, Authorization: 'Bearer ' + k, 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  let r = await post(), j = await r.json(); assert.equal(r.status, 200, JSON.stringify(j)); assert.deepEqual(j.accounts, [{ on: 'instagram', name: 'made.up', ok: true }]); assert.equal(j.posts.length, 2, 'photos are left out'); assert.equal(j.fresh, undefined);
  const P = l => j.posts.find(p => p.link.includes(l)); assert.deepEqual(P('R1').n, { v: 900, l: 5, c: 2, s: 3, b: 1, avg: 8.5, stay: 62.5 }); assert.deepEqual(P('R2').n, { v: 900, l: 5, c: 2, s: 3, b: 1 }); assert.equal(P('R1').at, Date.parse('2026-12-30T17:00:00Z'));
  assert.ok(g.ig.every(q => q.startsWith('GET ')), 'it never changes anything'); assert.equal((await (await mf.getKVNamespace('OAUTH_KV')).list()).keys.length, 0);
  j = await (await post({ renew: true })).json(); assert.equal(j.fresh.key, 'n'.repeat(60)); assert.ok(j.fresh.until > Date.now() + 5e9); g.young = true; j = await (await post({ renew: true })).json(); assert.equal(j.fresh, undefined, 'too young to renew is no problem'); assert.equal(j.posts.length, 2);
  const n = g.ig.length; assert.equal((await post({}, K, 'https://evil.example')).status, 403); assert.equal(g.ig.length, n); r = await post({}, 'x'.repeat(60)); assert.equal(r.status, 401); assert.deepEqual(await r.json(), { error: 'key' });
  g.noIns = true; assert.deepEqual(await (await post()).json(), { error: 'allow' }); for (const [c, w] of [[4, 'later'], [2, 'site'], [200, 'allow']]) { g.igFail = c; assert.deepEqual(await (await post()).json(), { error: w }); }
});

test('the YouTube sign-in takes the owner’s own along', async () => {
  const g = google(), mf = up(g), post = h => ask(mf, '/google', { method: 'POST', headers: { Origin: 'https://yamkabakov.github.io', 'Content-Type': 'application/json', ...h }, body: JSON.stringify({ code: 'pcode', youtube: true }) });
  assert.equal((await post({})).status, 403); assert.equal((await post({ Authorization: 'Bearer other' })).status, 403); const r = await post({ Authorization: 'Bearer g-token' }); assert.equal(r.status, 200); assert.equal((await r.json()).refresh_token, 'g-refresh');
  g.email = 'else@example.com'; assert.equal((await post({ Authorization: 'Bearer g-token' })).status, 403);
});
