/* iOS & keyboard kit — drop-in runtime for SKILL.md sections 4–8, 9.1, 11 and 13.
 *
 * Proven in two shipped apps (one whose document scrolls, one with a fixed shell) and checked with
 * scripts/ios-keyboard.js + scripts/touch.js. A real iPhone is still the final check (SKILL.md section 0).
 *
 * Load it as a plain <script> at the end of <body> (no module, no build step). Configure it BEFORE it loads:
 *
 *   <script>
 *   window.iosKitConfig = {
 *     layerOpen:    () => !!document.querySelector('.sheet.open'),     // a sheet/dialog is up: no pull to refresh
 *     noPull:       () => document.body.classList.contains('playing'), // other places a pull must not reload
 *     beforeReload: () => saveUnsentChangesNow(),                      // synchronous flush before a pull reload
 *     sheet:        '.sheet.open',                                     // sheets that can be dragged down…
 *     sheetGrab:    ':scope > .grab',                                  // …only if they show a grab bar
 *     closeSheet:   (el) => closeTopSheet(),                           // the app's own close (history-aware)
 *     pull:         'auto',                                            // 'auto' | 'always' | 'never' (section 8)
 *   };
 *   </script>
 *   <script src="/ios-kit.js"></script>
 *
 * Every key is optional. What it publishes:
 *   CSS vars on <html>: --kb (px covered by the keyboard at the bottom), --vvt (px Safari panned at the top)
 *   class on <html>:    .kb while a keyboard is believed open, .ios on iPhone/iPad
 *   window.iosKit:      { fit, typingIn, kbOpen, installKind, promptInstall }
 *   event on window:    'ios-install' whenever the install offer may have changed
 * Attributes the app can use: [data-keep-kb] (tap keeps the keyboard up), [data-drag] (owns its own touch
 * drag), [data-nopull] (no pull starts here), [data-native-focus] (leave this field's focus to the browser).
 */
