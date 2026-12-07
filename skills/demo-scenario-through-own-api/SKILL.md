---
name: demo-scenario-through-own-api
description: "Builds a demo or sample dataset (one realistic record with every feature in it) step by step through the app's own API with the caller's session instead of raw SQL, so it runs the same validation, maths, version bumps and side effects as real users; resumable, retry-safe, admin-only, audited, no paid outside calls, checked by an API test. Use when adding a demo button, seed or sample data, onboarding data, or when a new feature must appear in the demo. Triggers: demo data, sample data, seed, fixtures, showcase, try it, demo scenario, populate."
---

# A demo scenario built through the app's own API

Learned on a production Cloudflare Workers + D1 app (for example, a
trip-expenses app whose "make a demo trip" button creates one trip with ten
people, sixteen expenses in every split mode, payments, a fund, food orders, a
seven-day plan and a house). The demo is a **user of the API**, not a second
writer to the database.

## The non-obvious parts first

- **Raw inserts rot.** A seed written as SQL skips validation, rounding,
  derived columns, history rows and version bumps; the first schema change
  breaks it silently and the demo shows states real users can never reach.
  Calling the real endpoints means the demo breaks loudly in the test the day a
  feature changes, and its numbers are computed by the same code as production.
- **Dispatch in-process, as the caller.** The demo route builds a `Request` for
  `/api/...` with the caller's `Cookie` header and passes it to the same `api()`
  function the Worker uses. No network hop, same auth, same CSRF rule (send
  `Content-Type: application/json`), same handlers.
- **One request per step, a few calls per step.** A Worker invocation has caps
  (CPU time, number of D1 queries or subrequests). The browser drives the steps:
  `POST /api/admin/demo {step, trip, lang}` makes at most about three API calls
  and answers `{trip, next, total, done}`. The UI shows a progress bar and a
  retry button that continues from `next`.
- **The run's state is a row.** A settings row `demo:<id>` holds
  `{by, lang, next, at, start, ids}`: who started it, the next step, the base
  date, and every id created so far (`p.<key>`, `e.<key>`, ...). It is deleted
  after the last step. Step 0 also deletes runs abandoned for over a day.
- **Retry-safe by construction.**
  - A step whose number is not `run.next` runs nothing and answers with `next`
    (double tap, lost response, retry).
  - A run belongs to its maker: another account continuing it gets `404`.
  - Creates carry a deterministic `clientId` (`demo-<key>`); the API's
    idempotency returns the first record when a failed step is re-run.
  - Updates (`PATCH`, `PUT`) are naturally repeatable.
- **Only what the API cannot do goes in as rows**, with the version bumped in
  the same batch: actions only *other* accounts could take (their votes, a
  payment waiting for someone else to confirm), timestamps in the past, and bulk
  content a real user would produce with paid AI or search. Keep this list short
  and explicit in a comment.
- **Dates are relative.** The demo starts three days ago and runs seven days,
  so "today" and "tomorrow" always have content. Never hardcode a date.

## Core rules

1. Admin-only: signed out `401`; plain account `403 admins_only`; site admins
   and the owner may run it. The result is an ordinary record the maker owns.
2. Step 0 writes one audit row (`demo_trip`, target = the new id) in the same
   batch that saves the run row.
3. No paid or rate-limited outside call: no AI, no web search, no chat-bot
   messages. Content that would come from them is fixed, bilingual data in the
   scenario. A freshly made record has no linked chat groups, so notification
   side effects find nobody. Tests run with the outside services mocked. A
   free, keyless lookup (the reference demo fetches the weather for its days
   through the normal endpoint) may stay real in production; if you keep one,
   make sure the step still succeeds when that service is down.
4. All visible text exists in every UI language (`tx(c, fa, en)`); the run's
   language is fixed at step 0.
5. Deterministic data: the same scenario, the same totals, in every language.
   Only ids and "now" differ.
6. **Every new feature is added to the scenario and to the demo section of the
   API test.** Write this rule in the project's agent notes; it is how the demo
   stays a tour of everything.
7. Never copy real people's data into the scenario; invent names, and use
   documented test values for bank numbers or cards (ones that pass checksums).

## Procedure

1. Write the route (`references/route.md`): parse `step`, load or create the
   run, refuse foreign runs, skip out-of-turn steps, run `STEPS[step](ctx)`,
   save `next` (or delete the row when done), audit at step 0.
2. Give each step a context with `call(method, path, body)` that throws a typed
   error with the failing call and the API's error code; the route turns it into
   `409 {error: 'demo_failed', step, at, code, trip}` so a failure names the
   endpoint that refused.
3. Write the scenario as data plus small steps: people and groups first, then
   settings, then money, then edits and deletes (so history shows), then the
   secondary features. Store every created id in `ctx.ids` under a readable key,
   and read them back with `need(c, key)`, which throws when a key is missing.
4. Wire the client: loop `while (step < total)`, update a progress bar from
   `next / total`, on error show retry (continues) and open (if the record
   exists), on done navigate to the record.
5. Extend the API test (`references/test.md`): refusals, out-of-turn, double
   send writes nothing, every step runs, the run row is gone, one audit row, then
   **exact** assertions on the result (counts, totals, modes, statuses) and the
   app's invariants (balances sum to zero), in a second language too.
6. When a feature ships: add a step (or extend one) that uses it through its
   endpoint, add the assertion, bump nothing else.

## Pitfalls

- **One giant request.** It hits the per-invocation query cap on a real
  dataset and fails halfway with nothing to resume. Steps.
- **Creates without an idempotency key.** A retry after a timeout duplicates
  them. Use `clientId` or check `ctx.ids` first.
- **Steps that depend on order of returned lists** without a stable key. Find
  created rows by name or by the id the API returned, then store the id.
- **Writing rows "because it is faster"** for things the API can do. Each one is
  a place where the demo and the product can disagree.
- **Forgetting the version bump** on the few direct writes: open clients do not
  refresh.
- **A demo that only the owner can see.** Run it as the caller, so the maker is
  a member (and in the scenario, one of the people).
- **Asserting "it did not crash".** Assert the numbers. A changed rounding rule
  should fail the demo test, not pass it.

## Before calling it done

- [ ] Signed out `401`, plain account `403`, another admin continuing a run `404`
- [ ] Out-of-turn step answers `next` and runs nothing; a step sent twice writes nothing (state version unchanged)
- [ ] Every step returns `200` with `next = step + 1`; the last says `done`
- [ ] Run row deleted at the end; exactly one audit row
- [ ] Exact checks: counts, totals, every mode or status the product has, invariants
- [ ] The same scenario in each UI language gives the same numbers
- [ ] The new feature you just shipped appears in the scenario and in the test
- [ ] Non-members cannot open the demo record; its maker can delete it like any record
