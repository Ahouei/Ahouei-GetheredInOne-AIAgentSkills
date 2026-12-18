// A stand-in for the iPhone keyboard inside Chromium. On an iPhone the page keeps its size when the keyboard
// rises: only the visible part (visualViewport) gets shorter, and Safari pans the page to show the focused field.
// This file copies that, so the app's own handling can be exercised.
//
// IT IS AN IMITATION, NOT SAFARI. What it does NOT reproduce (a pass here proves nothing about these):
//   - how iOS sizes the page itself: html/body height, 100%/100vh/100dvh, position:fixed bars, standalone mode,
//     the area behind the home indicator. A layout change there can look perfect here and leave an empty band
//     on a real iPhone (SKILL.md section 0).
//   - the pan as pixels: offsetTop changes, but the screenshot is not shifted the way Safari shifts it.
//   - Safari scrolling the document itself to show a field (it only models the visualViewport pan).
//   - native pickers (time/date/select) — they get no keyboard here, as on a real iPhone.
//
// Usage: await context.addInitScript(require('./ios-keyboard.js'), 400)   // keyboard height in CSS px (414 on 440-wide phones)
// Readout in the page: window.__ios = { kb, open, small: [fields under 16px], pans }
// Knobs in the page:   window.__stale = 51  → after a close, visualViewport stays 51 px short (iOS's stale reading)
module.exports = function iosKeyboard(KB) {
  const t = new EventTarget();
  const st = { height: innerHeight, top: 0 };
  const log = window.__ios = { kb: KB, open: false, small: [], pans: 0 };
  const fake = {
    addEventListener: t.addEventListener.bind(t), removeEventListener: t.removeEventListener.bind(t),
    dispatchEvent: t.dispatchEvent.bind(t), onresize: null, onscroll: null,
    get height() { return st.height; }, get width() { return innerWidth; },
    get offsetTop() { return st.top; }, get offsetLeft() { return 0; },
    get pageTop() { return st.top + scrollY; }, get pageLeft() { return scrollX; }, get scale() { return 1; },
  };
  Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => fake });
  const fire = (n) => { const e = new Event(n); t.dispatchEvent(e); const h = fake['on' + n]; if (typeof h === 'function') h.call(fake, e); };
  // the page's own size can change (Playwright setViewportSize, rotation): follow it while no keyboard is up
  addEventListener('resize', () => { if (!log.open) { st.height = innerHeight - (window.__stale || 0); st.top = 0; fire('resize'); } });

  const PICKER = /^(time|date|datetime-local|month|week)$/;
  const field = (e) => e && ((e.tagName === 'TEXTAREA') || e.tagName === 'SELECT' || e.isContentEditable ||
    (e.tagName === 'INPUT' && !/^(hidden|checkbox|radio|button|submit|reset|image|file|range|color)$/.test(e.type))) && !e.disabled;
  // what raises the keyboard: not a select, not a native picker, not read-only
  const typing = (e) => field(e) && e.tagName !== 'SELECT' && !PICKER.test(e.type || '') && !e.readOnly;

  // a focus that asks for no scrolling is not followed by Safari's pan
  let quiet = false; const focus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (o) { quiet = !!(o && o.preventScroll); try { return focus.call(this, o); } finally { setTimeout(() => { quiet = false; }, 0); } };

  let timer, bar;                                                // ONE timer: a quick refocus cancels a pending close
  const draw = () => {
    if (!bar) {
      bar = document.createElement('div'); bar.id = '__kb';
      bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483647;pointer-events:none;background:repeating-linear-gradient(135deg,#c9ced6,#c9ced6 12px,#d3d8df 12px,#d3d8df 24px);border-top:1px solid #9aa3ad;display:none';
      document.documentElement.appendChild(bar);
    }
    bar.style.height = KB + 'px'; bar.style.display = log.open ? 'block' : 'none';
  };
  const panFor = (el) => {                                        // Safari pans while the keyboard is still rising
    const vis = innerHeight - KB, r = el.getBoundingClientRect();
    if (!quiet && r.bottom + st.top > vis - 12) {
      const need = Math.min(KB, Math.round(r.bottom + st.top - vis + 12));
      if (need > st.top) { st.top = need; log.pans++; fire('scroll'); }
    }
  };
  document.addEventListener('focusin', (e) => {
    const el = e.target;
    if (field(el)) {
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs < 16) log.small.push((el.id || el.name || el.className || el.tagName) + ' ' + fs + 'px');
    }
    if (!typing(el)) return;
    clearTimeout(timer);
    if (log.open) { panFor(el); return; }                        // field to field: the keyboard stays, Safari may pan again
    log.open = true; draw(); panFor(el);
    timer = setTimeout(() => { st.height = innerHeight - KB; fire('resize'); }, 260);
  }, true);
  document.addEventListener('focusout', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (typing(document.activeElement)) return;
      log.open = false; draw();
      timer = setTimeout(() => {                                  // iOS lowers the keyboard, then drops the pan
        st.height = innerHeight - (window.__stale || 0);
        const panned = st.top !== 0; st.top = 0;
        fire('resize'); if (panned) fire('scroll');
      }, 260);
    }, 120);
  }, true);
};
