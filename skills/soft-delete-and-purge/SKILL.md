---
name: soft-delete-and-purge
description: "Implements two-step deletion for accounts and top-level records in a Cloudflare Worker + D1 (or any SQL) app: mark deleted_at, hide everywhere at once, keep 7 days in the owner's bin with restore and remove-now, then an hourly cron purges in small atomic batches with audit rows. Use when adding delete, restore, trash or recycle bin, account deletion, retention, a scheduled cleanup job, or any new query that finds users or top-level records. Triggers: soft delete, deleted_at, bin, trash, restore, undo delete, purge, retention, cron, scheduled handler, GDPR erase, orphan rows, cascade."
---

# Soft delete, bin, and hourly purge

Learned on a production Cloudflare Workers + D1 app (for example, a
trip-expenses app where an account or a whole trip can be deleted). Deleting is
two steps: **mark** (instant, reversible) and **purge** (later, final).

## The non-obvious parts first

- **Mark only the root.** Deleting a trip sets `trips.deleted_at` and touches
  nothing else: expenses, people, photos, plans stay exactly as they were. Every
  way in goes through the root, so filtering the root hides everything. Restore
  is then one `UPDATE ... SET deleted_at = NULL`, and the restored state is
  byte-for-byte what it was (the test compares the whole state apart from its
  version number).
- **The filter lives in the doors, not in every child query.** For a trip: the
  one `access()` function, the join-by-code lookup, the public share page, the
  bot's trip list, the admin lists and counters. For an account: the session
  lookup (`JOIN users u ... AND u.deleted_at IS NULL`), sign-in, password reset,
  the bot's account lookup. Child queries reached only through a door need no
  filter.
- **Sessions are kept but ignored.** Because the session query joins on
  `u.deleted_at IS NULL`, a deleted account is signed out everywhere on its next
  request, and a restore brings the same sessions back. At purge the rows go by
  `ON DELETE CASCADE` (or an explicit `DELETE`).
- **Purge hands work on before deleting.** A purged account's trips are given to
  an heir (whoever deleted it, else the site owner) in the same batch, so no
  record is left without an owner. If no heir exists the purge waits.
- **The cron is a state query, not a queue.** "Rows with `deleted_at` older than
  the window, `LIMIT 5`." Running it twice, late, or concurrently does no harm;
  whatever is left is picked up next hour.
- **Bump the version on delete and restore** so polling clients learn at once
  (they get the 404 or the data back).

## Core rules

1. Columns: `deleted_at INTEGER` (ms) and `deleted_by TEXT` on each root table.
   Add them in a new migration.
2. One constant: `RESTORE_MS = 7 * 86400_000`. The API returns `keepDays` and
   per row `purge_at = deleted_at + RESTORE_MS`, so the UI never hardcodes 7.
3. Delete is idempotent: `UPDATE ... WHERE id = ? AND deleted_at IS NULL`.
   Deleting something already in the bin answers `200` and changes nothing.
4. "Remove now" (`DELETE ...?now=1`) works only on something already in the bin
   (`400 bad_input` on a live one): no single request can destroy live data.
5. Restore, remove-now and seeing the bin are owner-only (`403 owner_only` for a
   site admin). A site admin's lists simply leave binned rows out.
6. A binned row cannot be edited (`400`): restore it first.
7. Every step writes an audit row **in the same batch**: `*_delete` (with
   `keep` days), `*_restore`, `*_purge`. The cron's purge has actor NULL, shown
   as "system".
8. **Every new query that finds a user or a root record filters
   `deleted_at IS NULL`.** Write this rule in the project's agent notes.
9. Unique keys stay taken while in the bin (email reuse is refused until the
   purge). This is deliberate: a restore must never collide. If reuse matters
   more, use a partial unique index `WHERE deleted_at IS NULL` and make restore
   fail with `409` on a clash.

## Procedure

1. Migration: add `deleted_at`, `deleted_by` to roots; make sure child tables
   either cascade from the root or are listed in the purge.
2. Write the door filters (see `references/queries.md`), then grep:
   ```bash
   grep -nE "FROM (users|trips)\b" src/*.ts | grep -v "deleted_at"
   ```
   Read every hit: it is either reached only through a filtered door, an
   owner-only bin view, or a bug.
3. Delete endpoint: mark, bump version, audit, one batch. Return
   `{ ok: true, purgeAt }`.
4. Restore endpoint (owner): clear both columns, bump version, audit.
5. Purge function per root: one `DB.batch` deleting children first (or relying
   on cascades), uploads included, then the root, then the audit row. One batch
   means a failure leaves nothing half-deleted.
6. `purgeDue()`: select a few due rows per root, purge each, return the count.
7. Wire it into `scheduled()` with its own `catch`, so one failing job does not
   stop the others:
   ```ts
   async scheduled(_c, env, ctx) {
     ctx.waitUntil(purgeDue(env).catch(e => console.error('purge', e)));
     ctx.waitUntil(otherJob(env).catch(e => console.error('other', e)));
   }
   ```
   and `"triggers": { "crons": ["7 * * * *"] }` in the wrangler config (an
   odd minute, off the top-of-the-hour rush; the reference app uses `:07`).
8. Expose `purgeDue` on a **test-only** route guarded by a mock flag
   (`if (env.SOME_MOCK)`), so tests can run the hourly job on demand.
9. Tests (`references/tests.md`).

## Child-level soft delete is a different thing

Rows inside a root (an expense, a payment) can also have `deleted_at`, shown in
an "undo" list for 7 days. Those are history, not bin: restore after the
window answers `410 restore_expired`, and the rows are purged only with their
root. Their queries *do* need the filter (balances must ignore deleted
expenses), because they are reached through the open door.

## Pitfalls

- **Cascading the soft delete to children.** Restore then has to guess which
  children were deleted before and which by the cascade. Mark the root only.
- **One new query without the filter** (a counter, a bot list, a join lookup)
  silently resurrects deleted data. The grep and a test per door catch it.
- **Purging accounts before re-homing their records.** Foreign keys fail, or
  records lose their owner. Hand over in the same batch.
- **A purge loop without a limit.** A backlog (or a bug that bins a thousand
  rows) makes one cron run exceed CPU or D1 limits and fail every hour. Small
  `LIMIT`, and the rest waits.
- **Purge in many separate statements.** A crash in the middle leaves orphans.
  Use one `DB.batch` (D1 runs it as a transaction).
- **Forgetting uploads.** BLOB rows or R2 objects keyed by the root must be in
  the purge (R2 cannot join a D1 transaction: delete objects after the batch
  succeeds, and tolerate a missing object).
- **Deleting the owner, or yourself.** Refuse with `400 cannot_delete_owner`.
- **Comparing `deleted_at < cut` without an index** on large tables; add one if
  the table is big.

## Before calling it done

- [ ] Delete: row disappears for every door (app, share link, join code, bot, admin lists, counters)
- [ ] Deleted account: its open session gets `401` at once; sign-in refused
- [ ] Owner sees it in the bin with `deleted_by` and `purge_at`; a site admin does not
- [ ] Restore brings back exactly the same state (compare minus version); sessions work again
- [ ] Restore twice: `400`; edit while binned: `400`; remove-now on a live row: `400`
- [ ] Hourly job leaves a 6-day-old row, removes an 8-day-old one, audits it with no actor
- [ ] After purge: zero rows with that id in every table that has the id column
- [ ] A purged account's records now belong to the heir
- [ ] Audit log shows create, delete, restore, delete, purge in order
- [ ] `grep` for unfiltered `FROM users|trips` reviewed
