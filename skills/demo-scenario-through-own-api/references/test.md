# The demo section of the API test

Run against the local dev server with outside services mocked (for example
`wrangler dev --var TELEGRAM_MOCK:1 --var RESEARCH_MOCK:1`). Clients: `N`
signed out, `D` plain account, `E` a site admin, `A` the owner or another admin.

```js
await section('demo: one scenario with everything in it, made step by step', async () => {
  let r = await N.call('POST', '/admin/demo', { step: 0 }); eq(r.status, 401, 'signed out: refused');
  r = await D.call('POST', '/admin/demo', { step: 0 }); eq([r.status, r.data.error], [403, 'admins_only'], 'plain account: refused');

  r = await E.call('POST', '/admin/demo', { step: 0, lang: 'en' });
  eq([r.status, r.data.next, r.data.done], [200, 1, false], 'step 0 makes the record');
  const id = r.data.trip, total = r.data.total;

  r = await A.call('POST', '/admin/demo', { step: 1, trip: id }); eq(r.status, 404, "another admin cannot continue someone's run");
  r = await E.call('POST', '/admin/demo', { step: 7, trip: id }); eq([r.status, r.data.next], [200, 1], 'out of turn: runs nothing, says what is next');
  r = await E.call('POST', '/admin/demo', { step: 1, trip: id }); eq(r.data.next, 2, 'step 1');
  const v = (await E.call('GET', `/trips/${id}/state`)).data.v;
  r = await E.call('POST', '/admin/demo', { step: 1, trip: id }); eq(r.data.next, 2, 'sent twice: answers with the next one');
  eq((await E.call('GET', `/trips/${id}/state?v=${v}`)).status, 204, 'and writes nothing the second time');

  let bad = null;
  for (let s = 2; s < total && !bad; s++) {
    r = await E.call('POST', '/admin/demo', { step: s, trip: id });
    if (r.status !== 200 || r.data.next !== s + 1) bad = { s, status: r.status, data: r.data };
  }
  check(!bad, 'every step runs', bad);                 // the 409 body names the failing call and code
  eq(r.data.done, true, 'the last step says done');
  r = await E.call('POST', '/admin/demo', { step: total - 1, trip: id }); eq(r.status, 404, 'a finished run cannot continue');
  eq(sql(`SELECT COUNT(*) AS n FROM settings WHERE key = 'demo:${id}'`)[0].n, 0, 'run row gone');
  eq(sql(`SELECT COUNT(*) AS n FROM audit_log WHERE action = 'demo_trip' AND target = '${id}'`)[0].n, 1, 'one audit row');

  // exact content, not "it did not crash"
  const s = (await E.call('GET', `/trips/${id}/state`)).data;
  check(!problems(s).length, 'invariants hold', problems(s));              // e.g. balances sum to zero
  eq(s.participants.length, 10, 'ten people');
  eq(s.participants.filter(p => /^p:/.test(p.avatar || '')).length, 9, 'nine have a preset picture; the maker keeps their own');
  eq([...new Set(s.expenses.map(e => e.mode))].sort(), ['equal', 'exact', 'items', 'nights', 'percent', 'shares'], 'every split mode');
  eq([s.transfers.length, s.pendingPayments.length, s.rejectedPayments.length], [5, 2, 1], 'payments in every status');
  // ... one assertion per feature: totals, fund, orders, plan, house, public link

  // the same scenario in the other language gives the same numbers
  let t2; r = { data: { next: 0, total: 1 } };
  for (let st = 0; st < r.data.total; st = r.data.next) { r = await A.call('POST', '/admin/demo', { step: st, trip: t2, lang: 'fa' }); if (r.status !== 200) break; t2 = r.data.trip; }
  eq(sum((await A.call('GET', `/trips/${t2}/state`)).data.expenses, e => e.base), sum(s.expenses, e => e.base), 'same totals');

  // access rules still apply to the demo record
  eq((await D.call('GET', `/trips/${t2}/state`)).status, 404, 'a non-member cannot open it');
  eq((await A.call('DELETE', `/trips/${t2}`)).status, 200, 'its maker can delete it');
});
```

When you add a feature, add one line in the content block that asserts the
feature's exact effect on the demo record (a count, a status, a total). The
public-share check is a good model for privacy features: open the public page
signed out and assert that no person's name or bank number appears in it.
