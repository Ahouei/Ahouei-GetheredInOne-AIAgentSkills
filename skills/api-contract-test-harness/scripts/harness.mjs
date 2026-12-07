#!/usr/bin/env node
/*
 * Minimal API contract test harness (Node 18+, fetch, no dependencies).
 *
 *   node harness.mjs                       # self-test: starts a stub server in this process and tests it
 *
 * For a real app: copy this file, delete the stub and selfTest(), write your own sections with the same helpers,
 * and run it with BASE=http://127.0.0.1:8787 against a local dev server on a fresh local database.
 *   FULL=1 ...                             # print every check, not only failures
 *   ONLY=role,items ...                    # run only sections whose name contains one of the words (setup always runs)
 *
 * The contract it enforces:
 *   mut()       every mutation: 200, aggregate version went up, returned state passes invariants, state?v=new -> 204
 *   refuse()    every refusal: exact status AND exact error code
 *   unchanged() after refusals: state?v=last -> 204 (nothing was written)
 * Exit code 1 when any check fails; a per-section table and a total are printed at the end.
 */
import http from 'node:http';

/* ---------------- results ---------------- */
let results = [];
let SECTION = 'setup';
const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
const J = v => { try { return JSON.stringify(canon(v)); } catch { return String(v); } };
export function check(cond, name, detail) {
  results.push({ section: SECTION, name, ok: !!cond, detail: cond ? '' : J(detail ?? null).slice(0, 500) });
  return !!cond;
}
export const eq = (actual, expected, name) => check(J(actual) === J(expected), name, { expected, actual });
const ONLY = (process.env.ONLY || '').split(',').map(s => s.trim()).filter(Boolean);
export async function section(name, fn) {
  if (ONLY.length && !name.startsWith('setup') && !ONLY.some(w => name.includes(w))) return; // setup always runs: it makes the accounts
  SECTION = name;
  const t0 = Date.now();
  try { await fn(); } catch (e) { check(false, 'section crashed', String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); }
  results.push({ section: name, timing: Date.now() - t0 });
}

/* ---------------- HTTP client with its own cookie jar and client IP ---------------- */
const RUN = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); // unique per run: fresh accounts on reused state
const octet = () => 1 + Math.floor(Math.random() * 250);
const IP = `10.${octet()}.${octet()}.${octet()}`; // per-run client IP so per-IP rate limits do not trip between runs
let BASE = process.env.BASE || '';
export function client(label) {
  let cookie = '';
  return {
    label,
    async call(method, p, body, headers = {}) {
      const h = { Origin: BASE, 'CF-Connecting-IP': IP, ...headers };
      if (cookie) h.Cookie = cookie;
      let payload;
      if (body !== undefined) { payload = typeof body === 'string' ? body : JSON.stringify(body); h['Content-Type'] ??= 'application/json'; }
      const r = await fetch(BASE + '/api' + p, { method, headers: h, body: payload, redirect: 'manual', signal: AbortSignal.timeout(15000) });
      const sc = r.headers.get('set-cookie');
      if (sc) { const m = sc.match(/sid=([^;]*)/); if (m) cookie = m[1] ? `sid=${m[1]}` : ''; }
      let data = null;
      if (r.status !== 204 && r.status !== 304) data = (r.headers.get('content-type') || '').includes('json') ? await r.json().catch(() => null) : await r.text();
      return { status: r.status, data };
    },
  };
}
const errCode = r => (r && r.data && r.data.error) || null;

/* ---------------- the three contract helpers ---------------- */
const V = {}; // last known version per aggregate
const aggOf = p => (p.match(/^\/agg\/([^/?]+)/) || [])[1];
let invariants = () => []; // set per app: (state) => list of problems
export const setInvariants = fn => { invariants = fn; };
export async function track(cl, id) { const r = await cl.call('GET', `/agg/${id}/state`); if (r.status === 200) V[id] = r.data.v; return r.data; }

