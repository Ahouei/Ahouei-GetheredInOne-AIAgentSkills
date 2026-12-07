# Testing soft delete and purge over HTTP

The reference app tests everything through its HTTP API against `wrangler dev`
with a local D1, plus a small helper that runs SQL on the local database
(`wrangler d1 execute <db> --local --json --command ...`).

## Run the hourly job on demand

Add a route that exists only when a mock flag is set (for example
`wrangler dev --var SOME_MOCK:1`) and calls `purgeDue()`; return the count.
Never expose it without the flag.

## Age a row instead of waiting a week

```js
d1(`UPDATE trips SET deleted_at = ${Date.now() - 6 * 86400000} WHERE id = '${T}'`);
await runHourlyJob();
eq(d1(`SELECT COUNT(*) AS n FROM trips WHERE id = '${T}'`)[0].n, 1, 'after six days it stays');
d1(`UPDATE trips SET deleted_at = ${Date.now() - 8 * 86400000} WHERE id = '${T}'`);
check((await runHourlyJob()).purged >= 1, 'after a week it goes');
```

## Restore gives back exactly the same thing

```js
const before = (await A.call('GET', `/trips/${T}/state`)).data;
await A.call('DELETE', `/trips/${T}`);
await A.call('POST', `/admin/trips/${T}/restore`, {});
const after = (await A.call('GET', `/trips/${T}/state`)).data;
const strip = o => { const c = structuredClone(o); delete c.v; delete c.now; return c; };
eq(strip(after), strip(before), 'everything is back as it was');
check(after.v > before.v, 'delete and restore bumped the version');
```

Build the record with every feature first (children, uploads, plans, shares),
so the comparison covers them.

## No row left behind, found from the schema

Do not hand-list tables: ask SQLite which tables have the id column, so a table
added next month is covered automatically.

```js
const tables = d1(`SELECT m.name FROM sqlite_master m WHERE m.type = 'table'
  AND EXISTS (SELECT 1 FROM pragma_table_info(m.name) WHERE name = 'trip_id')`).map(x => x.name)
  .filter(n => n !== 'usage_log');            // tables that keep the id on purpose
const row = d1('SELECT ' + tables.map(t => `(SELECT COUNT(*) FROM ${t} WHERE trip_id = '${T}') AS ${t}`).join(', '))[0];
eq(Object.entries(row).filter(([, n]) => n > 0), [], 'no rows left with the trip id');
// grandchildren keyed by a child id:
eq(d1(`SELECT COUNT(*) AS n FROM expense_shares WHERE expense_id NOT IN (SELECT id FROM expenses)`)[0].n, 0, 'no orphans');
```

## Per-door checks after a delete

- the record's state: `404`; writes to it: `404`
- the public share link: `404` (and `200` again after restore)
- the join code: `404`
- "my list": not listed; admin list for a site admin: not listed; owner: listed with `purge_at`
- deleted account: its existing cookie gets `401` on the next call; sign-in refused;
  after restore the **same** cookie works

## Audit trail

```js
r = await A.call('GET', '/admin/audit?actor=' + ownerId + '&q=' + name);
eq(r.data.log.map(x => x.action), ['user_purge', 'user_delete', 'user_restore', 'user_delete', 'user_create']);
```

and the cron's purge row has `actor_name === null`.
