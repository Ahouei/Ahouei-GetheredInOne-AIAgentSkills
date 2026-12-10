---
name: ios-pwa-optimization
description: Makes a web app or PWA behave like a native app on iPhone and iPad (Safari, Chrome on iOS, the home-screen app), on Chrome for Android and on desktop. Covers the on-screen keyboard (visualViewport pinning, the keyboard rising with the shell, focus inside the tap, no page panning), zoom (16px fields, maximum-scale on iOS only, double-tap), page dragging, custom pull to refresh, sheets on the history stack (back gesture and Android back), scroll that stays put, the iOS time wheel's early change event, install offers per browser, manifest and launch images, safe areas, long-word wrapping, a service worker that never mixes old and new files, and Playwright checks with an iPhone keyboard stand-in. Use when building or fixing a mobile web app or PWA, or for reports like "the keyboard covers the field", "the page jumps or zooms when I type", "the iPhone drags the whole page", "back closes the app instead of the sheet", "no pull to refresh in the home-screen app", "install button does nothing on iPhone", or "users see a half-updated app".
---

# iOS and PWA optimization

Everything here was found by shipping one installable list app to real iPhones, Android phones and desktops, and fixing each report until it stopped. Each rule says what the browser does, why the obvious fix fails, and what works. The code is plain JavaScript and CSS with no framework, so it can be ported to any stack.

The browsers this covers:

| Where | Engine | What matters here |
|---|---|---|
| Safari on iPhone and iPad | WebKit | The keyboard covers the page instead of resizing it. Fields under 16px make the page zoom in. Focus only raises the keyboard inside a tap. |
| Chrome, Firefox and Edge on iPhone | WebKit as well | Everything that applies to Safari applies here too. |
| Home-screen app on iOS (`display: standalone`) | WebKit | No address bar, no reload button, no back button. Launch images need exact media queries. |
| Chrome on Android | Blink | With `interactive-widget=resizes-content` the keyboard shrinks the page. `beforeinstallprompt` gives a real install prompt. |
| Desktop Chrome and Edge | Blink | Install prompt. Mouse, not touch. |
| Safari on a Mac, Firefox on Android | WebKit or Gecko | They install only from their own menu, so the app must show the steps. |

## 1. The architecture that makes the rest possible

Fix the page and scroll only inside the app. Every keyboard, zoom and drag fix below assumes this.

```css
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%;touch-action:manipulation}
html,body{margin:0;height:100%;overflow:hidden;overscroll-behavior:none}
/* pinned to the part of the screen that is in sight: the keyboard takes --kb off the bottom, a panned page adds --vvt at the top */
#app{position:fixed;inset-inline:0;inset-block:var(--vvt,0px) var(--kb,0px);overflow:hidden;overflow:clip;
     display:flex;flex-direction:column;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#app input,#app textarea{-webkit-user-select:text;user-select:text}
.screen{flex:1;min-block-size:0;overflow-y:auto;overscroll-behavior:contain;overflow-anchor:none}
```

