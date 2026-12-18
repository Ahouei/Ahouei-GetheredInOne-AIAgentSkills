---
name: ios-pwa-optimization
description: "Makes a web app or PWA feel native on iPhone and iPad (Safari, Chrome on iOS, home-screen app), Chrome for Android and desktop: keyboard pinned to visualViewport, focus inside the tap, no zoom or page drag, pull to refresh, sheets closed by the back gesture or a swipe down, scroll that stays put, the iOS time-wheel bug, install offers per browser, manifest and launch images, safe areas, long-word wrapping, a service worker that never mixes versions, and Playwright checks with an iPhone keyboard stand-in. Ships a drop-in runtime (scripts/ios-kit.js) and a generic check (scripts/ios-check.cjs). Works for a new app with a fixed shell and for an existing app whose page scrolls. Use for any mobile web app or PWA, or reports like \"the keyboard covers the field\", \"the page zooms or jumps when I type\", \"back closes the app instead of the sheet\", \"the sheet won't close when I pull it down\" or \"users see a half-updated app\"."
---

# iOS and PWA optimization

Everything here was found by shipping installable apps to real iPhones, Android phones and desktops, and fixing each report until it stopped. Each rule says what the browser does, why the obvious fix fails, and what works. The code is plain JavaScript and CSS with no framework, so it can be ported to any stack.

The browsers this covers:

| Where | Engine | What matters here |
|---|---|---|
| Safari on iPhone and iPad | WebKit | The keyboard covers the page instead of resizing it. Fields under 16px make the page zoom in. Focus only raises the keyboard inside a tap. |
| Chrome, Firefox and Edge on iPhone | WebKit as well | Everything that applies to Safari applies here too. |
| Home-screen app on iOS (`display: standalone`) | WebKit | No address bar, no reload button, no back button. Launch images need exact media queries. |
| Chrome on Android | Blink | With `interactive-widget=resizes-content` the keyboard shrinks the page. `beforeinstallprompt` gives a real install prompt. |
| Desktop Chrome and Edge | Blink | Install prompt. Mouse, not touch. |
| Safari on a Mac, Firefox on Android | WebKit or Gecko | They install only from their own menu, so the app must show the steps. |

What ships with the skill (`scripts/` and `AGENT-PROMPT.md`):

| File | What it is |
|---|---|
| `ios-kit.js` | The runtime for sections 4, 5, 7, 8, 9.1, 11 and 13 in one plain `<script>`, configured by `window.iosKitConfig`. Proven in an app whose page scrolls and in one with a fixed shell. **Use it instead of retyping the snippets below**; the snippets explain it. |
| `ios-keyboard.js` | An iPhone keyboard stand-in for Playwright (section 16). |
| `touch.js` | Real touch through CDP, and a home-screen-app (standalone) switch, for Playwright. |
| `ios-check.cjs` | One Playwright pass over section 16 for any app, driven by a small config file. |
| `make-launch-images.cjs` | Launch images for every current iPhone size, light and dark, plus the `<link>` tags. |
| `../AGENT-PROMPT.md` | A ready prompt to hand an agent together with this skill: inventory first, phases as separate PRs, the checks, when to stop and ask, and the report. |

## 0. Before you change anything — read this first

These rules exist because each one was broken once, and the owner found it on their phone, not in a test.

1. **Find out which shape the app has** (section 1): does the *page itself* scroll (`window.scrollY` changes when you swipe; the code calls `window.scrollTo`/`scrollBy`; bars are `position:fixed` over a scrolling document), or does one inner element scroll inside a fixed shell? Run `document.scrollingElement.scrollHeight > innerHeight` on a long screen to be sure. Every section below says what changes between the two shapes.
2. **Do not convert an existing app from one shape to the other as part of "iOS optimization".** It is a rebuild of the page skeleton, not a fix. If the owner wants it, do it as its own change, and only with step 4.
3. **Never lock `<html>` (`overflow:hidden`) and make `<body>` the scroller with a `height:100%` / `calc(100% - …)` chain.** On a real iPhone this sized the page short: an empty band at the bottom of the screen and the tab bar lifted above it. Headless Chromium rendered it perfectly and every automated check passed, so the bug shipped. The fixed shell in section 1 is a *different* construction (an `#app` sized by `position:fixed` + `inset`, not by percentage heights).
4. **Anything that changes how the page itself is sized needs a real iPhone before it ships**: `html`/`body` `height`, `overflow`, `position`; `100%`/`100vh`/`100dvh`/`-webkit-fill-available`; moving the scroller; `position:fixed` on a full-screen element. Chromium, the keyboard stand-in and `ios-check.cjs` **cannot** show these failures. If no iPhone is available to you, say so plainly to the owner before merging, name exactly what to look at (bottom edge, tab bar position, after rotating, in the home-screen app), and ship the rest of the work without the skeleton change.
5. **Inventory before editing.** Write down: the scroller(s); every layer that can sit above the page (sheets, dialogs, full-screen overlays, onboarding, coach marks, toasts, a dictionary/lookup panel); every `position:fixed`/`sticky` bar; how a sheet is closed (and whether it is on the history stack); how unsent changes are saved; existing CSS that sets `inset`, `top`, `bottom`, `height` or `font-size` on those layers and fields — it will beat new rules unless they are more specific or `!important`.
6. **Report honestly.** "Passes in Chromium with the keyboard stand-in" is not "works on iPhone". Say which one you have.

