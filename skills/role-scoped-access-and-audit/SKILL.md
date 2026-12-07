---
name: role-scoped-access-and-audit
description: "Enforces site roles (an owner computed at runtime from a secret, admins, users, password-less guests) and per-record roles behind one access() function, keeps site admins scoped to records they belong to in the app, admin lists, counters and chat bot, and writes an audit_log row atomically with every admin action. Use when adding roles, permissions, an admin panel, admin counts, a bot command, an owner-only action or an audit log. Triggers: RBAC, roles, permissions, owner, admin, guest, access check, 403 or 404, authorization, audit log, multi-tenant scoping."
---

# Role-scoped access and an audit log

Learned on a production Cloudflare Workers + D1 app (for example, a
trip-expenses app with a site owner, site admins, users and guests, and per-trip
owners, admins and members). Two layers of roles, one gate per layer, and an
audit row that cannot be skipped.

## The non-obvious parts first

- **The owner is not a row.** `role = 'owner'` is computed on every request:
  the signed-in email equals the `OWNER_EMAIL` secret (trimmed, lowercased) and
  the account is not a guest. Nothing in the database can make someone owner,
  so a SQL injection, a bad migration or a rogue admin cannot either. Moving
  ownership is a secret change and a redeploy.
- **A site admin is not a super-user over data.** Site admins may create
  records and run parts of the panel, but they open only records they are a
  member of. Only the owner opens any record. This one rule must hold in
  **every** surface: the app's `access()`, the admin panel's lists, the admin
  overview's numbers and charts, and the chat bot's list and open commands.
- **Non-members get 404, not 403.** `access()` answers `404 trip_not_found`
  whether the record does not exist, is in the bin, or exists but the caller is
  not in it. A 403 would confirm that the id is real. Inside a record the caller
  can already see, a missing right is `403 admins_only`. In the admin panel,
  whose existence is no secret, a missing site right is `403 owner_only`.
- **The audit row rides in the same batch.** `audit()` returns a prepared
  statement, not a promise, so it goes into the same `DB.batch` as the change.
  Either both happen or neither does; there is no "forgot to await the log".
- **Two logs, two readers.** Per-record activity (who added an expense) is
  shown to the record's members. The site `audit_log` (who changed a role,
  deleted an account, exported the log) is owner-only. Do not mix them.

## The roles

| Layer | Role | Comes from | Can |
|---|---|---|---|
| Site | owner | `OWNER_EMAIL` secret, at runtime | everything; opens any record; users, settings, deleting any record, the bin, the audit log, integrations |
| Site | admin | `users.role = 'admin'`, never for a guest | create records; admin panel limited to own records; invite plain users |
| Site | user | default | join records by invite or code; cannot create records (`403 admins_create_trips`) |
| Site | guest | `users.guest = 1`, no password, name only | like user; never admin (`400 guests_cannot_be_admin`); can upgrade to a full account |
| Record | owner | `members.role = 'owner'` (creator), or the site owner | delete the record, change member roles |
| Record | admin | `members.role = 'admin'` | manage people, money settings, confirm things |
| Record | member | `members.role = 'member'` | act for themselves |
| Record | linked person | `members.person_id` + `claim_ok` | act *as* that person once a record admin confirmed the pick |

Sign-up, sign-in and guest entry all pass a human check (Turnstile) and a
per-IP or per-email rate limit before any of this matters.

## Core rules

1. One `siteRole(email, dbRole, guest)` function; owner first, then
   `dbRole === 'admin' && !guest`, else user. Never store `'owner'`.
2. One `access(session, recordId)` for every record route (see
   `references/code.md`). It returns `{record, role, personId, claimOk, user}`
   and throws 404. Helpers on top: `isAdmin(a)`, `needAdmin(a)` (403), and
   `sure(a)` (the person this account may act as for money: only once confirmed
   or if admin).
3. The site owner gets `role: 'owner'` from `access()` on any record, member or
   not, so every inner check (`isAdmin`) just works for them.
