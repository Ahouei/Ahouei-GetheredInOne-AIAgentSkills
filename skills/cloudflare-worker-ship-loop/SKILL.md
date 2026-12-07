---
name: cloudflare-worker-ship-loop
description: >-
  The end-to-end loop for shipping a change in this repo — the gate, commit, PR, CI, squash
  merge, branch rebuild, and confirming it is actually live — plus the
  Workers-Builds/migration race, reading production D1 honestly, and what Cloudflare will and
  will not tell you. Use whenever finishing a change, opening or merging a PR, applying a
  migration, querying production data, debugging a deploy, or checking whether something
  reached production. Triggers on: "commit and push", "open a PR", "merge it", "deploy", "is
  it live", "migration", "wrangler", "D1", "Cloudflare secret", "check production", "the
  branch after merge".
---

# Shipping a change here

## The gate does not move

Before a PR is opened, all three, with their output read:

- `npm run lint` — `tsc --noEmit && eslint .` — **0 errors** (warnings are pre-existing)
- `npm test` — full suite
- `npm run cf:build`

Plus a browser check for anything that changes what a learner sees
(`browser-verification-harness`). CI must be green before the merge button.
"Always merge" means do not wait for permission; it does not mean merge
something broken.

Merge with **squash**, matching the existing history.

## After a squash merge, rebuild the branch — do not stack on it

The merged commit is not your branch's commit. Continuing on the old branch
re-offers already-merged work.

```bash
git fetch origin main
git checkout -B <branch> origin/main
git push -u origin <branch> --force-with-lease
```

Verify the branch is content-identical to main before forcing. If the branch
carries unmerged commits, rebase them onto the new base rather than discarding.

A merged PR is finished: it cannot track follow-up work. Follow-ups are a new
PR from a rebuilt branch.

## "Merged" is not "live" — go and look

The repo publishes to `https://roadmap.ahouei.cloud`. After merging, poll the
real URL until the new content is there, and check the sibling assets too:

```bash
curl -s https://roadmap.ahouei.cloud/plan | grep -q 'Final push' && echo live
curl -s -o /dev/null -w '%{http_code}\n' https://roadmap.ahouei.cloud/plan.js
curl -sI https://roadmap.ahouei.cloud/plan | grep -i content-security-policy
```

A page that deploys while its `.js` 404s is a page that renders and does
nothing. Check both.

## An applied migration is immutable — editing it changes nothing

Wrangler tracks applied migrations **by filename**. Once one has run, changing
its contents has no effect on the database, ever. The repo now says one thing
and production says another, every test passes, and the PR reads as shipped.

This happened here. E5 corrected the answer positions in 14 already-applied
quiz migrations, in place. Every guard went green, the PR merged, and
production kept serving all 70 answers at option A — found only by querying it
afterwards:

```sql
SELECT certification_id, correct_index, COUNT(*)
FROM deep_quick_quiz_questions GROUP BY 1, 2;
```

So: **to change data that has already shipped, write a new migration** with
`UPDATE` statements. Generate its values from the corrected source rather than
retyping them, so the two cannot disagree. Then test it the way §"measure, do
not estimate" requires — load a SQLite copy with production's *current* state,
run the new migration against it, and assert the after-state — because a
migration that is never re-run is indistinguishable from one that works until
someone looks at the live rows.

Corollary for reviews: a diff that modifies an existing `migrations/*.sql` file
is almost always wrong. Ask when it was applied before believing it does
anything — and `tests/migration-immutability.test.ts` now asks for you. Every
migration's hash is pinned in `migrations.sha256.json`; editing one
fails with the reason, and adding one requires a manifest line, which is the
moment to notice whether the change belongs in a new file instead.

## The deploy/migration race is real

Cloudflare Workers Builds deploys **on push**. The GitHub Actions workflow
applies migrations **only after CI passes**. That is a ~2-minute window in which
new code meets the old schema.

Write migrations **expand-then-contract**, and make new code survive the window:
a query against a not-yet-existing column must fail *safe*. In practice that
means a guard whose error path returns the conservative answer —

```ts
// during the migration window this query throws; "not stale" is the safe reply,
// because the alternative is wiping a registry the new column does not exist in yet
catch { return false; }
```

— and a sync that **deactivates nothing when its source errored**.

## Reading production data without fooling yourself

Query D1 with `--json` and parse it. Wrangler's default output is not JSON, so
a `grep` over it matches nothing and the empty result reads as "no data" — which
is indistinguishable from a real zero and has been mistaken for one here.

```bash
npx wrangler@4 d1 execute cloud-cert-hub-db --remote --json \
  --command "select ..." | jq ...
```

Check the column names in `migrations/` first. A query against `read_key` when
the column is `topic_key` errors quietly into an empty parse.

A genuine zero is a finding, not a failure — "D2 has zero minutes" was the most
important number in a whole session's work. Distinguish it from a broken query
by proving the query returns rows for a case you know is non-empty.

## What Cloudflare will not tell you

- **Secret values cannot be read back.** You can confirm a binding exists; you
  cannot confirm a key is valid from here. Say so rather than implying you
  checked.
- On a Worker deployed via Git-based CI/CD, the classic secret-write endpoints
  fail with error 10215; `wrangler versions secret` + `wrangler versions deploy`
  is the path that works. (See the `cloudflare-api` skill.)

## There is one API surface: `worker.ts`

`wrangler.toml` sets `main = "worker.ts"` and CI runs a plain `wrangler deploy`.
A second, parallel `functions/` tree once existed and nothing ever loaded it;
the drift was silent and real (an endpoint implemented only there returned 404
in production for weeks). **Do not re-add a second route tree.** If a Pages
target is genuinely needed, recover the deleted one with
`git checkout 139931a -- functions cloudflare-pages`.

## Two ways tooling lies

- **Unquoted heredocs run your content.** `<<PY` expands `${...}` and executes
  backticks, silently writing broken code. Always `<<'PY'`.
- **A 403 from the GitHub API is not "the repo does not exist."** It is usually
  session repo-scoping. Check scope before concluding anything about the repo.
