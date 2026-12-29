// Life: the widget for the iPhone's Home Screen and Lock Screen. It runs in the free app Scriptable.
// It only reads: your to-dos and gym from the app's hidden folder in your Google Drive, your events from Google Calendar.
// Set it up from the app: Settings > Widgets. The sign-in is kept in this iPhone's Keychain, never in this file.
// Parameter in Edit Widget: leave it empty for your day, or type gym for the next workout.
'use strict';
const APP = 'webapp://yamkabakov.github.io/dashboard/';
const KEY = 'life-widget', TOK = 'life-widget-token', DAY = 864e5;
const API = 'https://www.googleapis.com/';
const NOW = new Date(), T = NOW.getTime();

/* ---------- days and times ---------- */
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDay = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return ymd(d); };
const dayGap = (a, b) => Math.round((parseDay(a) - parseDay(b)) / DAY);
const mins = hm => { const [h, m] = String(hm || '').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const at = (s, hm) => { const d = parseDay(s), m = mins(hm); d.setHours(Math.floor(m / 60), m % 60, 0, 0); return d.getTime(); };
const TODAY = ymd(NOW);
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
let H24 = false;
const clock = m => H24 ? `${pad(Math.floor(m / 60))}:${pad(m % 60)}` : `${(Math.floor(m / 60) + 11) % 12 + 1}${m % 60 ? ':' + pad(m % 60) : ''} ${m < 720 ? 'AM' : 'PM'}`;
const clockAt = ms => { const d = new Date(ms); return clock(d.getHours() * 60 + d.getMinutes()); };
/* the app's own sunrise and sunset: the time of year at a middle latitude, no location needed */
function sun(d) {
  const y = d.getFullYear(), n = Math.floor((d - new Date(y, 0, 0)) / DAY), r = Math.PI / 180, lat = 38 * r, dec = -23.44 * r * Math.cos(2 * Math.PI * (n + 10) / 365);
  const half = Math.acos((Math.sin(-.833 * r) - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec))) / r * 4;
  const off = m => new Date(y, m, 1).getTimezoneOffset(), noon = 720 + (d.getTimezoneOffset() < Math.max(off(0), off(6)) ? 60 : 0);
  return { rise: Math.round(noon - half), set: Math.round(noon + half) };
}

