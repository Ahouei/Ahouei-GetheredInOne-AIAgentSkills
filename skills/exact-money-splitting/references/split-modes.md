# Split modes in detail

All modes end in the same place: a list of `{ person, value, base }` rows where `base` values sum exactly to the
expense's base amount. `value` is what the person chose (weight x100, percent x100, exact minor amount, or the
per-person items total) and is stored so the form can be reopened as it was entered.

## Payers

- One payer: they paid the whole amount.
- Several payers: each sends an amount in the expense currency; they must total the amount (`payers_sum`).
  Their base parts come from `allocate(base, payerAmounts)` so they sum to the base amount even after conversion.
- Duplicate people in payers or in the split: `bad_split`. Unknown person ids: `bad_person`.
- Paid from a group fund: the server sets the payer to the fund's treasurer; the client never chooses it.
- Personal expense: exactly one payer (`personal_one_payer`), the only sharer is the payer, it shows in reports
  but never moves a balance. It cannot also be paid from the fund.

## equal (weight-aware)

- Each person has a share weight stored x100: full 100, half 50, none 0. Free numeric weights are allowed in a
  range, but 0 < w < 0.05 is refused (it would collide with the per-head marker below).
- Weighted equal: weights are the people's current weights. A person with weight 0 stays listed with share 0
  (so the UI can show "included, pays nothing").
- `byHead: true`: everyone counts 1. Stored values are all 1, which is how a per-head split is recognised when the
  expense is read back. Equal expenses saved before weights existed also have all 1s, so they stay per head.
- If every chosen person weighs 0, fall back to per head rather than failing.
- Changing a person's weight later never changes saved expenses; only new ones use the new weight.

## shares / nights

- Decimal weights (e.g. 2, 1, 0.5) are stored x100 with `Math.round(v * 100)`, capped (e.g. 1000).
- Zero weights are allowed and dropped. All zero: `need_split`.
- `nights` is `shares` with its own name: the client starts from the nights each person stayed (from per-person
  arrival/departure dates, defaulting to the trip dates) times their weight, and the person may adjust.
  Keeping the mode name lets the form reopen in nights mode.

## percent

- Percents with up to two decimals, stored x100, must total exactly 10000 (`percent_sum`). Do not "fix" 99.99 on
  the server; refuse it and let the client show how much is missing.
- 99 split 33.33 / 33.33 / 33.34 gives 33 / 33 / 33: allocation is on the amount, not on the rounded percent.

## exact

- Minor-unit amounts per person; must total the amount (`exact_sum`). They are used as weights for allocating the
  base amount, so a foreign-currency exact split still sums exactly in base.

## items ("who had what")

1. Each line has an amount in the expense currency and the people who had it (`item_needs_people` if none,
   unless the expense is open for people to tick their own lines).
2. Lines may not exceed the total (`items_over`).
3. Each line is allocated between its people per head (or by weight for weighted orders).
4. The remainder (shared bits, tax, tip, and any line nobody took) is allocated between the remainder people,
   or between everyone who had something when that list is empty. Money left with nobody to carry it is refused.
5. The per-person totals (in the expense currency) become weights for one final `allocate(base, totals)`, so the
   base parts sum exactly to the base amount.

Example: 1000 with lines 300 [A, R] and 101 [S], remainder 599 between A, S, N:
A 150 + 200 = 350, R 150, S 101 + 200 = 301, N 199. Sum 1000.

## Fixed vectors worth keeping in tests

| input | expected |
| --- | --- |
| 100 by 1, 1, 1 | 34, 33, 33 |
| 1000 by 1, 1, 0.5, 1, 0, 1 | 223, 222, 111, 222, 0, 222 |
| 7 by 0.5, 1 | 2, 5 |
| 301 by head, two people | 151, 150 |
| 99 by 33.33 / 33.33 / 33.34 % | 33, 33, 33 |
| 100 by shares 2, 1, 1, 0 | 50, 25, 25 (zero dropped) |
| two payers 70 + 30, 100 by head to three | payers 70 / 30, shares 34 / 33 / 33 |
| 11.00 EUR at 1.5 into a 0-decimal base | 16.5 rounds half up to 17, shared 9 / 8 |

## Refusals that must write nothing

`percent_sum`, `exact_sum`, `payers_sum`, `personal_one_payer`, `bad_person`, `bad_amount` (0, negative, 1.5,
above the cap), `items_over`, `item_needs_people`, `need_split` (empty or all-zero), `need_payer`, `bad_split`
(duplicate person), `bad_rate` (foreign currency without a rate), `bad_date`. Each one: exact status + code, and
the aggregate's version unchanged afterwards.
