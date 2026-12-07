# Multi-currency, exponents, the group fund, display

## Currency exponents

Keep one table on the server and the same table on the client. Choose the exponent people actually pay in:

| exponent | examples |
| --- | --- |
| 0 | JPY, KRW, ISK, CLP, VND; also currencies whose subunit is unused in practice (the production app stored its local currency and an unofficial unit with 0 decimals even where ISO 4217 lists 2) |
| 2 | most: USD, EUR, GBP, CHF, CAD, AUD, TRY, AED |
| 3 | KWD, BHD, OMR, JOD, TND, LYD, IQD |

Changing an exponent after data exists rescales every stored amount; treat it like a migration, never a config
tweak. The same applies to changing a group's base currency: lock it once any money row exists.

## Rates

- Store `rate_e8` = units of the base currency per 1 unit of the expense currency, x 1e8, as an integer. Parse
  it from the text the user saw (`/^\d{1,12}(\.\d{1,8})?$/`), not from a JS number.
- Convert with BigInt: `num = amount * rate_e8 * 10^max(0, expBase-expFrom)`,
  `den = 1e8 * 10^max(0, expFrom-expBase)`, result `(2*num + den) / (2*den)` = half up.
- The base amount is computed once on the server and stored. Re-converting later with a new rate would move old
  balances; never do it.
- Payments (settle-ups) can be in another currency too: same columns, same conversion.

### Where suggested rates came from

- A daily reference list from a central bank, fetched through a free keyless public API for a handful of
  currencies, cached one row per day in the database (`fx_rates(day, rates JSON, rate_day, at)`).
- Cross rates are computed from the common base (`rate = r[to] / r[from]`), rounded to 6 significant digits.
- The list for today appears only in the afternoon; until then the API answers with the previous business day.
  Store the date the API returned (`rate_day`) and refetch after a few hours while it is not today.
- Currencies the bank does not publish fall back to the last rate someone typed in the same group (from saved
  expenses or payments, newest first).
- Offline or slow upstream (short timeout): use the cached row if any, else no suggestion. A missing suggestion
  never blocks saving; the user types a rate.
- In tests, a mock flag returns fixed rates so nothing calls the network.

## The group fund (a kitty / pot)

Model it with the same two primitives, so balances still sum to zero:

- A treasurer holds the fund.
- A contribution is a payment from a person to the treasurer, marked `fund = contribution`. It counts as money
  the contributor sent.
- An expense paid from the fund has the treasurer as its only payer and is split as usual.
- A refund is a payment from the treasurer back to a contributor, marked `fund = refund`.
- A treasurer handover is a payment old -> new treasurer for what the fund holds.
- Fund balance = confirmed contributions - refunds - fund-paid expenses.
- The leftover is refunded with `allocate(balance, stakes)` where stake = what the person put in - what earlier
  refunds already returned to them, never below 0. Without the subtraction a second refund moves one person's
  money to another.
- Compute the refund plan in the state with the same order and the same function as the refund endpoint, so what
  the screen promises is what the endpoint writes, to the unit.
- A low-balance hint: average fund spend per elapsed day x days left; warn when the balance will not cover it.

## Payments (transfers)

- Status: `pending` (the payer says "I paid"; no effect yet), `confirmed` (the recipient or an admin agreed, or
  recorded it), `rejected`. Only confirmed payments enter balances.
- Each suggested settle-up move can be turned into a payment with one tap; the plan then recomputes from rows.

## Display

- `Intl.NumberFormat(locale, { minimumFractionDigits: d, maximumFractionDigits: d }).format(minor / 10 ** d)`
  is fine for display (the division happens only here). Optionally trim `.00` for whole amounts.
- Use a real minus sign or the locale's sign; place the currency name per locale.
- Localised digits (Persian, Arabic) only in what people read. API payloads and stored values stay ASCII integers.
- Parsing input: map Persian/Arabic digits to ASCII, drop spaces and grouping marks, accept comma or dot as the
  decimal mark (if both appear the last one is the decimal mark; a single mark followed by exactly three digits
  is grouping when the currency has fewer than three decimals), then build minor units from the digit strings.
