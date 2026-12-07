---
name: open-licence-icon-sourcing
description: "Finds, licence-checks, extracts and ships free emoji, icon and avatar sets (Fluent Emoji, Twemoji, Noto, OpenMoji, Iconify packages) as small static SVGs with recorded attribution, safe serving, and a letter fallback. Use when adding avatar presets, emoji pictures or an icon set to an app, when asked whether an icon, emoji, image or skill can be reused or republished, or when handling user-uploaded profile pictures next to bundled SVGs."
---

# Open-licence icon and emoji sourcing

Learned while adding 20 avatar presets to a production Cloudflare Workers PWA (for example, a trip-expenses
app): people, animals, fantasy and mood faces that a person picks for their account or for a traveller, next to
an uploaded photo or a coloured first letter.

## The non-obvious rules (read these first)

1. **No licence means no permission.** A repository, icon pack, image or Claude skill without a licence file is
   "all rights reserved", however public it looks. It may be read and learned from; it may not be copied into a
   product or republished in a public repository. Skip it or ask the author.
2. **The drawing's licence is not the code's licence.** Twemoji code is MIT but its graphics are CC BY 4.0
   (credit required). Noto Emoji images are Apache 2.0 while the font is OFL. Check the licence of the files you
   actually ship.
3. **Share-alike spreads.** OpenMoji is CC BY-SA 4.0: derived graphics must carry the same licence. Fine for an
   open project, awkward for a closed one. Decide before you edit the drawings.
4. **Platform emoji are not free.** Apple, Samsung and similar vendor emoji images are proprietary; showing a
   system emoji character is fine, shipping their images is not.
5. **MIT still asks for the notice.** MIT and Apache allow use without visible credit in the UI, but the
   copyright and licence text must travel with copies. A one-line credit in a README is the minimum the project
   did; ship the full licence text as a third-party notices file as well.
6. **Never accept SVG uploads; trust only SVGs you vetted.** An SVG is a document that can hold script and
   external references. Uploads are raster only (JPEG or WebP), with the bytes checked; bundled SVGs are
   reviewed once at extraction time.
7. **Use the package, not the website.** Icon sites wrap downloads in their own terms. The Iconify JSON npm
   packages (`@iconify-json/<set>`) carry the upstream drawings plus an `info.json` with author and SPDX licence
   id, so the licence check is mechanical.

## Choosing a set

Weigh these before falling in love with a style:

- **Licence of the drawings** (first, always): see `references/licences.md`.
- **Legibility at the real size**: avatars are drawn at 22-40 px. Flat styles with bold shapes survive; 3D or
  detailed styles turn into blobs. Check in both light and dark backgrounds.
- **Coverage**: people in several ages and skin tones, animals, neutral faces. One set for everything keeps the
  style consistent; mixing sets looks cheap.
- **Format**: SVG with a fixed viewBox (no fonts, no external references) scales cleanly and stays small.
  Raster sets need 2x and 3x files.
- **Culture**: pick presets that suit every audience of the app; avoid gestures, flags and religious symbols as
  defaults; offer a photo upload for people who want to show themselves.

## What the project chose, and why

- **Set:** Microsoft Fluent Emoji Flat, MIT. Friendly, consistent flat style that stays legible at 22-32 px,
  people in several skin tones, and a licence that needs no visible credit.
- **Skin tone:** people in the medium tone. Alternatives (medium-light, medium-dark, curly hair, beard,
  headscarf) were compared on a contact sheet first; one neutral tone keeps the picker calm, and the photo
  upload covers everyone who wants to look like themselves.
- **Twenty presets in four groups**, each group one row of a six-column grid on a phone:
  people (man, woman, old man, old woman, boy, girl), animals (cat face, dog face, fox, panda, lion), fantasy
  (unicorn, robot, alien, ghost), moods (sunglasses, star-struck, cowboy hat, partying, nerd).
- **Short keys** (`man`, `oldwoman`, `cool`, `party`) instead of upstream names (`old-woman-medium`,
  `smiling-face-with-sunglasses`), because the key is stored in the database (`p:<key>`) and must never change.
- **Size:** 0.9-3.0 KB per SVG, 36 KB for all twenty, no optimiser needed; the Iconify bodies are already
  minified paths on a 32×32 viewBox.

## Procedure

1. **Shortlist sets** that fit the style and pass the licence table in `references/licences.md`.
2. **Get the package without running it:**
   `mkdir -p /tmp/iconset && cd /tmp/iconset && npm pack @iconify-json/fluent-emoji-flat && tar xzf *.tgz`.
   Treat it as untrusted data: run your own scripts from another directory and with `python3 -I`.
