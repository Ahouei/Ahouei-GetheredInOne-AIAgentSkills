# Server code (generic TypeScript for a Worker + D1)

Shapes taken from a production app; names are generic.

## Errors

```ts
class HttpError extends Error { constructor(public status: number, public code: string) { super(code); } }
const fail = (status: number, code: string): never => { throw new HttpError(status, code); };
// The router turns HttpError into json({ error: code }, status).
```

## Sniffing

```ts
function sniff(b: Uint8Array): 'image/jpeg' | 'image/webp' | 'image/png' | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === 'RIFF'
      && String.fromCharCode(...b.slice(8, 12)) === 'WEBP') return 'image/webp';
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  return null;
}
```

Only return the types you accept; anything else is `null` and refused.

## Reading a JSON base64 upload

```ts
const AVATAR_MAX = 64 * 1024;
const ALLOWED = ['image/jpeg', 'image/webp'];

async function readJsonImage(req: Request, max: number) {
  const b = await req.json().catch(() => ({})) as { mime?: unknown; data?: unknown };
  if (typeof b.data !== 'string' || typeof b.mime !== 'string') fail(400, 'bad_image');
  if ((b.data as string).length > max * 1.4 + 8) fail(413, 'too_big');   // before decoding
  let bin = '';
  try { bin = atob(b.data as string); } catch { fail(400, 'bad_image'); }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (!bytes.length) fail(400, 'bad_image');
  if (bytes.length > max) fail(413, 'too_big');                          // after decoding
  if (!ALLOWED.includes(b.mime as string)) fail(415, 'bad_type');
  if (sniff(bytes) !== b.mime) fail(400, 'bad_image');
  return { mime: b.mime as string, bytes };
}
```

## Reading a raw body (larger files)

```ts
async function readRawImage(req: Request, max: number) {
  const len = Number(req.headers.get('Content-Length') ?? '0');
  if (len > max + 200) fail(413, 'too_big');               // cheap early refusal
  const claimed = (req.headers.get('Content-Type') ?? '').split(';')[0].trim().toLowerCase();
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (!bytes.length) fail(400, 'bad_image');
  if (bytes.length > max) fail(413, 'too_big');            // Content-Length can be absent
  if (!ALLOWED.includes(claimed)) fail(415, 'bad_type');
  if (sniff(bytes) !== claimed) fail(400, 'bad_image');
  return { mime: claimed, bytes };
}
```

CSRF exception, as narrow as possible:

```ts
const raw = method === 'PUT' && /^\/api\/trips\/[^/]+\/expenses\/[^/]+\/receipt$/.test(path)
  && /^image\/(jpeg|webp)\b/i.test(ct);
if (method !== 'GET' && method !== 'DELETE' && !ct.includes('application/json') && !raw)
  return json({ error: 'bad_content_type' }, 415);
```

## Writing: new id, pointer, old one deleted, version bumped, one batch

```ts
function randomId(bytes = 16) {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** Once a slot shows something else, its old upload goes. */
function dropUpload(db: D1Database, old: string | null, next: string | null) {
  return old?.startsWith('u:') && old !== next
    ? [db.prepare('DELETE FROM avatars WHERE id = ?').bind(old.slice(2))] : [];
}

const img = await readJsonImage(req, AVATAR_MAX);
const id = randomId();
const old = (await db.prepare('SELECT avatar FROM users WHERE id = ?').bind(me.id).first<{ avatar: string | null }>())?.avatar ?? null;
await db.batch([
  db.prepare('INSERT INTO avatars (id, owner, trip_id, mime, size, data, created_at) VALUES (?, ?, NULL, ?, ?, ?, ?)')
    .bind(id, me.id, img.mime, img.bytes.length, img.bytes, Date.now()),
  db.prepare('UPDATE users SET avatar = ? WHERE id = ?').bind(`u:${id}`, me.id),
  // every group this account is in shows the new picture on its next poll
  db.prepare('UPDATE trips SET version = version + 1 WHERE id IN (SELECT trip_id FROM trip_members WHERE user_id = ?)').bind(me.id),
  ...dropUpload(db, old, `u:${id}`),
]);
```

For a one-per-parent file (a receipt per expense), use the parent id as the
primary key and `INSERT ... ON CONFLICT(expense_id) DO UPDATE SET ...`, writing
the history row in the same batch.

## Serving

```ts
async function imageGet(db: D1Database, req: Request, id: string) {
  if (!/^[A-Za-z0-9_-]{8,40}$/.test(id)) fail(404, 'not_found');
  const r = await db.prepare('SELECT mime, size, data, created_at FROM avatars WHERE id = ?').bind(id)
    .first<{ mime: string; size: number; data: ArrayBuffer | number[]; created_at: number }>();
  if (!r) fail(404, 'not_found');
  const etag = `"a${r!.created_at}-${r!.size}"`;
  const headers = {
    'Content-Type': r!.mime,                          // the sniffed type stored at upload
    'Cache-Control': 'private, max-age=2592000, immutable',
    ETag: etag, 'Content-Disposition': 'inline', 'X-Content-Type-Options': 'nosniff',
  };
  if (req.headers.get('If-None-Match') === etag) return new Response(null, { status: 304, headers });
  const data = r!.data instanceof ArrayBuffer ? new Uint8Array(r!.data) : new Uint8Array(r!.data);
  return new Response(data, { headers: { ...headers, 'Content-Length': String(data.byteLength) } });
}
```

Call it only after the session check (`401` when signed out). For scoped files
select by `(scope_id, id)` after the scope's access check.

## Purge statements to add

```sql
DELETE FROM avatars WHERE trip_id = ?;                         -- trip purge
DELETE FROM avatars WHERE owner = ? AND trip_id IS NULL;       -- account purge
DELETE FROM avatars WHERE trip_id = ? AND 'u:' || id =
  (SELECT avatar FROM participants WHERE id = ?);              -- one person removed
DELETE FROM receipts WHERE trip_id = ?;                        -- trip purge
```
