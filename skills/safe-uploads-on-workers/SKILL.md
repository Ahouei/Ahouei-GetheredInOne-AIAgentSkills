---
name: safe-uploads-on-workers
description: "Accepts, stores and serves user images (avatars, receipt photos, attachments) safely in a Cloudflare Worker with D1 BLOBs or R2: shrink and crop in the browser, re-check the real type from magic bytes, cap the size, serve with nosniff and private immutable caching, and delete replaced or orphaned files. Use when adding a profile picture, photo or receipt upload, an image endpoint, a BLOB column, or when deciding D1 versus R2. Triggers: upload, avatar, profile photo, receipt photo, attachment, image, BLOB, R2, base64, magic bytes, content-type, nosniff, crop, resize, canvas, toBlob."
---

# Safe image uploads on Workers + D1

Learned on a production Cloudflare Workers + D1 app (a trip-expenses PWA with
avatars up to 64 KB and receipt photos up to 400 KB, both stored as D1 BLOBs).
The server trusts nothing the browser says about a file; the browser does the
expensive shrinking so the server only has to check and store.

## The non-obvious parts first

- **Shrink on the client, cap on the server.** A phone photo is 3-12 MB. Decode
  it already scaled down, draw it on a canvas, re-encode as JPEG, and loop with
  smaller size and lower quality until it fits a budget a little *under* the
  server cap (60 KB for a 64 KB cap; 380 KB for 400 KB). The server cap stays
  the real rule; the client loop only avoids round trips.
- **The client's mime is a claim, not a fact.** Accept only an allow-list
  (`image/jpeg`, `image/webp`), then sniff the first bytes and refuse unless the
  sniffed type equals the claim. Store and serve the sniffed type.
- **Never accept SVG or HTML.** SVG is XML with `<script>`; served from your
  origin it runs as your origin. The allow-list excludes it, and the magic-byte
  check would too. Preset icons that *are* SVG ship as static files you wrote,
  never as uploads.
- **An upload is immutable; a change makes a new id.** Then the GET can be
  `Cache-Control: private, max-age=2592000, immutable` with an ETag, and nothing
  ever needs cache busting. The old row is deleted in the same batch that points
  the owner at the new one.
- **Ids are random and unguessable** (16 random bytes, base64url), checked
  against a strict regex before any query, and the GET still needs a session.
- **Orphans are a correctness bug, not housekeeping.** Every path that stops
  pointing at an upload (replace, clear, delete the person, purge the trip or
  account) deletes it in the same `DB.batch`. A test counts leftover rows.

## Core rules

1. Allow-list the types. JPEG and WebP cover photos; PNG only if you need
   transparency (the reference app refuses PNG for avatars with `415`).
2. Sniff magic bytes on the server:
   - JPEG: `FF D8 FF`
   - PNG: `89 50 4E 47 0D 0A 1A 0A`
   - WebP: `RIFF` at 0..3 and `WEBP` at 8..11
   - Refuse anything else, and refuse a mismatch between claim and bytes.
3. Cap twice: before decoding (Content-Length, or base64 string length about
   `cap * 1.4`) and after decoding (byte length). Use distinct error codes:
   `413 avatar_too_big`, `415 <type>_type`, `400 bad_image` (not base64, empty,
   bytes do not match).
4. Serve with: `Content-Type` from the stored sniffed type,
   `X-Content-Type-Options: nosniff`, `Content-Disposition: inline`, an ETag,
   a `304` on `If-None-Match`, and `Cache-Control: private` (never `public`:
   shared caches must not keep a person's face or a receipt).
5. Authorize the GET. Avatars: signed in (`401 signed_out` otherwise) plus an
   unguessable id handed only to people who share a group with the owner.
   Receipts: the full trip `access()` check, looked up by `(trip_id, expense_id)`
   so an id from another trip is a 404.
6. One owner per upload. Store `owner` (the account that uploaded) and the
   parent scope (`trip_id`, or NULL for an account picture) so purges can find
   them with one indexed `DELETE`.
7. Every write that changes what a client shows bumps the parent's version (see
   the `versioned-state-sync` pattern if the app polls).

## Procedure

1. **Schema** (new migration, never edit an applied one):
   ```sql
   CREATE TABLE avatars (
     id TEXT PRIMARY KEY, owner TEXT NOT NULL, trip_id TEXT,
     mime TEXT NOT NULL, size INTEGER NOT NULL, data BLOB NOT NULL,
     created_at INTEGER NOT NULL);
   CREATE INDEX avatars_trip ON avatars (trip_id);
   CREATE INDEX avatars_owner ON avatars (owner);
   ALTER TABLE users ADD COLUMN avatar TEXT;  -- 'p:<preset>' | 'u:<id>' | NULL
   ```
   A tagged value (`p:` preset file, `u:` upload) lets one column hold either,
   and lets the server validate presets against a fixed key list (a preset key
   is never a path: `'../x'` is `400`).
