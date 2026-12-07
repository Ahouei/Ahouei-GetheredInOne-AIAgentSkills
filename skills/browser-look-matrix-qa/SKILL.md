---
name: browser-look-matrix-qa
description: "Runs an automated Playwright pass over every screen of a web app in every look (phone width 390, each language such as fa and en, light and dark theme, each design style), saving screenshots and a JSON report of sideways scroll, console and page errors, failed requests, broken images, empty boxes and low contrast. Use before calling any UI change done, for RTL or bilingual apps, PWAs, theme or style changes, or when asked for a QA pass, screenshots of all screens, a visual regression check, or to check for horizontal scrolling on mobile."
---

# Browser look-matrix QA

Learned on a production Cloudflare Workers PWA (for example, a trip-expenses app) that is Persian-first with
English, has light and dark themes and two design styles (a rounded "friendly" one and a denser "pro" one), and
is reviewed by its owner on an iPhone. Flaws kept reaching that phone from the one look nobody screenshotted.
The fix was a script that visits every screen in every look and measures what eyes miss, plus a habit of looking
at every whole screenshot.

## The non-obvious rules (read these first)

1. **Test the full matrix, not the default look.** 390 px × each language × light/dark × each design style. A
   misaligned avatar inside a chip existed only in the pro style in dark mode, after a QA pass that had covered
   only the friendly style.
2. **A signed-in account's language beats the local choice.** Apps often store the language on the account and
   apply it after sign-in, overriding the URL or `localStorage`. To test a language as a signed-in user, change
   the account's language through the API (for example `PATCH /api/me {lang}`) and reload. The script checks
   `<html lang>` and `dir` on every screen and reports a `look` mismatch when they are not what was asked.
3. **Reset shared test accounts afterwards.** A run that left a seeded account on English broke a later smoke
   test that looked for a Persian label. Put the reset in the hook's `reset()` so it runs even after failures.
4. **Measure sideways scroll; do not eyeball it.** `document.scrollingElement.scrollWidth > clientWidth` is the
   page-level test; then list the outermost elements whose box crosses the viewport edge (outside any clipping
   or scrolling parent). Report inner sideways scrollers separately: many product owners do not want them either.
5. **Wait for visible things.** Playwright's `waitForSelector` waits for visibility by default, so waiting for a
   hidden `<input type="file">` times out. Wait for its visible label button; call `setInputFiles` on the input.
6. **An image that is in the DOM is not an image that loaded.** Check `img.complete && img.naturalWidth > 0`.
7. **Look at the whole frame of every screenshot.** Check the top bar, the tab bar, chips, avatars, corners and
   padding in each image, not only the element the change was about. Nested shapes (a square in a pill) need a
   matching corner radius and equal padding on all sides.
8. **Headless Chromium on Linux is not an iPhone.** Fonts, safe-area insets, the keyboard, date pickers and
   Safari's quirks differ. Say so in every report, and ask for a phone check on anything layout-critical.

## The script

`scripts/look_matrix.cjs` (Node, `require('playwright')`; Playwright and Chromium must already be installed):

```bash
node scripts/look_matrix.cjs --base http://127.0.0.1:8788 \
  --routes "/,/settings|#settings-form,/t/demo/home|#tabbar" \
  --langs fa,en --themes light,dark --styles friendly,pro \
  --prefs-key app-prefs --out ./qa-out
```

- Routes: `path` or `path|selector`; the selector must become visible (`--wait-timeout`, default 15 s).
  `--routes-file` takes one per line.
- Looks: the theme is emulated with `prefers-color-scheme`; language and style are written to
  `localStorage[--prefs-key]` as `{lang, theme, style}`, or set by a `--hook` module (sign-in, account language,
  reset). Hook examples are in `references/hooks.md`.
- Per screen it records: `sideways` (scrollWidth, clientWidth, over), `offenders`, `scrollers`,
  `brokenImages`, `emptyTakingSpace`, `lowContrast` (WCAG 4.5:1, 3:1 for large text, rgb colours only),
  `consoleErrors`, `pageErrors`, `httpErrors` (same-origin 4xx/5xx and failed requests), `htmlLang`,
  `htmlDir`, `lookMismatch`, and the screenshot names.
- Problems (exit code 1): sideways scroll, broken images, console or page errors, HTTP errors, a look mismatch,
  a route that failed. Warnings: inner sideways scrollers, empty boxes taking space, low contrast.
- Screenshots: one viewport shot per screen; `--full` adds a full-page shot; a page wider than the screen always
  gets a full-page `-wide.png` too (see pitfalls). `--dpr 1` (default) for shots only you will read; `--dpr 2`
  for shots a person will look at.
- `--mobile` turns on `isMobile`/`hasTouch` emulation.

