#!/usr/bin/env node
/*
 * look_matrix.cjs: visit every route in every look (language x theme x style) at phone width with Playwright,
 * save a screenshot of each, and write a JSON report of sideways scroll, errors and broken images.
 *
 *   node look_matrix.cjs --base http://127.0.0.1:8788 --routes "/,/settings|#settings-form" [options]
 *
 * Options
 *   --base URL            the site to test (required); use a local dev server, not production
 *   --routes LIST         comma-separated routes; "path|selector" waits for that selector to be VISIBLE
 *   --routes-file FILE    one route per line (same syntax); a line starting with # and a trailing " # note" are comments
 *   --wait-timeout MS     how long a route's selector may take to become visible (default 15000)
 *   --out DIR             screenshots and report.json go here (default ./look-matrix-out)
 *   --langs fa,en         languages (default fa,en); fa and ar are expected to give dir=rtl
 *   --themes light,dark   colour schemes, emulated with prefers-color-scheme (default light,dark)
 *   --styles a,b          design styles, passed to the hook or the prefs object (default "default")
 *   --width 390 --height 844 --dpr 1   viewport; use --dpr 2 for screenshots a person will look at
 *   --prefs-key KEY       before each look, store {lang, theme, style} as JSON in localStorage[KEY], then reload
 *   --hook FILE           a CommonJS module: { apply(page, look, ctx), reset(page, look, ctx) } for sign-in,
 *                         server-side language, etc. apply runs once per look after the first page load.
 *   --full                also save a full-page screenshot (fixed and sticky elements look wrong in it)
 *                         (without --full, a full-page shot is still saved when the page is wider than the screen)
 *   --settle MS           wait after each route is ready (default 600)
 *   --mobile              emulate a mobile device (isMobile, hasTouch)
 * Exit code: 0 when no problem was found, 1 when something failed, 2 on bad usage.
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

function parseArgs(argv) {
  const o = { out: 'look-matrix-out', langs: 'fa,en', themes: 'light,dark', styles: 'default', width: 390, height: 844, dpr: 1, settle: 600, routes: '' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const k = a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (k === 'full' || k === 'mobile') { o[k] = true; continue; }
    o[k] = argv[++i];
  }
  return o;
}
const opt = parseArgs(process.argv.slice(2));
const list = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
let routes = list(opt.routes);
if (opt.routesFile) routes = routes.concat(fs.readFileSync(opt.routesFile, 'utf8').split('\n').map(l => l.replace(/^\s*#.*$/, '').replace(/\s+#\s.*$/, '').trim()).filter(Boolean));
if (!opt.base || !routes.length) { console.error('usage: node look_matrix.cjs --base URL --routes "/,/a|#sel" [--out DIR] [--langs fa,en] [--themes light,dark] [--styles a,b] [--prefs-key KEY] [--hook FILE] [--dpr 1] [--full]'); process.exit(2); }
const base = opt.base.replace(/\/$/, '');
const hook = opt.hook ? require(path.resolve(opt.hook)) : {};
const RTL = new Set(['fa', 'ar', 'he', 'ur']);
fs.mkdirSync(opt.out, { recursive: true });

/* Runs inside the page: measurements that need the live DOM. */
function measure() {
  const root = document.scrollingElement || document.documentElement;
  const vw = root.clientWidth;
  const visible = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const name = e => {
    let n = e.tagName.toLowerCase();
    if (e.id) n += '#' + e.id;
    if (typeof e.className === 'string' && e.className.trim()) n += '.' + e.className.trim().split(/\s+/).slice(0, 3).join('.');
    const t = (e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return t ? `${n} "${t}"` : n;
  };
  // Inside a box that scrolls or clips sideways, overflow does not widen the page.
  const clipped = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const x = getComputedStyle(p).overflowX; if (x !== 'visible') return true; } return false; };
  const out = { sideways: { scrollWidth: root.scrollWidth, clientWidth: vw, over: Math.max(0, root.scrollWidth - vw) }, offenders: [], scrollers: [], brokenImages: [], emptyTakingSpace: [], lowContrast: [] };
  const all = [...document.querySelectorAll('body *')];
  const offending = new Set();
  for (const e of all) {
    if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') continue;
    if (!visible(e)) continue;
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    if (s.position !== 'fixed' && (r.right > vw + 1 || r.left < -1) && !clipped(e)) offending.add(e);
    if ((s.overflowX === 'auto' || s.overflowX === 'scroll') && e.scrollWidth > e.clientWidth + 1) out.scrollers.push(`${name(e)} (${e.scrollWidth}px in ${e.clientWidth}px)`);
    if (!e.children.length && !e.textContent.trim() && r.height > 1 && !['img', 'svg', 'input', 'textarea', 'select', 'video', 'canvas', 'iframe', 'hr', 'br', 'i', 'span'].includes(e.tagName.toLowerCase())
      && (e.getAttribute('role') === 'alert' || e.getAttribute('aria-live') || /(^|[-_\s])(err|error|alert|msg|message)([-_\s]|$)/i.test(String(e.className) + ' ' + e.id))) out.emptyTakingSpace.push(`${name(e)} ${Math.round(r.height)}px tall`);
  }
  // Report the outermost offenders: that is usually where the width has to be fixed.
  for (const e of offending) if (!offending.has(e.parentElement)) { const r = e.getBoundingClientRect(); out.offenders.push(`${name(e)} left ${Math.round(r.left)} right ${Math.round(r.right)} (viewport ${vw})`); }
  for (const img of document.images) {
    if (!img.getAttribute('src') && !img.currentSrc) continue;
    if (img.complete && img.naturalWidth === 0) out.brokenImages.push(img.currentSrc || img.src);
    else if (!img.complete && img.loading !== 'lazy') out.brokenImages.push('not loaded yet: ' + (img.currentSrc || img.src));
  }
  // Contrast of text against the first opaque background behind it (rgb() colours only; others are skipped).
  const rgb = c => { const m = String(c).match(/^rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { c: v.slice(0, 3).map(x => x / 255), a: v.length > 3 ? v[3] : 1 }; };
  const lum = ([r, g, b]) => { const f = v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = e => { for (let p = e; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.backgroundImage !== 'none') return null; const b = rgb(s.backgroundColor); if (b && b.a > 0.9) return b.c; } const b = rgb(getComputedStyle(document.documentElement).backgroundColor); return b && b.a > 0.9 ? b.c : [1, 1, 1]; };
  for (const e of all) {
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (!own || !visible(e)) continue;
    const s = getComputedStyle(e), fg = rgb(s.color), bg = bgOf(e);
    if (!fg || !bg || fg.a < 0.5 || parseFloat(s.opacity) < 1) continue;
    const L1 = lum(fg.c), L2 = lum(bg), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const large = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && Number(s.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5)) out.lowContrast.push(`${name(e)} ${ratio.toFixed(2)}:1`);
  }
  for (const k of ['offenders', 'scrollers', 'emptyTakingSpace', 'lowContrast']) out[k] = [...new Set(out[k])].slice(0, 15);
  return out;
}