## 1. Two shapes, and the CSS each one needs

Both shapes share:

```css
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%;touch-action:manipulation}
input,textarea,select{font-size:max(16px,1em)}
button,[role="button"],a{touch-action:manipulation}
```

### Shape A — a fixed shell (new apps)

The page never scrolls; one element per view does. This is the recipe the original app shipped on real iPhones. (The team that wrote this skill has not re-verified it on a device since; treat section 0 rule 4 as applying the first time you use it.)

```css
html,body{margin:0;height:100%;overflow:hidden;overscroll-behavior:none}
/* sized by position + inset, NOT by a height:100% chain: the keyboard takes --kb off the bottom, a pan adds --vvt at the top */
#app{position:fixed;inset-inline:0;inset-block:var(--vvt,0px) var(--kb,0px);overflow:hidden;overflow:clip;
     display:flex;flex-direction:column;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#app input,#app textarea{-webkit-user-select:text;user-select:text}
.screen{flex:1;min-block-size:0;overflow-y:auto;overscroll-behavior:contain;overflow-anchor:none}
```

- **The body never scrolls.** One `.screen` per view scrolls, and each sheet body scrolls on its own. Then Safari has nothing to rubber-band and the keyboard has no page to shove.
- **`overflow-anchor:none`** on every scroller, because the app keeps the reader's place itself (section 10).
- **`overscroll-behavior:contain`** on inner scrollers, so a flick at the end of a sheet does not scroll the list under it.
- **`user-select:none` and `-webkit-touch-callout:none`** on the app chrome stop a long press from selecting a button label or opening the link menu. Fields stay selectable.
- **Sheets and overlays outside `#app`** are `position:fixed` against the whole screen, not against `#app`. Pin them too (shape B's rules).

### Shape B — the page itself scrolls (most existing apps)

Keep it. Do not lock `html` or `body`. Pin only what floats above the page, and give the page room to move a field above the keyboard:

```css
/* every layer that covers the screen: scrims, full-screen overlays, panels, the sign-in screen */
.scrim,.overlay,.panel{top:var(--vvt,0px)!important;bottom:var(--kb,0px)!important}
/* use the ONE of these two that matches how the app's sheets are built: */
/* (a) a sheet inside a pinned scrim may use the scrim's full height while typing */
.kb .scrim .sheet{max-height:100%!important}
/* (b) a sheet that is itself position:fixed: a % height is a % of the SCREEN, not of the part in sight */
.kb .sheet{max-height:calc(100% - var(--kb,0px) - var(--vvt,0px))}
/* bottom bars do not belong above the keyboard */
.kb .tabbar{display:none!important}
.kb .toast{bottom:calc(var(--kb,0px) + 12px)}
/* without this a field at the very end of the page cannot be scrolled above the keyboard */
.kb body{padding-bottom:calc(var(--your-normal-bottom-padding,0px) + var(--kb,0px))}
```

- **`!important` or a more specific selector is usually needed.** Existing rules such as `.scrim{inset:0}` or `html,body{height:100%}` come later or weigh more, and the pin silently does nothing. Verify with `getComputedStyle`, not by reading the CSS.
- **Never cap a sheet's `max-height` outside `.kb`** to make room for the keyboard. A full-page editor in a sheet then stops short of the bottom even with no keyboard (a sheet capped at 760 px on an 844 px screen).
- The kit's `reveal()` scrolls the page (`window.scrollBy`) when no inner scroller holds the field, and the drag guard and pull to refresh step aside for a scrolling page (sections 7 and 8).

## 2. The document head

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
<meta name="theme-color" content="#F2F5F6">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="App Name">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<!-- launch images: generated by scripts/make-launch-images.cjs, which prints all 24 tags (12 sizes × light/dark) -->
<link rel="apple-touch-startup-image" href="/splash/launch-402x874-3x-light.png" media="(device-width: 402px) and (device-height: 874px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)">
<link rel="apple-touch-startup-image" href="/splash/launch-402x874-3x-dark.png"  media="(device-width: 402px) and (device-height: 874px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait) and (prefers-color-scheme: dark)">
<!-- … -->
<script src="/boot.js"></script>   <!-- before the stylesheets: no flash of the wrong theme or direction -->
```

- **`viewport-fit=cover`** lets the app draw under the notch and the home indicator. Then you must pad with `env(safe-area-inset-*)` yourself (section 12).
- **`interactive-widget=resizes-content`** makes Chrome on Android shrink the layout when the keyboard opens. iOS ignores it, so the kit handles both.
- **Launch images**: one pair per iPhone size, full-size PNGs at device pixels. `scripts/make-launch-images.cjs` covers every size on iOS 17/18 (SE through 17 Pro Max and Air) and writes the tags. A phone with no exact match shows a blank screen at launch.
- **Launch image file names: only `[a-z0-9.-]`.** The usual `splash@3x.png` got a `307` redirect to `%403x` on a static host (Cloudflare Workers static assets), and the image never showed. After adding them, `curl -sI` one URL on the live host and expect `200`, not `30x`.
- **`theme-color`** colours the status bar and the Android task switcher. Update it whenever the theme changes, from the real CSS value:

```js
const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
const meta = document.querySelector('meta[name="theme-color"]'); if (meta && bg) meta.content = bg;
```

### The boot script

This runs before the first paint. It sets language, direction and theme from storage, and adds `maximum-scale=1` **on iOS only**:

```js
(function () {
  var p = {}; try { p = JSON.parse(localStorage.getItem('app.prefs') || '{}'); } catch (e) {}
  var r = document.documentElement;
  // An iPhone zooms in on a field it thinks is small and never zooms back out. maximum-scale=1 stops that.
  // Since iOS 10 Safari still allows pinch zoom with it, so nothing is lost there. Android would lose pinch zoom, so it does not get it.
  if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    var m = document.querySelector('meta[name="viewport"]'); if (m) m.content += ', maximum-scale=1';
  }
  r.dataset.theme = p.theme === 'dark' || p.theme === 'light' ? p.theme
    : (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
})();
```

`navigator.platform === 'MacIntel' && maxTouchPoints > 1` is how an iPad on iPadOS 13 or later shows up. It reports itself as a Mac, so a user-agent test alone misses every modern iPad.

Put the viewport meta and this boot script in **every** HTML page the app serves (admin, welcome, reset-password, legal pages), not only the main one.

## 3. No zoom, by three separate fixes

| Cause | Fix |
|---|---|
| iOS zooms into any focused field under 16px and stays zoomed | `input,textarea,select{font-size:max(16px,1em)}`, plus `maximum-scale=1` on iOS from the boot script |
| Double tap zooms | `touch-action:manipulation` on `html` and buttons |
| Text grows when the phone is turned to landscape | `-webkit-text-size-adjust:100%;text-size-adjust:100%` |

Check the 16px rule in tests, not by eye. A designer's 15px search box, or a field inside a chip set to `font-size:.9em`, or a more specific rule such as `#sheet .tg-time{font-size:14px}` brings the zoom back. The keyboard stand-in records every focused field under 16px in `window.__ios.small`, and `ios-check.cjs` fails on it.

## 4. The keyboard: publish what is in sight, pin to it

**What iOS does.** The keyboard does not resize the page. `innerHeight` and `documentElement.clientHeight` stay the same. Only `visualViewport.height` shrinks. Safari may also **pan** the page up to show the field: `visualViewport.offsetTop` becomes greater than 0, and a `position:fixed` bottom bar is then hidden behind the keyboard or floats in the middle of the screen.

**What Chrome on Android does** with `resizes-content`: the layout itself gets shorter.

**What fails:**

- `100vh` and `100dvh`: neither changes for the iOS keyboard.
- Listening only to `window.resize`: it does not fire on iOS.
- Trusting `visualViewport` at any moment: it reports the keyboard's height after the keyboard has already closed, and it reports a pinch zoom as if it were a keyboard.

**What works** is `fit()` in `ios-kit.js`. It sets `--kb` (the covered bottom) and `--vvt` (the pan at the top) on `<html>`, toggles `.kb`, and follows these rules:

1. **Believe a keyboard only while a text field has focus.** With no field focused, the page is never covered, whatever the phone still reports. This alone fixes the "gap at the bottom after closing the keyboard" bug.
2. **Ignore a pinch and nonsense readings.** If `visualViewport.scale` is not 1, or the height is 0 or less, return early.
3. **Rise with the keyboard, not after it.** Save the keyboard height per screen width in `localStorage`. On `focusin`, apply the saved height at once as a guess. The phone confirms within a moment; if it never does, drop the guess after about 900 ms. (No guess for time/date fields: they open a picker, not the keyboard.)
4. **Never grow back in the middle of a press.** On `focusout`, wait 60 ms, and wait longer while a finger or mouse button is down. Otherwise the button under the finger moves before the tap lands. Moving from one field to the next is not a close.
5. **Recognise a phone that resizes the page itself:** layout height more than 120 px below the tallest seen at this width. This is the Android case.
6. **Measure afresh when the width changes** (rotation). Refit 300 ms after `orientationchange`.
7. **Keep the focused field in sight** (`reveal()`), in this order:
   1. in its own scroller, counting only the part of the scroller that is in sight (a fixed sheet's top can be off screen);
   2. past a `sticky`/`fixed` bar inside that scroller (a Save/Add footer covers the last field otherwise — found with `elementFromPoint`);
   3. if no inner scroller holds the field and the page scrolls (shape B), with `window.scrollBy`.
   Never use `scrollIntoView`: it may pan the whole page.

"A text field" (`typingIn`) is a `textarea`, a `contenteditable`, or an `input` that is not `button/checkbox/radio/range/file/hidden/submit/color/image/reset`, and is neither read-only nor disabled. `select` and time/date inputs open native pickers; sections 5 and 11 treat them separately.

While the keyboard is up, hide what does not belong above it, and let sheets use the remaining height (shape A shown; shape B is in section 1):

```css
.kb .tabbar{display:none}
.kb .sheet{padding-block-end:0;max-block-size:100%}     /* only when the sheet sits inside a container pinned to the band */
.kb .sheet.tall{block-size:100%}
.kb .sticky-when-idle{position:static}                    /* a sticky strip that would eat half the small space */
```

**A form centred on the screen** (sign-in, onboarding) must use `place-items:safe center` (or `align-items:safe center`). When the keyboard shrinks the shell, plain `center` pushes the top of a tall form above the screen where it cannot be scrolled to.

**Keep the keyboard open across taps on chips that work with a field** (suggestions, presets, a sheet footer): mark them `data-keep-kb`. The kit calls `preventDefault()` on their `mousedown`, so the click still fires and the field keeps focus.

## 5. A tap on a field: put the cursor in by hand

Even with everything pinned, Safari pans the page on the native focus of a field near the bottom. The kit takes the focus over: on `touchend`, if the finger did not move (10 px) and the target is a field (or a label for one), it calls `preventDefault()` and `el.focus({ preventScroll: true })`, puts the caret at the end, and runs `fit()`.

It does **not** do this for:

- a field that already has focus (native caret placement and the loupe keep working);
- `time`, `date`, `datetime-local`, `month`, `week` inputs and `select` — their native picker must open itself;
- `contenteditable` and anything inside `[data-native-focus]`.

Because the focus asks for no scrolling, **the app must do the scrolling** — that is `reveal()` in section 4. In shape B this means the page needs room below the field (`.kb body{padding-bottom:…}`), or a field at the end of the page stays under the keyboard.

## 6. Focus has to happen inside the tap

iOS raises the keyboard only for a `focus()` that runs **synchronously inside a user gesture**. A focus after `await`, `setTimeout`, `requestAnimationFrame` or a CSS transition places the caret, but the keyboard stays down. The person then taps a second time and the field jumps.

- When a tap opens a sheet with a field, build the sheet and focus the field **in the same click handler**, before any `await`. Use `focus({ preventScroll: true })`. The sheet's slide-in animation can run afterwards.
- Do not "open, then fetch, then focus". Focus first, then fill in the data.

## 7. Stop the page dragging where nothing scrolls

In shape A, iOS still drags the whole page (and the keyboard with it) when a finger moves on something that cannot scroll. The kit cancels a one-finger `touchmove` unless:

- an ancestor can scroll vertically **or horizontally** (a chip row);
- the element is `input[type=range]`, `textarea` or `[data-drag]`;
- **the page itself scrolls (shape B)** — then a move on a non-scrolling element is how the person scrolls the page, and cancelling it freezes the app;
- a pull to refresh or a sheet drag is in progress (they handle their own `preventDefault`).

The listener must be `{ passive: false }`, or `preventDefault()` is ignored and only a console warning appears. Mark custom drag surfaces with `data-drag` and `touch-action:none`.

## 8. Pull to refresh, built in

The home-screen app has no reload button and no browser pull to refresh. In shape A no browser offers one either. The kit's pull to refresh:

- **Runs where the browser has none.** Config `pull: 'auto'` (default): in shape A always; in shape B **only in the home-screen app** (`navigator.standalone` or `display-mode: standalone`). In a browser tab a scrolling page already has Safari's/Chrome's own pull to refresh, and two would fight. `'always'` and `'never'` override.
- **Starts** only with one finger, when the page is at the top (`scrollingElement.scrollTop === 0`) and nothing under the finger is scrolled down. Never while a layer is open (`layerOpen()`), while the keyboard is up, on `[data-drag]`, `[data-nopull]`, `input`, `textarea`, `select` or `contenteditable`, or where the app says no (`noPull()` — a study session, a player, a sign-in screen, an onboarding step).
- **Decides on the first 3 px of movement.** Up, sideways (`|dx| > dy`) or an inner scroller that is already scrolling means it is not a pull.
- **Follows the finger with damping**: `d = y·R·k / (R + k·y)`, with R = 220 and k = 0.7. Arms at 62 px. The mark rotates in and turns the accent colour when armed. Colours: `--ios-ptr-bg`, `--ios-ptr-ink`, `--ios-ptr-accent`.
- **On release past the line**, calls `beforeReload()`, shows the spinner, and reloads after 400 ms. The mark is removed after 8 s in case no reload comes (offline).
- **`beforeReload()` must save unsent changes synchronously** (write the pending queue to `localStorage`/IndexedDB-backed state, or call the app's own flush) — the page is gone 400 ms later.

## 9. Sheets on the history stack

On an iPhone the edge swipe means "back", on Android the system back button does, and on desktop Escape does. People expect any of them to close the sheet in sight, not to leave the app. Make every sheet layer one step of the history:

- **Opening** calls `history.pushState({ sheet: n, page: PAGE }, '')` at the same URL. `PAGE` is a random token per page load, so a history step left by an earlier load stands for no layer.
- **Closing from the screen** (the ✕, the scrim, Escape, a finished action, a swipe down) calls `history.go(-n)` and never pops the layer directly. Otherwise a dead history entry is left behind, and the next "back" seems to do nothing.
- **`popstate`** reads how many layers the new step stands for and lowers the sheet to that. If the person goes *forward* into a layer that was closed, call `history.back()`.
- **A sheet over a sheet** keeps the lower layer's DOM whole (typed text, scroll position) in a `DocumentFragment`, and puts it back as it was.
- Guard against double closes: a second close while one is in flight still goes back only one step.
- **Every layer counts**, not only sheets: full-screen overlays, a guide or onboarding step, an in-tab full screen (a running quiz), a lookup panel. One back press closes exactly one layer. Prove it with a real back press in a test for each new layer.
- Animate a change of height between layers with a `translateY` from the old height (300 ms, `cubic-bezier(.32,.72,0,1)`), and skip it under `prefers-reduced-motion`.

### 9.1 Drag a sheet down to close it

A grab bar on a sheet is a promise: people pull it down and expect it to close. (This was a user report — "why doesn't it close when I pull it down?") The kit does it for sheets that match `sheet` and contain `sheetGrab`:

- Starts from the grab bar, the header, or the body **when the body is scrolled to the top** (a scrolled body scrolls up first). Not from fields, `[data-drag]` or `contenteditable`, and not while the keyboard is up.
- Decides after 6 px: down and more vertical than sideways is a drag; anything else lets go.
- The sheet follows the finger 1:1 (`translateY`, no transition).
- On release it closes through **the app's own `closeSheet()`** — the same path as a tap on the scrim, so the history stack stays right — when the drag is longer than 110 px, or faster than 0.6 px/ms over **the last ~100 ms** with at least 40 px of travel. Measuring speed over the whole drag makes a slow drag that ends in a flick fail to close.
- Otherwise it springs back (280 ms, `cubic-bezier(.32,.72,0,1)`).
- Full-screen "page" sheets without a grab bar are not draggable.

## 10. Scroll that stays put

- **Redrawing a view keeps the reader's place.** Before a redraw, note the first row whose bottom is below the scroller's top and where it sits. After the redraw, adjust `scrollTop` by however far that row moved.
- **Order changes glide** (FLIP): record each row's `top`, redraw, then animate each row from `translateY(old − new)` to none (about 360 ms, `cubic-bezier(.23,1,.32,1)`). Skip this under reduced motion.
- **Each tab remembers its own scroll position**, keyed by tab and item id: save before switching and restore after drawing. In shape B that is `window.scrollY`, not an element's `scrollTop`.
- **A tap on the tab that is already open scrolls to the top**, smoothly, like a native tab bar.
- **Only scroll to what this person did.** `scrollIntoView({ block: 'nearest' })` for a row they just added, never for a row that arrived from another device, and never while a sheet is open.

```js
function steady(draw) {
  const sc = document.querySelector('.screen'); if (!sc || !sc.scrollTop) return draw();
  const edge = sc.getBoundingClientRect().top; let id = null, y = 0;
  for (const r of sc.querySelectorAll('.row[data-id]')) { const b = r.getBoundingClientRect(); if (b.bottom > edge) { id = r.dataset.id; y = b.top; break; } }
  draw();
  const r = id && sc.querySelector('.row[data-id="' + CSS.escape(id) + '"]'); if (!r) return;
  const d = r.getBoundingClientRect().top - y; if (Math.abs(d) > 1) sc.scrollTop += d;
}
```

## 11. iOS form-control quirks

- **The time wheel fires `change` as it opens.** An `<input type="time">` on an iPhone fills in the current time and fires `input` and `change` the moment its wheel appears, while the field still has focus. If the app saves and redraws on that `change`, the redraw removes the open wheel and the picker closes itself. The kit fixes it without touching app code: on iOS, a capture-phase listener on `document` stops a `change` on a focused time/date input and replays one `change` on blur — unless the value is empty (the wheel's Reset), which saves nothing.
- The same rule holds for any control whose native picker opens over the page: never redraw the element that owns an open picker.
- Do not put the cursor in by hand for time/date/select (section 5): `preventDefault()` on their `touchend` stops the picker from opening.

## 12. Safe areas, wrapping and touch feedback

- **Pad with `env(safe-area-inset-*)`** wherever the app reaches a screen edge: the header (`padding-top: calc(16px + env(safe-area-inset-top))`), the tab bar (`padding-bottom: env(safe-area-inset-bottom)`), the bottom of sheets, toasts above the tab bar, and the pull-to-refresh mark.
- **Long words must wrap.** On every text that can hold user content, use `overflow-wrap:anywhere`, plus `min-inline-size:0` on its flex parent.
- **Centred forms use `safe center`** (section 4).
- **Press feedback:** `:active{transform:scale(.95)}` with a short `transform` transition. Safari shows `:active` only when something listens to `touchstart` (the kit does).
- **Minimum tap target** 44×44 pt.
- Honour `prefers-reduced-motion` with a global override that sets animation and transition durations to near zero.
- **A message about the thing just done goes next to the control that did it**, not in the middle of the screen where the next item is already showing (a "moved to box 2" note drawn over the next card was a user report).

## 13. Offer to install, per browser

Only Chromium hands over a real prompt. Everywhere else the offer has to open the steps. The kit exposes `iosKit.installKind()` → `'prompt' | 'ios' | 'mac' | 'firefox' | null` and `iosKit.promptInstall()`, and fires `ios-install` on `window` whenever the answer may have changed.

```js
// the detection the kit uses, as a pure function you can unit test
export function kindFor({ ua = '', platform = '', touch = 0, standalone = false, hasPrompt = false }) {
  if (standalone) return null;                       // already installed: offer nothing
  if (hasPrompt) return 'prompt';                    // Chrome or Edge on Android and desktop
  const ios = /iPad|iPhone|iPod/.test(ua) || (platform === 'MacIntel' && touch > 1);
  if (ios) return 'ios';                             // Share → Add to Home Screen (in Chrome on iOS too, from its share menu)
  if (/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg\/|OPR\/|Firefox/.test(ua)) return 'mac';   // File → Add to Dock
  if (/Android/.test(ua) && /Firefox\//.test(ua)) return 'firefox';   // menu → Install
  return null;
}
```

- A dismissed offer stays dismissed (store it). Keep a quiet "Install" row in settings for later, hidden when `installKind()` is `null`.
- Show the iOS steps with the real share icon and the real menu wording, in the app's language. Opening the steps is a layer: it goes on the history stack (section 9).

## 14. Manifest

```json
{
  "name": "App Name", "short_name": "App Name", "id": "/", "start_url": "/", "scope": "/",
  "display": "standalone", "orientation": "portrait", "lang": "fa", "dir": "rtl",
  "background_color": "#F2F5F6", "theme_color": "#F2F5F6",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

- A fixed `id` keeps the installed app the same app after `start_url` changes.
- A maskable icon keeps its artwork inside the central 80 % safe zone. iOS prefers `apple-touch-icon` (180×180, no transparency) over manifest icons, so ship both.
- `background_color` is the colour of Android's launch screen. Match it to the app's light background.

## 15. A service worker that never serves half an update

```js
const CACHE = 'app-v25';                 // bump with EVERY change to a shell file, or phones keep the old one
const SHELL = ['/', '/app.css', '/app.js', '/boot.js', '/manifest.webmanifest' /* every file the app needs to open */];
const WAIT = 2500, stored = new Set();   // clients that were opened from the stored copy
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
async function renew() {                 // fetch all, swap all: a stored set is never half old and half new
  const got = await Promise.all(SHELL.map(u => fetch(u, { cache: 'no-cache' })));
  if (got.some(r => !r.ok)) return;
  const c = await caches.open(CACHE); await Promise.all(got.map((r, i) => c.put(SHELL[i], r)));
}
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  const page = req.mode === 'navigate', home = page && url.pathname === '/', keep = SHELL.includes(url.pathname) || home;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (!page && stored.has(e.clientId) && keep) { const hit = await cache.match(req); if (hit) return hit; }
    const net = fetch(req).then(res => { if (res.ok && keep) cache.put(home ? '/' : req, res.clone()); return res; });
    try {
      if (!home) return await net;
      const hit = await cache.match('/', { ignoreSearch: true }); if (!hit) return await net;
      let timer; const first = await Promise.race([net.catch(() => null), new Promise(r => { timer = setTimeout(r, WAIT, null); })]);
      clearTimeout(timer); if (first) return first;
      if (stored.size > 30) stored.clear(); stored.add(e.resultingClientId);   // this page gets stored files only
      e.waitUntil(net.then(renew).catch(() => {}));
      return hit;
    } catch (err) { const hit = await cache.match(page ? '/' : req, { ignoreSearch: page }); if (hit) return hit; throw err; }
  })());
});
```

- **Network first, with a 2.5 s limit for the home page.** A slow network opens the stored copy instead of a white screen. If the app's home page is also reachable as `/index.html`, treat both paths as home.
- **A page opened from the stored copy gets stored files only.** Mixing a stored `index.html` with fresh `app.js` is how users end up with a "half-updated app".
- **Serve `/sw.js` with `Cache-Control: no-cache`.**
- **Never cache `/api/`.**
- Test that the cache name changed in every deploy that touches a shell file. A forgotten bump is invisible on your machine and breaks every phone. Test the slow path too: delay the home page 6 s in Playwright (`route` + `setTimeout`) and expect the stored copy at about 2.5 s.

## 16. Verifying it: Playwright with an iPhone keyboard stand-in

**What Chromium can and cannot tell you.** The stand-in imitates the keyboard (`visualViewport` shrinks, Safari's pan, stale readings). It does **not** imitate how iOS sizes the page (`html`/`body` height, `100%`/`vh`, fixed bars, standalone mode, the home-indicator area), does not shift the screenshot for a pan, and does not model Safari scrolling the document itself. Measured afterwards: the build that showed an empty band on a real iPhone and the build that fixed it look identical in Chromium (body 844 of 844 px, the tab bar in the same place, in a tab and as the home-screen app), so no Chromium check could have caught it. Use the tools below for what they can prove, and section 0 rule 4 for the rest.

### The generic check

```bash
node scripts/ios-check.cjs ./ios-check.config.cjs
```

`ios-check.cjs` reads a small config (URL, fields to tap, the shell or bottom bar, how to open/close a sheet, whether the app has its own pull to refresh, whether to also run as the home-screen app). For every field, at 390 and 440 wide, it checks:

1. one tap focuses it;
2. it ends up inside the visible band (`visualViewport.offsetTop` … `offsetTop + height`);
3. nothing covers it (`elementFromPoint` hits the field — catches sticky footers and tab bars);
4. Safari had no reason to pan (`__ios.pans === 0`) and no field under 16px (`__ios.small`);
5. no sideways scroll;
6. in shape A, the shell equals the visible band (±1 px);
7. leaving the field restores full height within ~500 ms even with a stale reading (`window.__stale = 51`).

Then, with real touch (`touch.js`, CDP `Input.dispatchTouchEvent`), in a browser tab and as the home-screen app:

8. a swipe scrolls (the page in shape B, the `scroller` in shape A);
9. a pull while scrolled down, a short pull, a sideways swipe and a pull with a sheet open do not reload;
10. a long pull at the top reloads **only where the app owns pull to refresh** (section 8), and is left to the browser otherwise;
11. sheet drag: a short drag springs back, a long drag closes, a flick under 110 px closes, a slow 90 px drag does not;
12. the time wheel: no `change` while open, one on blur, none for an empty value;
13. zero page errors and zero console errors.

### Writing your own checks — traps that cost time

- **Init scripts do not run on the first `about:blank`**, so `page.setContent(...)` after `addInitScript(iosKeyboard)` tests nothing. Serve a real URL (`python3 -m http.server`) and `goto` it.
- **First-run layers** (onboarding, coach marks, sign-in, cookie banners) swallow taps. Hide them in `prepare()` through the app's own state, then confirm the target is hit with `elementFromPoint`.
- **Some fields have no `type` attribute.** Select `input:not([type]), input[type=text]`, not `input[type=text]` alone.
- **Headless Chromium spaces touch moves about 50 ms apart.** A "flick" of 70 px in 3 moves is only ~0.45 px/ms. Make a flick a flick (90 px in 2 moves), and add the slow counterpart so the test proves speed is what closes it.
- **A pull that starts on an input is ignored on purpose.** Start pulls on a plain area of the screen.
- **Prove each guard fails without its fix.** Remove the fix, run the check, see it go red, put it back. (Removing the page-scroll exception from section 7 makes "a swipe scrolls" fail with 0 px.)
- **For changes meant to look identical** (a refactor, a pin that should not move anything when no keyboard is up), take before/after screenshots of the main screens and compare pixels; expect 0 % difference.
- Treat a real iPhone as the final check, and say which of the two you did.

```js
// the core of a keyboard check, if you need one by hand
const iosKeyboard = require('./scripts/ios-keyboard.js'), touch = require('./scripts/touch.js');
const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true, userAgent: touch.IPHONE_UA });
await ctx.addInitScript(iosKeyboard, 400);                     // keyboard height in px (414 on 440-wide phones)
const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
await page.goto(URL);                                          // a real URL, not setContent
const b = await page.locator('#field').boundingBox();
await touch.tap(cdp, b.x + 20, b.y + b.height / 2); await page.waitForTimeout(800);
const m = await page.evaluate(() => ({ top: visualViewport.offsetTop, end: visualViewport.offsetTop + visualViewport.height,
  f: document.activeElement.getBoundingClientRect().toJSON(), pans: __ios.pans, small: __ios.small }));
