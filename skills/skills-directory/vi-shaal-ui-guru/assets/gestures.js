/*
  UI Guru gestures.js
  Touch-first gestures for phone app screens that still work with a mouse and a keyboard:
  a swipeable row, a bottom sheet with detents and a long press. No dependencies.
  Feel and thresholds: references/mobile-motion.md

  import { swipeRow, bottomSheet, longPress } from "./gestures.js";

  Every gesture here needs a visible alternative in the markup (a checkbox for swipe-to-complete,
  a close button for the sheet, a "More" button for long press). These helpers do not add them.
*/

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// soft resistance past a limit: grows ever slower the further you pull
const rubber = (over, size = 400) => (over * 0.55) / (1 + Math.abs(over) / size);
const SPRING_OUT = "cubic-bezier(0.2, 0.9, 0.25, 1.04)";

/**
 * A row whose content slides with the finger. Past `threshold` (fraction of width) or a fast flick,
 * it commits: onCommit(direction) where direction is "right" or "left". The row needs an inner
 * element `.swipe-face` (the content that moves) and may contain `.swipe-under` (revealed actions).
 * Sets --swipe (px) and --swipe-p (0..1) on the row for the CSS to colour the reveal.
 */
export function swipeRow(row, { onCommit, threshold = 0.4, directions = ["right", "left"] } = {}) {
  const face = row.querySelector(".swipe-face");
  if (!face) return () => {};
  let startX = 0, startY = 0, x = 0, lastX = 0, lastT = 0, v = 0, tracking = false, locked = null, id = null;

  const paint = (px) => {
    x = px;
    face.style.transform = `translateX(${px}px)`;
    row.style.setProperty("--swipe", `${px}px`);
    row.style.setProperty("--swipe-p", clamp(Math.abs(px) / (row.offsetWidth * threshold), 0, 1).toFixed(3));
    row.dataset.dir = px > 0 ? "right" : px < 0 ? "left" : "";
  };
  const settle = (to, then) => {
    face.style.transition = reduced() ? "none" : `transform ${to === 0 ? 380 : 260}ms ${SPRING_OUT}`;
    paint(to);
    const end = () => { face.style.transition = ""; then?.(); };
    if (reduced()) end(); else face.addEventListener("transitionend", end, { once: true });
  };

  const down = (e) => {
    if (e.button > 0 || e.target.closest("button, a, input, label, [role=checkbox]")) return;
    tracking = true; locked = null; id = e.pointerId;
    startX = lastX = e.clientX; startY = e.clientY; lastT = e.timeStamp; v = 0;
    face.style.transition = "none";
  };
  const move = (e) => {
    if (!tracking || e.pointerId !== id) return;
    const dx = e.clientX - startX, dy = e.clientY - startY;
    if (locked === null && Math.hypot(dx, dy) > 6) {
      locked = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (locked === "x") row.setPointerCapture(id);
    }
    if (locked !== "x") return;
    e.preventDefault();
    const dt = Math.max(1, e.timeStamp - lastT);
    v = (e.clientX - lastX) / dt; lastX = e.clientX; lastT = e.timeStamp;
    const allowed = (dx > 0 && directions.includes("right")) || (dx < 0 && directions.includes("left"));
    const limit = row.offsetWidth * 0.75;
    let px = allowed ? dx : rubber(dx, 60);
    if (Math.abs(px) > limit) px = Math.sign(px) * (limit + rubber(Math.abs(px) - limit));
    const crossed = Math.abs(px) >= row.offsetWidth * threshold;
    if (crossed !== row.classList.contains("is-armed")) {
      row.classList.toggle("is-armed", crossed);
      if (crossed && navigator.vibrate) navigator.vibrate(8);
    }
    paint(px);
  };
  const up = (e) => {
    if (!tracking || e.pointerId !== id) return;
    tracking = false;
    row.classList.remove("is-armed");
    if (locked !== "x") return;
    const dir = x > 0 ? "right" : "left";
    const far = Math.abs(x) >= row.offsetWidth * threshold;
    const flick = Math.abs(v) > 0.5 && Math.sign(v) === Math.sign(x) && Math.abs(x) > 24;
    if ((far || flick) && directions.includes(dir)) {
      settle(Math.sign(x) * row.offsetWidth, () => { onCommit?.(dir); paint(0); });
    } else settle(0);
  };
  row.style.touchAction = "pan-y";
  row.addEventListener("pointerdown", down);
  row.addEventListener("pointermove", move);
  row.addEventListener("pointerup", up);
  row.addEventListener("pointercancel", up);
  return () => {
    row.removeEventListener("pointerdown", down);
    row.removeEventListener("pointermove", move);
    row.removeEventListener("pointerup", up);
    row.removeEventListener("pointercancel", up);
  };
}

/**
 * A bottom sheet with detents (fractions of the container height it can rest at). The sheet is an
 * element with role="dialog" inside a positioned container; `.sheet-grab` is its drag handle.
 * Returns { open(detentIndex), close(), snap(index) }. Escape closes, focus is trapped while open
 * and returns to the opener on close. The backdrop is any element passed as `backdrop`.
 */
