# Code shapes (generic, from a Workers + D1 app)

## Schema

```sql
ALTER TABLE trips ADD COLUMN version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE trips ADD COLUMN plan_rev INTEGER NOT NULL DEFAULT 0;   -- optional per-feature revision
ALTER TABLE expenses ADD COLUMN client_id TEXT;
CREATE UNIQUE INDEX expenses_client ON expenses(trip_id, client_id) WHERE client_id IS NOT NULL;
```

Never edit an applied migration; add a new numbered file.

## Router: the state endpoint

```ts
if (sub === 'state' && method === 'GET') {
  const a = await access(env, session, tripId);              // 401/404 before anything else
  const vp = new URL(req.url).searchParams.get('v');
  const v = vp === null || vp === '' ? NaN : Number(vp);
  if (Number.isFinite(v) && v === a.trip.version)
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  return json(await state(env, a));                            // includes v: trip.version, now: Date.now()
}
```

`state()` reads everything in one `env.DB.batch([...selects])` and computes derived values (balances, plans)
on the server, so every client sees the same numbers.

## A mutation

```ts
if (sub === 'expenses' && !id && method === 'POST') {
  const r = await addExpense(env, a, await body(req));       // validates, dedupes, writes one batch
  if (r.duplicate) return json({ ...(await state(env, a)), created: r });   // no bump
  ctx.waitUntil(notifyOthers(env, a.trip.id, r.id));         // side effects after the response
  return json({ ...(await state(env, a)), created: r });     // bump was inside addExpense's batch
}
```

## Idempotent create

```ts
export function clientId(v: unknown): string | null {
  if (v == null || v === '') return null;
  if (typeof v !== 'string' || !/^[\x21-\x7e]{1,64}$/.test(v)) fail(400, 'bad_client_id');
  return v;
}
async function addExpense(env, a, b) {
  const cid = clientId(b.clientId);
  const find = () => cid ? env.DB.prepare('SELECT id FROM expenses WHERE trip_id = ? AND client_id = ?').bind(a.trip.id, cid).first() : null;
  const hit = await find();
  if (hit) return { id: hit.id, duplicate: true };
  const e = await buildExpense(env, a, b);                    // all validation before any write
  const id = newId('e');
  try {
    await env.DB.batch([insertExpense(id, e, cid), ...shareRows(id, e), activityRow(...), historyRow(...), bumpSql(a.trip.id)]);
  } catch (err) {
    const raced = await find();                               // a parallel repeat inserted first
    if (raced) return { id: raced.id, duplicate: true };
    throw err;
  }
  return { id, duplicate: false };
}
```

## Client: API helper

```js
async function api(method, path, body) {
  let r;
  try { r = await fetch('/api' + path, { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }); }
  catch (e) { netDown(); throw new ApiError('network', 0); }  // never reached the server
  if (r.status === 204) return null;
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new ApiError((data && data.error) || 'default', r.status);
  return data;
}
```

## Client: deferred render

```js
function rerender(force) {
  if (!force && mustDefer()) { deferred = true; return; }   // data is fresh; screen waits
  deferred = false; const y = scrollY; render(); scrollTo({ top: y });
}
function mustDefer() {
  if (sheetIsOpen() || document.querySelector('.picker-layer')) return true;
  const ae = document.activeElement;
  return !!(ae && view.contains(ae) && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName));
}
document.addEventListener('focusout', () => setTimeout(() => deferred && !mustDefer() && rerender(true), 150));
```

## Client: offline queue

- Items `{ id: clientId, kind, path, body, trip, uid, at }` in `localStorage` (survives reloads, crashes and app
  updates). Enqueue only when the request never reached the server (`code === 'network'`).
- Flush on `online`, shortly after the first successful request, and every 20 s while items wait. One flush at a
  time. For each item: POST; on success remove it and apply the returned state; on network error, 5xx, 429 or
  signed-out stop and try later; on any other refusal mark it failed with the code and keep it until the person
  retries or discards it. A refusal is never silently dropped.
- Attachments taken offline (a receipt photo) wait in IndexedDB under the item's clientId and upload after the
  create succeeds, using the returned id.

## Recommended hardening (not seen failing in production)

- Ignore a response whose `v` is lower than the copy you hold: a slow poll that started before a mutation can
  return after it and briefly show older data until the next poll.
  `if (current && d.v < current.v && d.id === current.id) return;`
- Back off the poll on repeated errors (for example 4 s, 8 s, 16 s, cap 60 s) and reset on success. The
  production loop used a fixed 4 s interval paused while hidden, which was fine at its scale.
- If several aggregates are open at once, poll only the visible one.
