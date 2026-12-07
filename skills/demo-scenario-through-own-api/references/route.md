# The demo route (generic TypeScript, Worker + D1)

## Wiring: dispatch into the same API, as the caller

```ts
// inside the admin routes, after the admin check
if (sec === 'demo' && method === 'POST') {
  return demoRoute(env, me, await body(req), (m, path, data) => {
    const u = new URL('/api' + path, req.url);
    return api(new Request(u, {
      method: m,
      headers: { 'Content-Type': 'application/json', Cookie: req.headers.get('Cookie') ?? '' },
      body: data === undefined ? undefined : JSON.stringify(data),
    }), env, u, waitUntil);
  });
}
```

## The route

```ts
type Run = { by: string; lang: 'fa' | 'en'; next: number; at: number; start: string; ids: Record<string, string> };
class DemoError extends Error { constructor(public op: string, public code: string) { super(`${op}: ${code}`); } }
const DAY = 86_400_000;

export async function demoRoute(env: Env, me: User, b: any, dispatch: Dispatch): Promise<Response> {
  const step = int(b.step ?? 0, 0, STEPS.length - 1), now = Date.now();
  let run: Run, id = '';
  if (step === 0) {
    run = { by: me.id, lang: b.lang === 'en' ? 'en' : 'fa', next: 0, at: now,
            start: isoDate(Date.parse(today()) - 3 * DAY), ids: {} };
    // what abandoned runs left behind
    await env.DB.prepare("DELETE FROM settings WHERE key LIKE 'demo:%' AND json_extract(value, '$.at') < ?").bind(now - DAY).run();
  } else {
    id = str(b.trip, 40);
    const row = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(`demo:${id}`).first<{ value: string }>();
    run = row ? JSON.parse(row.value) : null;
    if (!run || run.by !== me.id) return fail(404, 'not_found');               // not yours, or finished
    if (step !== run.next) return json({ trip: id, next: run.next, total: STEPS.length, done: false }); // replay
  }
  const c = { env, me, lang: run.lang, trip: id, start: run.start, ids: run.ids,
    call: async (method: string, path: string, body?: unknown) => {
      const res = await dispatch(method, path, body);
      const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
      if (!res.ok) throw new DemoError(`${method} ${path}`, String(data.error ?? res.status));
      return data;
    } };
  try { await STEPS[step](c); }
  catch (e) {
    if (!(e instanceof DemoError)) throw e;
    return json({ error: 'demo_failed', step, at: e.op, code: e.code, trip: c.trip || null }, 409);
  }
  const done = step + 1 >= STEPS.length;
  run.next = step + 1;
  await env.DB.batch([
    done ? env.DB.prepare('DELETE FROM settings WHERE key = ?').bind(`demo:${c.trip}`)
         : env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
             .bind(`demo:${c.trip}`, JSON.stringify(run)),
    ...(step === 0 ? [audit(env, me, 'demo_trip', c.trip, { lang: run.lang })] : []),
  ]);
  return json({ trip: c.trip, next: run.next, total: STEPS.length, done });
}
```

Note that `run.ids` is saved only after a step succeeds. A step that fails
halfway is re-run whole, which is why its creates need idempotency keys.

## Steps

```ts
const need = (c, key) => c.ids[key] ?? (() => { throw new DemoError('ids', key); })();
const day = (c, n) => isoDate(Date.parse(c.start) + n * DAY);
const T = c => `/trips/${c.trip}`;

const STEPS: ((c) => Promise<void>)[] = [
  // 0: the record itself, with its groups (creating it makes the caller a member)
  async c => { c.trip = (await c.call('POST', '/trips', { name: tx(c, '...', 'Demo trip'), start: c.start, end: day(c, 6), ... })).id; },
  // 1: find the created people by name, store their ids
  async c => {
    const st = await c.call('POST', `${T(c)}/participants`, { name: nameOf(c, 'solo') });
    for (const k of EVERYONE) c.ids[`p.${k}`] = st.participants.find(p => p.name === nameOf(c, k)).id;
  },
  // money: deterministic idempotency keys
  async c => {
    for (const k of ['flights', 'house']) c.ids[`e.${k}`] =
      (await c.call('POST', `${T(c)}/expenses`, { ...EXPENSES(c)[k], clientId: `demo-${k}` })).created.id;
  },
  // history: an edit and a delete, through the API so the history rows exist
  async c => { await c.call('DELETE', `${T(c)}/expenses/${need(c, 'e.twice')}`); },
  // only what another account would do: direct rows + version bump, same batch
  async c => {
    await c.env.DB.batch([
      c.env.DB.prepare("UPDATE transfers SET status = 'pending', decided_by = NULL WHERE id = ? AND trip_id = ?").bind(need(c, 'x.t2'), c.trip),
      c.env.DB.prepare('UPDATE trips SET version = version + 1 WHERE id = ?').bind(c.trip),
    ]);
  },
];
```

## Client driver

```js
let trip = null, step = 0, total = 1;
async function run() {
  try {
    while (step < total) {
      const r = await api('POST', '/admin/demo', { step, trip: trip || undefined, lang });
      trip = r.trip; total = r.total; step = r.next;
      bar.style.transform = `scaleX(${step / total})`;
    }
    navigate(`/t/${trip}`);
  } catch (e) { showRetry(run); if (trip) showOpen(trip); }
}
```
