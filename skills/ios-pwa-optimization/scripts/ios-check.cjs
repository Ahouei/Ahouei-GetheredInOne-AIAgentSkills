#!/usr/bin/env node
/* One Playwright pass over SKILL.md section 16 for any app: keyboard, layout, touch, sheets, time wheel.
 *
 *   node ios-check.cjs ./my-app.ios-check.config.cjs
 *
 * The config is a CommonJS module (every key but url is optional):
 *
 *   module.exports = {
 *     url: 'http://localhost:8080/',
 *     sizes: [[390, 844], [440, 956]],              // phone widths to run the keyboard checks at
 *     setup: async (page) => page.route(/\/api\//, (r) => r.fulfill({ status: 401, json: {} })),   // before the page loads
 *     prepare: async (page) => {},                  // after it loads: hide onboarding/coach marks/sign-in so screens can be tapped
 *     ignoreErrors: /Failed to load resource/,      // errors that only exist because there is no backend in the test
 *     fields: [                                     // fields to tap, each with what has to happen first
 *       { name: 'search', sel: '#q' },
 *       { name: 'editor, last field', sel: '.sheet.open input >> nth=-1', before: async (p) => p.evaluate(() => openEditor()) },
 *     ],
 *     shell: '#app',                                // fixed-shell apps: the shell must equal the visible band
 *     bottomBar: '.tabbar',                         // must sit at the bottom of the screen when no keyboard is up
 *     bottomGap: 0,                                 // px the bar is meant to float above the bottom edge
 *     scroller: null,                               // where a swipe should scroll (null = the page itself)
 *     sheet: { open: async (p) => p.evaluate(() => openSheet()), isOpen: () => !!document.querySelector('.sheet.open'),
 *              el: '.sheet.open', close: async (p) => p.evaluate(() => closeSheet()) },
 *     pull: true,                                   // the app has its own pull to refresh (section 8)
 *     standalone: true,                             // also run the touch checks as the home-screen app
 *   };
 *
 * Exit code 1 on any failure. It is Chromium with an iPhone keyboard stand-in, not Safari: anything that
 * touches how the page itself is sized still needs a real iPhone (SKILL.md section 0).
 */
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
const iosKeyboard = require('./ios-keyboard.js');
const touch = require('./touch.js');
const C = require(path.resolve(process.argv[2] || './ios-check.config.cjs'));
let fails = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };

async function open(b, [w, h], { standalone = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, serviceWorkers: 'block', userAgent: touch.IPHONE_UA });
  await ctx.addInitScript(iosKeyboard, w >= 440 ? 414 : 400);
  if (standalone) await touch.standalone(ctx);
  const p = await ctx.newPage(); p.errs = [];
  const keep = (t) => !(C.ignoreErrors && C.ignoreErrors.test(t));
  p.on('pageerror', (e) => { if (keep(e.message)) p.errs.push(e.message); });
  p.on('console', (m) => { if (m.type() === 'error' && keep(m.text())) p.errs.push('console: ' + m.text()); });
  if (C.setup) await C.setup(p);
  await p.goto(C.url); await p.waitForTimeout(C.settle || 1500);
  if (C.prepare) await C.prepare(p);
  p.cdp = await ctx.newCDPSession(p);
  return p;
}

