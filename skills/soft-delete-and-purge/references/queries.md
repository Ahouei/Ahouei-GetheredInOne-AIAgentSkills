# Queries and functions (generic, Worker + D1)

## The doors

```ts
// Session: a deleted account is signed out on its next request; restore revives it.
const row = await db.prepare(
  `SELECT s.expires_at, u.* FROM sessions s JOIN users u ON u.id = s.user_id
   WHERE s.token_hash = ? AND u.deleted_at IS NULL`).bind(hash).first();

// Sign-in
await db.prepare('SELECT ... FROM users WHERE email = ? AND guest = 0 AND deleted_at IS NULL').bind(e).first();

// The one access check every trip route uses
const t = await db.prepare(
  `SELECT t.*, m.role FROM trips t JOIN trip_members m ON m.trip_id = t.id AND m.user_id = ?
   WHERE t.id = ? AND t.deleted_at IS NULL`).bind(userId, tripId).first();
if (!t) fail(404, 'trip_not_found');

// Counters and lists: the same filter
`SELECT COUNT(*) FROM trips WHERE deleted_at IS NULL AND (...)`
`SELECT COUNT(*) FROM trip_members m JOIN trips t ON t.id = m.trip_id AND t.deleted_at IS NULL WHERE m.user_id = u.id`
```

Child rows (expenses, people, plan rows) are reached only after the access
check, so they need no trip filter.

## Mark, restore

```ts
const RESTORE_MS = 7 * 86400_000;

async function deleteTrip(db, id, actor, name) {
  await db.batch([
    db.prepare('UPDATE trips SET deleted_at = ?, deleted_by = ?, version = version + 1 WHERE id = ? AND deleted_at IS NULL')
      .bind(Date.now(), actor.id, id),
    audit(db, actor, 'trip_delete', id, { name, keep: RESTORE_MS / 86400_000 }),
  ]);
}
async function restoreTrip(db, id, actor, name) {
  await db.batch([
    db.prepare('UPDATE trips SET deleted_at = NULL, deleted_by = NULL, version = version + 1 WHERE id = ?').bind(id),
    audit(db, actor, 'trip_restore', id, { name }),
  ]);
}
```

`audit()` returns a prepared statement (not a promise), so it joins the batch.

## Purge

```ts
async function purgeTrip(db, id, actor /* null for the cron */, name) {
  await db.batch([
    db.prepare('DELETE FROM expense_shares WHERE expense_id IN (SELECT id FROM expenses WHERE trip_id = ?)').bind(id),
    db.prepare('DELETE FROM receipts WHERE trip_id = ?').bind(id),
    db.prepare('DELETE FROM expenses WHERE trip_id = ?').bind(id),
    // ... every table with trip_id, grandchildren before children
    db.prepare('DELETE FROM avatars WHERE trip_id = ?').bind(id),
    db.prepare('DELETE FROM trip_members WHERE trip_id = ?').bind(id),
    db.prepare('DELETE FROM trips WHERE id = ?').bind(id),
    audit(db, actor, 'trip_purge', id, { name }),
  ]);
}

/** Its records go to `heir` first, so none is left without an owner. */
async function purgeUser(db, target, heir, actor) {
  await db.batch([
    db.prepare('UPDATE trips SET created_by = ? WHERE created_by = ?').bind(heir, target.id),
    db.prepare(`INSERT INTO trip_members (trip_id, user_id, role, joined_at)
      SELECT trip_id, ?, 'owner', ? FROM trip_members WHERE user_id = ? AND role = 'owner'
      ON CONFLICT(trip_id, user_id) DO UPDATE SET role = 'owner'`).bind(heir, Date.now(), target.id),
    db.prepare('DELETE FROM private_notes WHERE user_id = ?').bind(target.id),
    db.prepare('DELETE FROM avatars WHERE owner = ? AND trip_id IS NULL').bind(target.id),
    db.prepare('DELETE FROM users WHERE id = ?').bind(target.id),   // sessions cascade
    audit(db, actor, 'user_purge', target.id, { name: target.name }),
  ]);
}

/** Hourly. A few at a time; the rest waits an hour. */
async function purgeDue(db, ownerEmail): Promise<number> {
  const cut = Date.now() - RESTORE_MS;
  let n = 0;
  const trips = (await db.prepare('SELECT id, name FROM trips WHERE deleted_at IS NOT NULL AND deleted_at < ? LIMIT 5')
    .bind(cut).all()).results;
  for (const t of trips) { await purgeTrip(db, t.id, null, t.name); n++; }
  const users = (await db.prepare('SELECT id, name, deleted_by FROM users WHERE deleted_at IS NOT NULL AND deleted_at < ? LIMIT 5')
    .bind(cut).all()).results;
  for (const u of users) {
    // Heir: whoever deleted it (if still live), else the site owner.
    const heir = await db.prepare(`SELECT id FROM users WHERE deleted_at IS NULL AND id != ?1
        AND (id = ?2 OR (guest = 0 AND lower(email) = ?3)) ORDER BY (id = ?2) DESC LIMIT 1`)
      .bind(u.id, u.deleted_by ?? '', ownerEmail.trim().toLowerCase()).first();
    if (!heir) continue;            // nobody to hand over to: it waits
    await purgeUser(db, u, heir.id, null); n++;
  }
  return n;
}
```

## The bin view (owner) and the admin view

```ts
// owner sees binned rows too, with purge_at; a site admin's list leaves them out
`SELECT ... FROM users u ${owner ? '' : 'WHERE u.deleted_at IS NULL'}`
rows.map(u => ({ ...u, purge_at: u.deleted_at ? u.deleted_at + RESTORE_MS : null }))
```

## Endpoint shapes

| Request | Who | Effect |
|---|---|---|
| `DELETE /api/admin/users/:id` | owner | mark; `{ ok, purgeAt }`; already binned: `200`, no change |
| `DELETE /api/admin/users/:id?now=1` | owner | purge, only if binned (else `400`) |
| `POST /api/admin/users/:id/restore` | owner | clear; not binned: `400` |
| `DELETE /api/trips/:id` | the record's owner role | mark |
| `DELETE /api/admin/trips/:id[?now=1]`, `POST .../restore` | owner | as for users |