/** A state-changing call that must succeed. opts.dup: an idempotent repeat that must NOT bump. */
export async function mut(cl, method, p, body, label, opts = {}) {
  const id = aggOf(p);
  label = label || `${cl.label} ${method} ${p}`;
  const r = await cl.call(method, p, body);
  if (!check(r.status === 200, `${label} -> 200`, { status: r.status, body: r.data })) return r;
  if (id && r.data && typeof r.data.v === 'number') {
    const prev = V[id];
    if (prev !== undefined) {
      if (opts.dup) check(r.data.v === prev, `${label}: repeat leaves the version`, { before: prev, after: r.data.v });
      else check(r.data.v > prev, `${label}: version bumped`, { before: prev, after: r.data.v });
    }
    V[id] = r.data.v;
    const pr = invariants(r.data);
    check(!pr.length, `${label}: invariants`, pr.slice(0, 5));
    const again = await cl.call('GET', `/agg/${id}/state?v=${r.data.v}`);
    check(again.status === 204, `${label}: state?v=${r.data.v} -> 204 (response was the fresh state)`, again.status);
  } else check(false, `${label}: response carries the fresh state with v`, r.data);
  return r;
}
/** Expect a refusal with an exact status and error code. */
export async function refuse(cl, method, p, body, status, code, label, headers) {
  const r = await cl.call(method, p, body, headers);
  eq([r.status, errCode(r)], [status, code], label || `${cl.label} ${method} ${p} -> ${status} ${code}`);
  return r;
}
/** Nothing was written since the last tracked mutation. */
export async function unchanged(cl, id, label) {
  const r = await cl.call('GET', `/agg/${id}/state?v=${V[id]}`);
  check(r.status === 204, `${label}: nothing written (version unchanged)`, r.status === 200 ? { before: V[id], now: r.data.v } : r.status);
}

/* ---------------- report ---------------- */
export function report() {
  const rows = results.filter(r => r.name);
  const timing = Object.fromEntries(results.filter(r => r.timing !== undefined).map(r => [r.section, r.timing]));
  const pad = (s, n) => (String(s) + ' '.repeat(n)).slice(0, n);
  if (process.env.FULL) for (const r of rows) console.log(pad(r.ok ? 'pass' : 'FAIL', 6) + pad(r.section, 30) + r.name);
  console.log('\n' + pad('SECTION', 44) + pad('PASS', 6) + pad('FAIL', 6) + 'TIME');
  for (const s of [...new Set(rows.map(r => r.section))]) {
    const rs = rows.filter(r => r.section === s), f = rs.filter(r => !r.ok).length;
    console.log(pad(s, 44) + pad(rs.length - f, 6) + pad(f || '', 6) + (timing[s] !== undefined ? `${(timing[s] / 1000).toFixed(2)}s` : ''));
  }
  const fails = rows.filter(r => !r.ok);
  for (const f of fails) console.log(`x [${f.section}] ${f.name}\n    ${f.detail}`);
  console.log(fails.length ? `\nFAILED: ${fails.length} of ${rows.length} checks (run ${RUN})` : `\nPASS: all ${rows.length} checks (run ${RUN})`);
  return fails.length === 0;
}

/* ================= stub server (self-test only) ================= */
/* One aggregate with items; roles owner/admin/member/guest; outsiders get 404. Two deliberately broken
 * endpoints prove the harness catches a missing bump and a refusal that writes. */