const slug = s => s.replace(/^\//, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '') || 'root';

(async () => {
  const browser = await chromium.launch();
  const results = [];
  for (const lang of list(opt.langs)) for (const theme of list(opt.themes)) for (const style of list(opt.styles)) {
    const look = { lang, theme, style };
    const tag = `${lang}-${theme}-${style}`;
    const ctx = await browser.newContext({ viewport: { width: +opt.width, height: +opt.height }, deviceScaleFactor: +opt.dpr, colorScheme: theme === 'dark' ? 'dark' : 'light',
      locale: lang === 'fa' ? 'fa-IR' : lang === 'en' ? 'en-GB' : lang, isMobile: !!opt.mobile, hasTouch: !!opt.mobile });
    const page = await ctx.newPage();
    let consoleErrors = [], pageErrors = [], httpErrors = [];
    page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 300)); });
    page.on('pageerror', e => pageErrors.push(String(e.message).slice(0, 300)));
    page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(base)) httpErrors.push(`${r.status()} ${r.url().slice(base.length)}`); });
    page.on('requestfailed', r => { if (r.url().startsWith(base)) httpErrors.push(`failed ${r.url().slice(base.length)} ${r.failure() ? r.failure().errorText : ''}`); });
    const hctx = { base, opt };
    try {
      await page.goto(base + '/', { waitUntil: 'load' });
      if (opt.prefsKey) await page.evaluate(([k, v]) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } }, [opt.prefsKey, look]);
      if (hook.apply) await hook.apply(page, look, hctx);
      await page.reload({ waitUntil: 'load' });
    } catch (e) { results.push({ look, route: '(setup)', error: String(e.message).slice(0, 300) }); await ctx.close(); continue; }
    consoleErrors = []; pageErrors = []; httpErrors = [];
    const used = new Set();
    for (const spec of routes) {
      const [route, sel] = spec.split('|');
      let shot = `${slug(route)}--${tag}`;
      for (let n = 2; used.has(shot); n++) shot = `${slug(route)}-${n}--${tag}`;
      used.add(shot);
      const rec = { look, route, wait: sel || null, url: base + route };
      try {
        await page.goto(base + route, { waitUntil: 'load' });
        if (sel) await page.waitForSelector(sel, { state: 'visible', timeout: +(opt.waitTimeout || 15000) });
        await page.waitForTimeout(+opt.settle);
        const html = await page.evaluate(() => ({ lang: document.documentElement.lang, dir: getComputedStyle(document.documentElement).direction }));
        rec.htmlLang = html.lang; rec.htmlDir = html.dir;
        const wantDir = RTL.has(lang) ? 'rtl' : 'ltr';
        if ((html.lang && html.lang.split('-')[0] !== lang) || html.dir !== wantDir) rec.lookMismatch = `asked for ${lang}/${wantDir}, page shows ${html.lang || '?'}/${html.dir}`;
        Object.assign(rec, await page.evaluate(measure));
        await page.screenshot({ path: path.join(opt.out, shot + '.png') });
        rec.shots = [shot + '.png'];
        if (opt.full) { await page.screenshot({ path: path.join(opt.out, shot + '-full.png'), fullPage: true }); rec.shots.push(shot + '-full.png'); }
        // In headless Chromium, a viewport shot of an RTL page that is too wide shows the wrong (left) end of it.
        // Save the whole width as well, so the overflow can be seen.
        else if (rec.sideways.over > 0) { await page.screenshot({ path: path.join(opt.out, shot + '-wide.png'), fullPage: true }); rec.shots.push(shot + '-wide.png'); }
      } catch (e) { rec.error = String(e.message).split('\n')[0].slice(0, 300); }
      rec.consoleErrors = consoleErrors.splice(0); rec.pageErrors = pageErrors.splice(0); rec.httpErrors = httpErrors.splice(0);
      results.push(rec);
    }
    if (hook.reset) { try { await hook.reset(page, look, hctx); } catch (e) { results.push({ look, route: '(reset)', error: String(e.message).slice(0, 300) }); } }
    await ctx.close();
  }
  await browser.close();

  const fails = r => [r.error && 'error', r.lookMismatch && 'look', r.sideways && r.sideways.over > 0 && 'sideways',
    r.brokenImages && r.brokenImages.length && 'images', r.consoleErrors && r.consoleErrors.length && 'console',
    r.pageErrors && r.pageErrors.length && 'pageerror', r.httpErrors && r.httpErrors.length && 'http'].filter(Boolean);
  const warns = r => [r.scrollers && r.scrollers.length && 'inner-sideways-scroller', r.emptyTakingSpace && r.emptyTakingSpace.length && 'empty-box',
    r.lowContrast && r.lowContrast.length && 'contrast'].filter(Boolean);
  for (const r of results) { r.problems = fails(r); r.warnings = warns(r); }
  const summary = { screens: results.length, withProblems: results.filter(r => r.problems.length).length, withWarnings: results.filter(r => r.warnings.length).length };
  fs.writeFileSync(path.join(opt.out, 'report.json'), JSON.stringify({ base, when: new Date().toISOString(), viewport: { width: +opt.width, height: +opt.height, dpr: +opt.dpr },
    note: 'Headless Chromium on this machine, not a real phone browser: fonts, safe areas and iOS Safari quirks can differ.', summary, results }, null, 1));
  for (const r of results) {
    const t = `${r.look.lang}-${r.look.theme}-${r.look.style} ${r.route}${r.wait ? ' (waiting for ' + r.wait + ')' : ''}`;
    if (r.problems.length || r.warnings.length) console.log(`${r.problems.length ? 'FAIL' : 'warn'} ${t}: ${[...r.problems, ...r.warnings].join(', ')}${r.error ? ' (' + r.error + ')' : ''}${r.lookMismatch ? ' (' + r.lookMismatch + ')' : ''}${r.sideways && r.sideways.over ? ` (${r.sideways.over}px wider than the screen)` : ''}`);
  }
  console.log(`${summary.screens} screen(s), ${summary.withProblems} with problems, ${summary.withWarnings} with warnings; report: ${path.join(opt.out, 'report.json')}`);
  process.exit(summary.withProblems ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
