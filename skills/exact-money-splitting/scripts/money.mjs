#!/usr/bin/env node
/*
 * Exact shared-expense money: a dependency-free reference implementation.
 *
 *   node money.mjs            # runs the self-test (fixed vectors + randomized invariants)
 *   import { allocate, ... } from './money.mjs'
 *
 * Every amount is an integer in minor units (cents, pence, whole yen...). No float ever holds money.
 * Products that can exceed 2^53 (amount x weight, amount x rate) are done in BigInt.
 */

/* ---------- currencies ---------- */
/** Minor-unit exponent per currency. Use what people actually pay in, not only what ISO 4217 says. */
export const EXP = { USD: 2, EUR: 2, GBP: 2, CHF: 2, CAD: 2, AUD: 2, TRY: 2, AED: 2, JPY: 0, KRW: 0, ISK: 0, KWD: 3, BHD: 3, OMR: 3, JOD: 3 };
export const MAX_MINOR = 1_000_000_000_000; // a sane ceiling well under 2^53

export class MoneyError extends Error { constructor(code) { super(code); this.code = code; } }
const fail = code => { throw new MoneyError(code); };

/** "12.5" or "12,50" style input already normalised to "12.5" -> integer minor units. Never goes through a float. */
export function parseMinor(text, cur) {
  const d = EXP[cur];
  if (d === undefined) fail('bad_currency');
  const s = String(text).trim();
  const m = /^(\d{1,15})(?:\.(\d+))?$/.exec(s);
  if (!m) fail('bad_amount');
  const frac = m[2] || '';
  if (frac.length > d) fail('too_many_decimals');
  const n = Number(BigInt(m[1]) * 10n ** BigInt(d) + BigInt((frac + '0'.repeat(d)).slice(0, d) || '0'));
  if (!Number.isSafeInteger(n) || n <= 0 || n > MAX_MINOR) fail('bad_amount');
  return n;
}

/** Validate an integer minor-unit amount coming from a client. */
export function money(v) {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isSafeInteger(n) || n <= 0 || n > MAX_MINOR) fail('bad_amount');
  return n;
}

/** A rate as text ("1.5", up to 8 decimals) -> integer scaled by 1e8. Store this integer with the expense. */
export function rateE8(text) {
  const s = String(text).trim();
  if (!/^\d{1,12}(\.\d{1,8})?$/.test(s)) fail('bad_rate');
  const [i, f = ''] = s.split('.');
  const n = Number(BigInt(i) * 100000000n + BigInt((f + '00000000').slice(0, 8)));
  if (!Number.isSafeInteger(n) || n <= 0) fail('bad_rate');
  return n;
}

/** Minor units of `from` -> minor units of `to`, at `rE8` (units of `to` per 1 unit of `from`, x1e8). Half up. */
export function convert(amount, from, to, rE8) {
  if (from === to) return amount;
  const shift = EXP[to] - EXP[from];
  let num = BigInt(amount) * BigInt(rE8), den = 100000000n;
  if (shift > 0) num *= 10n ** BigInt(shift); else if (shift < 0) den *= 10n ** BigInt(-shift);
  const r = Number((num * 2n + den) / (den * 2n)); // round half up, integer only
  if (r <= 0 || r > MAX_MINOR * 100) fail('bad_amount');
  return r;
}

/* ---------- allocation ---------- */
/**
 * Split `total` by non-negative integer weights so the parts add up to `total` exactly.
 * Largest-remainder (Hamilton) method; equal remainders go to the earlier index, so the result is deterministic.
 */
export function allocate(total, weights) {
  if (!Number.isSafeInteger(total) || total < 0) fail('bad_amount');
  if (!weights.length || weights.some(w => !Number.isSafeInteger(w) || w < 0)) fail('bad_split');
  const W = weights.reduce((a, b) => a + b, 0);
  if (W <= 0) fail('bad_split');
  const T = BigInt(total), S = BigInt(W);
  const parts = weights.map(w => (T * BigInt(w)) / S);
  const rems = weights.map((w, i) => ({ i, r: (T * BigInt(w)) % S }));
  let left = Number(T - parts.reduce((a, b) => a + b, 0n)); // always < weights.length
  rems.sort((a, b) => (a.r === b.r ? a.i - b.i : a.r > b.r ? -1 : 1));
  for (let k = 0; left > 0; k++, left--) parts[rems[k].i] += 1n;
  return parts.map(Number);
}

