#!/usr/bin/env node
/* iOS launch images (apple-touch-startup-image), light + dark, one pair per iPhone size (SKILL.md section 2).
 * iOS shows a blank screen when no image's media query matches the device exactly, so every size needs a pair.
 *
 *   node make-launch-images.cjs --icon icons/icon-512.png --name "App Name" --out public/splash \
 *        [--href /splash/] [--light "#F2F5F6"] [--dark "#0B0D12"] [--ink-light "#111"] [--ink-dark "#F2F2F2"]
 *
 * Writes the PNGs and links.html (the <link> tags to paste into <head>). Needs Playwright with Chromium.
 * File names use only [a-z0-9-.]: a name with '@' (the usual "@3x") gets a 307 redirect to '%40' on some static
 * hosts (seen on Cloudflare Workers static assets), and iOS does not follow it for a launch image.
 */
const fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const ICON = arg('icon'), NAME = arg('name', ''), OUT = arg('out', 'splash');
const HREF = arg('href', '/' + OUT.replace(/^.*?public\//, '').replace(/\/?$/, '/'));
const BG = { light: arg('light', '#F2F5F6'), dark: arg('dark', '#0B0D12') }, INK = { light: arg('ink-light', '#111318'), dark: arg('ink-dark', '#F2F4F8') };
if (!ICON) { console.error('--icon is required'); process.exit(2); }

// [CSS width, CSS height, device pixel ratio] — portrait iPhones on iOS 17/18. Add new models as they ship
// (look up "viewport size" + "pixel ratio" for the model; the media query must match exactly).
const DEVICES = [
  [375, 667, 2],   // SE 2nd/3rd gen, 8
  [414, 736, 3],   // 8 Plus
  [375, 812, 3],   // X, XS, 11 Pro, 12/13 mini
  [414, 896, 2],   // XR, 11
  [414, 896, 3],   // XS Max, 11 Pro Max
  [390, 844, 3],   // 12, 12 Pro, 13, 13 Pro, 14, 16e
  [428, 926, 3],   // 12 Pro Max, 13 Pro Max, 14 Plus
  [393, 852, 3],   // 14 Pro, 15, 15 Pro, 16
  [430, 932, 3],   // 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
  [402, 874, 3],   // 16 Pro, 17, 17 Pro
  [440, 956, 3],   // 16 Pro Max, 17 Pro Max
  [420, 912, 3],   // Air
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const icon = 'data:image/png;base64,' + fs.readFileSync(ICON).toString('base64');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const b = await chromium.launch(); const links = [];
  for (const [w, h, r] of DEVICES) {
    for (const theme of ['light', 'dark']) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: r });
      const p = await ctx.newPage();
      await p.setContent(`<!doctype html><html><body style="margin:0;height:100vh;display:grid;place-items:center;background:${BG[theme]};font-family:-apple-system,system-ui,'Segoe UI',sans-serif">
        <div style="display:flex;flex-direction:column;align-items:center;gap:18px;margin-top:-6vh">
          <img src="${icon}" style="width:112px;height:112px;border-radius:26px;box-shadow:0 18px 40px -18px rgba(0,0,0,.45)">
          ${NAME ? `<div style="font-size:24px;font-weight:800;letter-spacing:-.02em;color:${INK[theme]}">${esc(NAME)}</div>` : ''}
        </div></body></html>`);
      await p.waitForTimeout(80);
      const file = `launch-${w}x${h}-${r}x-${theme}.png`;
      await p.screenshot({ path: path.join(OUT, file) });
      await ctx.close();
      const media = `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)` + (theme === 'dark' ? ' and (prefers-color-scheme: dark)' : '');
      links.push(`<link rel="apple-touch-startup-image" href="${HREF}${file}" media="${media}">`);
    }
  }
  fs.writeFileSync(path.join(OUT, 'links.html'), links.join('\n') + '\n');
  console.log(links.length, 'images →', OUT, '(paste', path.join(OUT, 'links.html'), 'into <head>)');
  await b.close();
})();