4. Admin panel entry: signed out `401`, plain user `403 admins_only`, then
   `owner = me.role === 'owner'` and `needOwner()` per owner-only section.
5. Scope every admin query with one predicate:
   `?owner = 1 OR record_id IN (SELECT record_id FROM members WHERE user_id = ?me)`.
   Lists, counts, per-day series, invites ("my invites" unless owner), all of
   them. Mask what admins do not need (emails shown as `a•••@domain`).
6. The bot (or any second client) reuses the same rule: its "my records" query
   uses the account's memberships, widened to all records only for the owner;
   its "open" falls back to staff access only for the owner.
7. Protect the owner: cannot be demoted (`cannot_change_owner`) or deleted
   (`cannot_delete_owner`); nobody deletes themselves from the panel; a record
   owner cannot be removed or demoted by an admin (`AND role != 'owner'` in the
   `UPDATE`/`DELETE`).
8. Audit every site-admin action: `audit(actor, action, target, data)` with
   `at`, `actor_id`, `actor_name` (copied, so it survives the actor's purge),
   `action` code, `target` id, JSON `data`. System jobs use actor NULL.
   Exporting or reading the log in bulk is itself an action (`audit_export`).
9. Secrets in audit data: never. Log "key set (hint ...1234)", not the key.

## Procedure for a new endpoint

1. Decide the layer: record route (goes through `access()`) or site route (goes
   through the admin entry).
2. Write the role check as the first line after parsing: `needAdmin(a)`,
   `if (a.role !== 'owner') fail(403, 'owner_only')`, or `needOwner()`.
3. If it lists or counts records, add the scope predicate. If it shows users,
   decide what an admin may see and mask the rest.
4. Put the change and `audit(...)` (site action) or `activity(...)` (record
   action) in one `DB.batch`; bump the record version if clients poll.
5. Add the action code and its label in every UI language, so the log reads as
   words.
6. Tests: a row per role in the matrix below, each asserting status and code.

## Test matrix (each refusal asserts both status and error code)

| Caller | Record they are in | Record they are not in | Owner-only panel action |
|---|---|---|---|
| signed out | 401 | 401 | 401 |
| guest / user, member | allowed per record role | 404 | 403 `admins_only` (panel) |
| site admin, member | allowed per record role | **404** (open, write, delete) | 403 `owner_only` |
| site admin | panel lists only their records; counts only theirs; does not see the bin | | |
| owner | allowed | allowed (opens any) | allowed |

Also: a record member without the record role gets `403 admins_only`; a demoted
record admin loses rights at once; the audit log shows each owner action newest
first with the right actor; the bot lists for a site admin exactly what the app
lists. See `references/tests.md`.

## Pitfalls

- **Checking `user.role === 'admin'` inside record routes.** That gives site
  admins every record. Use the record role from `access()`.
- **Scoping the list but not the counters.** The overview's "trips: 412" leaks
  the size of the site to a site admin. Every aggregate takes the predicate.
- **A second client with its own idea of access.** The bot once had a comment
  saying admins see every trip while its code said owner only; the test is the
  truth. Share the rule, test both surfaces.
- **403 for non-members** leaks existence and invites id guessing.
- **Logging after the change with a separate `await`.** A failure between the
  two leaves an unlogged action. Same batch.
- **Storing the owner flag** "for convenience". It becomes the thing an attacker
  changes.
- **Trusting a client-sent role** or a hidden field. Roles come only from the
  session row and the membership row.

## Before calling it done

- [ ] Every record route starts with `access()`; non-members get 404
- [ ] Every owner-only action calls `needOwner()`; tested with a site admin (403)
- [ ] Every admin list, count and chart takes the scope predicate; tested with a fresh admin who sees zero records of others
- [ ] The bot (or other client) lists and opens the same records as the app for each role
- [ ] Every site-admin action writes `audit_log` in the same batch; system actions have NULL actor
- [ ] Owner cannot be demoted or deleted; record owner cannot be removed by an admin
- [ ] New action codes have labels in every UI language
