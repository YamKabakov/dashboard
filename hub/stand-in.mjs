// A made-up hub for tests: follows README.md here, but answers from a few fixed cases instead of an AI.
// node hub/stand-in.mjs [port] [allowed origin]     GET /mode?m=ok|starting|slow|junk|fail|deaf switches how it behaves
import http from 'node:http';
import { claudeState, askClaude } from './claude.mjs'; /* questions for Claude go to the real one, or to the program HUB_CLAUDE_BIN names */
const PORT = +process.argv[2] || 8791, OK = process.argv[3] || 'https://yamkabakov.github.io';
let mode = 'ok', knows = []; const seen = [];
const day = (s, n) => { const d = new Date(s.slice(0, 10) + 'T12:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };
const next = (s, wd) => { let n = 1; while (new Date(day(s, n) + 'T12:00').getDay() !== wd) n++; return day(s, n); };
function reply(b) {
  const q = b.q.toLowerCase(), D = b.data, ev = t => D.events.find(e => e.title.toLowerCase().includes(t) && e.date >= b.now.slice(0, 10)), late = D.todos.filter(t => t.late), out = (say, refs = [], todo = []) => ({ v: 1, say, refs, do: todo });
  if (/late.*monday/.test(q)) return out('', [], late.map(t => ({ op: 'move', id: t.id, date: next(b.now, 1) })));
  if (/before the dentist/.test(q)) { const e = ev('dentist'); return out('That is two days before, since the dentist is at ' + e.start + '.', [], [{ op: 'add_todo', text: 'Find the insurance card', date: day(e.date, -2) }]); }
  if (b.draft && /make it 6/.test(q)) return out('', [], b.draft.map(o => ({ ...o, start: '18:00', end: '19:00' })));
  if (/^remember that /.test(q)) return out('', [], [{ op: 'learn', text: b.q.slice(14), said: b.q.slice(14) }]);
  if (/^add an idea/.test(q)) return out('', [], [{ op: 'add_idea', text: 'A podcast about chairs' }]);
  if (/swim .*every/.test(q)) return out('', [], [{ op: 'add_event', title: 'Swim', date: next(b.now, 2), start: '17:00', end: '18:00', repeats: 'weekly' }]);
  if (/clear|cancel everything/.test(q)) return out('', [], D.events.filter(e => e.date === b.now.slice(0, 10) && !e.all_day).map(e => ({ op: 'delete', id: e.id })));
  if (/postpone/.test(q)) return out('Nothing else is planned then.', [], [{ op: 'move', id: ev('dentist').id, time: '16:30' }]);
  if (/bad ids/.test(q)) return out('', ['nope'], [{ op: 'delete', id: 'nope' }, { op: 'move', id: 's1', date: '2026-02-31' }, { op: 'run', cmd: 'x' }, null]);
  if (/html/.test(q)) return out('<img src=x onerror="window.HACKED=1"><b>bold</b>');
  if (/and on friday/.test(q)) return out(b.history.length ? 'Friday is open too.' : 'What about Friday?');
  if (/busy/.test(q)) return out('Tomorrow is light. You have Call grandma at 11 and nothing after it, so the afternoon is yours.', [ev('grandma').id]);
  return out('I don\u2019t have anything about that here.');
}
http.createServer((req, res) => {
  const o = req.headers.origin, u = new URL(req.url, 'http://x'), app = /^\/api\/app\/(?:ping|ask|hear|say|ready|learn|look|check)$/.test(u.pathname), send = (c, j, h = {}) => { res.writeHead(c, { 'content-type': 'application/json', vary: 'Origin', ...(app && o === OK ? { 'access-control-allow-origin': OK } : {}), ...h }); res.end(j === null ? '' : JSON.stringify(j)); };
  if (!o && u.pathname === '/mode') { mode = u.searchParams.get('m'); return send(200, { mode }); } if (!o && u.pathname === '/seen') return send(200, seen);
  if (req.headers.host !== '127.0.0.1:' + PORT) return send(403, { v: 1, error: 'host' });
  if (!app) return send(404, { v: 1, error: 'not_found' });
  if (o !== OK) return send(403, { v: 1, error: 'origin' });
  if (req.method === 'OPTIONS') return send(204, null, { 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '600' });
  if (u.pathname.endsWith('ping')) return send(200, { v: 1, ready: mode !== 'starting', claude: claudeState(), knows });
  if (u.pathname.endsWith('hear') && req.method === 'POST' && req.headers['content-type'] === 'audio/wav') { const P = []; req.on('data', c => P.push(c)).on('end', () => { const w = Buffer.concat(P); if (w.length < 44) return send(400, { v: 1, error: 'bad_request' }); seen.push({ wav: w.length, rate: w.readUInt32LE(24) }); mode === 'fail' ? send(500, { v: 1, error: 'failed' }) : send(200, { v: 1, text: mode === 'deaf' ? '' : 'How busy am I tomorrow?' }); }); return; }
  if (req.method !== 'POST' || !/^application\/json\b/.test(req.headers['content-type'] || '')) return send(400, { v: 1, error: 'bad_request' });
  let s = '', big = false; req.on('data', c => { s += c; if (s.length > 1e6 && !big) { big = true; send(400, { v: 1, error: 'bad_request' }); req.destroy(); } }).on('end', () => {
    if (big) return; let b;
    if (/(?:say|ready)$/.test(u.pathname)) { b = JSON.parse(s); if (u.pathname.endsWith('say') && !['heart', 'british'].includes(b.voice)) return send(400, { v: 1, error: 'bad_request' }); seen.push({ [u.pathname.split('/').pop()]: b }); if (u.pathname.endsWith('ready')) return send(200, { v: 1 }); const w = Buffer.alloc(44 + 16000); w.write('RIFF'); w.writeUInt32LE(16036, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(1, 22); w.writeUInt32LE(16000, 24); w.writeUInt32LE(32000, 28); w.writeUInt16LE(2, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(16000, 40); res.writeHead(200, { 'content-type': 'application/x-ndjson', 'access-control-allow-origin': OK }); return res.end(JSON.stringify({ wav: w.toString('base64') }) + '\n'); }
    if (/(?:look|check)$/.test(u.pathname)) { b = JSON.parse(s); seen.push({ [u.pathname.split('/').pop()]: b }); const p = { v: 1, title: '3D exercises', who: '@someone', cap: 'Every exercise in 3D <img src=x onerror=alert(1)>', len: 38 };
      if (mode === 'fail') return send(500, { v: 1, error: 'claude_limit', back: '3pm' }); if (u.pathname.endsWith('look')) return send(200, /instagram/.test(b.url) ? p : { v: 1, error: 'unread' });
      return setTimeout(() => send(200, { ...p, sum: 'A free library of exercises.', kind: 'gym', check: { v: 'good', t: 'It fits your gym page.', real: 'Yes, the code is public.', miss: 'It is large.', project: b.about.projects[0]?.id || '', todo: 'Try the 3D exercises', links: [{ t: 'The project', u: 'https://example.com/x', w: '' }, { t: 'Bad', u: 'javascript:alert(1)', w: '' }] } }), 900); }
    if (u.pathname.endsWith('learn')) { b = JSON.parse(s); const id = b.add ? 'k' + Date.now() : ''; if (b.add) knows.push({ id, text: b.add }); else knows = knows.filter(k => k.id !== b.forget); return send(200, { v: 1, id, knows }); }
    try { b = JSON.parse(s); if (b.v !== 1 || typeof b.q !== 'string' || !b.data) throw 0; } catch { return send(400, { v: 1, error: 'bad_request' }); }
    seen.push(b); if (b.brain === 'claude') { const c = new AbortController(); res.on('close', () => c.abort()); return askClaude(b, c.signal).then(([s, j]) => { if (!res.destroyed) send(s, j); }); } if (mode === 'starting') return send(503, { v: 1, error: 'not_ready' }); if (mode === 'fail') return send(500, { v: 1, error: 'failed' }); if (mode === 'junk') { res.writeHead(200, { 'access-control-allow-origin': OK }); return res.end('not json'); }
    const go = () => { try { send(200, reply(b)); } catch { send(500, { v: 1, error: 'failed' }); } }; mode === 'slow' ? setTimeout(go, 4000) : setTimeout(go, 250);
  });
}).listen(PORT, '127.0.0.1', () => console.log('stand-in on ' + PORT + ' for ' + OK));