- **The body never scrolls.** One `.screen` per view scrolls, and each sheet body scrolls on its own. Then Safari has nothing to rubber-band and the keyboard has no page to shove.
- **`overflow-anchor:none`** on every scroller, because the app keeps the reader's place itself (section 9). Leaving browser scroll anchoring on as well makes the two fight.
- **`overscroll-behavior:contain`** on inner scrollers, so a flick at the end of a sheet does not scroll the list under it.
- **`touch-action:manipulation`** on `html` and on buttons stops double-tap zoom and the old 300 ms tap delay, and keeps pinch zoom.
- **`user-select:none` and `-webkit-touch-callout:none`** on the app chrome stop a long press from selecting a button label or opening the link menu. Fields stay selectable.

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
<!-- one pair per phone size, light and dark; the media query must match the device exactly or nothing shows -->
<link rel="apple-touch-startup-image" href="/icons/splash-402-light.png" media="(device-width: 402px) and (device-height: 874px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)">
<link rel="apple-touch-startup-image" href="/icons/splash-402-dark.png"  media="(device-width: 402px) and (device-height: 874px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait) and (prefers-color-scheme: dark)">
<link rel="apple-touch-startup-image" href="/icons/splash-440-light.png" media="(device-width: 440px) and (device-height: 956px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)">
<link rel="apple-touch-startup-image" href="/icons/splash-440-dark.png"  media="(device-width: 440px) and (device-height: 956px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait) and (prefers-color-scheme: dark)">
<script src="/boot.js"></script>   <!-- before the stylesheets: no flash of the wrong theme or direction -->
```

- **`viewport-fit=cover`** lets the app draw under the notch and the home indicator. Then you must pad with `env(safe-area-inset-*)` yourself (section 12).
- **`interactive-widget=resizes-content`** makes Chrome on Android shrink the layout when the keyboard opens. iOS ignores it, so the code in section 4 handles both.
- **Launch images** are full-size PNGs at device pixels (1206×2622 for a 402×874 pt phone at 3×, 1320×2868 for a 440×956 pt one). A dark one is listed after the light one with `prefers-color-scheme: dark`. Add a pair for each phone size you support. A phone with no matching query shows a blank screen at launch, which is acceptable but not pretty.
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

## 3. No zoom, by three separate fixes

| Cause | Fix |
|---|---|
| iOS zooms into any focused field under 16px and stays zoomed | `input,textarea,select{font-size:max(16px,1em)}`, plus `maximum-scale=1` on iOS from the boot script |
| Double tap zooms | `touch-action:manipulation` on `html` and buttons |
| Text grows when the phone is turned to landscape | `-webkit-text-size-adjust:100%;text-size-adjust:100%` |

Check the 16px rule in tests, not by eye. A designer's 15px search box, or a field inside a chip set to `font-size:.9em`, brings the zoom back. The keyboard stand-in in `scripts/ios-keyboard.js` records every focused field under 16px in `window.__ios.small`.

## 4. The keyboard: pin the shell to what is in sight

**What iOS does.** The keyboard does not resize the page. `innerHeight` and `documentElement.clientHeight` stay the same. Only `visualViewport.height` shrinks. Safari may also **pan** the page up to show the field: `visualViewport.offsetTop` becomes greater than 0, and a `position:fixed` bottom bar is then hidden behind the keyboard or floats in the middle of the screen.

**What Chrome on Android does** with `resizes-content`: the layout itself gets shorter.

**What fails:**

- `100vh` and `100dvh`: neither changes for the iOS keyboard.
- Listening only to `window.resize`: it does not fire on iOS.
- Trusting `visualViewport` at any moment: it reports the keyboard's height after the keyboard has already closed, and it reports a pinch zoom as if it were a keyboard.

**What works** is a `fit()` function that sets `--kb` (the covered bottom) and `--vvt` (the pan at the top) on the root, and applies these rules:

1. **Believe a keyboard only while a text field has focus.** With no field focused, the page is never covered, whatever the phone still reports. This alone fixes the "gap at the bottom after closing the keyboard" bug.
2. **Ignore a pinch and nonsense readings.** If `visualViewport.scale` is not 1, or the height is 0 or less, return early.
3. **Rise with the keyboard, not after it.** Save the keyboard height per screen width in `localStorage`. On `focusin`, apply the saved height at once as a guess. The phone confirms within a moment; if it never does, drop the guess after about 900 ms.
4. **Never grow back in the middle of a press.** On `focusout`, wait 60 ms, and wait longer while a finger or mouse button is down. Otherwise the button under the finger moves before the tap lands, and the tap hits whatever moved into its place. Moving from one field to the next is not a close.
5. **Recognise a phone that resizes the page itself:** layout height more than 120 px below the tallest seen at this width. This is the Android case.
6. **Measure afresh when the width changes** (rotation). Refit 300 ms after `orientationchange`.
7. **Keep the focused field in sight inside its own scroller.** Never use `scrollIntoView`: it may pan the whole page.

```js
const vv = window.visualViewport, root = document.documentElement;
const view = { tall: 0, wide: 0, open: false, guess: 0, until: 0 };
const kbKey = () => 'app.kb.' + view.wide;
export const typingIn = el => !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' &&
  !/^(button|checkbox|radio|range|file|hidden|submit|color|image|reset)$/.test(el.type))) && !el.readOnly && !el.disabled;

