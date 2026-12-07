# Code shapes (generic TypeScript, Worker + D1)

## Site role, computed

```ts
type SiteRole = 'owner' | 'admin' | 'user';
function siteRole(env: Env, email: string, dbRole: string, guest: number): SiteRole {
  if (!guest && env.OWNER_EMAIL && email.toLowerCase() === env.OWNER_EMAIL.trim().toLowerCase()) return 'owner';
  return dbRole === 'admin' && !guest ? 'admin' : 'user';
}
```

Called when the session row is turned into the request's `User`, so every
handler sees the computed role. The session query itself filters
`u.deleted_at IS NULL`.

## The one record gate

```ts
type Access = { record: RecordRow; role: string; personId: string | null; claimOk: boolean; user: User };

async function access(env: Env, s: Session, id: string): Promise<Access> {
  const row = await env.DB.prepare(
    `SELECT t.*, m.role, m.person_id, m.claim_ok FROM records t
       JOIN members m ON m.record_id = t.id AND m.user_id = ?
     WHERE t.id = ? AND t.deleted_at IS NULL`).bind(s.user.id, id).first();
  if (row) return { record: row, role: s.user.role === 'owner' ? 'owner' : row.role,
                    personId: row.person_id, claimOk: !!row.claim_ok, user: s.user };
  if (s.user.role === 'owner') {
    // Only the site owner opens a record without being a member. A site admin does not.
    const t = await env.DB.prepare('SELECT * FROM records WHERE id = ? AND deleted_at IS NULL').bind(id).first();
    if (t) return { record: t, role: 'owner', personId: null, claimOk: true, user: s.user };
  }
  return fail(404, 'not_found');           // missing, binned, or not yours: same answer
}
const isAdmin = (a: Access) => a.role === 'owner' || a.role === 'admin';
function needAdmin(a: Access) { if (!isAdmin(a)) fail(403, 'admins_only'); }
/** Who this account may act as where money is concerned: its person, once confirmed. */
const sure = (a: Access) => (isAdmin(a) || a.claimOk ? a.personId : null);
```

## Admin panel entry and scoping

```ts
async function adminRoutes(c: Ctx) {
  const s = c.s ?? fail(401, 'signed_out');
  const me = s.user;
  if (me.role === 'user') fail(403, 'admins_only');
  const owner = me.role === 'owner';
  const needOwner = () => { if (!owner) fail(403, 'owner_only'); };
  // ...
  // Lists and every number about records use the same predicate:
  const scoped = `(?1 = 1 OR id IN (SELECT record_id FROM members WHERE user_id = ?2))`;
  env.DB.prepare(`SELECT COUNT(*) AS n FROM records WHERE deleted_at IS NULL AND ${scoped}`).bind(owner ? 1 : 0, me.id);
  // Owner sees binned rows too; others do not:
  // WHERE ?1 = 1 OR (t.deleted_at IS NULL AND t.id IN (SELECT record_id FROM members WHERE user_id = ?2))
}
```

## Audit as a statement

```ts
function audit(env: Env, actor: User | null, action: string, target: string | null, data: unknown = null) {
  return env.DB.prepare('INSERT INTO audit_log (at, actor_id, actor_name, action, target, data) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(Date.now(), actor?.id ?? null, actor?.name ?? null, action, target, data == null ? null : JSON.stringify(data));
}

await env.DB.batch([
  env.DB.prepare('UPDATE users SET role = ? WHERE id = ?').bind(role, target.id),
  audit(env, me, 'user_role', target.id, { name: target.name, role }),
]);
// a lone action (e.g. an export): await audit(env, me, 'audit_export', null, { rows }).run();
```

Schema:

```sql
CREATE TABLE audit_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL,
  actor_id TEXT, actor_name TEXT, action TEXT NOT NULL, target TEXT, data TEXT);
CREATE INDEX audit_at ON audit_log(at);
CREATE INDEX audit_actor ON audit_log(actor_id);
```

## Reading the log (owner only)

Server-side filters, keyset pagination by id, and a total on the first page:

- `q` text matched with `LIKE ... ESCAPE '\'` (escape `%`, `_`, `\`) against actor
  name, data and target, OR'd with `actions` (codes whose translated label matched
  the text in the browser, so people search in their own language)
- `only` (a family of codes), `actor` (an id, or `system` for `actor_id IS NULL`),
  `from`/`to` (ms), `before` (id, for the next page), `limit` (50; up to 1000 for export)
- Validate codes with `/^[a-z0-9_]{1,40}$/` and cap the list length before
  building `IN (?, ?, ...)`.
- A CSV export built in the browser: UTF-8 with a BOM, and prefix a cell that
  starts with `= + - @` with an apostrophe (formula injection).

## Typical action codes

`signup`, `guest_upgrade`, `user_create`, `user_role`, `user_rename`,
`user_password`, `user_sign_out`, `user_delete`, `user_restore`, `user_purge`,
`trip_create`, `trip_delete`, `trip_restore`, `trip_purge`, `invite_create`,
`invite_revoke`, `settings`, `ai_config`, `ai_key_set`, `audit_export`,
`demo_trip`, integration connects and disconnects.
