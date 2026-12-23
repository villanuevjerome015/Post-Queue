import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { COLLECTIONS, emptyDoc, mergeDocs } from '../public/logic.js';
import { Conflict, read, update, write } from './store.js';

const YEAR = 365 * 24 * 3600;
const MAX_FAILS = 8;
const LOCK_MS = 15 * 60e3;
const ok = (json = { ok: true }, cookie) => ({ status: 200, json, cookie });
const fail = (status, error) => ({ status, json: { error } });
const same = (a, b) => {
  const h = (s) => createHash('sha256').update(String(s)).digest();
  return timingSafeEqual(h(a), h(b));
};
const hashPw = (pw, salt) => scryptSync(pw, salt, 32).toString('hex');
const sign = (secret, exp) => createHmac('sha256', secret).update(String(exp)).digest('hex');
const cookieFor = (value, age) =>
  `pq=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${process.env.VERCEL ? '; Secure' : ''}`;
const session = (cfg) => {
  const exp = Date.now() + YEAR * 1000;
  return cookieFor(`${exp}.${sign(cfg.secret, exp)}`, YEAR);
};
const signedIn = (cfg, header = '') => {
  const [exp, mac] = (header.match(/(?:^|;\s*)pq=([^;]+)/)?.[1] || '').split('.');
  return Boolean(mac && Number(exp) > Date.now() && same(mac, sign(cfg.secret, exp)));
};

// Strangers must not be able to use up the free storage allowance: failed tries stay in memory.
let tries = { n: 0, until: 0 };
let cached = null;
async function getConfig() {
  cached ||= (await read('config.json')).value;
  return cached;
}

function clean(doc) {
  if (!doc || typeof doc !== 'object') return null;
  const cap = Date.now() + 5 * 60e3;
  const out = emptyDoc();
  for (const c of COLLECTIONS) {
    const list = doc[c] ?? [];
    if (!Array.isArray(list)) return null;
    for (const r of list) if (!r || !/^[\w-]{1,64}$/.test(r.id) || !Number.isFinite(r.u)) return null;
    out[c] = list.map((r) => ({ ...r, u: Math.min(r.u, cap) }));
  }
  return out;
}

export async function handle({ method, action, headers, body }) {
  // JSON-only writes + SameSite=Strict cookie keep other sites from posting on your behalf.
  if (method !== 'GET' && !/^application\/json/.test(headers['content-type'] || '')) return fail(415, 'JSON only');
  body = body && typeof body === 'object' ? body : {};
  const cfg = await getConfig();

  if (action === 'status' && method === 'GET') return ok({ setup: Boolean(cfg), signedIn: Boolean(cfg && signedIn(cfg, headers.cookie)) });
  if (action === 'setup' && method === 'POST') {
    if (cfg) return fail(409, 'Already set up. Log in instead.');
    if (process.env.VERCEL && !process.env.SETUP_CODE) return fail(500, 'SETUP_CODE is missing on the server.');
    if (process.env.SETUP_CODE && !same(body.code || '', process.env.SETUP_CODE)) return fail(401, 'Wrong setup code.');
    if (typeof body.password !== 'string' || body.password.length < 10 || body.password.length > 200) return fail(400, 'Use at least 10 characters.');
    const salt = randomBytes(16).toString('hex');
    const next = { salt, hash: hashPw(body.password, salt), secret: randomBytes(32).toString('hex') };
    try { await write('config.json', next, null); } catch (e) {
      if (e instanceof Conflict) return fail(409, 'Already set up. Log in instead.');
      throw e;
    }
    cached = next;
    return ok(undefined, session(next));
  }
  if (!cfg) return fail(401, 'Not set up yet.');
  if (action === 'login' && method === 'POST') {
    if (tries.until > Date.now()) return fail(429, 'Too many tries. Wait 15 minutes.');
    const pw = body.password;
    if (typeof pw !== 'string' || pw.length > 200 || !same(hashPw(pw, cfg.salt), cfg.hash)) {
      tries = tries.n + 1 >= MAX_FAILS ? { n: 0, until: Date.now() + LOCK_MS } : { n: tries.n + 1, until: 0 };
      return fail(401, 'Wrong password.');
    }
    tries = { n: 0, until: 0 };
    return ok(undefined, session(cfg));
  }
  if (action === 'logout' && method === 'POST') return ok(undefined, cookieFor('', 0));
  if (!signedIn(cfg, headers.cookie)) return fail(401, 'Please log in.');
  if (action === 'data' && method === 'GET') return ok((await read('data.json')).value || emptyDoc());
  if (action === 'data' && method === 'PUT') {
    const doc = clean(body);
    if (!doc) return fail(400, 'Bad data');
    return ok(await update('data.json', (current) => mergeDocs(current || emptyDoc(), doc)));
  }
  return fail(404, 'Not found');
}
