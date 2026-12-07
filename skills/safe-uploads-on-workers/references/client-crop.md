# Client: decode small, crop, shrink to a byte budget

Plain browser JavaScript, no libraries. Works in phone browsers and PWAs.

## Decode without holding a full-resolution bitmap

```js
const MAX_PX = 1600;
async function decodeSmall(file, size /* {w,h} read from the JPEG/PNG header, or null */) {
  if (window.createImageBitmap) {
    try {
      const opt = size && Math.max(size.w, size.h) > MAX_PX
        ? { resizeWidth: Math.round(size.w * MAX_PX / Math.max(size.w, size.h)), resizeQuality: 'high' } : {};
      const bmp = await createImageBitmap(file, opt);
      // some browsers ignore resizeWidth: fall back rather than keep a huge bitmap
      if (opt.resizeWidth && Math.max(bmp.width, bmp.height) > MAX_PX * 1.6) { bmp.close(); throw 0; }
      return { src: bmp, w: bmp.width, h: bmp.height, done: () => bmp.close() };
    } catch (e) { /* fall through */ }
  }
  const url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(file); });
  const img = new Image(); img.decoding = 'async';
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
  return { src: img, w: img.naturalWidth, h: img.naturalHeight, done: () => { img.src = ''; } };
}
```

## Avatar: centred square, 256 px, under 60 KB

```js
async function avatarData(file) {
  if (!file || !/^image\//.test(file.type || 'image/')) throw new Error('bad_avatar');
  const pic = await decodeSmall(file, null);
  const c = document.createElement('canvas'), g = c.getContext('2d');
  const side = Math.min(pic.w, pic.h), sx = (pic.w - side) / 2, sy = (pic.h - side) / 2;
  let px = 256, q = 0.86, blob = null;
  try {
    for (let i = 0; i < 5; i++) {
      c.width = c.height = px;
      g.fillStyle = '#fff'; g.fillRect(0, 0, px, px);       // transparent PNGs become white, not black
      g.drawImage(pic.src, sx, sy, side, side, 0, 0, px, px);
      blob = await new Promise(res => c.toBlob(res, 'image/jpeg', q));
      if (blob && blob.size <= 60 * 1024) break;            // a margin under the 64 KB server cap
      px = Math.round(px * 0.85); q = Math.max(0.6, q - 0.08);
    }
  } finally { pic.done(); c.width = 0; c.height = 0; }      // free canvas memory now (iOS)
  if (!blob || blob.size > 64 * 1024) throw new Error('avatar_too_big');
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return { mime: 'image/jpeg', data: btoa(bin) };            // sent as JSON
}
```

## Receipt: keep the aspect ratio, long side 1400 px, under 380 KB

Same loop without the crop: scale so the long side is `side`, JPEG 0.72, and
on each miss `side *= 0.8`, `quality = max(0.5, quality - 0.06)`, up to six
tries. Send the `Blob` as the raw body:

```js
await fetch(`/api/trips/${tid}/expenses/${eid}/receipt`, {
  method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
```

## Offline

If the app queues writes offline, keep the shrunk blob in IndexedDB with the
queued parent and upload it right after the parent is saved (the parent's id
comes from the server). Never queue the original camera file.
