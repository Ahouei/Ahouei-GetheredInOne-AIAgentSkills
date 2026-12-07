# Hooks for look_matrix.cjs

A hook is a CommonJS module passed with `--hook FILE`. Both functions are optional.

```js
module.exports = {
  // Runs once per look, after the first load of BASE + '/', before the reload that starts the routes.
  async apply(page, look, ctx) { /* look = { lang, theme, style }; ctx = { base, opt } */ },
  // Runs once per look after its routes, even when a route failed. Put account resets here.
  async reset(page, look, ctx) {},
};
```

## 1. Preferences in localStorage (tested)

Equivalent to `--prefs-key`, shown as a starting point for apps whose stored shape differs:

```js
module.exports = {
  async apply(page, look) {
    await page.evaluate(v => localStorage.setItem('demo-prefs', JSON.stringify(v)), look);
  },
};
```

If the app stores the theme under another name (for example `theme: 'dark'` plus `scheme`), map it here.
Some apps also show a first-run banner (install prompt, tour): set its "seen" key in the same call so it does
not cover every screenshot.

## 2. Signed-in app with the language on the account (template; adapt and run it once by hand)

The language saved on the account wins over `localStorage` after sign-in, so set it on the server, then reload.
Sign-in through the API rather than the form when the form needs a CAPTCHA; locally, use the provider's test
keys (Cloudflare Turnstile, for example, has documented test site keys and a dummy token).

```js
const USER = process.env.QA_USER, PASS = process.env.QA_PASS; // a seeded local test account, never a real one
const json = (page, method, url, body) => page.evaluate(async ([m, u, b]) => {
  const r = await fetch(u, { method: m, headers: { 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined });
  return r.status;
}, [method, url, body]);

module.exports = {
  async apply(page, look) {
    const s = await json(page, 'POST', '/api/auth/login', { email: USER, password: PASS, captcha: 'test-token' });
    if (s !== 200) throw new Error('sign-in failed: ' + s);
    await json(page, 'PATCH', '/api/me', { lang: look.lang });         // the server-side language
    await page.evaluate(v => localStorage.setItem('app-prefs', JSON.stringify(v)), look); // theme, style
  },
  async reset(page) {
    await json(page, 'PATCH', '/api/me', { lang: 'fa' });              // put the seeded account back
  },
};
```

Why the reset matters: a QA run once left the shared seeded account on English, and the next smoke test, which
looked for a Persian label, failed for a reason that had nothing to do with the code under test.

## 3. Screens reached only by clicking

Routes cover what has a URL. For a bottom sheet or dialog, either give it a URL (a query flag the app reads), or
write a short dedicated script with the same pattern:

```js
await page.click('#open-settings');
await page.waitForSelector('#sheet.open', { state: 'visible' });
await page.waitForTimeout(400);                 // let the open animation finish
const m = await page.evaluate(() => {
  const root = document.scrollingElement;
  return { over: root.scrollWidth - root.clientWidth,
    broken: [...document.images].filter(i => i.complete && i.naturalWidth === 0).map(i => i.src) };
});
await page.screenshot({ path: `out/settings--${tag}.png` });
```

For a file upload, wait on the visible label and set the file on the hidden input:

```js
await page.waitForSelector('#upload-label');               // visible: OK
await page.setInputFiles('#file-input', { name: 'me.jpg', mimeType: 'image/jpeg', buffer });
```

A real JPEG can be drawn in the page (canvas, `toDataURL('image/jpeg')`) so the upload path decodes a valid
image instead of random bytes.