/** Decimal like 0.5 or 33.33 -> integer x100 (weights and percents are stored this way). */
export function hundredths(v, max) {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n) || n < 0 || n > max) fail('bad_split');
  return Math.round(n * 100);
}

/**
 * Shares of one expense, computed on the server from the request. Returns [{ p, base }] summing to `amount`.
 *  equal:   split = [{p}] (optional weightOf map for weighted equal; byHead ignores weights)
 *  shares:  split = [{p, value}] with value a decimal weight (0 allowed, dropped)
 *  percent: split = [{p, value}] must total exactly 100.00
 *  exact:   split = [{p, value}] in minor units, must total exactly `amount`
 *  items:   items = [{amount, people}], remainder split equally between `split` people
 */
export function splitExpense({ amount, mode = 'equal', split = [], items = [], byHead = false, weightOf = {} }) {
  money(amount);
  const people = split.map(x => x.p);
  if (new Set(people).size !== people.length) fail('bad_split');
  if (mode === 'items') {
    const per = new Map();
    const add = (p, v) => per.set(p, (per.get(p) || 0) + v);
    let used = 0;
    for (const it of items) {
      if (!it.people.length) fail('item_needs_people');
      allocate(money(it.amount), it.people.map(() => 1)).forEach((v, i) => add(it.people[i], v));
      used += it.amount;
    }
    if (used > amount) fail('items_over');
    const rest = amount - used, targets = people.length ? people : [...per.keys()];
    if (rest > 0) { if (!targets.length) fail('need_split'); allocate(rest, targets.map(() => 1)).forEach((v, i) => add(targets[i], v)); }
    return [...per.entries()].filter(([, v]) => v > 0).map(([p, base]) => ({ p, base }));
  }
  if (!people.length) fail('need_split');
  let values;
  if (mode === 'equal') {
    const w = people.map(p => weightOf[p] ?? 100);
    values = byHead || !w.some(x => x > 0) ? people.map(() => 1) : w;
  } else if (mode === 'shares') values = split.map(x => hundredths(x.value, 1000));
  else if (mode === 'percent') {
    values = split.map(x => hundredths(x.value, 100));
    if (values.reduce((a, b) => a + b, 0) !== 10000) fail('percent_sum');
  } else if (mode === 'exact') {
    values = split.map(x => money(x.value));
    if (values.reduce((a, b) => a + b, 0) !== amount) fail('exact_sum');
  } else fail('bad_mode');
  const keep = values.map((v, i) => ({ p: people[i], v })).filter(x => x.v > 0 || mode === 'equal');
  if (!keep.some(x => x.v > 0)) fail('need_split');
  const parts = allocate(amount, keep.map(x => x.v));
  return keep.map((x, i) => ({ p: x.p, base: parts[i] }));
}

/* ---------- balances and settling ---------- */
/** net = paid - consumed + sent - received. Positive: the group owes them. Personal expenses never move a balance. */
export function balances(people, expenses, transfers) {
  const b = Object.fromEntries(people.map(p => [p, { paid: 0, share: 0, sent: 0, received: 0, net: 0 }]));
  for (const e of expenses) {
    if (e.personal) continue;
    for (const x of e.payers) if (b[x.p]) b[x.p].paid += x.base;
    for (const x of e.shares) if (b[x.p]) b[x.p].share += x.base;
  }
  for (const t of transfers) { if (b[t.from]) b[t.from].sent += t.base; if (b[t.to]) b[t.to].received += t.base; }
  for (const v of Object.values(b)) v.net = v.paid - v.share + v.sent - v.received;
  return b;
}

/** Greedy: largest debtor pays largest creditor. At most n-1 moves, every move > 0, clears all balances. Ties keep input order. */
export function settle(nets) {
  const cred = nets.filter(x => x.net > 0).map((x, i) => ({ id: x.id, v: x.net, i }));
  const debt = nets.filter(x => x.net < 0).map((x, i) => ({ id: x.id, v: -x.net, i }));
  cred.sort((a, b) => b.v - a.v || a.i - b.i); debt.sort((a, b) => b.v - a.v || a.i - b.i);
  const out = [];
  let i = 0, j = 0;
  while (i < debt.length && j < cred.length) {
    const m = Math.min(debt[i].v, cred[j].v);
    if (m > 0) out.push({ from: debt[i].id, to: cred[j].id, amount: m });
    debt[i].v -= m; cred[j].v -= m;
    if (!debt[i].v) i++;
    if (!cred[j].v) j++;
  }
  return out;
}