async function keyboard(p, f) {
  if (f.before) { await f.before(p); await p.waitForTimeout(500); }
  const el = p.locator(f.sel).first();
  await el.scrollIntoViewIfNeeded().catch(() => {});
  const box = await el.boundingBox(); if (!box) return ok(false, `${f.name}: field not found or hidden (${f.sel})`);
  await touch.tap(p.cdp, box.x + Math.min(20, box.width / 2), box.y + box.height / 2); await p.waitForTimeout(800);
  const m = await p.evaluate((shell) => {
    const vv = visualViewport, a = document.activeElement, f = a.getBoundingClientRect(), r = document.documentElement;
    const s = shell && document.querySelector(shell); const sb = s && s.getBoundingClientRect();
    return { focused: a !== document.body, top: vv.offsetTop, end: vv.offsetTop + vv.height, f0: f.top, f1: f.bottom,
      pans: __ios.pans, small: __ios.small.slice(), side: r.scrollWidth > r.clientWidth, s0: sb && sb.top, s1: sb && sb.bottom,
      hit: (() => { const h = document.elementFromPoint(f.left + Math.min(20, f.width / 2), Math.max(0, f.top + f.height / 2)); return !!h && (h === a || a.contains(h)); })() };
  }, C.shell || null);
  ok(m.focused, `${f.name}: one tap focuses the field`);
  ok(m.f0 >= m.top - 1 && m.f1 <= m.end + 1, `${f.name}: field in sight above the keyboard (${Math.round(m.f0)}–${Math.round(m.f1)} in ${Math.round(m.top)}–${Math.round(m.end)})`);
  ok(m.hit, `${f.name}: nothing (a sticky bar, the tab bar) covers the field`);
  ok(m.pans === 0, `${f.name}: Safari had no reason to pan (pans ${m.pans})`);
  ok(!m.small.length, `${f.name}: no field under 16px ${m.small.join(', ')}`);
  ok(!m.side, `${f.name}: no sideways scroll`);
  if (C.shell) ok(Math.abs(m.s0 - m.top) <= 1 && Math.abs(m.s1 - m.end) <= 1, `${f.name}: the shell is exactly the visible band (${m.s0}–${m.s1})`);
  await p.evaluate(() => { window.__stale = 51; document.activeElement.blur(); }); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !document.documentElement.classList.contains('kb') && getComputedStyle(document.documentElement).getPropertyValue('--kb').trim() === '0px'),
    `${f.name}: full height again after leaving the field (stale reading ignored)`);
  await p.evaluate(() => { window.__stale = 0; });
  await pans0(p);
}
const pans0 = (p) => p.evaluate(() => { __ios.pans = 0; __ios.small.length = 0; });

async function layout(p, label) {
  const m = await p.evaluate((bar) => {
    const b = bar && document.querySelector(bar), r = b && b.getBoundingClientRect();
    return { bar: r ? innerHeight - r.bottom : null, docH: document.documentElement.getBoundingClientRect().height, ih: innerHeight };
  }, C.bottomBar || null);
  const want = C.bottomGap || 0;   // a floating tab bar is meant to sit a little above the edge
  if (C.bottomBar) ok(m.bar !== null && Math.abs(m.bar - want) <= 2, `${label}: the bottom bar sits at the bottom (gap ${m.bar === null ? 'n/a' : Math.round(m.bar)} px, expected ${want})`);
}

async function touches(p, label, standalone) {
  const w = await p.evaluate(() => innerWidth), h = await p.evaluate(() => innerHeight), x = Math.round(w / 2);
  const pos = () => p.evaluate((s) => s ? document.querySelector(s).scrollTop : (document.scrollingElement || document.documentElement).scrollTop, C.scroller || null);
  const top = () => p.evaluate((s) => { if (s) document.querySelector(s).scrollTop = 0; window.scrollTo(0, 0); }, C.scroller || null);
  await top(); await touch.alive(p);
  await touch.swipe(p.cdp, { x, y: h * 0.8 }, { x, y: h * 0.3 }); await p.waitForTimeout(700);
  const y = await pos(); ok(y > 50, `${label}: a swipe up scrolls (${Math.round(y)} px)`);
  await touch.swipe(p.cdp, { x, y: h * 0.35 }, { x, y: h * 0.8 }); await p.waitForTimeout(900);
  ok(await touch.alive(p), `${label}: a pull while scrolled down does not reload`);
  await top(); await p.waitForTimeout(200);
  await touch.swipe(p.cdp, { x, y: h * 0.3 }, { x, y: h * 0.3 + 40 }); await p.waitForTimeout(900);
  ok(await touch.alive(p), `${label}: a short pull at the top does not reload`);
  await touch.swipe(p.cdp, { x: 40, y: h * 0.3 }, { x: w - 40, y: h * 0.3 + 80 }, { steps: 12 }); await p.waitForTimeout(900);
  ok(await touch.alive(p), `${label}: a sideways-first swipe is not a pull`);
  if (C.sheet) {
    await C.sheet.open(p); await p.waitForTimeout(500);
    await touch.swipe(p.cdp, { x, y: h * 0.25 }, { x, y: h * 0.8 }); await p.waitForTimeout(900);
    ok(await touch.alive(p), `${label}: no pull while a sheet is open`);
    await C.sheet.close(p); await p.waitForTimeout(400);
  }
  const pageScrolls = await p.evaluate(() => { const se = document.scrollingElement || document.documentElement; return getComputedStyle(document.documentElement).overflowY !== 'hidden' && se.scrollHeight > se.clientHeight + 1; });
  const ownPull = C.pull && (standalone || !pageScrolls);   // a scrolling page in a browser tab keeps the browser's pull
  await top(); await p.waitForTimeout(200);
  await touch.swipe(p.cdp, { x, y: h * 0.3 }, { x, y: h * 0.85 }, { steps: 14 }); await p.waitForTimeout(2500);
  const reloaded = !(await p.evaluate(() => !!window.__alive));
  ok(reloaded === !!ownPull, `${label}: a long pull at the top ${ownPull ? 'reloads' : 'is left to the browser (no reload of our own)'}`);
  if (reloaded && C.prepare) { await p.waitForTimeout(C.settle || 1500); await C.prepare(p); }
}

