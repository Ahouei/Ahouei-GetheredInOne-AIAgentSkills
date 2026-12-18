// Real touch for Playwright checks (SKILL.md section 16). page.mouse and page.tap are not enough for
// pull to refresh, sheet drags or the page-drag guard: those listen to touchstart/touchmove/touchend with
// passive:false, so the test must send real touch through CDP.
//
//   const touch = require('./touch.js');
//   const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: touch.IPHONE_UA });
//   await touch.standalone(ctx);                       // optional: behave like the home-screen app
//   const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
//   await touch.swipe(cdp, { x: 200, y: 250 }, { x: 200, y: 600 });               // a slow pull
//   await touch.swipe(cdp, { x: 200, y: 300 }, { x: 200, y: 380 }, { steps: 3 });  // a flick
//   await touch.alive(page)  // true if the page was NOT reloaded since the last call
exports.IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

exports.swipe = async function swipe(cdp, from, to, { steps = 10, ms = 16 } = {}) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from.x, y: from.y }] });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (to.x - from.x) * i / steps, y: from.y + (to.y - from.y) * i / steps }] });
    if (ms) await new Promise((r) => setTimeout(r, ms));
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};

exports.tap = async function tap(cdp, x, y) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};

// The home-screen app: navigator.standalone (iOS) and matchMedia('(display-mode: standalone)') (everyone else).
// Chromium has no switch for either, so both are faked before any page script runs.
exports.standalone = async function standalone(ctx) {
  await ctx.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { configurable: true, get: () => true });
    const mm = window.matchMedia.bind(window);
    window.matchMedia = (q) => /display-mode:\s*standalone/.test(q)
      ? { matches: true, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return false; } }
      : mm(q);
  });
};

// A reload wipes window globals: set a flag, and next time see whether it survived.
exports.alive = (page) => page.evaluate(() => { const a = !!window.__alive; window.__alive = true; return a; });
