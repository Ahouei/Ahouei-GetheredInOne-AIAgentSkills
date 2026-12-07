---
name: exact-money-splitting
description: "Builds shared-expense money logic that never drifts by a cent - integer minor units, largest-remainder allocate(), split modes (equal, weighted, shares, percent, exact, items, nights), multi-currency with stored rates, a group fund, balances and a fewest-transfers settle-up plan, plus the invariants to test. Use when writing or reviewing code that splits bills, computes who owes whom, converts currencies, refunds a pot, or formats amounts - triggers: split expense, Splitwise-like, settle up, balances, rounding error, cents, minor units, allocate, remainder, exchange rate, kitty, fund."
---

# Exact money splitting

Learned on a production Cloudflare Workers + D1 app (for example, a group trip-expenses app) where every
amount, share, balance and refund had to add up to the unit, across currencies, weights and edits.
`scripts/money.mjs` is a tested, dependency-free reference of everything below (`node scripts/money.mjs`).

## Core rules (non-negotiable)

1. **Store integers in minor units.** Never a float, never a decimal string in arithmetic. `0.1 + 0.2 !== 0.3`.
   The exponent comes from a table per currency (see `references/multi-currency-and-fund.md`). Validate with
   `Number.isSafeInteger(n) && n > 0 && n <= MAX` and refuse anything else with a stable error code
   (`bad_amount`). Cap `MAX` well below 2^53 (10^12 worked) so sums of thousands of rows stay safe.
2. **Every split goes through one `allocate(total, weights)`**: largest-remainder (Hamilton) method, integer
   weights, BigInt for `total * weight`. Parts always sum to `total`; each part is the floor or ceil of its exact
   quota; ties go to the earlier index so the result is deterministic. 100 three ways is 34/33/33.
3. **The server computes every share.** The client sends the intent (mode, people, weights, percents, exact
   amounts, items); the server validates it, calls `allocate()`, and stores the resulting integer share per
   person. Never accept client-computed shares or base amounts. The client may preview with the same rules.
4. **Store the result, not the recipe only.** Save each payer's and sharer's base amount as rows. A later change
   (a person's weight, a currency rate) must never silently rewrite saved expenses.
5. **One rule for balances**: `net = paid - consumed + sent - received`. Positive means the group owes them.
   Personal expenses and unconfirmed payments never count. Sum of all nets is exactly 0, always.
6. **Formatting is display only.** Convert minor units to text at the last moment with `Intl.NumberFormat`
   (locale digits, separators); parse user input back to minor units without a float.

## allocate()

```js
function allocate(total, weights) {            // integers in, integers out
  const W = weights.reduce((a, b) => a + b, 0);
  if (W <= 0) fail(400, 'bad_split');
  const T = BigInt(total), S = BigInt(W);
  const parts = weights.map(w => (T * BigInt(w)) / S);            // floors
  const rems  = weights.map((w, i) => ({ i, r: (T * BigInt(w)) % S }));
  let left = Number(T - parts.reduce((a, b) => a + b, 0n));       // < weights.length
  rems.sort((a, b) => a.r === b.r ? a.i - b.i : a.r > b.r ? -1 : 1);
  for (let k = 0; left > 0; k++, left--) parts[rems[k].i] += 1n;
  return parts.map(Number);
}
```

Use it for: shares of an expense, splitting one expense's base amount between several payers (weights = what
each paid in the original currency), each line of an itemised bill, the remainder of an itemised bill, and
refunding a fund in proportion to stakes. Giving the leftover units to "the first person" instead is a bug:
7 split 1/2 : 1 must be 2/5, not 3/4.

## Split modes the server accepts

| mode | client sends | server turns it into weights | refusal |
| --- | --- | --- | --- |
| equal | people | each person's share weight x100 (full 100, half 50, none 0); `byHead` = all 1 | `need_split` |
| shares | people + decimal weight | `round(value*100)`; zero weights dropped | `need_split` if all 0 |
| percent | people + percent | `round(value*100)`, must total exactly 10000 | `percent_sum` |
| exact | people + minor amounts | the amounts themselves, must total the amount | `exact_sum` |
| items | lines with people + remainder people | each line allocated per head, remainder per head, then per-person totals re-allocated onto the base amount | `items_over`, `item_needs_people` |
| nights | people + nights x weight | same as shares, kept as its own mode name | as shares |

Details, the weighted-equal fallback and the items algorithm: `references/split-modes.md`.

## Multi-currency

- Each expense stores: original `amount` + `currency`, the `rate` used (as an integer x1e8, parsed from text,
  never through a float), and `base_amount` in the group's base currency. Balances use base amounts only.
- Convert with BigInt and explicit half-up rounding, shifting by the exponent difference:
  `round((amount * rateE8 * 10^(expTo-expFrom)) / 1e8)`.
- Shares and payer parts are allocated on the **base amount** (or on the original then re-allocated onto base
  for items), so they sum to `base_amount` exactly.
- The rate is a suggestion at entry time and is frozen afterwards. Suggestions came from a daily central-bank
  reference list cached per day in D1, falling back to the last rate someone typed in the same group for
  currencies the bank does not publish. See `references/multi-currency-and-fund.md`.