async function sheetDrag(p) {
  if (!C.sheet) return;
  const isOpen = () => p.evaluate(C.sheet.isOpen);
  const top = () => p.evaluate((s) => Math.round(document.querySelector(s).getBoundingClientRect().top), C.sheet.el);
  const x = Math.round(await p.evaluate(() => innerWidth / 2));
  await C.sheet.open(p); await p.waitForTimeout(500); const t0 = await top();
  await touch.swipe(p.cdp, { x, y: t0 + 10 }, { x, y: t0 + 60 }, { steps: 6, ms: 30 }); await p.waitForTimeout(500);
  ok(await isOpen() && Math.abs((await top()) - t0) <= 1, 'sheet: a short drag springs back');
  await touch.swipe(p.cdp, { x, y: t0 + 10 }, { x, y: t0 + 260 }); await p.waitForTimeout(600);
  ok(!(await isOpen()), 'sheet: a long drag closes it');
  await C.sheet.open(p); await p.waitForTimeout(500);
  // 90 px is under the 110 px distance rule, so only the release speed can close it (headless spaces moves ~50 ms apart)
  await touch.swipe(p.cdp, { x, y: t0 + 10 }, { x, y: t0 + 100 }, { steps: 2, ms: 0 }); await p.waitForTimeout(600);
  ok(!(await isOpen()), 'sheet: a quick flick closes it');
  if (await isOpen()) await C.sheet.close(p);
  await C.sheet.open(p); await p.waitForTimeout(500);
  await touch.swipe(p.cdp, { x, y: t0 + 10 }, { x, y: t0 + 100 }, { steps: 12, ms: 40 }); await p.waitForTimeout(600);
  ok(await isOpen(), 'sheet: a slow 90 px drag does not close it');
  await C.sheet.close(p); await p.waitForTimeout(300);
}

async function timeWheel(p) {
  const r = await p.evaluate(() => {
    const mk = () => { const i = document.createElement('input'); i.type = 'time'; document.body.appendChild(i); let n = 0; i.addEventListener('change', () => n++); return [i, () => n]; };
    const [i, n] = mk(); i.focus(); i.value = '08:30'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true }));
    const whileOpen = n(); i.blur(); const afterBlur = n();
    const [j, m] = mk(); j.focus(); j.value = ''; j.dispatchEvent(new Event('change', { bubbles: true })); j.blur();
    i.remove(); j.remove(); return { whileOpen, afterBlur, empty: m() };
  });
  ok(r.whileOpen === 0 && r.afterBlur === 1 && r.empty === 0, `time wheel: no save while open, one on blur, none when empty ${JSON.stringify(r)}`);
}

(async () => {
  const b = await chromium.launch();
  for (const size of C.sizes || [[390, 844], [440, 956]]) {
    console.log(`Keyboard ${size.join('×')}`);
    const p = await open(b, size);
    await layout(p, 'before typing');
    for (const f of C.fields || []) await keyboard(p, f);
    ok(!p.errs.length, 'no page or console errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  for (const standalone of C.standalone ? [false, true] : [false]) {
    const label = standalone ? 'home-screen app' : 'browser tab';
    console.log(`Touch (${label})`);
    const p = await open(b, [390, 844], { standalone });
    await layout(p, label);
    await touches(p, label, standalone);
    await sheetDrag(p);
    await timeWheel(p);
    ok(!p.errs.length, 'no page or console errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL (${fails})` : 'PASS — now check on a real iPhone (SKILL.md section 0)');
  process.exit(fails ? 1 : 0);
})();
