# Setup, structure and the UI smoke script

## Script header to keep at the top

State in the header: the command line, which server flags it needs, what `STATE` is, which env switches exist
(`FULL`, `ONLY`, `NO_D1`), the list of invariants checked after every mutation, and the exit codes. The next
person (or agent) reads only that.

## Structure of a large run (order matters)

1. `setup: accounts` - health check (abort the run if the server is not there), owner login-or-signup, a wrong
   password refused, sign-in without a captcha token refused, owner creates a plain user and a site admin, guests
   enter, one guest never joins anything (the outsider).
2. `authorization: basics` - who may create aggregates, CSRF Origin, content type, unknown ids, signed out.
3. One section per feature, in the order a user meets them (create and join, splitting, payments, fund,
   soft delete and restore, attachments, avatars, idempotency, groups, budget, summary, orders, voice draft,
   QR join, bot, client errors, planner, house, sign-in by bot...).
4. `review fixes` sections: when a review finds a bug, its regression check goes into a section named after the
   review so it is obvious why it exists.
5. `authorization matrix` - every endpoint x every role that must be refused.
6. Deletion removes every row (count rows per table in the local DB before and after).
7. Admin panel sections (bin, audit log paging and filters, overview ranges).
8. The demo/seed scenario, step by step: a step out of turn runs nothing; the same step twice writes nothing
   (`state?v=` still 204); the last step says done; one audit row.
9. Third-party contract check over everything the run sent.
10. `final state` - invariants hold at the end, sums are zero, security headers present.

## Report format (numbers are illustrative)

```
SECTION                                    PASS  FAIL  SKIP  TIME
----------------------------------------------------------------
setup: accounts                            14                0.8s
...
TOTAL (run k3x9ab)                         2817  0     3
FAILURES            (each: [section] name, then the detail JSON cut to ~700 chars)
NOTES               (observations, not failures)
PASS: all 2820 checks
```

Keep check names as sentences that say what must be true ("a member cannot edit an expense they did not
create or pay"), so the failure list reads as a bug report.

## Invariant function shape

```js
function problems(st) {
  const out = [];
  for (const e of st.expenses) {
    if (sum(e.payers, x => x.base) !== e.base) out.push(`expense ${e.title}: payers != total`);
    if (sum(e.shares, x => x.base) !== e.base) out.push(`expense ${e.title}: shares != total`);
  }
  const recomputed = balancesFromRows(st);                    // the test's own copy of the rules
  for (const id of ids) if (J(st.balances[id]) !== J(recomputed[id])) out.push(`balance of ${id}`);
  if (sum(Object.values(st.balances), b => b.net) !== 0) out.push('nets do not sum to 0');
  // settle plan clears everything, fund totals follow from rows, budget flags follow from sums, lists consistent
  return out;
}
```

## Local database access from the test

```js
const { execFileSync } = require('child_process');
function d1(sql) {
  const out = execFileSync('node_modules/.bin/wrangler',
    ['d1', 'execute', DB_NAME, '--local', '--persist-to', STATE, '--json', '--command', sql],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 256 << 20 });
  return JSON.parse(out.slice(out.indexOf('[')))[0].results;
}
```

Use it for: aging rows past a time limit, reading a secret the mock generated (a webhook secret), counting rows
per table after a delete, reading the outbox of mocked outbound requests. Never against a remote database.

## UI smoke script (Playwright)

- Two browser contexts (two people), viewport about 400 x 860, `locale` set to the app's main language,
  `colorScheme` dark for part of the run, downloads accepted (CSV export).
- Flow: owner signs in, creates the aggregate, adds people (one at half weight), records expenses through the
  real forms; a second person joins as a guest through the invite link and records one; check exact debts on
  screen (per-payer and fewest-transfers), settle one, open reports, export, switch themes, open the admin panel;
  then the newer features (groups, fund, delete + undo with history, a pending payment the receiver confirms,
  a budget warning).
- Read numbers back from the DOM after normalising localised digits and grouping marks.
- Fail on: any `console.error`, any `pageerror`, and horizontal overflow
  (`document.documentElement.scrollWidth > innerWidth`) on every screen visited.
- Wait for in-flight requests you know are slow before asserting (count them with `page.on('request')`).
- Run it only against the local dev server (captcha test keys). Against production, check pages load, the
  public config endpoint answers, and API refusals are correct; nothing that needs a captcha.
