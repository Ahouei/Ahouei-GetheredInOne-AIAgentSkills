/*
 * measure.js: run inside a page (Playwright `page.evaluate(MEASURE)`) to collect the numbers a QA finding needs.
 * Generic version of the in-page check used on a production PWA at 390 px. It reports:
 *   over      document wider than the viewport (sideways scroll), in px
 *   wide      elements that stick out of the viewport (not fixed, not inside a marked scroller)
 *   clipped   elements whose own text is cut (overflow hidden or ellipsis with more content than room)
 *   contrast  own text below WCAG AA (4.5:1, or 3:1 for large text) against the nearest solid background
 *   small     tap targets under 32 px in either direction
 *   latin     in a page whose <html lang> is LATIN_CHECK_LANG, own text with Latin digits outside an LTR island
 * Usage:
 *   const MEASURE = require('./measure.js');
 *   const m = await page.evaluate(MEASURE, { latinCheckLang: 'fa', scrollers: '.chips,[data-scroll]' });
 */
module.exports = function MEASURE(opt = {}) {
  const latinLang = opt.latinCheckLang || '', scrollers = opt.scrollers || '[data-scroll]';
  const lum = c => {
    const m = c.match(/[\d.]+/g); if (!m) return null;
    const [r, g, b] = m.slice(0, 3).map(v => { v = v / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return { L: 0.2126 * r + 0.7152 * g + 0.0722 * b, a: m[3] == null ? 1 : +m[3] };
  };
  const bgOf = el => {
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e), l = lum(s.backgroundColor);
      if (l && l.a > 0.9) return l.L;
      if (s.backgroundImage !== 'none') return null;          // gradient or image: cannot judge, skip
    }
    return lum(getComputedStyle(document.body).backgroundColor).L;
  };
  const visible = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.opacity !== '0' && !e.closest('[hidden],[aria-hidden="true"]'); };
  const name = e => (e.id ? '#' + e.id : e.tagName.toLowerCase()) + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + ' "' + (e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 30) + '"';
  const res = { over: document.documentElement.scrollWidth - innerWidth, wide: [], clipped: [], contrast: [], small: [], latin: [] };
  for (const e of document.querySelectorAll('body *')) {
    if (!visible(e) || e.closest('svg')) continue;
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    if ((r.right > innerWidth + 1 || r.left < -1) && !e.closest(scrollers) && s.position !== 'fixed') res.wide.push(name(e));
    const own = [...e.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).map(n => n.textContent).join(' ').trim();
    if (own) {
      if ((s.overflow !== 'visible' || s.textOverflow === 'ellipsis') && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2) && s.overflowY !== 'auto') res.clipped.push(name(e));
      const fg = lum(s.color), bg = bgOf(e);
      if (fg && bg != null && fg.a > 0.5) {
        const hi = Math.max(fg.L, bg), lo = Math.min(fg.L, bg), cr = (hi + 0.05) / (lo + 0.05);
        const big = parseFloat(s.fontSize) >= 18.6 || (parseFloat(s.fontSize) >= 14 && +s.fontWeight >= 700);
        if (cr < (big ? 3 : 4.5)) res.contrast.push(`${name(e)} ${cr.toFixed(2)}`);
      }
      if (latinLang && document.documentElement.lang === latinLang && /[0-9]/.test(own) && !e.closest('[dir="ltr"],code,input,.ltr')) res.latin.push(name(e));
    }
    if (e.matches('button, a[href], [role="button"], input:not([type=hidden]), select, summary') && (r.height < 32 || r.width < 32)) res.small.push(`${name(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  for (const k of ['wide', 'clipped', 'contrast', 'small', 'latin']) res[k] = [...new Set(res[k])];
  return res;
};