/** Fund leftover back to contributors in proportion to their remaining stake (put in minus already refunded). */
export function refundPlan(balance, paidBy, refundedTo = {}) {
  const stake = Object.entries(paidBy).map(([p, v]) => [p, Math.max(0, v - (refundedTo[p] || 0))]).filter(([, v]) => v > 0);
  if (balance <= 0 || !stake.length) return [];
  return allocate(balance, stake.map(([, v]) => v)).map((amount, i) => ({ p: stake[i][0], amount })).filter(x => x.amount > 0);
}

/** Display only: minor units -> localized text. Storage never sees this string. */
export function formatMinor(minor, cur, locale = 'en-US') {
  const d = EXP[cur] ?? 0, sign = minor < 0 ? '-' : '';
  const abs = Math.abs(minor), whole = Math.floor(abs / 10 ** d), frac = abs % 10 ** d;
  // Build from integers, then let Intl only pick digits and separators.
  const nf = new Intl.NumberFormat(locale, { minimumFractionDigits: d, maximumFractionDigits: d });
  return sign + nf.format(Number(`${whole}.${String(frac).padStart(d, '0')}`));
}

/* ---------- self-test ---------- */
function selfTest() {
  let pass = 0, failN = 0;
  const ok = (c, name, detail) => { if (c) pass++; else { failN++; console.log('FAIL', name, detail === undefined ? '' : JSON.stringify(detail)); } };
  const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, { got: a, want: b });
  const throwsCode = (fn, code, name) => { try { fn(); ok(false, name, 'no throw'); } catch (e) { ok(e.code === code, name, e.code); } };
  const by = arr => Object.fromEntries(arr.map(x => [x.p, x.base]));

  // fixed vectors
  eq(allocate(100, [1, 1, 1]), [34, 33, 33], '100 three ways -> 34/33/33, tie to the first');
  eq(allocate(1000, [100, 100, 50, 100, 0, 100]), [223, 222, 111, 222, 0, 222], 'weighted equal with a half and a zero');
  eq(allocate(7, [50, 100]), [2, 5], '7 by 1/2:1 -> 2/5 (largest remainder, not first index)');
  eq(allocate(0, [1, 2]), [0, 0], 'zero total');
  throwsCode(() => allocate(10, [0, 0]), 'bad_split', 'all-zero weights refused');
  throwsCode(() => allocate(10, [1.5]), 'bad_split', 'fractional weight refused');
  eq(by(splitExpense({ amount: 301, split: [{ p: 'a' }, { p: 'b' }], byHead: true })), { a: 151, b: 150 }, 'by head 301');
  eq(by(splitExpense({ amount: 99, mode: 'percent', split: [{ p: 'a', value: 33.33 }, { p: 'b', value: 33.33 }, { p: 'c', value: 33.34 }] })), { a: 33, b: 33, c: 33 }, 'percent 33.33/33.33/33.34 of 99');
  throwsCode(() => splitExpense({ amount: 100, mode: 'percent', split: [{ p: 'a', value: 50 }, { p: 'b', value: 49 }] }), 'percent_sum', 'percent must total 100');
  throwsCode(() => splitExpense({ amount: 100, mode: 'exact', split: [{ p: 'a', value: 50 }, { p: 'b', value: 49 }] }), 'exact_sum', 'exact must total the amount');
  eq(by(splitExpense({ amount: 100, mode: 'shares', split: [{ p: 'a', value: 2 }, { p: 'b', value: 1 }, { p: 'c', value: 1 }, { p: 'd', value: 0 }] })), { a: 50, b: 25, c: 25 }, 'shares 2:1:1:0, zero dropped');
  eq(by(splitExpense({ amount: 1000, mode: 'items', items: [{ amount: 300, people: ['a', 'r'] }, { amount: 101, people: ['s'] }], split: [{ p: 'a' }, { p: 's' }, { p: 'n' }] })), { a: 350, r: 150, s: 301, n: 199 }, 'items + remainder');
  eq(convert(1100, 'EUR', 'JPY', rateE8('1.5')), 17, '11.00 EUR at 1.5 into a 0-decimal currency: 16.5 -> 17 (half up)');
  eq(convert(1, 'JPY', 'KWD', rateE8('0.002')), 2, '1 JPY at 0.002 into a 3-decimal currency -> 2 fils');
  eq(rateE8('0.1'), 10000000, 'rate stored as integer x1e8');
  eq(parseMinor('12.5', 'EUR'), 1250, 'parse 12.5 EUR');
  eq(parseMinor('1500', 'JPY'), 1500, 'parse JPY');
  throwsCode(() => parseMinor('1.5', 'JPY'), 'too_many_decimals', 'decimals on a 0-exponent currency refused');
  eq(0.1 + 0.2 === 0.3, false, 'reminder: floats drift (0.1 + 0.2 !== 0.3)');
  eq(refundPlan(90, { a: 100, b: 50 }), [{ p: 'a', amount: 60 }, { p: 'b', amount: 30 }], 'refund by stake');
  eq(refundPlan(30, { a: 100, b: 50 }, { a: 60, b: 30 }), [{ p: 'a', amount: 20 }, { p: 'b', amount: 10 }], 'second refund subtracts the first');
  ok(/[۰-۹]/.test(formatMinor(123456, 'EUR', 'fa-IR')), 'display digits are localized', formatMinor(123456, 'EUR', 'fa-IR'));
  eq(formatMinor(-123456, 'EUR', 'en-US'), '-1,234.56', 'display en-US');

  // randomized invariants
  let seed = 12345;
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  let bad = 0;
  for (let round = 0; round < 400; round++) {
    const people = Array.from({ length: ri(2, 9) }, (_, i) => 'p' + i);
    const expenses = [], transfers = [];
    for (let k = 0; k < ri(1, 25); k++) {
      const amount = ri(1, rnd() < 0.1 ? MAX_MINOR : 100000);
      const who = people.filter(() => rnd() < 0.6); if (!who.length) who.push(people[0]);
      const weights = who.map(() => ri(0, 300)); if (!weights.some(w => w > 0)) weights[0] = 1;
      const parts = allocate(amount, weights);
      const W = weights.reduce((a, b) => a + b, 0);
      if (parts.reduce((a, b) => a + b, 0) !== amount) bad++;
      // each part is floor or ceil of its exact quota
      parts.forEach((x, i) => { const q = Number((BigInt(amount) * BigInt(weights[i])) / BigInt(W)); if (x !== q && x !== q + 1) bad++; });
      if (JSON.stringify(allocate(amount, weights)) !== JSON.stringify(parts)) bad++; // deterministic
      const payer = people[ri(0, people.length - 1)];
      expenses.push({ personal: rnd() < 0.05, payers: [{ p: payer, base: amount }], shares: who.map((p, i) => ({ p, base: parts[i] })) });
    }
    for (let k = 0; k < ri(0, 4); k++) transfers.push({ from: people[ri(0, people.length - 1)], to: people[ri(0, people.length - 1)], base: ri(1, 5000) });
    const b = balances(people, expenses, transfers);
    const nets = people.map(id => ({ id, net: b[id].net }));
    if (nets.reduce((s, x) => s + x.net, 0) !== 0) bad++;
    const moves = settle(nets);
    const res = Object.fromEntries(nets.map(x => [x.id, x.net]));
    for (const m of moves) { if (!(m.amount > 0)) bad++; res[m.from] += m.amount; res[m.to] -= m.amount; }
    if (Object.values(res).some(v => v !== 0)) bad++;
    const nz = nets.filter(x => x.net !== 0).length;
    if (moves.length > Math.max(0, nz - 1)) bad++;
  }
  ok(bad === 0, '400 random trips: parts sum to totals, floor/ceil of quota, deterministic, nets sum to 0, settle clears in at most n-1 moves', bad);

  console.log(failN ? `FAILED: ${failN} of ${pass + failN} checks` : `PASS: all ${pass} checks`);
  return failN === 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(selfTest() ? 0 : 1);