function fit() {
  if (vv && (Math.abs(vv.scale - 1) > 0.02 || !(vv.height > 0))) return;        // a pinch is not a keyboard
  const lay = root.clientHeight, w = root.clientWidth;
  if (w !== view.wide) { view.wide = w; view.tall = 0; view.guess = 0; }        // turned around: measure afresh
  if (lay > view.tall) view.tall = lay;
  const typing = typingIn(document.activeElement);
  let top = vv ? Math.max(0, vv.offsetTop) : 0, under = vv ? Math.max(0, lay - (vv.offsetTop + vv.height)) : 0;
  const shrunk = view.tall - lay > 120;                                         // a phone that resizes the page itself
  if (under > 60 && typing) { try { localStorage.setItem(kbKey(), String(Math.round(under))); } catch {} }
  if (view.guess) {
    if (under > 60 || shrunk || !typing || performance.now() > view.until) view.guess = 0;
    else { under = view.guess; top = 0; }
  }
  const pin = typing && under > 60, open = pin || (typing && shrunk);
  root.style.setProperty('--vvt', (pin ? top : 0) + 'px');
  root.style.setProperty('--kb', (pin ? under : 0) + 'px');
  if (open !== view.open) { view.open = open; root.classList.toggle('kb', open); }
  requestAnimationFrame(reveal);
}
function reveal() {                                                              // the field stays in sight in its own scroller
  const el = document.activeElement; if (!view.open || !typingIn(el)) return;
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY; if (o !== 'auto' && o !== 'scroll') continue;
    const a = el.getBoundingClientRect(), s = p.getBoundingClientRect();
    if (a.bottom + 12 > s.bottom) p.scrollTop += a.bottom + 12 - s.bottom;
    else if (a.top - 12 < s.top) p.scrollTop -= s.top - a.top + 12;
    return;
  }
}
let leave, pressing = false;
const later = () => { clearTimeout(leave); leave = setTimeout(() => { if (pressing) later(); else fit(); }, 60); };
document.addEventListener('focusin', e => {
  if (!typingIn(e.target)) return later();
  clearTimeout(leave);
  if (!view.open) {
    let was = 0; try { was = +localStorage.getItem(kbKey()) || 0; } catch {}
    if (was > 60 && was < view.tall * 0.7) { view.guess = was; view.until = performance.now() + 900; setTimeout(fit, 950); }
  }
  fit();
});
document.addEventListener('focusout', later);
for (const n of ['touchstart', 'mousedown']) document.addEventListener(n, () => { pressing = true; }, { capture: true, passive: true });
for (const n of ['touchend', 'touchcancel', 'mouseup', 'click']) document.addEventListener(n, () => setTimeout(() => { pressing = false; }, 0), { capture: true, passive: true });
if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 300)); fit();
```

While the keyboard is up, hide what does not belong above it, and let sheets use the whole remaining height:

```css
.kb .tabbar{display:none}
.kb .sheet{padding-block-end:0;max-block-size:100%}
.kb .sheet.tall{block-size:100%}
.kb .sticky-when-idle{position:static}        /* a sticky strip that would eat half the small space */
```

**Keep the keyboard open across taps on suggestion chips.** A tap on a button moves focus out of the field and closes the keyboard. Call `preventDefault()` on `mousedown` for chips that work with the field, such as suggestions, "when" chips or a sheet footer. The click still fires and the field keeps focus:

```js
document.addEventListener('mousedown', e => { if (e.target.closest('.hint button, .chips-for-field button')) e.preventDefault(); });
```

## 5. A tap on a field: put the cursor in by hand

Even with the shell pinned, Safari pans the page on the native focus of a field near the bottom. The fix is to take the focus over: on `touchend`, if the finger did not move (10 px tolerance) and the target is a field (or a label for one), call `preventDefault()` and `el.focus({ preventScroll: true })`.

```js
let finger = null;
// Listening to touchstart at all also makes Safari show :active styles, which it skips when nothing listens.
document.addEventListener('touchstart', e => { const t = e.touches[0]; finger = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
document.addEventListener('touchend', e => {
  const t = e.changedTouches[0], lab = e.target.closest && e.target.closest('label');
  const el = typingIn(e.target) ? e.target : lab && !e.target.closest('button,a') ? lab.querySelector('input,textarea') : null;
  if (!finger || !e.cancelable || !typingIn(el) || document.activeElement === el) return;
  if (Math.abs(t.clientX - finger.x) > 10 || Math.abs(t.clientY - finger.y) > 10) return;   // a scroll, not a tap
  e.preventDefault(); el.focus({ preventScroll: true });
}, { passive: false });
```

A field that already has focus is left alone, so the native caret placement and the text selection loupe keep working inside it.

## 6. Focus has to happen inside the tap

iOS raises the keyboard only for a `focus()` that runs **synchronously inside a user gesture**. A focus after `await`, `setTimeout`, `requestAnimationFrame` or a CSS transition places the caret, but the keyboard stays down. The person then taps a second time and the field jumps.

- When a tap opens a sheet with a field, build the sheet and focus the field **in the same click handler**, before any `await`. Use `focus({ preventScroll: true })`. The sheet's slide-in animation can run afterwards; the focus does not need to wait for it.
- Do not "open, then fetch, then focus". Focus first, then fill in the data.

## 7. Stop the page dragging where nothing scrolls

With the body fixed, iOS still drags the whole page (and the keyboard with it) when a finger moves on something that cannot scroll. Cancel a one-finger `touchmove` unless an ancestor can scroll, or the element is meant to be dragged:

```js
document.addEventListener('touchmove', e => {
  if (!e.cancelable || e.touches.length > 1) return;                       // pinch zoom stays the person's
  for (let el = e.target; el && el !== document.body && el.nodeType === 1; el = el.parentElement) {
    if (el.matches('input[type="range"],[data-drag],textarea')) return;
    const o = getComputedStyle(el).overflowY;
    if ((o === 'auto' || o === 'scroll') && el.scrollHeight > el.clientHeight + 1) return;
  }
  e.preventDefault();
}, { passive: false });
```

The listener must be `{ passive: false }`, or `preventDefault()` is ignored and only a console warning appears. Mark sheet grab handles and sheet headers with `data-drag` and `touch-action:none` so drag-to-close keeps working.

## 8. Pull to refresh, built in

Because the body never scrolls, no browser offers its own pull to refresh, and the home-screen app has no reload button at all. Build one that behaves the same in Safari, Chrome and the installed app:

- **Start** only with one finger, at the top of everything under the finger (no ancestor scrolled down). Never start while a sheet is open, while the keyboard is up, or on `[data-drag]`, `[data-nopull]` or form fields.
- **Decide on the first 3 px of movement.** Up, sideways (`|dx| > dy`) or an inner scroller that is already scrolling means it is not a pull; let it go.
- **Follow the finger with damping**: `d = y·R·k / (R + k·y)`, with R = 220 and k = 0.7. Arm at 62 px. The mark rotates in as it comes down and turns the accent colour when armed.
- **On release past the line**, show it spinning, then `location.reload()` after about 400 ms. Remove the mark after 8 s in case no reload comes (offline, no stored copy).
- **Keep unsent changes on the phone** (in IndexedDB or `localStorage`) so a reload never drops them, and send them after the reload.
- Position the mark at `env(safe-area-inset-top) + 6px`, with `pointer-events:none`.

```js
const PULL = { need: 62, reach: 220, give: 0.7 };
let pull = null;
const nothingAbove = t => { for (let el = t; el && el !== document.body && el.nodeType === 1; el = el.parentElement) {
  const o = getComputedStyle(el).overflowY;
  if ((o === 'auto' || o === 'scroll') && el.scrollHeight > el.clientHeight + 1 && el.scrollTop > 0) return false; } return true; };
document.addEventListener('touchstart', e => {
  if (pull && pull.on) return; pull = null; const t = e.target;
  if (e.touches.length !== 1 || sheetIsOpen() || kbOpen() || !t.closest || t.closest('[data-drag],[data-nopull],input,textarea,select') || !nothingAbove(t)) return;
  pull = { x: e.touches[0].clientX, y: e.touches[0].clientY, on: false, d: 0 };
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!pull) return; if (e.touches.length !== 1) return end(false);
  const dx = e.touches[0].clientX - pull.x, dy = e.touches[0].clientY - pull.y;
  if (!pull.on) {
    if (Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
    if (dy <= 0 || Math.abs(dx) > dy || !e.cancelable || !nothingAbove(e.target)) { pull = null; return; }
    pull.on = true;
  }
  if (dy < -2) return end(false);
  e.preventDefault();
  const y = Math.max(0, dy); pull.d = (y * PULL.reach * PULL.give) / (PULL.reach + PULL.give * y);
  drawMark(pull.d, pull.d >= PULL.need ? 'ready' : 'pull');
}, { passive: false });
document.addEventListener('touchend', () => { if (pull) end(pull.on && pull.d >= PULL.need); }, { passive: true });
document.addEventListener('touchcancel', () => { if (pull) end(false); }, { passive: true });
```

## 9. Sheets on the history stack

On an iPhone the edge swipe means "back", on Android the system back button does, and on desktop Escape does. People expect any of them to close the sheet in sight, not to leave the app. Make every sheet layer one step of the history:

- **Opening** calls `history.pushState({ sheet: n, page: PAGE }, '')` at the same URL. A sheet is a layer, not a place. `PAGE` is a random token per page load, so a history step left by an earlier load stands for no layer.
- **Closing from the screen** (the ✕, the scrim, Escape, a finished action) calls `history.go(-n)` and never pops the layer directly. Otherwise a dead history entry is left behind, and the next "back" seems to do nothing.
- **`popstate`** reads how many layers the new step stands for and lowers the sheet to that. If the person goes *forward* into a layer that was closed, there is nothing to show, so call `history.back()`.
- **A sheet over a sheet** (a picker opens an editor, the editor asks before it deletes) keeps the lower layer's DOM whole, including what was typed and how far it was scrolled, in a `DocumentFragment`, and puts it back as it was. The lower layer's `onClose(true)` tells it that it is visible again.
- Guard against double closes: a second close while one is in flight still goes back only one step.
- Animate a change of height between layers with a `translateY` from the old height (300 ms, `cubic-bezier(.32,.72,0,1)`), and skip it under `prefers-reduced-motion`.

## 10. Scroll that stays put

- **Redrawing a view keeps the reader's place.** Before a redraw, note the first row whose bottom is below the scroller's top and where it sits. After the redraw, adjust `scrollTop` by however far that row moved. Do this whenever another device's change redraws the list.
- **Order changes glide** (FLIP): record each row's `top`, redraw, then animate each row from `translateY(old − new)` to none (about 360 ms, `cubic-bezier(.23,1,.32,1)`), keeping the visible section heading anchored. Skip this under reduced motion.
- **Each tab remembers its own scroll position**, keyed by tab and item id: save `scrollTop` before switching and restore it after drawing.
- **A tap on the tab that is already open scrolls to the top**, smoothly, like a native tab bar.
- **Only scroll to what this person did.** `scrollIntoView({ block: 'nearest' })` for a row they just added or restored, never for a row that arrived from someone else's device, and never while a sheet is open.

```js
function steady(draw) {
  const sc = document.querySelector('.screen'); if (!sc || !sc.scrollTop) return draw();
  const edge = sc.getBoundingClientRect().top; let id = null, y = 0;
  for (const r of sc.querySelectorAll('.row[data-id]')) { const b = r.getBoundingClientRect(); if (b.bottom > edge) { id = r.dataset.id; y = b.top; break; } }
  draw();
  const r = id && sc.querySelector('.row[data-id="' + id + '"]'); if (!r) return;
  const d = r.getBoundingClientRect().top - y; if (Math.abs(d) > 1) sc.scrollTop += d;
}
```

## 11. iOS form-control quirks

- **The time wheel fires `change` as it opens.** An `<input type="time">` on an iPhone fills in the current time and fires `input` and `change` the moment its wheel appears, while the field still has focus. If the app saves and redraws on that `change`, the redraw removes the open wheel and the picker closes itself. Commit on `focusout`, and on `change` only when the field no longer has focus:

```js
const isTime = t => t && t.matches && t.matches('input[type="time"],input[type="date"]');
document.addEventListener('change', e => { if (isTime(e.target) && document.activeElement !== e.target) commit(e.target); });
document.addEventListener('focusout', e => { if (isTime(e.target)) commit(e.target); });
// commit() must be idempotent and ignore an empty value (the wheel's "Reset")
```

- The same rule holds for any control whose native picker opens over the page: never redraw the element that owns an open picker.
- A field inside a `label` gets its focus through section 5, so a tap on the label text raises the keyboard with no pan.

## 12. Safe areas, wrapping and touch feedback

- **Pad with `env(safe-area-inset-*)`** wherever the app reaches a screen edge: the header (`padding-top: calc(16px + env(safe-area-inset-top))`), the tab bar (`margin-bottom: calc(8px + env(safe-area-inset-bottom))`), the bottom of sheets, toasts above the tab bar, and the pull-to-refresh mark.
- **Long words must wrap.** A single long word (a URL, a long product name, an unbroken run of Persian letters) runs off the screen on a phone. On every text that can hold user content, use `overflow-wrap:anywhere`, plus `min-inline-size:0` on its flex parent. Without the second rule, a flex child refuses to shrink below its longest word.
- **Press feedback:** `:active{transform:scale(.95)}` with a short `transform` transition on buttons and chips. Safari shows `:active` only when something on the page listens to `touchstart` (section 5 provides that listener).
- **Minimum tap target** 44×44 pt. Rows 52–64 px tall.
- Honour `prefers-reduced-motion` with a global override that sets animation and transition durations to near zero.

## 13. Offer to install, per browser

Only Chromium hands over a real prompt. Everywhere else the offer has to open the steps. Detection is a pure function, so it can be unit tested:

```js
export function kindFor({ ua = '', platform = '', touch = 0, standalone = false, hasPrompt = false }) {
  if (standalone) return null;                       // already installed: offer nothing
  if (hasPrompt) return 'prompt';                    // Chrome or Edge on Android and desktop
  const ios = /iPad|iPhone|iPod/.test(ua) || (platform === 'MacIntel' && touch > 1);
  if (ios) return 'ios';                             // Share → Add to Home Screen (in Chrome on iOS too, from its share menu)
  if (/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg\/|OPR\/|Firefox/.test(ua)) return 'mac';   // File → Add to Dock
  if (/Android/.test(ua) && /Firefox\//.test(ua)) return 'firefox';   // menu → Install
  return null;
}
let deferred = null, installed = false;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; redraw(); });   // keep it for our own button
addEventListener('appinstalled', () => { deferred = null; installed = true; redraw(); });
const standalone = () => installed || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export async function promptInstall() {
  if (!deferred) return false; const ev = deferred; deferred = null;      // a prompt can be shown only once
  ev.prompt(); let ok = false; try { ok = (await ev.userChoice).outcome === 'accepted'; } catch {}
  if (ok) installed = true; redraw(); return ok;
}
```

- A dismissed offer stays dismissed (store it). Keep a quiet "Install" row in settings for later.
- `navigator.standalone` is the iOS signal. `display-mode: standalone` covers the rest.
- Show the iOS steps with the real share icon and the real menu item wording, in the app's language.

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

- **Network first, with a 2.5 s limit for the home page.** A slow network opens the stored copy instead of a white screen.
- **A page opened from the stored copy gets stored files only.** Mixing a stored `index.html` with fresh `app.js` is how users end up with a "half-updated app" that throws on start.
- **Serve `/sw.js` with `Cache-Control: no-cache`** (in `_headers` or the server). Current browsers skip the HTTP cache for the worker script by default, but a CDN or an older browser may not, and then phones keep an old worker.
- **Never cache `/api/`.** Live data has its own sync.
- Test that the cache name changed in every deploy that touches a shell file. A forgotten bump is invisible on your machine and breaks every phone.

## 16. Verifying it: Playwright with an iPhone keyboard stand-in

Chromium cannot show the iOS keyboard. `scripts/ios-keyboard.js` replaces `window.visualViewport` with one that behaves like an iPhone's:

- the layout keeps its size;
- the visible height shrinks 260 ms after focus;
- the page pans first if the field would be covered and the focus did not ask for `preventScroll`;
- after the field is left, the height is stale until you clear `window.__stale`.

It draws a striped bar where the keyboard would be, so screenshots show it, and it records pans and small fields. **It is an imitation, not Safari.** Treat a real iPhone as the final check.

```js
const { chromium } = require('playwright');
const iosKeyboard = require('./scripts/ios-keyboard.js');
const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await ctx.addInitScript(iosKeyboard, 400);                     // keyboard height in px (414 on 440-wide phones)
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 34 } }).catch(() => {});   // home indicator
await page.goto(URL); await page.tap('input');
await page.waitForTimeout(700);
const m = await page.evaluate(() => {
  const vv = visualViewport, a = document.querySelector('#app').getBoundingClientRect(), f = document.activeElement.getBoundingClientRect();
  return { top: vv.offsetTop, end: vv.offsetTop + vv.height, a0: a.top, a1: a.bottom, f0: f.top, f1: f.bottom, pans: __ios.pans, small: __ios.small };
});
// the shell is exactly the part in sight, the field is inside it, Safari had no reason to pan, no field under 16px
```

Checks worth automating, in every language × theme × width (320, 390, 402, 440):

1. Keyboard up: the shell's top and bottom equal `visualViewport.offsetTop` and `offsetTop + height` (±1 px).
2. The focused field is inside that band, and a bar meant to sit on the keyboard ends within 14 px of its top.
3. `__ios.pans === 0` and `__ios.small` is empty.
4. The second focus rises *with* the keyboard: 60 ms after the tap the shell bottom is already at `innerHeight − kb`.
5. Leaving the field makes the app full height within about 110 ms, even with a stale reading (`window.__stale = 51`).
6. No sideways scroll: `scrollWidth <= clientWidth`.
7. Pull to refresh with real touch through CDP (`Input.dispatchTouchEvent`):
   - a short pull shows the mark and does not reload;
   - a pull is ignored when the list is scrolled down, when the swipe is sideways, or when a sheet is open;
   - a long pull arms, then reloads (a `window.__alive` flag is gone afterwards).
8. The time wheel: focus the field, set a value, and dispatch `input` and `change` while it still has focus. Expect no save and no redraw (the element is still in the document and still focused). Expect one save on blur. An empty value saves nothing.
9. History:
   - back closes exactly the top sheet;
   - forward into a closed layer goes back again;
   - closing with ✕ leaves no dead history entry.
10. Zero console errors and zero page errors in every run.

## Checklist

- [ ] Body fixed, one scroller per view, `overscroll-behavior` set, `overflow-anchor:none`
- [ ] Viewport meta with `viewport-fit=cover` and `interactive-widget=resizes-content`; `maximum-scale=1` added on iOS only
- [ ] Every field at least 16px; `text-size-adjust:100%`; `touch-action:manipulation`
- [ ] Shell pinned to `visualViewport` through `--kb` and `--vvt`, trusted only while a text field has focus, rising with the remembered height, never shrinking back mid-press
- [ ] Manual focus on tap with `preventScroll`; sheet fields focused inside the tap
- [ ] Non-passive `touchmove` guard where nothing scrolls
- [ ] Custom pull to refresh that keeps unsent changes
- [ ] Sheets on the history stack with a page token, closed through `history.go`
- [ ] Scroll position kept on redraw and per tab; scroll only to the person's own changes
- [ ] Native pickers committed on blur, never redrawn while open
- [ ] Safe-area padding on every edge; `overflow-wrap:anywhere` and `min-inline-size:0` on user text
- [ ] Install offer per browser, with iPad detected as `MacIntel` with touch
- [ ] Manifest with `id`, maskable icon, `apple-touch-icon`, launch images light and dark per device
- [ ] Service worker: versioned cache bumped with every shell change, a 2.5 s limit for the home page, stored sets never mixed, `/sw.js` served `no-cache`
- [ ] Playwright run with the keyboard stand-in and real touch, then a check on a real iPhone
