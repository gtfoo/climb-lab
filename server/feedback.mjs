// Receives the page's feedback and emails it to the owner through Resend. No dependencies.
// Settings come only from the environment, never from this repo: FEEDBACK_TO, FEEDBACK_FROM, RESEND_API_KEY, PORT.
// Nothing a visitor writes, and no address, is ever logged.
import http from 'node:http'; import { pathToFileURL } from 'node:url';
const MAX = 2000, BODY = 16384, WINDOW = 10 * 60e3, PER_VISITOR = 5, DAY = 24 * 3600e3, PER_DAY = 80;
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').trim().slice(0, n);

export function createFeedback(env, { post = fetch, now = Date.now, log = console.log } = {}) {
  const ready = !!(env.FEEDBACK_TO && env.FEEDBACK_FROM && env.RESEND_API_KEY), seen = new Map(); let sent = [];
  const allowed = who => {
    const t = now(); sent = sent.filter(x => t - x < DAY); for (const [k, v] of seen) if (t - v.at(-1) > WINDOW) seen.delete(k);
    const mine = (seen.get(who) ?? []).filter(x => t - x < WINDOW); if (mine.length >= PER_VISITOR || sent.length >= PER_DAY) return false; seen.set(who, [...mine, t]); sent.push(t); return true;
  };
  const read = req => new Promise((ok, no) => { let n = 0; const b = []; req.on('data', c => { n += c.length; if (n > BODY) { no(413); req.pause(); } else b.push(c); }); req.on('end', () => ok(Buffer.concat(b).toString('utf8'))); req.on('error', () => no(400)); });
  async function handle(req) {
    if (req.url === '/api/health' && req.method === 'GET') return [200, { ok: true, ready }];
    if (req.url !== '/api/feedback') return [404]; if (req.method !== 'POST') return [405];
    if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) return [415]; // another site's plain form can't post here
    let d; try { d = JSON.parse(await read(req)); } catch (e) { return [e === 413 ? 413 : 400]; }
    if (!d || typeof d.message !== 'string') return [400]; const message = clean(d.message, MAX), where = clean(d.where, 120).replace(/\s+/g, ' '); if (!message) return [400];
    if (d.website) return [200, { ok: true }]; // a field people never see: only a bot fills it in
    if (!ready) return [503];
    const who = String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1).trim() || req.socket.remoteAddress; // Caddy adds the last entry; earlier ones can be made up
    if (!allowed(who)) return [429];
    try {
      const r = await post('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ from: env.FEEDBACK_FROM, to: [env.FEEDBACK_TO], subject: 'Climb Lab feedback: ' + message.replace(/\s+/g, ' ').slice(0, 60), text: `${message}\n\n--\nWhere: ${where || 'not given'}` }) });
      if (!r.ok) { log(`mail refused: ${r.status}`); return [502]; } log('feedback sent'); return [200, { ok: true }];
    } catch (e) { log(`mail failed: ${e.name}`); return [502]; }
  }
  return http.createServer({ requestTimeout: 15000, headersTimeout: 8000 }, async (req, res) => {
    let out; try { out = await handle(req); } catch (e) { log(`error: ${e.name}`); out = [500]; }
    const [code, body = { ok: false }] = out; res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', ...(code === 413 ? { connection: 'close' } : {}) }); res.end(JSON.stringify(body));
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const port = +(process.env.PORT ?? 3009); createFeedback(process.env).listen(port, '127.0.0.1', () => console.log(`feedback on 127.0.0.1:${port}`)); }
