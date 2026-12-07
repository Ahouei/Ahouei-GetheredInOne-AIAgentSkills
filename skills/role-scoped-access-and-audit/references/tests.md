# Testing roles over HTTP

Use one HTTP client per role, each with its own cookie jar, against the local
dev server: `N` signed out, `D` a plain user, `G` a guest, `E` a site admin who
is a member of nothing of anyone else's, `A` the owner (the dev server's
`OWNER_EMAIL` var), `X` a user who is in no record.

## A refusal helper that checks the code, not only the status

```js
async function refuse(client, method, path, body, status, code, label, headers) {
  const r = await client.call(method, path, body, headers);
  eq([r.status, r.data && r.data.error], [status, code], label);
}
```

A test that checks only `403` passes when the refusal comes from the wrong
rule (CSRF, content type, a validation error). The code pins the rule.

## Cases that caught real bugs

```js
// a site admin who is not a member: as if the record does not exist
await refuse(E, 'GET', `/trips/${T}/state`, undefined, 404, 'trip_not_found', 'site admin cannot open it');
await refuse(E, 'DELETE', `/trips/${T}`, undefined, 404, 'trip_not_found', 'nor delete it');
// a fresh site admin's panel shows none of anyone else's records
r = await E.call('GET', '/admin/trips'); eq(r.data.trips.length, 0, 'no trip of another account');
// and the bin is invisible to them
// owner-only sections
await refuse(E, 'DELETE', `/admin/users/${uid}`, undefined, 403, 'owner_only', 'site admin cannot delete accounts');
await refuse(E, 'POST', `/admin/trips/${T}/restore`, {}, 403, 'owner_only', 'nor restore');
// inside a record
await refuse(B, 'PUT', `/trips/${T}/participants/${other}/avatar`, { preset: 'cat' }, 403, 'admins_only', 'a member cannot change someone else');
await refuse(X, 'PUT', `/trips/${T}/participants/${p}/avatar`, { preset: 'cat' }, 404, 'trip_not_found', 'a non-member cannot either');
// demotion takes effect at once
await A.call('PATCH', `/trips/${T}/members/${dId}`, { role: 'member' });
await refuse(D, 'PATCH', `/trips/${T}`, { destination: 'x' }, 403, 'admins_only', 'demoted, no admin rights');
// a plain account cannot create records or use admin-only tools
r = await D.call('POST', '/admin/demo', { step: 0 }); eq([r.status, r.data.error], [403, 'admins_only']);
```

## The overview numbers

Create two records as two different admins, then check that each admin's
overview counts only their own, and that the owner's counts include both. Do
the same for any per-day chart series.

## The second client (bot)

Drive the bot through its mock transport for each role and compare its "my
trips" list with `GET /me` for the same account; for the owner, the bot lists
every live record.

## The audit trail

```js
r = await A.call('GET', '/admin/audit?only=trip_delete');
check(r.data.log.some(x => x.target === T && JSON.parse(x.data).keep === 7), 'delete is audited');
r = await A.call('GET', '/admin/audit?only=trip_purge');
check(r.data.log.some(x => x.target === T && x.actor_name === null), 'the cron purge has no actor');
await refuse(E, 'GET', '/admin/audit', undefined, 403, 'owner_only', 'only the owner reads the log');
```