2. **Client** (`references/client-crop.md`): centred square crop at 256 px,
   JPEG 0.86, step down 15% in size and 0.08 in quality up to five times;
   free the canvas (`c.width = 0`) afterwards (iOS keeps the memory).
3. **Transport.** Pick per endpoint and refuse the other:
   - JSON `{mime, data: base64}` keeps the usual CSRF rule ("state changes need
     `Content-Type: application/json`") intact. Costs about 33% more bytes. Fine
     for a 64 KB avatar.
   - Raw body (`Content-Type: image/jpeg`, `fetch(url, {method: 'PUT', body: blob})`)
     for larger files. Make the CSRF exception as narrow as possible: one method,
     one path shape, one content-type regex. The reference app allows raw only on
     the receipt `PUT`, and its test checks that a raw body to the avatar route
     gets `415 bad_content_type`.
   - Multipart adds parsing for no gain when there is one file per request.
4. **Server** (`references/server-code.md`): parse, cap, decode, sniff, insert
   with a fresh random id, and in the same batch update the pointer, delete the
   previous upload, write history or activity, and bump the version.
5. **GET handler**: validate the id shape, select by id (plus scope for scoped
   files), return 304 on a matching ETag, else the bytes with the headers above.
6. **Purges**: add `DELETE FROM avatars WHERE trip_id = ?` to the trip purge and
   `DELETE FROM avatars WHERE owner = ? AND trip_id IS NULL` to the account
   purge. Deleting one person in a group deletes that person's upload too.
7. **Tests**: see the checklist; every refusal asserts status *and* code.

## D1 BLOB or R2?

| | D1 BLOB | R2 |
|---|---|---|
| Fits | small files (avatars, shrunk receipts, under a few hundred KB) | photos at full size, PDFs, anything over about 1 MB |
| Atomic with the row that points at it | yes, same `batch` | no: write object, then row; clean up on failure |
| Limits | per-row size cap (about 2 MB at time of writing) and total DB size count against you | object size effectively unlimited for this use |
| Backups / Time Travel | included with the database | separate |
| Serving | through the Worker, with your auth | through the Worker (keep private), or signed URLs |

Start in D1 when the client can guarantee small files; move to R2 when they
outgrow it. Check the current D1 limits before relying on a number.

## Pitfalls

- **Trusting `file.type` or the request mime.** A renamed `.html` claims
  `image/jpeg`. Sniff.
- **Sniffing but serving the claimed type.** Store the sniffed one; with
  `nosniff` the browser then cannot reinterpret it.
- **`public` cache headers** on private images: a CDN or shared proxy keeps them
  for other users.
- **Mutable URLs with long caching.** If the same id can get new bytes, clients
  keep the old picture for a month. New bytes, new id. (Receipts in the
  reference app are one-per-expense and replaced in place, so they use a short
  `private, max-age=86400` and a `?v=<created_at>` query from the state instead.)
- **`String.fromCharCode(...bytes)` on a large array** throws (argument limit).
  Convert in 32 KB chunks on the client; on the server decode with `atob` into a
  `Uint8Array` loop.
- **D1 returns a BLOB as `ArrayBuffer` or `number[]`** depending on the path;
  normalize with `r.data instanceof ArrayBuffer ? new Uint8Array(r.data) : new Uint8Array(r.data)`.
- **Deleting the pointer but not the blob** (or the reverse). Do both in one batch.
- **Decoding at full camera resolution** can crash a phone tab. Read the size
  from the header first and ask `createImageBitmap` for a `resizeWidth`; fall
  back to an `<img>` from a `data:` URL (allowed by most CSPs for images).
- **No per-user limit.** The reference app bounds storage structurally (one
  upload per avatar slot, one receipt per expense, old ones deleted) and rate
  limits only sign-in style routes. If uploads are not one-per-slot, add a
  count-in-window limiter (`attempts` table, `429 too_many`).

## Before calling it done

- [ ] Allow-listed types only; SVG, PNG-if-unwanted, GIF, HTML refused with the right code
- [ ] Bytes that do not match the claimed type: `400 bad_image`; non-base64: `400`
- [ ] Exactly the cap accepted, cap + 1 byte refused (`413`)
- [ ] GET: signed out `401`, malformed id `404`, wrong scope `404`
- [ ] GET headers: sniffed `Content-Type`, `nosniff`, `private`, ETag, `304` on revalidation
- [ ] The bytes come back unchanged
- [ ] Replacing and clearing delete the old upload (GET of the old id is `404`)
- [ ] Purging the parent leaves zero rows (count in the test)
- [ ] Version bumped on every change; the client shows the new picture on next poll
- [ ] Raw-body exception (if any) is limited to one route and tested from the others