```

## 17. Wiring the kit into an app

```html
<script>
window.iosKitConfig = {
  layerOpen:    () => !!document.querySelector('.scrim.open, dialog[open]'),
  noPull:       () => document.body.classList.contains('in-session'),
  beforeReload: () => { try { flushPendingChanges(); } catch (e) {} },
  sheet:        '.sheet.open',
  sheetGrab:    ':scope > .grab',
  closeSheet:   () => closeSheet(),       // the app's own, history-aware close
  pull:         'auto',
};
</script>
<script src="/ios-kit.js"></script>      <!-- end of <body>; inline it in a single-file app -->
```

Then add the CSS for the app's shape (section 1), the `.kb` rules (section 4), 16px fields (section 3), the head (section 2), and run `ios-check.cjs`. Bump the service-worker cache (section 15).

## Checklist

- [ ] Section 0 read; the app's shape identified; no skeleton conversion slipped in; any page-sizing change flagged for a real iPhone
- [ ] Shape A: `#app` fixed by `inset`, one scroller per view, `overscroll-behavior`, `overflow-anchor:none` — or shape B: page scroll kept, overlays pinned with `--vvt`/`--kb`, `.kb body` bottom room
- [ ] Pins verified with `getComputedStyle` (they often lose to existing rules)
- [ ] Viewport meta with `viewport-fit=cover` and `interactive-widget=resizes-content`; `maximum-scale=1` on iOS only; in every HTML page
- [ ] Every field at least 16px (checked by the stand-in); `text-size-adjust:100%`; `touch-action:manipulation`
- [ ] `ios-kit.js` loaded and configured: keyboard, tap focus (not for pickers), `data-keep-kb`, drag guard, time wheel, pull to refresh with `beforeReload`, sheet drag through the app's own close, install
- [ ] Sheet `max-height` capped only under `.kb`, as a share of the visible band
- [ ] Centred forms use `safe center`
- [ ] Every layer on the history stack; one back press closes one layer
- [ ] Scroll position kept on redraw and per tab; scroll only to the person's own changes
- [ ] Safe-area padding on every edge; `overflow-wrap:anywhere` and `min-inline-size:0` on user text
- [ ] Install offer per browser, with iPad detected as `MacIntel` with touch
- [ ] Manifest with `id`, maskable icon, `apple-touch-icon`; launch images for every size, light and dark, names without `@`, `200` on the live host
- [ ] Service worker: cache bumped with every shell change, 2.5 s limit for the home page, stored sets never mixed, `/sw.js` served `no-cache`
- [ ] `ios-check.cjs` green; each guard seen failing without its fix; screenshots identical where nothing should change
- [ ] Real-iPhone check done — or the owner told exactly what to check and that it was not done