function stubServer() {
  const users = new Map(); // sid -> { name }
  const agg = { id: 'a1', version: 0, items: [], total: 0, roles: { owner: 'owner', admin: 'admin', member: 'member', guest: 'guest' } };
  const state = u => ({ v: agg.version, id: agg.id, me: { role: agg.roles[u.name] }, items: agg.items, total: agg.total });
  const send = (res, status, data) => { if (status === 204) { res.writeHead(204, { 'Cache-Control': 'no-store' }); return res.end(); } res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
  return http.createServer(async (req, res) => {
    let raw = ''; for await (const c of req) raw += c;
    const fail = (s, code) => send(res, s, { error: code });
    const url = new URL(req.url, 'http://x'), p = url.pathname.replace(/^\/api/, '');
    let b = {}; if (raw) { if (!(req.headers['content-type'] || '').includes('json')) return fail(415, 'bad_content_type'); try { b = JSON.parse(raw); } catch { return fail(400, 'bad_json'); } }
    if (p === '/health') return send(res, 200, { ok: true });
    if (p === '/login' && req.method === 'POST') {
      const sid = Math.random().toString(36).slice(2); users.set(sid, { name: String(b.name) });
      res.setHeader('Set-Cookie', `sid=${sid}; HttpOnly; Path=/`); return send(res, 200, { ok: true });
    }
    const u = users.get(((req.headers.cookie || '').match(/sid=([^;]*)/) || [])[1]);
    if (!u) return fail(401, 'signed_out');
    const m = p.match(/^\/agg\/([^/]+)(?:\/([^/]+))?(?:\/([^/]+))?$/);
    if (!m || m[1] !== agg.id || !agg.roles[u.name]) return fail(404, 'not_found'); // outsiders cannot learn it exists
    const role = agg.roles[u.name], sub = m[2] || '', iid = m[3];
    const bump = () => { agg.version++; };
    if (sub === 'state' && req.method === 'GET') {
      const v = url.searchParams.get('v');
      if (v !== null && v !== '' && Number(v) === agg.version) return send(res, 204);
      return send(res, 200, state(u));
    }
    if (sub === 'items' && !iid && req.method === 'POST') {
      if (role === 'guest') return fail(403, 'members_only');
      if (!Number.isSafeInteger(b.amount) || b.amount <= 0) return fail(400, 'bad_amount'); // validate fully before writing
      if (b.clientId != null && (typeof b.clientId !== 'string' || !/^[\x21-\x7e]{1,64}$/.test(b.clientId))) return fail(400, 'bad_client_id');
      const dup = b.clientId && agg.items.find(x => x.clientId === b.clientId);
      if (dup) return send(res, 200, { ...state(u), created: { id: dup.id, duplicate: true } }); // no bump
      const it = { id: 'i' + (agg.items.length + 1), amount: b.amount, clientId: b.clientId ?? null };
      agg.items.push(it); agg.total += b.amount; bump();
      return send(res, 200, { ...state(u), created: { id: it.id, duplicate: false } });
    }
    if (sub === 'items' && iid && req.method === 'DELETE') {
      if (role !== 'owner' && role !== 'admin') return fail(403, 'admins_only');
      const i = agg.items.findIndex(x => x.id === iid);
      if (i < 0) return fail(404, 'item_not_found');
      agg.total -= agg.items[i].amount; agg.items.splice(i, 1); bump();
      return send(res, 200, state(u));
    }
    if (sub === 'buggy-nobump' && req.method === 'POST') { agg.items.push({ id: 'zz', amount: 1, clientId: null }); agg.total += 1; return send(res, 200, state(u)); }
    if (sub === 'buggy-refuse' && req.method === 'POST') { bump(); return fail(400, 'bad_amount'); }
    if (sub === 'buggy-drift' && req.method === 'POST') { agg.items.push({ id: 'zd', amount: 5, clientId: null }); bump(); return send(res, 200, state(u)); }
    return fail(404, 'no_route');
  });
}

/* ================= sections (the self-test; copy this shape for a real app) ================= */
async function selfTest() {
  setInvariants(st => {
    const out = [];
    const sum = st.items.reduce((s, x) => s + x.amount, 0);
    if (sum !== st.total) out.push(`items sum ${sum} != total ${st.total}`);
    if (new Set(st.items.map(x => x.id)).size !== st.items.length) out.push('duplicate item ids');
    return out;
  });
  const OWNER = client('owner'), ADMIN = client('admin'), MEMBER = client('member'), GUEST = client('guest'), OUT = client('outsider'), ANON = client('signedOut');
  const A = '/agg/a1';

  await section('setup: accounts', async () => {
    eq((await OWNER.call('GET', '/health')).status, 200, 'server answers /health');
    for (const [cl, name] of [[OWNER, 'owner'], [ADMIN, 'admin'], [MEMBER, 'member'], [GUEST, 'guest'], [OUT, 'outsider']]) eq((await cl.call('POST', '/login', { name })).status, 200, `${name} signs in`);
    await track(OWNER, 'a1');
  });

  await section('items: create, dedupe, delete', async () => {
    let r = await mut(MEMBER, 'POST', `${A}/items`, { amount: 300 }, 'member adds 300');
    eq(r.data.created.duplicate, false, 'created.duplicate false');
    r = await mut(MEMBER, 'POST', `${A}/items`, { amount: 50, clientId: `c-${RUN}` }, 'add with a clientId');
    const first = r.data.created.id;
    r = await mut(MEMBER, 'POST', `${A}/items`, { amount: 50, clientId: `c-${RUN}` }, 'same clientId again', { dup: true });
    eq([r.data.created.duplicate, r.data.created.id, r.data.items.length], [true, first, 2], 'one row for one clientId');
    r = await mut(ADMIN, 'DELETE', `${A}/items/${first}`, undefined, 'admin deletes it');
    eq(r.data.total, 300, 'total follows');
  });

  await section('refusals write nothing', async () => {
    await refuse(MEMBER, 'POST', `${A}/items`, { amount: 0 }, 400, 'bad_amount', 'amount 0');
    await refuse(MEMBER, 'POST', `${A}/items`, { amount: 1.5 }, 400, 'bad_amount', 'amount 1.5');
    await refuse(MEMBER, 'POST', `${A}/items`, { amount: 5, clientId: 'x'.repeat(65) }, 400, 'bad_client_id', 'clientId over 64');
    await refuse(MEMBER, 'POST', `${A}/items`, 'amount=5', 415, 'bad_content_type', 'non-JSON body', { 'Content-Type': 'text/plain' });
    await unchanged(OWNER, 'a1', 'after refused input');
  });

  await section('role matrix', async () => {
    const matrix = [
      // [client, method, path, body, status, code]
      [GUEST, 'POST', `${A}/items`, { amount: 1 }, 403, 'members_only'],
      [MEMBER, 'DELETE', `${A}/items/i1`, undefined, 403, 'admins_only'],
      [GUEST, 'DELETE', `${A}/items/i1`, undefined, 403, 'admins_only'],
      [OUT, 'GET', `${A}/state`, undefined, 404, 'not_found'],
      [OUT, 'GET', `${A}/state?v=0`, undefined, 404, 'not_found'], // never a 204 for outsiders
      [OUT, 'POST', `${A}/items`, { amount: 1 }, 404, 'not_found'],
      [ANON, 'GET', `${A}/state`, undefined, 401, 'signed_out'],
    ];
    for (const [cl, m, p, b, s, c] of matrix) await refuse(cl, m, p, b, s, c, `${cl.label} ${m} ${p.replace(A, '/agg/:id')} -> ${s} ${c}`);
    await unchanged(OWNER, 'a1', 'every refused role');
    eq((await GUEST.call('GET', `${A}/state`)).status, 200, 'a guest can read');
  });

  await section('parallel repeats of one clientId', async () => {
    const body = { amount: 7, clientId: `par-${RUN}` };
    const rs = await Promise.all([0, 1, 2, 3, 4].map(() => MEMBER.call('POST', `${A}/items`, body)));
    eq(rs.map(r => r.status), [200, 200, 200, 200, 200], 'all answer 200');
    eq(new Set(rs.map(r => r.data.created.id)).size, 1, 'one id');
    eq(rs.filter(r => r.data.created.duplicate === false).length, 1, 'one creation');
    await track(OWNER, 'a1');
  });

  // Meta: the helpers must FAIL against broken endpoints. Run them into a scratch list and assert they failed.
  await section('meta: the harness catches broken endpoints', async () => {
    const saved = results; results = [];
    await mut(OWNER, 'POST', `${A}/buggy-nobump`, {}, 'write without bump');
    const noBump = results.some(r => !r.ok && /version bumped/.test(r.name));
    results = [];
    await refuse(OWNER, 'POST', `${A}/buggy-refuse`, {}, 400, 'bad_amount', 'refusal that writes');
    await unchanged(OWNER, 'a1', 'refusal that writes');
    const wrote = results.some(r => !r.ok && /nothing written/.test(r.name));
    results = [];
    await track(OWNER, 'a1');
    await mut(OWNER, 'POST', `${A}/buggy-drift`, {}, 'write that breaks an invariant');
    const drift = results.some(r => !r.ok && /invariants/.test(r.name));
    results = saved;
    check(noBump, 'mut() flags a write that forgets to bump the version');
    check(wrote, 'unchanged() flags a refusal that wrote');
    check(drift, 'mut() flags a broken invariant');
  });
}

/* ---------------- main ---------------- */
let server;
if (!BASE) {
  server = stubServer();
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  BASE = `http://127.0.0.1:${server.address().port}`;
}
await selfTest();
const ok = report();
if (server) server.close();
process.exit(ok ? 0 : 1);
