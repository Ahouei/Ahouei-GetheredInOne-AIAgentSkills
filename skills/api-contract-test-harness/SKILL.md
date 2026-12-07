---
name: api-contract-test-harness
description: "Sets up an end-to-end API contract test that runs every backend feature over plain HTTP against a fresh local dev server and database, asserting each mutation succeeds, bumps the version and returns fresh state, each refusal returns the exact error code and writes nothing, plus a role matrix, invariants and a pass/fail table. Use when adding API tests, a feature to a tested API, a permission rule, or when asked to prove an API change works - triggers: api test, integration test, e2e, contract test, wrangler dev, local D1, mock mode, role matrix, refusal, error code, regression."
---

# API contract test harness

Learned on a production Cloudflare Workers + D1 app (for example, a group trip-expenses app) whose single
Node test script grew to cover every backend feature without a test framework.
`scripts/harness.mjs` is a dependency-free template with the helpers and a self-test against a stub server
started in the same process (`node scripts/harness.mjs`). Copy it, delete the stub, write your sections.

## What makes this harness worth having

- It tests the **contract**, not the code: plain HTTP in, JSON out, exactly as clients and bots see it.
- Every mutation goes through `mut()` and every refusal through `refuse()` + `unchanged()`, so a forgotten
  version bump, a refusal that half-wrote, or a broken invariant fails the run even in a test about something
  else.
- It recomputes derived values (balances, totals, plans) **independently** from the rows the server returns,
  with its own copy of the rules, and compares. Two implementations that agree are worth more than one.
- One script, no framework, no browser: fast enough to run before every "done".

## The helpers (keep these names and meanings)

| helper | asserts |
| --- | --- |
| `check(cond, name, detail)` / `eq(actual, expected, name)` | one result row; `eq` compares canonical JSON (sorted keys) |
| `section(name, fn)` | groups checks, times them, turns a crash into one failed check and continues |
| `client(label)` | its own cookie jar, the per-run client IP header, Origin header |
| `mut(cl, method, path, body, label, { dup })` | 200; `v` went up (or stayed, with `dup`); invariants hold on the returned state; `state?v=<new>` answers 204 |
| `refuse(cl, method, path, body, status, code, label)` | exact HTTP status **and** exact error code |
| `unchanged(cl, id, label)` | `state?v=<last known>` still answers 204: nothing was written |
| `note(text)` | a design observation printed separately, never a failure |
| `skip(name, why)` | counted as skipped (for example when local DB access is off) |

`mut()` is the enforcement point for the versioned-state-sync rule; the invariant function is where the
exact-money-splitting rules live (see those skills).

## Procedure: set up a run

1. Fresh local state in a dedicated folder: apply migrations with
   `wrangler d1 migrations apply <db> --local --persist-to .wrangler/state-apitest`.
2. Start the dev server on its own port with that folder and every mock flag the app has, for example
   `wrangler dev --port 8796 --persist-to .wrangler/state-apitest --var TELEGRAM_MOCK:1 --var RESEARCH_MOCK:1`.
   Local `.dev.vars` hold the captcha provider's test keys (an always-pass secret) and AI mock flags. Mock mode
   must never call the network: outbound bot or API requests go to an outbox table instead.
3. Run `BASE=http://127.0.0.1:8796 STATE=.wrangler/state-apitest node scripts/api-test.cjs`.
4. Read the table; `FULL=1` prints every check; `ONLY=word,word` runs matching sections (setup always runs).
5. Exit code: 0 all pass, 1 any failure, 2 the script itself crashed.

Make it rerunnable on the same state: a `RUN` id suffix on every account and name, a random per-run client IP
in `CF-Connecting-IP` (per-IP rate limits key on it), the owner logs in or signs up, and other accounts are
created by the owner through the admin API (which has no sign-up rate limit). If limits still trip, delete the
persist folder and apply migrations again.

## Procedure: write a section for a feature