- Lock the base currency once any money row exists (`400 currency_locked`): every stored integer would
  otherwise read 100x off.

## Balances and settle-up

```js
// fewest transfers, greedy: largest debtor pays largest creditor
cred.sort(byAmountDescThenInputOrder); debt.sort(byAmountDescThenInputOrder);
while (i < debt.length && j < cred.length) {
  const m = Math.min(debt[i].v, cred[j].v);
  if (m > 0) out.push({ from: debt[i].id, to: cred[j].id, amount: m });
  debt[i].v -= m; cred[j].v -= m;
  if (!debt[i].v) i++; if (!cred[j].v) j++;
}
```

Properties to rely on and to test: every move is positive; applying all moves clears every balance to 0; at
most (number of non-zero balances - 1) moves. It is not always the global minimum (that is subset-sum hard);
do not promise "the fewest possible", promise "few, and always correct".

Groups of people (families, couples) settle as units: a unit's net is the sum of its members' nets, run the
same `settle()` over units, and route each move between the units' treasurers.

## Procedure for a new money feature

1. Write the rows it creates in minor units of a stated currency; name columns `amount`, `base_amount`, `rate_e8`.
2. Validate input on the server; return a stable error code for each refusal (see table above).
3. Compute every derived integer with `allocate()` or `convert()`; never divide money with `/` and round.
4. Store the per-person results; make sure the new rows enter `balances()` by the one rule, or explicitly not.
5. Add invariants to the API test (below) and a fixed vector with a non-trivial remainder.
6. Display with the locale formatter; keep the numbers in the payload as integers.

## Pitfalls handled in the production code

- **An encoding marker collided with a legal value.** Per-head equal splits were stored as weight 1 for
  everyone, and weights are stored x100, so a weight of 0.01 for everyone read back as per head. Fix: refuse
  weights between 0 and 0.05. When a stored value doubles as a flag, make the legal range exclude it.
- **Old clients silently re-split on edit.** A client that did not know a new field (`fromFund`, `byHead`)
  sent an edit without it and the server applied the default. Fix: on PATCH, a missing field keeps the stored
  value; only an explicit value changes it.
- **A second refund handed one person's money to another.** Refunds were proportional to what each put in,
  ignoring what earlier refunds already returned. Fix: stake = put in - already refunded, never below 0.
- **Changing a weight changed history.** Recomputing shares from current weights moved old balances. Fix:
  shares are stored per expense at write time; tests assert old expenses keep their amounts after a weight edit.
- **Everyone chosen had weight 0** (only a baby in the split) and the allocation failed. Fix: weighted equal
  falls back to per head when every chosen weight is 0.
- **Today's reference rates were not out yet** in the morning, so the API answered with yesterday. Fix: cache
  the row with the rate's own date and look again after a few hours until the date matches today.
- **The client let a foreign-currency expense through without a rate**; the server refused it (`bad_rate`)
  and the error appeared below the visible part of the form. Fix: the client mirrors every server refusal it
  can check (rate needed, percents total 100, exact amounts total the amount) and names the missing piece.
- **The currency lock only looked at expenses.** A budget, the fund or an order also hold amounts in minor
  units; changing the currency would have rescaled them. Fix: lock once any table holds an amount.
- **Number input from European keypads** uses a comma as the decimal mark ("12,50"), and some locales group
  with dots ("1.250.000"). Normalise digits (including Persian/Arabic digits) and marks before parsing; with
  both marks present the last one is the decimal mark.
- **A middle dot next to a number reads as the digit zero in Persian** (the Persian zero is a dot). Use a
  different separator next to amounts in RTL locales.

## Invariants every test must check after every change

- Each expense: payers' base parts sum to its base amount; shares sum to its base amount; all parts are safe
  non-negative integers; in the base currency `amount === base_amount`.
- Server balances equal balances recomputed independently from the returned rows.
- Sum of nets is exactly 0 (also per unit for families).
- The settle plan (people and units) clears every balance; moves are positive; count <= non-zero - 1.
- Fund: balance = confirmed contributions - refunds - fund-paid expenses; the refund plan sums to the balance.
- Refused inputs (`percent_sum`, `exact_sum`, `payers_sum`, `bad_amount` for 0, negative, 1.5, 10^13) write
  nothing.

The `api-contract-test-harness` skill shows how to run these after every mutation.

## Before calling it done

- [ ] No float touches money on the server (grep for `parseFloat`, `* 0.`, `toFixed` near amounts).
- [ ] Every split, payer split and refund goes through `allocate()`.
- [ ] The server ignores any client-computed share or base amount.
- [ ] Rates stored as integer x1e8 with the expense; base currency locked once money exists.
- [ ] Fixed vectors with remainders pass (100/3, 7 by 1/2:1, 301 by head, 33.33% of 99).
- [ ] Invariants above run after every mutation in the API test; `node scripts/money.mjs` passes.
- [ ] Display uses the locale formatter; payload amounts stay integers.
