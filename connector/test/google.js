/* A made-up Google: Drive's hidden folder, Calendar and sign-in, as far as the connector uses them */
import { createHash } from 'node:crypto';
import { msOf } from '../src/data.js';
const J = (o, status = 200) => new Response(o === null ? null : JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
export function google({ files = {}, events = [], email = 'owner@example.com', tz = 'America/Los_Angeles' } = {}) {
  const g = { files: new Map(), events: new Map(), rem: new Map(), email, scope: 'openid email https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/drive.appdata', log: [], fail: null, refreshes: 0, dead: false, busy: 0, clash: false };
  let n = 0; const meta = ([id, f]) => ({ id, name: f.name, md5Checksum: createHash('md5').update(f.text).digest('hex'), modifiedTime: new Date(f.at).toISOString() });
  g.put = (name, o, id = 'f' + ++n) => (g.files.set(id, { name, text: JSON.stringify(o), at: Date.now() }), id);
  for (const k in files) g.put(k, files[k]); for (const e of events) g.events.set(e.id, e);
  const cals = [{ id: 'owner@example.com', summary: 'Personal', primary: true, accessRole: 'owner', timeZone: tz }, { id: 'hol#x@group.v.calendar.google.com', summary: 'Holidays', accessRole: 'reader' }, { id: 'rem@group.calendar.google.com', summary: 'To-dos', accessRole: 'owner', description: 'x dashboard:todo-reminders' }];
  g.fetch = async req => {
    const u = new URL(req.url), p = u.pathname, m = req.method, body = m === 'GET' || m === 'DELETE' ? '' : await req.text(); g.log.push(m + ' ' + u.host + p);
    if (u.host === 'oauth2.googleapis.com' && p === '/tokeninfo') return new URLSearchParams(body).get('access_token') === 'g-token' ? J({ aud: g.aud || 'gid' }) : J({ error: 'invalid_token' }, 400);
    if (u.host === 'oauth2.googleapis.com') {
      const b = new URLSearchParams(body); g.last = b; if (b.get('client_secret') !== 'gsecret') return J({ error: 'invalid_client' }, 401); if (g.dead) return J({ error: 'invalid_grant' }, 400);
      if (b.get('code') === 'pcode' && b.get('redirect_uri') !== (g.back || 'postmessage')) return J({ error: 'redirect_uri_mismatch' }, 400);
      if (b.get('grant_type') === 'refresh_token') { g.refreshes++; return J({ access_token: 'g-token', expires_in: 3599 }); }
      return J({ access_token: 'g-token', refresh_token: 'g-refresh', expires_in: 3599, scope: g.scope, id_token: 'x.' + Buffer.from(JSON.stringify({ aud: 'gid', sub: '1234', email: g.email, email_verified: true })).toString('base64url') + '.x' });
    }
    if (u.host === 'graph.instagram.com') { /* a made-up Instagram: a new reel, an old one without every number, and a photo */
      const no = (code, s = 400) => J({ error: { code } }, s); g.ig = [...(g.ig || []), m + ' ' + p]; if (g.igFail) return no(g.igFail); if (req.headers.get('authorization') !== 'Bearer ' + 'i'.repeat(60)) return no(190);
      if (p === '/refresh_access_token') return g.young ? no(100) : J({ access_token: 'n'.repeat(60), expires_in: 5184000 });
      if (p === '/v26.0/me') return J({ user_id: '77', username: 'made.up' });
      if (p === '/v26.0/77/media') return J({ data: [['1', 'VIDEO'], ['2', 'VIDEO'], ['3', 'IMAGE']].map(([id, media_type]) => ({ id, media_type, permalink: 'https://www.instagram.com/reel/R' + id + '/', timestamp: '2026-12-30T17:00:00+0000', media_url: 'https://cdn.example/' + id + '.mp4', like_count: 5, comments_count: 2 })) });
      const M = u.searchParams.get('metric').split(','); if (g.noIns) return no(10, 403); if (p === '/v26.0/2/insights' && M.includes('reels_skip_rate')) return no(100);
      return J({ data: M.map(name => ({ name, values: [{ value: { views: 900, shares: 3, saved: 1, ig_reels_avg_watch_time: 8500, reels_skip_rate: 37.5 }[name] }] })) });
    }
    if (u.host === 'api.buffer.com') { /* a made-up Buffer: one organization, four accounts, two pages of posts */
      const { query, variables: v } = JSON.parse(body); g.asked = [...(g.asked || []), query]; if (g.buf) return J(...g.buf); if (req.headers.get('authorization') !== 'Bearer ' + 'b'.repeat(40)) return J({ errors: [{ message: 'Not authorized', extensions: { code: 'UNAUTHORIZED' } }] }, 401);
      if (/account/.test(query)) return J({ data: { account: { organizations: [{ id: 'o1' }] } } });
      if (/channels\(/.test(query)) return J({ data: { channels: [['c1', 'instagram', 'me.ig', false], ['c2', 'tiktok', 'me.tt', true], ['c3', 'twitter', 'me.x', false], ['c4', 'youtube', 'Me', false]].map(([id, service, name, isDisconnected]) => ({ id, service, name, isDisconnected })) } });
      return J({ data: { posts: { edges: [{ node: { channelService: v.after ? 'youtube' : 'instagram', sentAt: '2026-12-30T17:00:00Z', externalLink: v.after ? null : 'https://www.instagram.com/reel/abc/', metricsUpdatedAt: v.after ? null : '2026-12-31T05:00:00Z', metrics: v.after ? null : [{ type: 'views', value: 900 }, { type: 'reactions', value: 40 }] } }], pageInfo: { hasNextPage: !v.after, endCursor: 'p2' } } } });
    }
    if (u.host !== 'www.googleapis.com') return new Response('no such host in this test: ' + u.host, { status: 502 });
    if (req.headers.get('authorization') !== 'Bearer g-token') return J({ error: { status: 'UNAUTHENTICATED' } }, 401);
    if (g.fail && g.fail(m, p)) return J({ error: { status: 'BOOM' } }, 400);
    let q;
    if (p === '/drive/v3/files') return u.searchParams.get('spaces') === 'appDataFolder' ? J({ files: [...g.files].map(meta) }) : J({ files: [] });
    if ((q = /^\/drive\/v3\/files\/(\w+)$/.exec(p))) return g.files.has(q[1]) ? new Response(g.files.get(q[1]).text) : J({ error: {} }, 404);
    if (p.startsWith('/upload/drive/v3/files')) {
      if (++g.busy > 1) g.clash = true; await new Promise(f => setTimeout(f, 20)); g.busy--;
      const id = p.split('/')[5]; if (id) { if (!g.files.has(id)) return J({ error: {} }, 404); Object.assign(g.files.get(id), { text: body, at: Date.now() }); return J({ id }); }
      const b = /boundary=(.+)/.exec(req.headers.get('content-type'))[1], parts = body.split('--' + b).slice(1, 3).map(x => x.slice(x.indexOf('\r\n\r\n') + 4, -2)), h = JSON.parse(parts[0]); if (h.parents[0] !== 'appDataFolder') return J({ error: {} }, 400); return J({ id: g.put(h.name, JSON.parse(parts[1])) });
    }
    if (p === '/calendar/v3/calendars/primary') return J({ id: g.email });
    if (p === '/calendar/v3/users/me/calendarList') return J({ items: cals });
    if ((q = /^\/calendar\/v3\/calendars\/([^/]+)\/events(?:\/(.+))?$/.exec(p))) {
      const cal = decodeURIComponent(q[1]), S = cal.startsWith('rem@') ? g.rem : g.events, id = q[2] && decodeURIComponent(q[2]), o = body && JSON.parse(body), clean = e => { for (const k of ['start', 'end']) if (e[k]) e[k] = Object.fromEntries(Object.entries(e[k]).filter(x => x[1] !== null)); /* Google always answers with the offset */ if (S === g.events) for (const k of ['start', 'end']) { const d = e[k]?.dateTime; if (d && !/(Z|[+-]\d\d:\d\d)$/.test(d)) e[k].dateTime = new Date(msOf(d.slice(0, 10), d.slice(11, 16), e[k].timeZone)).toISOString(); } return e; };
      if (!id && m === 'POST') { const e = clean({ status: 'confirmed', ...o, cal, id: o.id || 'ev' + ++n }); if (Object.values(o.start).includes(null)) return J({ error: {} }, 400); S.set(e.id, e); return J(e); }
      if (!id) { const a = Date.parse(u.searchParams.get('timeMin')), z = Date.parse(u.searchParams.get('timeMax')), s = e => Date.parse(e.start.dateTime || e.start.date + 'T00:00:00Z'); return J({ items: [...S.values()].filter(e => e.cal === cal && e.status !== 'cancelled' && !e.recurrence && s(e) < z && s(e) >= a - 864e5) }); }
      const e = S.get(id); if (!e) return J({ error: {} }, 404); if (m === 'GET') return J(e);
      if (m === 'DELETE') { if (e.status === 'cancelled') return J({ error: {} }, 410); e.status = 'cancelled'; return new Response(null, { status: 204 }); }
      if (m === 'PUT') { S.set(id, clean({ ...o, id, cal })); return J(S.get(id)); }
      for (const k of ['start', 'end']) if (o[k] && e[k]) o[k] = { ...e[k], ...o[k] }; Object.assign(e, o); return J(clean(e));
    }
    return J({ error: {} }, 404);
  };
  return g;
}
