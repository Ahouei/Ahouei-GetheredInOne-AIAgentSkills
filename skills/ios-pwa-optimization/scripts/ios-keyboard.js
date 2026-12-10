// A stand-in for the iPhone keyboard inside Chromium. On an iPhone the page keeps its size when the keyboard
// rises: only the visible part (visualViewport) gets shorter, and Safari pans the page to show the focused field.
// This file copies that, so the app's own handling can be exercised. It is an imitation, not Safari.
module.exports = function iosKeyboard(KB) {
  const t = new EventTarget();
  const st = { height: innerHeight, top: 0 };
  const log = window.__ios = { kb: KB, open: false, small: [], pans: 0, shots: 0 };
  const fake = {
    addEventListener: t.addEventListener.bind(t), removeEventListener: t.removeEventListener.bind(t),
    get height() { return st.height; }, get width() { return innerWidth; },
    get offsetTop() { return st.top; }, get offsetLeft() { return 0; },
    get pageTop() { return st.top + scrollY; }, get pageLeft() { return 0; }, get scale() { return 1; },
  };
  Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => fake });
  const fire = n => t.dispatchEvent(new Event(n));
  const editable = e => e && ((e.tagName === 'TEXTAREA') || (e.tagName === 'INPUT' && !/^(hidden|checkbox|radio|button|submit|file|range|color)$/.test(e.type)) || e.tagName === 'SELECT') && !e.disabled;
  const typing = e => editable(e) && e.tagName !== 'SELECT' && !e.readOnly;
  // a focus that asks for no scrolling is not followed by Safari's pan
  let quiet = false; const focus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (o) { quiet = !!(o && o.preventScroll); try { return focus.call(this, o); } finally { setTimeout(() => { quiet = false; }, 0); } };
  let timer, bar;
  const draw = () => {
    if (!bar) { bar = document.createElement('div'); bar.id = '__kb'; bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;pointer-events:none;background:repeating-linear-gradient(135deg,#c9ced6,#c9ced6 12px,#d3d8df 12px,#d3d8df 24px);border-top:1px solid #9aa3ad;display:none'; document.documentElement.appendChild(bar); }
    bar.style.height = KB + 'px'; bar.style.display = log.open ? 'block' : 'none';
  };
  document.addEventListener('focusin', e => {
    const el = e.target;
    if (editable(el) && parseFloat(getComputedStyle(el).fontSize) < 16) log.small.push((el.id || el.name || el.className || el.tagName) + ' ' + getComputedStyle(el).fontSize);
    if (!typing(el)) return;
    clearTimeout(timer);
    if (log.open) return;
    log.open = true; draw();
    // the pan comes first, while the keyboard is still rising; the new size is announced when it has finished
    const vis = innerHeight - KB, r = el.getBoundingClientRect();
    if (!quiet && r.bottom > vis - 12) { st.top = Math.min(KB, Math.round(r.bottom - vis + 12)); log.pans++; fire('scroll'); }
    timer = setTimeout(() => { st.height = vis; fire('resize'); }, 260);
  }, true);
  document.addEventListener('focusout', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { if (typing(document.activeElement)) return; log.open = false; draw(); setTimeout(() => { st.height = innerHeight - (window.__stale || 0); fire('resize'); }, 260); }, 120);
  }, true);
};