(function () {
  'use strict';
  if (window.iosKit) return;                                                   // loaded twice: keep the first
  var C = window.iosKitConfig || {};
  var root = document.documentElement, vv = window.visualViewport;
  var IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (IOS) root.classList.add('ios');
  function call(fn, a) { try { return typeof fn === 'function' ? fn(a) : undefined; } catch (e) { return undefined; } }

  /* ---------- helpers ---------- */
  var PICKER = /^(time|date|datetime-local|month|week)$/;                       // open a native picker, not the keyboard
  function typingIn(el) {
    return !!el && !el.disabled && !el.readOnly && (el.tagName === 'TEXTAREA' || el.isContentEditable ||
      (el.tagName === 'INPUT' && !/^(button|checkbox|radio|range|file|hidden|submit|color|image|reset)$/.test(el.type)));
  }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function scrollsY(el) { var o = getComputedStyle(el).overflowY; return (o === 'auto' || o === 'scroll') && el.scrollHeight > el.clientHeight + 1; }
  function scrollsX(el) { var o = getComputedStyle(el).overflowX; return (o === 'auto' || o === 'scroll') && el.scrollWidth > el.clientWidth + 1; }
  function page() { return document.scrollingElement || root; }
  function pageScrolls() { var se = page(); return getComputedStyle(root).overflowY !== 'hidden' && se.scrollHeight > se.clientHeight + 1; }
  function standaloneMode() { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
  function layerOpen() { return C.layerOpen ? !!call(C.layerOpen) : !!document.querySelector('dialog[open],.sheet.open,[data-sheet-open]'); }

  /* ---------- 4. keyboard: publish what is in sight ---------- */
  var view = { tall: 0, wide: 0, open: false, guess: 0, until: 0 };
  function kbKey() { return 'ios.kb.' + view.wide; }
  function fit() {
    if (vv && (Math.abs(vv.scale - 1) > 0.02 || !(vv.height > 0))) return;      // a pinch is not a keyboard
    var lay = root.clientHeight, w = root.clientWidth;
    if (w !== view.wide) { view.wide = w; view.tall = 0; view.guess = 0; }      // turned around: measure afresh
    if (lay > view.tall) view.tall = lay;
    var typing = typingIn(document.activeElement);
    var top = vv ? Math.max(0, vv.offsetTop) : 0, under = vv ? Math.max(0, lay - (vv.offsetTop + vv.height)) : 0;
    var shrunk = view.tall - lay > 120;                                         // Android resized the page itself
    if (under > 60 && typing) store(kbKey(), String(Math.round(under)));
    if (view.guess) {
      if (under > 60 || shrunk || !typing || performance.now() > view.until) view.guess = 0;
      else { under = view.guess; top = 0; }
    }
    var pin = typing && under > 60, open = pin || (typing && shrunk);
    root.style.setProperty('--vvt', (pin ? top : 0) + 'px');
    root.style.setProperty('--kb', (pin ? under : 0) + 'px');
    if (open !== view.open) { view.open = open; root.classList.toggle('kb', open); }
    requestAnimationFrame(reveal);
  }
  /* Keep the focused field in sight: in its own scroller, past a sticky/fixed bar inside that scroller, and,
     when no inner scroller holds it, by scrolling the page itself. Never scrollIntoView (it pans the page). */
  function reveal() {
    var el = document.activeElement; if (!view.open || !typingIn(el)) return;
    var kb = parseFloat(getComputedStyle(root).getPropertyValue('--kb')) || 0;
    for (var p = el.parentElement; p && p !== document.body && p !== root; p = p.parentElement) {
      if (!scrollsY(p)) continue;
      var a = el.getBoundingClientRect(), s = p.getBoundingClientRect(), vvt = parseFloat(getComputedStyle(root).getPropertyValue('--vvt')) || 0;
      var bottom = Math.min(s.bottom, root.clientHeight - kb), top = Math.max(s.top, vvt, 0);   // the part of the scroller in sight
      if (a.bottom + 12 > bottom) p.scrollTop += a.bottom + 12 - bottom; else if (a.top - 12 < top) p.scrollTop -= top - a.top + 12;
      a = el.getBoundingClientRect();
      var hit = document.elementFromPoint(a.left + Math.min(24, a.width / 2), Math.max(0, Math.min(a.bottom - 2, innerHeight - 1)));
      if (hit && hit !== el && !el.contains(hit) && p.contains(hit)) {
        for (var c = hit; c && c !== p; c = c.parentElement) {
          var pos = getComputedStyle(c).position;
          if (pos === 'sticky' || pos === 'fixed') { p.scrollTop += a.bottom + 12 - c.getBoundingClientRect().top; break; }
        }
      }
      return;
    }
    if (!pageScrolls()) return;
    var r = el.getBoundingClientRect(), vis = root.clientHeight - kb;
    if (r.bottom + 12 > vis) window.scrollBy(0, r.bottom + 12 - vis);
    else if (r.top < 8) window.scrollBy(0, r.top - 8);
  }
  var leave, pressing = false;
  function later() { clearTimeout(leave); leave = setTimeout(function () { if (pressing) later(); else fit(); }, 60); }
  document.addEventListener('focusin', function (e) {
    if (!typingIn(e.target)) return later();
    clearTimeout(leave);
    if (!view.open && !PICKER.test(e.target.type || '')) {
      var was = +store(kbKey()) || 0;
      if (was > 60 && was < view.tall * 0.7) { view.guess = was; view.until = performance.now() + 900; setTimeout(fit, 950); }
    }
    fit();
  });
  document.addEventListener('focusout', later);
  ['touchstart', 'mousedown'].forEach(function (n) { document.addEventListener(n, function () { pressing = true; }, { capture: true, passive: true }); });
  ['touchend', 'touchcancel', 'mouseup', 'click'].forEach(function (n) { document.addEventListener(n, function () { setTimeout(function () { pressing = false; }, 0); }, { capture: true, passive: true }); });
  if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
  addEventListener('resize', fit); addEventListener('orientationchange', function () { setTimeout(fit, 300); }); fit();

  /* ---------- 4. chips that work with a field keep the keyboard up ---------- */
  document.addEventListener('mousedown', function (e) { if (e.target.closest && e.target.closest('[data-keep-kb]')) e.preventDefault(); });

  /* ---------- 5. a tap on a field puts the cursor in by hand ---------- */
  var finger = null;
  document.addEventListener('touchstart', function (e) { var t = e.touches[0]; finger = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
  document.addEventListener('touchend', function (e) {
    var t = e.changedTouches[0], lab = e.target.closest && e.target.closest('label');
    var el = typingIn(e.target) ? e.target : (lab && !e.target.closest('button,a') ? lab.querySelector('input,textarea') : null);
    if (!finger || !e.cancelable || !typingIn(el) || document.activeElement === el) return;
    if (Math.abs(t.clientX - finger.x) > 10 || Math.abs(t.clientY - finger.y) > 10) return;   // a scroll, not a tap
    if (PICKER.test(el.type || '') || (el.closest && el.closest('[data-native-focus]')) || el.isContentEditable) return;
    e.preventDefault(); el.focus({ preventScroll: true });
    try { if (/^(text|search|url|tel|password)$/.test(el.type || 'text')) { var n = el.value.length; el.setSelectionRange(n, n); } } catch (x) {}
    fit();
  }, { passive: false });

  /* ---------- 9.1 drag a sheet down to close it ---------- */
  var drag = null;
  function grabSheet(t) {
    if (!C.sheet || typeof C.closeSheet !== 'function' || !t.closest) return null;
    var sh = t.closest(C.sheet); if (!sh) return null;
    if (C.sheetGrab) { try { if (!sh.querySelector(C.sheetGrab)) return null; } catch (e) { return null; } }
    return sh;
  }
  document.addEventListener('touchstart', function (e) {
    drag = null; if (e.touches.length !== 1 || view.open) return;
    var t = e.target, sh = grabSheet(t); if (!sh) return;
    if (t.closest('input,textarea,select,[data-drag],[contenteditable="true"]')) return;
    for (var el = t; el && el !== sh.parentElement; el = el.parentElement) { if (el.scrollTop > 0) return; }   // let a scrolled body scroll up first
    drag = { sh: sh, x0: e.touches[0].clientX, y0: e.touches[0].clientY, on: false, dy: 0, trail: [] };
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!drag) return; var dy = e.touches[0].clientY - drag.y0, dx = e.touches[0].clientX - drag.x0;
    if (!drag.on) {
      if (Math.abs(dy) < 6 && Math.abs(dx) < 6) return;
      if (dy <= 0 || Math.abs(dx) > dy) { drag = null; return; }
      drag.on = true; drag.sh.style.transition = 'none';
    }
    if (e.cancelable) e.preventDefault();
    drag.dy = Math.max(0, dy); drag.sh.style.transform = 'translateY(' + drag.dy + 'px)';
    drag.trail.push({ t: performance.now(), y: drag.dy }); if (drag.trail.length > 6) drag.trail.shift();
  }, { passive: false });
  function dragEnd() {
    var d = drag; drag = null; if (!d || !d.on) return;
    // release speed from the last ~100 ms, not the whole drag: a slow drag that ends in a flick still flicks
    var tr = d.trail, now = performance.now(), i = 0; while (i < tr.length - 1 && now - tr[i].t > 100) i++;
    var v = tr.length ? (d.dy - tr[i].y) / Math.max(16, now - tr[i].t) : 0;   // px per ms
    if (d.dy > 110 || (v > 0.6 && d.dy > 40)) { d.sh.style.transition = ''; d.sh.style.transform = ''; call(C.closeSheet, d.sh); }
    else {
      d.sh.style.transition = 'transform .28s cubic-bezier(.32,.72,0,1)'; d.sh.style.transform = '';
      setTimeout(function () { d.sh.style.transition = ''; }, 300);
    }
  }
  document.addEventListener('touchend', dragEnd, { passive: true });
  document.addEventListener('touchcancel', dragEnd, { passive: true });

  /* ---------- 7. no page drag where nothing scrolls ---------- */
  var pull = null;
  document.addEventListener('touchmove', function (e) {
    if (!e.cancelable || e.touches.length > 1 || (pull && pull.on) || (drag && drag.on)) return;
    for (var el = e.target; el && el !== root && el.nodeType === 1; el = el.parentElement) {
      if (el.matches('input[type="range"],[data-drag],textarea')) return;
      if (scrollsY(el) || scrollsX(el)) return;
    }
    if (pageScrolls()) return;                                                  // the document itself scrolls: the browser's job
    e.preventDefault();
  }, { passive: false });

  /* ---------- 11. iOS time/date wheel: a change while focused waits for the blur ---------- */
  if (IOS) {
    var held = new WeakSet();
    document.addEventListener('change', function (e) {
      var t = e.target; if (!t.matches || !t.matches('input[type="time"],input[type="date"],input[type="datetime-local"]') || t.__iosReplay) return;
      if (document.activeElement === t) { e.stopImmediatePropagation(); held.add(t); }
    }, true);
    document.addEventListener('focusout', function (e) {
      var t = e.target; if (!held.has(t)) return; held.delete(t);
      if (!t.value) return;                                                     // the wheel's Reset saves nothing
      t.__iosReplay = true; try { t.dispatchEvent(new Event('change', { bubbles: true })); } finally { t.__iosReplay = false; }
    }, true);
  }

  /* ---------- 8. pull to refresh ---------- */
  var PULL = { need: 62, reach: 220, give: 0.7 }, mark = null, MODE = C.pull || 'auto';
  if (MODE !== 'never') {
    var css = document.createElement('style');
    css.textContent = '.ios-ptr{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 6px);z-index:2147483000;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;' +
      'background:var(--ios-ptr-bg,#fff);color:var(--ios-ptr-ink,#888);border:1px solid rgba(0,0,0,.1);box-shadow:0 6px 18px rgba(0,0,0,.18);pointer-events:none;opacity:0;transform:translate(-50%,-46px)}' +
      '.ios-ptr svg{width:18px;height:18px}.ios-ptr.ready,.ios-ptr.spin{color:var(--ios-ptr-accent,#0E9C8E)}.ios-ptr.spin{transition:transform .2s ease-out}' +
      '.ios-ptr.spin svg{animation:iosptr .8s linear infinite}@keyframes iosptr{to{transform:rotate(360deg)}}';
    document.head.appendChild(css);
  }
  function nothingAbove(t) {
    if (page().scrollTop > 0) return false;
    for (var el = t; el && el !== root && el.nodeType === 1; el = el.parentElement) { if (scrollsY(el) && el.scrollTop > 0) return false; }
    return true;
  }
  function drawMark(d, st) {
    if (!mark) {
      mark = document.createElement('div'); mark.setAttribute('aria-hidden', 'true');
      mark.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg>';
      document.body.appendChild(mark);
    }
    mark.className = 'ios-ptr ' + st;
    mark.style.transform = 'translate(-50%,' + (Math.min(d, PULL.need + 18) - 46) + 'px) rotate(' + Math.round(d / PULL.need * 270) + 'deg)';
    mark.style.opacity = String(Math.min(1, d / (PULL.need * 0.6)));
  }
  function endPull(go) {
    var p = pull; pull = null; if (!mark) return;
    if (go && p) {
      mark.className = 'ios-ptr spin'; mark.style.transform = 'translate(-50%,' + (PULL.need - 34) + 'px)'; mark.style.opacity = '1';
      call(C.beforeReload);
      setTimeout(function () { location.reload(); }, 400);
      setTimeout(function () { if (mark) { mark.parentNode && mark.parentNode.removeChild(mark); mark = null; } }, 8000);   // offline: nothing came
    } else {
      var m = mark; mark = null; m.style.transition = 'transform .2s ease-out,opacity .2s'; m.style.transform = 'translate(-50%,-46px)'; m.style.opacity = '0';
      setTimeout(function () { m.parentNode && m.parentNode.removeChild(m); }, 220);
    }
  }
  document.addEventListener('touchstart', function (e) {
    if (pull && pull.on) return; pull = null; var t = e.target;
    if (MODE === 'never') return;
    // A document that scrolls, in a browser tab, already has the browser's own pull to refresh: two would fight.
    if (MODE === 'auto' && pageScrolls() && !standaloneMode()) return;
    if (e.touches.length !== 1 || layerOpen() || view.open || !t.closest || t.closest('[data-drag],[data-nopull],input,textarea,select,[contenteditable="true"]') || !nothingAbove(t)) return;
    if (call(C.noPull)) return;
    pull = { x: e.touches[0].clientX, y: e.touches[0].clientY, on: false, d: 0 };
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!pull) return; if (e.touches.length !== 1) return endPull(false);
    var dx = e.touches[0].clientX - pull.x, dy = e.touches[0].clientY - pull.y;
    if (!pull.on) {
      if (Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
      if (dy <= 0 || Math.abs(dx) > dy || !e.cancelable || !nothingAbove(e.target)) { pull = null; return; }
      pull.on = true;
    }
    if (dy < -2) return endPull(false);
    e.preventDefault();
    var y = Math.max(0, dy); pull.d = (y * PULL.reach * PULL.give) / (PULL.reach + PULL.give * y);
    drawMark(pull.d, pull.d >= PULL.need ? 'ready' : 'pull');
  }, { passive: false });
  document.addEventListener('touchend', function () { if (pull) endPull(pull.on && pull.d >= PULL.need); }, { passive: true });
  document.addEventListener('touchcancel', function () { if (pull) endPull(false); }, { passive: true });

  /* ---------- 13. install offer ---------- */
  var deferred = null, installed = false;
  function standalone() { return installed || standaloneMode(); }
  function installKind() {
    if (standalone()) return null;
    if (deferred) return 'prompt';                                              // Chrome/Edge on Android and desktop
    var ua = navigator.userAgent;
    if (IOS) return 'ios';                                                      // Share → Add to Home Screen (Chrome on iOS too)
    if (/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg\/|OPR\/|Firefox/.test(ua)) return 'mac';
    if (/Android/.test(ua) && /Firefox\//.test(ua)) return 'firefox';
    return null;
  }
  function changed() { window.dispatchEvent(new Event('ios-install')); }
  function promptInstall() {
    if (!deferred) return Promise.resolve(false); var ev = deferred; deferred = null;   // a prompt can be shown once
    ev.prompt();
    return ev.userChoice.then(function (c) { var ok = !!c && c.outcome === 'accepted'; if (ok) installed = true; changed(); return ok; }, function () { changed(); return false; });
  }
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; changed(); });
  addEventListener('appinstalled', function () { deferred = null; installed = true; changed(); });

  window.iosKit = { fit: fit, typingIn: typingIn, kbOpen: function () { return view.open; }, installKind: installKind, promptInstall: promptInstall };
})();