3. **Read `package/info.json`**: `license.spdx`, `license.url`, `author`. Open the upstream licence URL once and
   confirm it matches.
4. **Pick names.** `package/icons.json` has `icons[name].body` and `aliases[name].parent`. Skin-tone people are
   separate names (`man-medium`, `woman-medium-dark`). Build a contact sheet (a static HTML grid of candidate
   SVGs) and look at it at the size the app will use, in light and dark.
5. **Extract** with `scripts/iconify_extract.py PKG_DIR OUT_DIR key=icon-name ...`. It prints the licence,
   refuses sets without an allowed licence, follows aliases, wraps each body in
   `<svg xmlns=… viewBox="0 0 W H">`, refuses drawings with script, `on*=` handlers, `foreignObject` or
   external `href`, and reports sizes. (It reproduced the project's 20 shipped files byte for byte.)
6. **Record attribution** in three places: a README section ("preset pictures are from Fluent Emoji Flat by
   Microsoft, MIT licence, medium skin tone"), a comment beside the key list in code, and a
   `THIRD_PARTY_NOTICES` file with the full licence text and copyright line. For CC BY sets, also add a visible
   credit (an About or settings line).
7. **Whitelist the keys on both sides.** The server accepts only the listed keys (`AV_KEYS`) and answers
   `400 bad_avatar` to anything else; the client lists the same keys in groups (`AV_GROUPS`) and maps any
   unknown value to the letter fallback. Store `p:<key>` for a preset and `u:<id>` for an upload.
8. **Serve them as static files** from the asset folder (`/av/<key>.svg`, `image/svg+xml`). Either keep the
   names stable and use a modest cache (the project uses `public, max-age=86400`), or put a content hash or
   version in the URL and use `max-age=31536000, immutable`. Do not make unversioned names immutable: a fixed
   drawing would never reach existing users.
9. **Render through one function**, so every avatar looks the same everywhere:
   ```js
   function avHtml(value, name, color) {
     const src = avSrc(value); // '/av/<key>.svg', '/api/avatars/<id>', or ''
     const letter = esc(String(name || '?').trim().charAt(0) || '?');
     return `<span class="av${src ? ' pic' : ''}" style="--c:${color}">${src
       ? `<img src="${src}" alt="" loading="lazy" decoding="async" draggable="false">` : letter}</span>`;
   }
   ```
   `.av.pic img { width:100%; height:100%; object-fit:cover; border-radius:inherit }`. The letter fallback is a
   pale circle of the person's colour with a dark letter of the same hue (`color-mix`), checked at 4.5:1 or
   better for every palette colour, in both themes.

## Uploaded pictures next to the presets

- Accept only `image/jpeg` and `image/webp`; check the magic bytes (`FF D8 FF` for JPEG, `RIFF....WEBP` for
  WebP) match the declared type; cap the size (64 KB is plenty for a 256 px square).
- Crop and resize in the browser (centre square, 256 px, JPEG via canvas) so the server stores small files.
- Serve uploads with `X-Content-Type-Options: nosniff`, `Content-Disposition: inline`, a session check, a random
  id, and, because an upload never changes (a new picture gets a new id),
  `Cache-Control: private, max-age=2592000, immutable` with an ETag.
- Delete the old upload when it is replaced or cleared, and with its account or trip when those are purged.

## Pitfalls that really happened

- **A picker test timed out** waiting for the hidden `<input type="file">`; Playwright waits for visibility by
  default. Wait for the visible label button and call `setInputFiles` on the hidden input.
- **The sixth preset wrapped onto a row of its own** at 390 px when the grid did not fix the column count.
  Fix the grid at `repeat(6, minmax(0, 1fr))` and let the cells shrink.
- **Square avatars inside pill chips** in the denser design style looked misaligned (unequal padding,
  mismatched corner radius). Check avatars in every design style, not only the default.
- **Credit only in the README.** Fine for MIT in spirit, but the licence text should ship too (rule 5).

## Done checklist

- [ ] Every shipped drawing comes from a set with a licence on the allow list; none from an unlicensed source.
- [ ] CC BY credit is visible where needed; CC BY-SA implications are accepted in writing.
- [ ] README credit, code comment and a third-party notices file with the full licence text are in place.
- [ ] Extracted SVGs passed the safety scan; total size noted.
- [ ] Server and client key lists are identical; unknown values fall back to the letter.
- [ ] Uploads are raster only, byte-checked, size-capped, served with nosniff; no SVG upload path exists.
- [ ] Cache headers match the naming scheme (stable name: short cache; hashed name: immutable).
- [ ] Picker and avatars screenshotted at 390 px in every language, theme and design style; every image has
      `naturalWidth > 0`.