The script was tested against a small static site with a clean page, a page with a 600 px box, a missing image,
a console error, a thrown error, an empty error box with padding, a sideways chip scroller and faint text, and a
page that forces English: every one of those was reported, the clean page passed in all eight looks, and the
hidden-file-input wait timed out as described in rule 5.

## Measuring by hand (the core of the script)

When a screen is reached only by clicks, measure it in place with the same checks:

```js
const m = await page.evaluate(() => {
  const root = document.scrollingElement, vw = root.clientWidth;
  const clipped = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement)
    if (getComputedStyle(p).overflowX !== 'visible') return true; return false; };
  const wide = [...document.querySelectorAll('body *')].filter(e => {
    const r = e.getBoundingClientRect();
    return r.width && getComputedStyle(e).position !== 'fixed' && (r.right > vw + 1 || r.left < -1) && !clipped(e);
  });
  return {
    over: root.scrollWidth - vw,
    wide: wide.filter(e => !wide.includes(e.parentElement)).map(e => e.className || e.tagName),
    broken: [...document.images].filter(i => i.complete && i.naturalWidth === 0).map(i => i.src),
    lang: document.documentElement.lang, dir: getComputedStyle(document.documentElement).direction,
  };
});
```

Collect errors from the start of the context, not per screen: `page.on('console', m => m.type() === 'error'
&& errs.push(m.text()))` and `page.on('pageerror', e => errs.push(e.message))`, then drain the list after each
screen so every error is tied to the screen that produced it.

## Choosing routes and looks

- Every top-level screen, every tab, every sheet or dialog a person can open, the signed-out pages, an empty
  state (a new account) and a full state (seeded data with long names, many items, large amounts).
- Long content on purpose: a long name in the other script, a 10-digit amount, a 16-digit card number.
- Each language the app ships, each theme, each design style. Width 390 for phones; add 320 for small phones
  and about 1200 for desktop when the layout changes there.
- Time the run: 3 routes × 8 looks took about 16 seconds on a small static site; a full app with 20 screens
  and sign-in per look takes a few minutes. Keep it fast enough to run before every "done".

## Procedure

1. Start the app locally (dev server with test keys and seeded data). Never run this against production with
   real accounts; at most check public pages there.
2. List the routes, including sheets and dialogs reachable by URL. For screens reached only by clicking, write a
   hook or a small dedicated script that opens them, using the same `measure()` approach.
3. Write the hook if the app needs sign-in or keeps the language on the account (`references/hooks.md`).
4. Run the matrix. Read `report.json` first: fix every problem, then every warning or write down why it stays.
5. Open every screenshot, whole frame, in every look. Use the checklist in `references/review-checklist.md`.
6. After fixes, run the matrix again plus the project's own smoke test, and confirm the hook reset the accounts.
7. Report with the environment stated: browser, viewport, DPR, looks covered, what was not covered.

## Pitfalls that really happened

- **The account's server-side language overrode the look**, so "Persian" screenshots were English. Rule 2.
- **A seeded account left on English** broke a later smoke test. Rule 3.
- **A wait on a hidden file input** timed out. Rule 5.
- **An empty error element took space**: a `.err` box with padding and no text pushed the buttons down and
  looked like a gap. Fix with `.err:empty { display: none; }`; the script lists such boxes.
- **A sixth item wrapped onto its own row** in a picker grid at 390 px. Give a fixed-count grid
  `grid-template-columns: repeat(6, minmax(0, 1fr))` so cells shrink instead of wrapping.
- **Full-page screenshots raised false alarms**: a full-page shot stretches the viewport, so fixed tab bars,
  sticky headers, bottom sheets and `100vh` blocks land in odd places. Confirm a suspected overlap by scrolling
  to it and taking a viewport shot before "fixing" it.
- **A viewport shot of an RTL page that overflows shows the wrong end.** In headless Chromium the shot of a
  616 px wide RTL page at 390 px showed the left part, with the heading cut off, while the layout and a phone
  start at the right. Trust the numbers, fix the overflow, and look at the full-width shot.
- **Only the element under test was looked at**, and a misaligned chip in the top bar went out. Rule 7.

## Done checklist

- [ ] Matrix run: 390 px × every language × light/dark × every design style; routes cover every screen changed.
- [ ] `report.json`: zero problems; each warning fixed or explained.
- [ ] `htmlLang`/`htmlDir` match the asked look on every screen (no account-language override).
- [ ] Every screenshot opened and reviewed whole frame, in every look.
- [ ] Shared test accounts reset (language, theme, data); the project's smoke test still passes afterwards.
- [ ] Screenshots meant for a person are at DPR 2; working shots at DPR 1.
- [ ] The report names the environment (headless Chromium, Linux, viewport, DPR) and what still needs a phone.