/* ---------- Google ---------- */
class SignIn extends Error {}
const form = o => Object.entries(o).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
async function send(url, opt = {}) {
  const r = new Request(url); r.timeoutInterval = 12; Object.assign(r, opt);
  const text = await r.loadString(), code = r.response && r.response.statusCode;
  if (code === 200) return text;
  throw Object.assign(new Error('Google answered ' + code), { code, text });
}
async function token(key) {
  if (Keychain.contains(TOK)) { const t = JSON.parse(Keychain.get(TOK)); if (t.exp > T + 6e4) return t.t; }
  let j;
  try {
    j = JSON.parse(await send('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ client_id: key.id, client_secret: key.secret, refresh_token: key.rt, grant_type: 'refresh_token' }) }));
  } catch (e) { if (/invalid_grant|invalid_client|unauthorized_client/.test(e.text || '')) throw new SignIn('Connect again'); throw e; }
  Keychain.set(TOK, JSON.stringify({ t: j.access_token, exp: T + (Number(j.expires_in) || 3600) * 1000 }));
  return j.access_token;
}

/* what was read last stays on this iPhone, so the widget still shows your day with no connection */
const files = FileManager.local(), SAVED = files.joinPath(files.libraryDirectory(), 'life-widget.json');
/* reading a file that isn't there gives null in Scriptable, not an error */
const readSaved = () => { let o = null; try { o = JSON.parse(files.readString(SAVED)); } catch {} return o && o.drive && o.events ? o : { drive: {}, events: [], at: 0 }; };

const LISTS = ['projects', 'steps', 'events', 'exercises', 'routines', 'workouts'];
/* one device's file, cut down to what the widget shows. Deleted things are kept, so an older copy can't bring them back */
function slim(o) {
  const pick = (x, ks) => { const r = { id: x.id, updatedAt: x.updatedAt || 0 }; if (x.deleted) { r.deleted = true; return r; } for (const k of ks) if (x[k] !== undefined && x[k] !== '') r[k] = x[k]; return r; };
  const F = { projects: [], steps: ['project', 'text', 'due', 'time', 'done', 'doneAt', 'order', 'todayO', 'createdAt'], events: ['title', 'date', 'endDate', 'allDay', 'start', 'end', 'repeat', 'until', 'place', 'skip'], exercises: ['name', 'kind', 'mode', 'days'], routines: ['name', 'order', 'createdAt', 'items'], workouts: ['routine', 'name', 'start', 'end', 'createdAt'] };
  const out = {};
  for (const c of LISTS) out[c] = (Array.isArray(o[c]) ? o[c] : Object.values(o[c] || {})).filter(x => x && x.id).map(x => pick(x, F[c]));
  return out;
}
function merge(all) {
  const D = {};
  for (const c of LISTS) { D[c] = {}; for (const f of all) for (const x of f[c] || []) { const y = D[c][x.id]; if (!y || x.updatedAt > y.updatedAt) D[c][x.id] = x; } }
  return D;
}
async function readDrive(get, old) {
  const list = JSON.parse(await get(`drive/v3/files?spaces=appDataFolder&pageSize=1000&fields=${encodeURIComponent('files(id,name,md5Checksum)')}`)).files || [], out = {};
  for (const f of list.filter(f => /^data-[a-z0-9]+-.+\.json$/.test(f.name))) {
    if (old[f.id] && old[f.id].md5 === f.md5Checksum) { out[f.id] = old[f.id]; continue; }
    out[f.id] = { md5: f.md5Checksum, d: slim(JSON.parse(await get(`drive/v3/files/${f.id}?alt=media`))) };
  }
  return out;
}
async function readCalendar(get, hidden) {
  const cals = (JSON.parse(await get('calendar/v3/users/me/calendarList?maxResults=250')).items || []).filter(c => c.selected !== false && !hidden.includes(c.id) && !String(c.description || '').includes('dashboard:todo-reminders')); /* that last one only holds copies of your to-dos */
  const from = encodeURIComponent(parseDay(TODAY).toISOString()), to = encodeURIComponent(parseDay(addDays(TODAY, 8)).toISOString());
  const L = await Promise.all(cals.map(async c => (JSON.parse(await get(`calendar/v3/calendars/${encodeURIComponent(c.id)}/events?singleEvents=true&orderBy=startTime&maxResults=100&timeMin=${from}&timeMax=${to}`)).items || [])
    .filter(e => e.start && e.status !== 'cancelled' && !(e.attendees || []).some(a => a.self && a.responseStatus === 'declined'))
    .map(e => { const ad = !!e.start.date, s = ad ? parseDay(e.start.date).getTime() : Date.parse(e.start.dateTime); return { t: e.summary || '(No title)', p: e.location || '', ad, s, e: ad ? parseDay((e.end && e.end.date) || addDays(e.start.date, 1)).getTime() : Math.max(s + 1, Date.parse((e.end && e.end.dateTime) || e.start.dateTime)), c: c.backgroundColor }; })));
  return [].concat(...L);
}
async function read(key) {
  const saved = readSaved();
  try {
    const t = await token(key);
    const get = async path => { try { return await send(API + path, { headers: { Authorization: 'Bearer ' + t } }); } catch (e) { if (e.code === 401 && Keychain.contains(TOK)) Keychain.remove(TOK); throw e; } };
    const [drive, events] = await Promise.all([readDrive(get, saved.drive), readCalendar(get, key.hide || [])]);
    const next = { drive, events, at: T };
    files.writeString(SAVED, JSON.stringify(next));
    return next;
  } catch (e) { if (e instanceof SignIn || !saved.at) throw e; return saved; }
}

/* ---------- your day, worked out the way the app does it ---------- */
/* events made in the app that aren't in Google Calendar */
function ownEvents(list) {
  const out = [], to = addDays(TODAY, 7);
  for (const e of list) {
    if (!e.date) continue;
    const len = e.allDay && e.endDate > e.date ? dayGap(e.endDate, e.date) : 0, base = parseDay(e.date);
    for (let i = 0; i < 2000; i++) {
      const d = new Date(base);
      if (e.repeat === 'daily') d.setDate(d.getDate() + i); else if (e.repeat === 'weekly') d.setDate(d.getDate() + 7 * i); else if (e.repeat) { d.setMonth(d.getMonth() + i); if (d.getDate() !== base.getDate()) continue; }
      const k = ymd(d); if (k > to || e.until && k > e.until) break;
      if (addDays(k, len) >= TODAY && !(e.skip || []).includes(k)) {
        const s = e.allDay ? parseDay(k).getTime() : at(k, e.start || '09:00'); let en = e.allDay ? parseDay(addDays(k, len + 1)).getTime() : at(k, e.end || e.start || '10:00');
        if (en <= s) en = s + 36e5;
        out.push({ t: e.title || 'Untitled', p: e.place || '', ad: !!e.allDay, s, e: en });
      }
      if (!e.repeat) break;
    }
  }
  return out;
}
const LIFTS = { bench: 'Bench', incdb: 'Incline press', dbbench: 'Dumbbell bench', fly: 'Cable fly', pushup: 'Push-up', dip: 'Dip', dead: 'Deadlift', pullup: 'Pull-up', chinup: 'Chin-up', latpd: 'Pulldown', bbrow: 'Barbell row', cablerow: 'Cable row', csrow: 'Chest row', facepull: 'Face pull', ohp: 'Overhead press', dbsp: 'Shoulder press', latraise: 'Lateral raise', reardelt: 'Rear delt fly', squat: 'Squat', fsquat: 'Front squat', rdl: 'Romanian deadlift', legpress: 'Leg press', bss: 'Split squat', legcurl: 'Leg curl', legext: 'Leg extension', hipthrust: 'Hip thrust', calf: 'Calf raise', lunge: 'Lunge', bbcurl: 'Barbell curl', dbcurl: 'Curl', hammer: 'Hammer curl', pushdown: 'Pushdown', ohtri: 'Triceps extension', skull: 'Skull crusher', plank: 'Plank', hlr: 'Leg raise', crunch: 'Crunch', abwheel: 'Ab wheel', run: 'Run', bike: 'Bike', row: 'Row', swim: 'Swim', stairs: 'Stairs' };
function work(got, key) {
  const D = merge(Object.values(got.drive).map(f => f.d)), live = c => Object.values(D[c]).filter(x => !x.deleted), end = parseDay(addDays(TODAY, 1)).getTime();
  const ev = got.events.concat(ownEvents(live('events'))).filter(e => e.e > T).sort((a, b) => a.s - b.s || a.e - b.e);
  const timed = ev.filter(e => !e.ad), late = s => s.due && s.due < TODAY;
  /* to-dos for today and the late ones, in the order of the app's Today */
  const steps = live('steps').filter(s => s.project === 'life' || (D.projects[s.project] && !D.projects[s.project].deleted)).sort((a, b) => (a.order || 0) - (b.order || 0) || (a.createdAt || 0) - (b.createdAt || 0));
  const place = (s, i) => s.todayO != null ? s.todayO : late(s) ? 3002 + (400 + dayGap(s.due, TODAY)) / 1e3 + i / 1e7 : s.time ? 3010 + mins(s.time) : 6000 + i / 1e3;
  const todo = steps.map((s, i) => [s, place(s, i)]).filter(([s]) => !s.done && s.due && s.due <= TODAY).sort((a, b) => a[1] - b[1]).map(([s]) => ({ t: s.text || 'Untitled', late: late(s) ? dayGap(TODAY, s.due) : 0, at: !late(s) && s.time ? mins(s.time) : null }));
  const done = steps.filter(s => s.done && (s.due === TODAY || (s.doneAt || 0) >= parseDay(TODAY).getTime())).length;
  /* the next workout: the planned one in the next seven days, else the routine that has waited longest */
  const wo = live('workouts').filter(w => w.end), wDay = w => ymd(new Date(w.start || w.createdAt || 0)), plan = D.exercises['gym-plan'], R = live('routines').sort((a, b) => (a.order || 0) - (b.order || 0) || (a.createdAt || 0) - (b.createdAt || 0));
  let gym = null;
  if (plan && !plan.deleted && plan.mode === 'days') for (let d = 0; d < 8 && !gym; d++) { const k = addDays(TODAY, d), r = R.find(x => x.id === (plan.days || [])[parseDay(k).getDay()]); if (r && !(d === 0 && wo.some(w => wDay(w) === TODAY && w.routine === r.id))) gym = { r, d }; }
  const last = r => Math.max(0, ...wo.filter(w => w.routine === r.id).map(w => w.start || 0));
  if (!gym && R.length) gym = { r: R.slice().sort((a, b) => last(a) - last(b))[0], d: null };
  const first = addDays(TODAY, -((NOW.getDay() - (key.wk0 || 0) + 7) % 7));
  return {
    next: timed.find(e => e.s < end) || null, rest: timed.filter(e => e.s < end).slice(1), allDay: ev.filter(e => e.ad && e.s < end), soon: timed.find(e => e.s >= end) || null, todo, done,
    gym: gym && { n: gym.r.name || 'Workout', when: gym.d === null ? 'Gym, next up' : gym.d === 0 ? 'Gym, today' : gym.d === 1 ? 'Gym, tomorrow' : 'Gym, ' + WD[parseDay(addDays(TODAY, gym.d)).getDay()], x: (gym.r.items || []).map(i => LIFTS[String(i.ex).replace(/^x-/, '')] || (D.exercises[i.ex] && D.exercises[i.ex].name) || '').filter(Boolean) },
    week: [0, 1, 2, 3, 4, 5, 6].map(i => { const k = addDays(first, i); return { l: WD[parseDay(k).getDay()][0], today: k === TODAY, on: wo.some(w => wDay(w) === k) }; }),
    old: T - got.at > 3 * 36e5 ? got.at : 0
  };
}

/* ---------- drawing ---------- */
const SKY = {
  days: '/9j//gAQTGF2YzYwLjMxLjEwMgD/2wBDAAgEBAQEBAUFBQUFBQYGBgYGBgYGBgYGBgYHBwcICAgHBwcGBgcHCAgICAkJCQgICAgJCQoKCgwMCwsODg4RERT/xABeAAEBAQEBAQEAAAAAAAAAAAABAgADBQcEAQEBAQEBAQAAAAAAAAAAAAABAAIEAwUQAQEBAQEBAQAAAAAAAAAAAAABEQIS8FERAQEBAQAAAAAAAAAAAAAAAAABEUH/wAARCACqAKoDARIAAhIAAxIA/9oADAMBAAIRAxEAPwD6gz00Wt4ZGZaNWHGY6zoxrFRo1rOs41i+RDoZxrFxuToZw4vmjkpkuvI5WpkunI5pDJdeU8lMmuvNHNSCdeanmpCp25qeaiE681PNSCrpqdWLFo1Wp1YsI02ptRIa1NqhSFFqQqFFpSSaKUKqGKCeOXPVXbIYGGiqRqMx1nRjWGNGgzhquW5KZpq+RyUzU6cjlJmmunI5KgVdOaOUmaq6c0c0oVOnNHNRCrpzRKkKq681PNRFFdJUyo4qK6an0MOIK1OrFhCtRqOJG1NoKTWptRQa0WpJCi1QhMEUnlFzVO6CUNjNONQaMIwtaNaEQm1nWjRFC1cERxUWr5aAiqr5HKIorpBElRXTmplRVFdOaIiKnTmplRgqrrzUSowUV1lTKocVFXqdGFDVek6MKWq1GrEhqtTqJB1OgkNaLUUmtTakgU6jiTz8OOYuyUaCzhxvWdBBa1nQRhxrWdGHETrOtDixHWTy0Rws6uDlHDWdXBBhxWjV8iVFUWukqYsMitFrpzUyrCqza6SplWHFaK6SplUiVoXqNSSVqdSRVqNQBV6TpAJ1OkAnU6UCbU6QCdTpGhPynHkcdOs6MODDjWjRhxlrGtZ0YcZxrDo0KwYcOs6CGjo0YrAcVotEOLDi1m0xosOG1lUEoxrDazauUSgq0LlTKkkuUSpBK1OpIq1OoIq1OpAq1OoInU6QDh1OkA4rU6Row4dTpQw4d++oOhkueHGcaems6CzhxrWdSrBhxrWdBGHGtZ0YRjWNazoYYcOjWZYcQIGNYqNLCRrFRrMMKRlCSSpQMKSp0kVVSHFek6Kqji9ToQw4rUhasOHQgjh0IaDjMRoxrGY6NZxrGY6NZxrGJ0azjWA49C89Gpws41jWs6GGHGtZ0MMaxrWdZhjWNazoZnGsOhmGNYdGswxrENZhhwhmZJUOgKonU6KqpCoCiqQyHQKqsOHRoqqwyKg0UVYcOiKhYVCIDGsLadZZxrGY6NZxrCDo1nGsIOjWcaxVaunGnLoSRhjWspIxrGglhjWHQwGE6GYY0dDDRhSYJIwjQkW0CqmKEM1UyGEaKqoZFaGaqoYRoqpwmMzVVhwiCioqEFVGNYZRBRRhxUCFqw4oQ6zow4Wa1nRhwhplnGsUzuThKWpSQrUxJAIpMKkk2hFJgikwZpMMI1mmmKNoZqpMIFVUMOiM1UxRQZppiIYqphihBVVCWjNVMMLM1VGECiqQxUEFVWExotZ0YcVBCGcawtp1M4VVq74o4ElqUkGpSSa1KRDFJCilAisikAEYo2hkmGHRrNNMUI1mqkwyiVmqmKKgjNVKVBGaqYoqNGaq1FCIzVTFCzNVKLRmqtKFmaqU0MFRBjRJUFkklVq+gnz0likRWpiSTWpUSTWpUSFYqJJrUpHgoSMUDfgRijaBUYjKGaa1BFRmKa1EY0YqpihjRmqlGNGaq1AYYzVWoo0MZqpDQs2KtQRoYzTWg0MZNIMaA8SIBSf/2Q==',
  daym: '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',
  nights: '/9j//gAQTGF2YzYwLjMxLjEwMgD/2wBDAAgEBAQEBAUFBQUFBQYGBgYGBgYGBgYGBgYHBwcICAgHBwcGBgcHCAgICAkJCQgICAgJCQoKCgwMCwsODg4RERT/xABcAAEBAQEBAQEAAAAAAAAAAAACAQADBQcEAQEBAQEBAQAAAAAAAAAAAAABAAIEBQMQAQEBAQEAAAAAAAAAAAAAAAABEQISEQEBAQEAAAAAAAAAAAAAAAAAAREC/8AAEQgAqgCqAwESAAISAAMSAP/aAAwDAQACEQMRAD8A+VyFI9bDI5kmFgxrEBw8GHCHPCsZw4UFhWM2GxJzsKxk0hzsKs1UpzsWiqlBVrNNIgVqxTSgq1mmkQKtZqpTnVrNVKCrRVSnOrWaaohYIpmSSZkkmZJJmSSZkkmZJJ7sjR6KjnRSLCYgmLRhICxayaUFas1UqDWrNNSCtWaioNaiqpQKtZqpQVqzVSgq0VVRQK1ZqpQVqKqUNas1UoK1FVSFgimZJJmSSZkkmZJJmSSZkknuSpK9ESucnKOtaNCLR06NSxbRtVCLUbVRak1G0VVJKloopSVKKqiNaiqpQalZqpQ1qKKoYNSiqpDWoopQ1KKqUNaiipCyRTLlS1JFxDUkXyRqSL5I1JF8kaki+SNSexKErv0a+BPR1rWdCw9DWtGpYWjp1nUcW0bTrOgtaNpoSa1LVQilqWiipJalqopQ1LRVUolSiqlJUooqI1qKKjg1cVFqOBYWCiqQyDh4gsODh4QMawfJYQzjWD5LyQMOD5PEhhwPJ4QMOB5LKQzjWP3aOu7WdcxPQ1rRoJ6GnRoJaOnWdBXR06NSW0dOs6ito2q0aC1o2oak1qWoIpalqtFqSVlWbU1Iiq0WqQyDii0WqRrBLBaLVIcGQ5EFhwZyc5IWHBw8WrRhwcPENGNYHk8IGHA8nhAw4Hk8IGHAw8I1nGsPR12aNcqPQ1rWdSPQ1rWdSLR1rWdSLQ06NSwtHTrOoraJGgtaiCTWtIrRalELBaLTIYJYrRaYYJeRaLTIoJeRaDIYMhzlKnDEkKcoDGomHIkMawZyc5QGHB8n5IGNYOFhAw4OHhAwhhYQMOBh4QzjWOGjrr1nXGT0Na1nQj0ZWtZ1ItRrWdSVNOjUFYhJmI1JmitFqUaQpFazWoomFIrRaYomFIKK1FB8uk5SrUUGcnOQjFB8uk5FTUUCcuk5SMUCcunkIwxzx08oIwJD8rUsI+SxJYcHyeJDDgeSxIYcHyWJazjWPO1JXRo1wo5UjWs6kUSNaAiaEBKx0IKhCStCNSWFzBajFGkKcipqCNIcgTUUScnIKq1BEnJzlVVuCJOTnITUUGcnOQmooM5OchNRQfJ+UDFAnLp5SaigeT8hGGOfl08pIxz8n5QWEMPCGcawMLCGTjx4sdCefUsWRGCpYsiSoaQpEkGkWRJBpCkRQbmFzATBF5hcwJqKLzD5gTUETmHIKWoI0hSCpuCNIUgTcESQ5Am4IkhSBNwRJCkCbgiSFIE3FEwsFVaig+TkQMMHyWJUwwPJ3lBHHKw+odAwueEQMLxZFjpMeXUsWRIVLFiQVWQpERU0iyJBLIsiSC8wuYkQXMXmAtQFzC5gTUolaQpAmoJWkKQKtwStIUgprcEqSFIyq3FGxQa3BGkVlNwRpGgVbiisDW4IsaMqtwRZGFLcUrYmsloaPUbpIjQxUknixo6k8uilGiQqpcrylBVSjQoVUpGiQVWRYoYEXMXlJA+YvILUBcxeWS1BC5XkJqULIsCblHLRQq3KIzCp9IIrBNwRmCrcUZgm4IqBNyiKgVblEXUBblDWpQmtES1KsTWhNRYjrL//2Q==',
  nightm: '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'
};
const col = (h, a) => new Color(h, a);
let C, LIT;
function colors(sky) {
  const s = sun(NOW), m = NOW.getHours() * 60 + NOW.getMinutes(); LIT = sky === 'day' || sky !== 'night' && m >= s.rise - 40 && m < s.set - 70;
  C = LIT ? { ink: col('#0f1728'), mut: col('#0f1728', .72), line: col('#142850', .14), late: col('#8a3c00'), off: col('#0f1728', .14) } : { ink: col('#ffffff'), mut: col('#ffffff', .74), line: col('#ffffff', .16), late: col('#ffc67d'), off: col('#ffffff', .2) };
}
const DONE = () => col(LIT ? '#2f7d79' : '#5cb8b2');
function text(s, str, size, color, weight = 'regular', lines = 1) {
  const t = s.addText(String(str)); t.font = weight === 'light' ? Font.lightSystemFont(size) : weight === 'medium' ? Font.mediumSystemFont(size) : Font.systemFont(size); t.textColor = color; t.lineLimit = lines; return t;
}
const vert = (s, w = 0) => { const v = s.addStack(); v.layoutVertically(); if (w) v.size = new Size(w, 0); return v; };
function sign(s, name, size, color) { const i = s.addImage(SFSymbol.named(name).image); i.imageSize = new Size(size, size); i.tintColor = color; return i; }
function line(s, name, size, color, title, end, endColor) {
  const r = s.addStack(); r.centerAlignContent(); sign(r, name, size, color); r.addSpacer(8); text(r, title, 14, C.ink); r.addSpacer();
  if (end) { r.addSpacer(6); const e = text(r, end, 13, endColor || C.mut); e.minimumScaleFactor = .8; }
}
const evLine = (s, e) => line(s, 'circle.fill', 7, /^#[0-9a-f]{6}$/i.test(e.c || '') ? col(e.c) : col('#3a93c9'), e.t, e.ad ? 'All day' : e.s <= T ? 'Now' : clockAt(e.s));
const lateT = n => n === 1 ? '1 day late' : n + ' days late';
const todoLine = (s, t, wide) => line(s, 'circle', 14, t.late ? C.late : C.mut, t.t, t.late ? (wide ? lateT(t.late) : 'Late') : t.at === null ? '' : clock(t.at), t.late ? C.late : null);
const left = n => `${n} to-do${n === 1 ? '' : 's'} left`;

/* the big one: what is next, else what tomorrow or a later day starts with */
function hero(s, V) {
  const e = V.next || V.soon, on = V.next && e.s <= T;
  if (!e) {
    text(s, V.old ? 'As of ' + clockAt(V.old) : 'Today', 13, C.mut); s.addSpacer(2); text(s, V.todo.length ? String(V.todo.length) : 'Free', 34, C.ink, 'light'); s.addSpacer();
    text(s, V.todo.length ? (V.todo.length === 1 ? 'to-do left' : 'to-dos left') : 'Nothing planned', 16, C.ink, 'medium', 2); return;
  }
  const n = V.next ? 0 : dayGap(ymd(new Date(e.s)), TODAY), lab = V.next ? (on ? 'Until ' + clockAt(e.e) : 'Next') : n === 1 ? 'Tomorrow' : WD[new Date(e.s).getDay()];
  text(s, V.old ? `${on ? 'Now' : lab}, as of ${clockAt(V.old)}` : lab, 13, C.mut).minimumScaleFactor = .7; s.addSpacer(2);
  const c = text(s, on ? 'Now' : clockAt(e.s), 34, C.ink, 'light'); c.minimumScaleFactor = .6; s.addSpacer();
  text(s, e.t, 16, C.ink, 'medium', 2); if (e.p) { s.addSpacer(2); text(s, e.p.split(/[,\n]/)[0], 13, C.mut); }
}
function gymPart(s, V, wide) {
  if (!V.gym) { text(s, 'Gym', 13, C.mut); s.addSpacer(3); text(s, 'No routine yet', 20, C.ink, 'regular', 2); s.addSpacer(); return; }
  text(s, V.gym.when, 13, C.mut); s.addSpacer(3); text(s, V.gym.n, 20, C.ink).minimumScaleFactor = .7; s.addSpacer(2); if (!wide) text(s, V.gym.x.slice(0, 3).join(', '), 13, C.mut, 'regular', 2); s.addSpacer();
}
function weekRow(s, V) {
  const r = s.addStack();
  V.week.forEach((d, i) => {
    if (i) r.addSpacer(); const v = vert(r, 12);
    const a = v.addStack(); a.size = new Size(12, 14); a.addSpacer(); text(a, d.l, 11, d.today ? C.ink : C.mut, d.today ? 'medium' : 'regular').minimumScaleFactor = .7; a.addSpacer(); v.addSpacer(4);
    const b = v.addStack(); b.size = new Size(12, 10); b.addSpacer(); sign(b, d.on || !d.today ? 'circle.fill' : 'circle', 9, d.on ? DONE() : d.today ? C.mut : C.off); b.addSpacer();
  });
}
const rule = (s, w, h) => { const l = s.addStack(); l.size = new Size(w, h); l.backgroundColor = C.line; l.addSpacer(); };

const Home = {
  small(w, V, gym) { const s = vert(w); if (gym) { gymPart(s, V); weekRow(s, V); } else hero(s, V); },
  medium(w, V, gym) {
    const r = w.addStack(), a = vert(r, 128); if (gym) { gymPart(a, V, true); weekRow(a, V); } else hero(a, V);
    r.addSpacer(14); rule(r, 1, 122); r.addSpacer(14); const b = vert(r), ev = V.next ? V.rest : [], L = [...V.allDay, ...ev];
    if (gym) { const x = V.gym ? V.gym.x : []; text(b, `${x.length} exercise${x.length === 1 ? '' : 's'}`, 13, C.mut); b.addSpacer(); x.slice(0, 4).forEach((n, i) => { if (i) b.addSpacer(7); text(b, n, 14, C.ink); }); if (!x.length) b.addSpacer(); return; }
    /* three lines: at least one of each kind when there are both */
    const n = Math.min(L.length, V.todo.length ? Math.max(2, 3 - V.todo.length) : 3), t = V.todo.slice(0, 3 - n), more = V.todo.length - t.length;
    text(b, !n && !t.length ? 'Nothing else' : more && t.length ? left(V.todo.length) : V.next || n ? 'Later' : 'To do', 13, C.mut); b.addSpacer();
    [...L.slice(0, n).map(e => () => evLine(b, e)), ...t.map(q => () => todoLine(b, q))].forEach((f, i) => { if (i) b.addSpacer(9); f(); }); if (!n && !t.length) b.addSpacer();
  },
  large(w, V) {
    const s = vert(w), h = s.addStack(); h.bottomAlignContent(); text(h, WD[NOW.getDay()], 24, C.ink); h.addSpacer(); text(h, V.old ? 'As of ' + clockAt(V.old) : `${NOW.getDate()} ${MN[NOW.getMonth()]}`, 13, C.mut); s.addSpacer(12);
    const all = [...V.allDay, ...(V.next ? [V.next] : []), ...V.rest], n = Math.min(all.length, Math.max(4, 9 - V.todo.length)), room = 9 - n, t = V.todo.slice(0, room);
    all.slice(0, n).forEach((e, i) => { if (i) s.addSpacer(9); evLine(s, e); });
    if (n && t.length) { s.addSpacer(12); const r = s.addStack(); r.size = new Size(0, 1); r.backgroundColor = C.line; r.addSpacer(); s.addSpacer(12); }
    t.forEach((q, i) => { if (i) s.addSpacer(9); todoLine(s, q, true); });
    if (!n && !t.length) { s.addSpacer(); text(s, 'Nothing planned', 20, C.ink); if (V.soon) { s.addSpacer(3); text(s, `${V.soon.t}, ${WD[new Date(V.soon.s).getDay()]} ${clockAt(V.soon.s)}`, 14, C.mut, 'regular', 2); } }
    s.addSpacer(); const x = V.todo.length - t.length; if (x > 0) text(s, `${x} more to-do${x === 1 ? '' : 's'}`, 13, C.mut); else if (V.gym) { const r = s.addStack(); text(r, V.gym.when, 13, C.mut); r.addSpacer(); text(r, V.gym.n, 13, C.ink); }
  }
};

/* the Lock Screen: iOS gives it one color, so only size and weight speak */
function ring(big, share) {
  const S = 124, c = new DrawContext(); c.size = new Size(S, S); c.opaque = false; c.respectScreenScale = false;
  const arc = (to, color) => { const p = new Path(), n = Math.max(2, Math.round(72 * to)); for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + 2 * Math.PI * to * i / n, q = new Point(S / 2 + 54 * Math.cos(a), S / 2 + 54 * Math.sin(a)); if (i) p.addLine(q); else p.move(q); } c.addPath(p); c.setStrokeColor(color); c.setLineWidth(10); c.strokePath(); };
  arc(1, col('#ffffff', .3)); if (share > 0) arc(Math.min(1, share), col('#ffffff'));
  c.setFont(Font.systemFont(48)); c.setTextColor(col('#ffffff')); c.setTextAlignedCenter(); c.drawTextInRect(big, new Rect(0, 32, S, 60)); return c.getImage();
}
const Lock = {
  accessoryInline(w, V, gym) { const e = V.next; w.addText(gym ? (V.gym ? V.gym.n : 'Gym') : e ? (e.s <= T ? e.t : `${clockAt(e.s)} ${e.t}`) : V.todo.length ? left(V.todo.length) : 'Nothing planned'); },
  accessoryCircular(w, V, gym) {
    if (!gym) { const n = V.todo.length; w.addImage(ring(String(n), n + V.done ? V.done / (n + V.done) : 0)).centerAlignImage(); return; }
    w.addAccessoryWidgetBackground = true; const a = w.addText('Gym'); a.font = Font.systemFont(11); a.centerAlignText(); const b = w.addText(V.gym ? V.gym.n.replace(/ day$/i, '') : '-'); b.font = Font.mediumSystemFont(16); b.minimumScaleFactor = .5; b.lineLimit = 1; b.centerAlignText();
  },
  accessoryRectangular(w, V, gym) {
    const s = vert(w), W = col('#ffffff'), row = (t, k) => text(s, t, 15, W, k).minimumScaleFactor = .8, e = V.next || V.soon;
    if (gym) { row(V.gym ? V.gym.n : 'No routine yet', 'medium'); if (V.gym) { row(V.gym.when.replace('Gym, ', '').replace(/^./, c => c.toUpperCase())); row(V.gym.x.slice(0, 2).join(', ')); } return; }
    if (!e) { row('Nothing planned', 'medium'); if (V.todo.length) row(left(V.todo.length)); return; }
    const n = dayGap(ymd(new Date(e.s)), TODAY); row(e.t, 'medium'); row((e.s <= T ? 'Now, to ' + clockAt(e.e) : (n > 0 ? WD[new Date(e.s).getDay()].slice(0, 3) + ' ' : '') + clockAt(e.s)) + (e.p ? ', ' + e.p.split(/[,\n]/)[0] : '')); if (V.todo.length) row(left(V.todo.length));
  }
};
/* a calm line instead of your day: not connected yet, or nothing could be read */
function note(fam, a, b) {
  const w = new ListWidget(); if (/^accessory/.test(fam)) { const t = w.addText(fam === 'accessoryCircular' ? 'Life' : a); t.font = Font.systemFont(13); return w; }
  dress(w, fam); const s = vert(w); text(s, 'Life', 13, C.mut); s.addSpacer(3); text(s, a, 20, C.ink, 'regular', 2); s.addSpacer(); text(s, b, 13, C.mut, 'regular', 3); return w;
}
function dress(w, fam) { w.setPadding(16, 16, 16, 16); w.backgroundImage = Image.fromData(Data.fromBase64String(SKY[(LIT ? 'day' : 'night') + (fam === 'medium' ? 'm' : 's')])); w.url = APP; }

async function make(fam, gym) {
  /* while the iPhone is locked the Keychain may be out of reach: then the day read last is shown */
  let key = null, shut = false; try { if (Keychain.contains(KEY)) key = JSON.parse(Keychain.get(KEY)); } catch { shut = true; }
  const saved = shut && readSaved(); if (saved && saved.at) key = {}; H24 = !!(key && key.h24); colors(key && key.sky);
  if (!key) return note(fam, 'Not connected', 'Open Scriptable and run Life to connect it.');
  let V;
  try { V = work(saved && saved.at ? saved : await read(key), key); } catch (e) {
    const w = e instanceof SignIn ? note(fam, 'Connect again', 'Copy the sign-in in the app\u2019s Settings, then run Life.') : note(fam, 'No connection', 'It tries again by itself.');
    w.refreshAfterDate = new Date(T + 15 * 6e4); return w;
  }
  const w = new ListWidget();
  if (Lock[fam]) { Lock[fam](w, V, gym); w.url = APP; } else { const f = Home[fam] ? fam : 'large'; dress(w, f); Home[f](w, V, gym); }
  /* again in 15 minutes, or sooner when an event starts or ends, the sky turns or a new day begins. iOS may wait longer */
  const s = sun(NOW), m0 = parseDay(TODAY).getTime();
  w.refreshAfterDate = new Date(Math.min(T + 15 * 6e4, ...[V.next && V.next.s, V.next && V.next.e, m0 + (s.rise - 40) * 6e4, m0 + (s.set - 70) * 6e4, parseDay(addDays(TODAY, 1)).getTime()].filter(x => x > T).map(x => x + 2000)));
  return w;
}

/* ---------- run by hand in Scriptable: connect, look, or sign out ---------- */
async function say(t, m) { const a = new Alert(); a.title = t; a.message = m; a.addAction('OK'); await a.presentAlert(); }
async function connect() {
  const c = String(Pasteboard.paste() || '').trim(); let k = null;
  if (c.startsWith('LIFE1.')) try { k = JSON.parse(Data.fromBase64String(c.slice(6)).toRawString()); } catch {}
  if (!k || !k.id || !k.secret || !k.rt) return say('No sign-in copied yet', 'In the Life app open Settings, Widgets, and press Copy the sign-in. Then come back and run this again.');
  Keychain.set(KEY, JSON.stringify(k)); if (Keychain.contains(TOK)) Keychain.remove(TOK); Pasteboard.copyString('');
  try { await read(k); } catch (e) { return say('Saved, but Google did not answer', e instanceof SignIn ? 'The sign-in is no longer valid. Connect Google again in the Life app, then copy the sign-in again.' : e.message); }
  await say('Connected', 'Now add a Scriptable widget to your Home Screen and pick Life in Edit Widget.');
}
async function menu() {
  const on = Keychain.contains(KEY), a = new Alert(); a.title = 'Life widget';
  a.message = on ? 'Connected.' : 'Copy the sign-in in the Life app first: Settings, Widgets.';
  const L = [[on ? 'Connect again' : 'Connect', connect]];
  if (on) L.push(['Look at small', async () => (await make('small')).presentSmall()], ['Look at medium', async () => (await make('medium')).presentMedium()], ['Look at large', async () => (await make('large')).presentLarge()], ['Look at gym', async () => (await make('small', true)).presentSmall()],
    ['Sign out', async () => { for (const k of [KEY, TOK]) if (Keychain.contains(k)) Keychain.remove(k); if (files.fileExists(SAVED)) files.remove(SAVED); await say('Signed out', 'The sign-in and your saved day are gone from Scriptable.'); }]);
  for (const [t] of L) a.addAction(t); a.addCancelAction('Close');
  const i = await a.presentSheet(); if (i >= 0) await L[i][1]();
}
if (config.runsInWidget || config.runsInAccessoryWidget) Script.setWidget(await make(config.widgetFamily || 'small', /gym/i.test(args.widgetParameter || '')));
else await menu();
Script.complete();
