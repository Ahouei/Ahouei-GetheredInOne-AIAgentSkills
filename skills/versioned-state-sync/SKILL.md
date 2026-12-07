---
name: versioned-state-sync
description: "Keeps many clients in sync with a server aggregate using one integer version per aggregate, cheap polling (GET state?v=N answers 204 when unchanged), mutating endpoints that return the fresh state, per-feature revision counters, and idempotent client request ids for offline queues and retries. Use when building or reviewing live-updating multi-user screens without websockets, polling loops, offline queues, or endpoints that change shared data - triggers: poll, live update, version, 204 No Content, ETag, stale state, refetch, idempotency key, clientId, double submit, offline queue, D1 batch."
---

# Versioned state sync

Learned on a production Cloudflare Workers + D1 app (for example, a shared trip-expenses app used by several
phones at once). No websockets, no Durable Objects: one integer per aggregate, a 4-second poll, and a rule
that every write bumps it. It stayed correct and cheap for years of features.

## The model

- One **aggregate** = the unit people share (a trip, a board, a document). It has a row with `version INTEGER
  NOT NULL DEFAULT 0`.
- **Every state change bumps it**: `UPDATE agg SET version = version + 1 WHERE id = ?`. "State change" means
  anything any member could see in the state payload, including derived numbers (balances), activity feed
  entries, and data owned by another table that the payload embeds (a user's display name or avatar).
- `GET /agg/:id/state?v=N`: after the access check, if `N === version` answer **204 No Content** with
  `Cache-Control: no-store`; otherwise answer the **full state** including `v`.
- **Every mutating endpoint returns the fresh full state** (plus small extras such as `created: { id }`), so the
  client replaces its copy at once and never makes a second request.
- **Creates take a client request id** (`clientId`) so a retry, a replayed offline queue or a double tap
  returns the first result instead of inserting twice.
- A forgotten bump is a bug, not a style issue: other members will not see the change until something else
  bumps. The API test asserts the bump after every mutation (see "Enforcement").

## Server procedure

1. Authorize first (`access(session, id)` loads the aggregate row, which already holds `version`). The 204
   shortcut comes after the check, so an outsider still gets 404/403, never a 204 that confirms existence.
2. Validate the request completely before writing; refusals throw a status + stable error code and write nothing.
3. Write everything for the change in **one `env.DB.batch([...])`** (D1 runs a batch as one transaction) and
   put the bump in that same batch:
   ```ts
   const bumpSql = (id: string) => env.DB.prepare('UPDATE agg SET version = version + 1 WHERE id = ?').bind(id);
   await env.DB.batch([...writes, activityRow, historyRow, bumpSql(agg.id)]);
   return json({ ...(await buildState(env, access)), created: { id } });
   ```
4. Return the fresh state built after the batch. Do not hand-patch the old state in memory.
5. A true no-op (reopen something already open, an idempotent repeat) returns the state **without** bumping.

The production app also used a `done()` helper that ran the bump as a separate statement right after the
batch (`await bump(); return json(await fresh())`). It works, but a crash between the two leaves the write
invisible to pollers until the next bump. Prefer the bump inside the batch for new code.

## Per-feature revisions (big sub-resources)

When one feature's payload is large or changes often (a planner, a house/rooms board), give it its own counter:
- Its writes bump both: `SET version = version + 1, plan_rev = plan_rev + 1`.
- The main state carries only `planRev` (and a tiny summary). The feature has `GET /plan?rev=N` with the same 204
  rule. The client refetches the sub-resource only when `planRev` in the main state differs from the one it holds
  (or when inputs it depends on change, e.g. the list of people).
- The main `version` still moves, so the cheap main poll is the only timer the client needs.

## Client procedure

```js
let polling = false;
async function poll() {
  if (polling || document.hidden || !current) return;        // one in flight; paused when hidden
  polling = true;
  try { const d = await api('GET', `/agg/${current.id}/state?v=${current.v}`); if (d) applyState(d); }  // null on 204
  catch (e) { if (e.code === 'not_found') leave(); }
  finally { polling = false; }
}
setInterval(poll, 4000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
window.addEventListener('online', () => setTimeout(poll, 400));
```

- `applyState(d)` replaces the whole copy (`current = d`), caches it for offline opening (debounced write to
  IndexedDB), and computes "what others did" from activity ids greater than the last seen one, for toasts.
- **Never re-render under the user.** If a sheet/dialog is open or an input inside the view has focus, keep
  the new data but mark the render deferred; render on `focusout` / sheet close. Data stays fresh either way.
- The state carries the server's `now` so the client can correct clock skew for "x minutes ago".
- More detail and the offline queue: `references/code-shapes.md`.

## Idempotent writes

- Accept an optional `clientId` (1-64 visible ASCII chars; refuse others with `bad_client_id`). Store it.
- Unique partial index scoped to the aggregate:
  `CREATE UNIQUE INDEX expenses_client ON expenses(trip_id, client_id) WHERE client_id IS NOT NULL;`
- Look it up before inserting; if found return `{ id, duplicate: true }` with the fresh state and no bump.
  If the insert batch fails, look it up again: a parallel repeat may have won the race; return that one.
- The client makes the id once per intended action (`crypto.randomUUID()`) and keeps it across retries; a new
  id only when the user changes the content (a new amount, a new category).
- Step-wise server jobs use the step number the same way: a step sent twice runs nothing and answers with the
  next step.

## Concurrency

- `version = version + 1` is atomic in SQLite; two concurrent writers both bump, none is lost. Pollers may see
  an intermediate version; the next poll catches up.
- Creates never conflict (each is its own row, deduped by `clientId`). Edits are last-writer-wins; that was
  acceptable because edits are owner/admin-scoped and the edit history keeps every diff. If edits really
  collide in your domain, add an `expectedVersion` (or per-row `updated_at`) check that answers 409.
- A mutation response and a poll response can cross; see `references/code-shapes.md` for a guard.

## Why 204 + ?v=N rather than ETag/304

The same app used ETag/If-None-Match/304 for immutable images (avatars, receipts) and `?v=N` + 204 for state.
For JSON state the explicit version is simpler: the client already has `v` inside the payload; with
browser-managed ETags `fetch()` hides a 304 behind the cached 200, so the app re-parses the whole body and
cannot tell that nothing changed (sending If-None-Match by hand works, but is more moving parts than a number
already in the payload); and `no-store` keeps browsers, proxies and the service worker out of it. 204 has no
body to parse. (This rationale is inferred; the code does not state it.)

## Pitfalls handled in the production code

- **Account-level data embedded in many aggregates.** A new account picture shows in every trip the user is
  in, but only one row changed. Fix: bump all of those trips in the same batch as the update:
  `UPDATE trips SET version = version + 1 WHERE id IN (SELECT trip_id FROM trip_members WHERE user_id = ?)`.
- **Parallel replays of one queued item** (several tabs flushing the same offline queue) raced past the
  "look up first" check. Fix: the unique partial index plus catch-and-re-find; the test fires 5 identical
  requests at once and expects one row, one `duplicate: false`, five 200s.
- **An idempotent repeat must not bump**, or every client refetches the full state for nothing. A duplicate
  returns the state without a bump; the test asserts `r2.v === r1.v`.
- **The screen rebuilt while someone typed**, closing pickers and losing caret position. Fix: defer renders
  while a sheet, picker or focused field is in the view.
- **Heavy feature data in the main state** would make every 4 s poll expensive after any change. The planner
  and the house board got per-feature revisions with their own 204 endpoint instead.

## Enforcement (tests)

The API test wraps every state-changing call in `mut()`, which asserts: 200; `v` greater than the last known
`v`; invariants on the returned state; and `GET state?v=<new v>` answers 204. After any refusal, `unchanged()`
asserts `GET state?v=<last v>` still answers 204. See the `api-contract-test-harness` skill.

## Before calling it done

- [ ] Every new write path bumps `version` (and its feature rev) in the same batch as the write.
- [ ] Data embedded from other tables (names, avatars, settings) bumps every aggregate that shows it.
- [ ] Mutations return the fresh state; the client applies it without a second fetch.
- [ ] `state?v=current` answers 204 with `no-store`, after the access check.
- [ ] Creates accept `clientId`; unique partial index exists; duplicates return without bumping.
- [ ] Poll pauses when hidden, resumes on visible/online, never runs twice at once, never re-renders under input.
- [ ] Tests: `mut()` on every mutation, `unchanged()` after every refusal, a parallel-replay test.