export function bottomSheet(sheet, { detents = [0.5, 0.92], backdrop, onClose, container } = {}) {
  const host = container || sheet.offsetParent || document.body;
  const H = () => host.clientHeight;
  let current = -1, opener = null, y = 0, startY = 0, startOffset = 0, lastY = 0, lastT = 0, v = 0, dragging = false;
  const offsetFor = (i) => H() * (1 - detents[i]);
  const paint = (px) => {
    y = px;
    sheet.style.transform = `translateY(${px}px)`;
    if (backdrop) backdrop.style.opacity = String(clamp(1 - px / H(), 0, 1));
  };
  const animateTo = (px, fast) => {
    sheet.style.transition = reduced() ? "opacity 150ms" : `transform ${fast ? 280 : 440}ms cubic-bezier(0.22, 0.95, 0.3, 1.02)`;
    if (backdrop) backdrop.style.transition = reduced() ? "opacity 150ms" : `opacity ${fast ? 240 : 380}ms ease-out`;
    paint(px);
  };
  const focusables = () => [...sheet.querySelectorAll('button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])')].filter((n) => !n.disabled && n.offsetParent !== null);
  const onKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); api.close(); }
    if (e.key === "Tab") {
      const f = focusables(); if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };
  const api = {
    open(i = 0) {
      opener = document.activeElement;
      sheet.hidden = false;
      if (backdrop) backdrop.hidden = false;
      sheet.style.transition = "none";
      paint(H());
      sheet.offsetHeight;
      current = i;
      animateTo(offsetFor(i));
      host.classList.add("has-sheet");
      sheet.addEventListener("keydown", onKey);
      requestAnimationFrame(() => (sheet.querySelector("[autofocus]") || focusables()[0] || sheet).focus({ preventScroll: true }));
    },
    snap(i) { current = clamp(i, 0, detents.length - 1); animateTo(offsetFor(current)); },
    close() {
      if (current < 0) return;
      current = -1;
      host.classList.remove("has-sheet");
      animateTo(H(), true);
      sheet.removeEventListener("keydown", onKey);
      const done = () => { sheet.hidden = true; if (backdrop) backdrop.hidden = true; onClose?.(); };
      if (reduced()) setTimeout(done, 150); else sheet.addEventListener("transitionend", done, { once: true });
      opener?.focus?.({ preventScroll: true });
    },
    get isOpen() { return current >= 0; },
  };
  const grab = sheet.querySelector(".sheet-grab") || sheet;
  grab.style.touchAction = "none";
  grab.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button:not(.sheet-grab), input, textarea, a")) return;
    dragging = true; startY = lastY = e.clientY; startOffset = y; lastT = e.timeStamp; v = 0;
    sheet.style.transition = "none";
    grab.setPointerCapture(e.pointerId);
  });
  grab.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dt = Math.max(1, e.timeStamp - lastT);
    v = (e.clientY - lastY) / dt; lastY = e.clientY; lastT = e.timeStamp;
    let px = startOffset + (e.clientY - startY);
    const top = offsetFor(detents.length - 1);
    if (px < top) px = top - rubber(top - px, 200);
    paint(px);
  });
  const release = () => {
    if (!dragging) return;
    dragging = false;
    if (v > 0.6 || y > H() * (1 - detents[0] * 0.6)) return api.close();
    // nearest detent, nudged by velocity
    const aim = y + v * 160;
    let best = 0;
    detents.forEach((_, i) => { if (Math.abs(offsetFor(i) - aim) < Math.abs(offsetFor(best) - aim)) best = i; });
    api.snap(best);
  };
  grab.addEventListener("pointerup", release);
  grab.addEventListener("pointercancel", release);
  grab.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp") { e.preventDefault(); api.snap(current + 1); }
    if (e.key === "ArrowDown") { e.preventDefault(); current === 0 ? api.close() : api.snap(current - 1); }
  });
  backdrop?.addEventListener("click", () => api.close());
  return api;
}

/**
 * Long press: calls onPress after `ms` of holding without moving. Sets .is-pressing while held so
 * the CSS can lift the item as the threshold nears (use --press-ms for the transition). Also fires
 * on the context-menu key / Shift+F10 for keyboard users.
 */
export function longPress(el, onPress, { ms = 450 } = {}) {
  let timer = 0, sx = 0, sy = 0;
  el.style.setProperty("--press-ms", `${ms}ms`);
  const cancel = () => { clearTimeout(timer); el.classList.remove("is-pressing"); };
  el.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    sx = e.clientX; sy = e.clientY;
    el.classList.add("is-pressing");
    timer = setTimeout(() => { el.classList.remove("is-pressing"); if (navigator.vibrate) navigator.vibrate(10); onPress(e); }, ms);
  });
  el.addEventListener("pointermove", (e) => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 8) cancel(); });
  ["pointerup", "pointercancel", "pointerleave"].forEach((t) => el.addEventListener(t, cancel));
  el.addEventListener("contextmenu", (e) => { e.preventDefault(); cancel(); onPress(e); });
  return cancel;
}