1. Name it after the feature (`'fund: pledges, contributions, refund'`). One section per feature, appended in
   the order a real user would meet it; later sections may use ids from earlier ones through a `ctx` object.
2. Happy path through `mut()`, with exact expected values (`eq(shares, { a: 34, b: 33, c: 33 })`), not
   "is a number".
3. Every refusal the feature defines through `refuse()` with its exact code, then one `unchanged()`.
4. Edges: zero, negative, fractional, over the cap, unknown ids, duplicates, impossible dates, too long strings,
   non-ASCII where ASCII is required.
5. Idempotency: the same `clientId` twice (`{ dup: true }`, same id back), and five identical requests in
   parallel with `Promise.all` (five 200s, one creation, one row).
6. Its rows in the role matrix (below).
7. If the app has a demo/seed scenario built through the API, add the feature to it and to the demo section.
8. Time-based rules (a 7-day bin, expiry): age rows directly in the local DB
   (`wrangler d1 execute <db> --local --persist-to <dir> --json --command "UPDATE ..."`), behind a switch
   (`NO_D1=1`) that skips those checks.

## The role matrix

List every endpoint once per role that must be refused, with the exact status and code, then `unchanged()`:

- **signed out**: 401 `signed_out`.
- **outsider** (signed in, not a member): 404 `not_found` for every path of the aggregate, including
  `state?v=N`. Never 403 and never 204: both confirm the thing exists.
- **guest / member**: 403 `admins_only` (or the specific `treasurer_only`, `owner_only`) for admin actions;
  "not yours" (403) for editing someone else's row.
- **aggregate admin** (by promotion): can edit, cannot do owner-only things; demoted, loses it again.
- **site admin who is not a member**: still 404, if site admins only see what they belong to.
- **site owner**: can open anything; the admin panel counts everything for the owner and only own items for
  others.
- Also: wrong `Origin` (CSRF) 403, non-JSON content type 415.

## Third-party contract check

In mock mode, record every outbound request (method + body) in a table. A final section loads a machine-readable
contract generated from the provider's official reference and checks each recorded request: unknown methods,
unknown parameters, missing required fields, size limits, retired parameters. It is there for guessed field names
and retired parameters that a mock happily accepts. Add a few known-bad requests to prove the checker rejects them.

## Pitfalls handled in the production code

- **Sign-up rate limits tripped on the second run** of the day. Fix: per-run IP and account suffix, owner-made
  accounts; reset the local state folder when needed.
- **A refused batch half-wrote** (one bad name among several, a family whose treasurer was not a member). Fix:
  validate everything before the first write, one D1 batch; the test asserts counts are unchanged after the
  refusal.
- **A rule guarded only the obvious case.** The base currency was locked once expenses existed, but a budget
  (also stored in minor units) did not lock it. A review added a section that sets a budget, expects
  `currency_locked`, clears it and expects the change to go through. Name such sections after the review.
- **Captcha in production blocks headless browsers.** Run the full UI smoke test only locally with test keys;
  against production check only pages, the public config endpoint and the API's refusals.
- **Design questions are not failures.** When a check finds something allowed that maybe should not be, record
  it with `note()` and handle both outcomes, so the run stays green while the question is visible.

## UI smoke script on top

A separate browser script (Playwright) covers what HTTP cannot: two browser contexts as two people at phone
width (for example 400 x 860) in the app's main locale, a guest joining through the invite link, exact amounts
read back from the screen (normalising localised digits and separators), dark mode, and it fails on any console
error, page error or horizontal overflow. Details: `references/setup-and-smoke.md`.

## Before calling a change done

- [ ] Type check / syntax check passes.
- [ ] The feature has its own section; every mutation in it uses `mut()`, every refusal `refuse()` +
      `unchanged()`.
- [ ] New endpoints appear in the role matrix for every role that must be refused.
- [ ] New derived numbers are recomputed independently in the invariant function.
- [ ] Demo/seed scenario and its section updated if the app has one.
- [ ] Full run green on a fresh local state, then the UI smoke script against the local dev server.
