/*
  UI Guru hero effect: Magnetic
  The hero CTA (or a few icons) is pulled a few pixels toward the pointer when it comes near.
  Motion intensity 4 to 5 only (bold, playful, glass). One or two elements per page.

  <a class="btn" data-magnetic>Get started <span data-magnetic-inner>→</span></a>
  import { initMagnetic } from "./magnetic.js";
  const stop = initMagnetic(document.querySelector(".hero"));

  Options:
    strength  0..1 share of the distance followed  default 0.3
    max       px cap                               default 10
    field     px around the element that attracts  default 48
    lerp      smoothing 0..1                       default 0.18
  data-magnetic-inner children move 50% further (a label or arrow lagging inside).
  Touch and reduced motion: off.
*/
export function initMagnetic(scope, options = {}) {
  if (!scope) return () => {};
  const o = Object.assign({ strength: 0.3, max: 10, field: 48, lerp: 0.18 }, options);
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!fine || reduce) return () => {};

  const nodes = scope.matches && scope.matches("[data-magnetic]") ? [scope] : Array.from(scope.querySelectorAll("[data-magnetic]"));
  const items = nodes.map((node) => ({
    node,
    inner: node.querySelector("[data-magnetic-inner]"),
    x: 0, y: 0, tx: 0, ty: 0,
    rect: node.getBoundingClientRect(),
  }));
  if (!items.length) return () => {};
  let raf = 0;

  const measure = () => {
    for (const it of items) {
      const prev = it.node.style.translate;
      it.node.style.translate = "";
      it.rect = it.node.getBoundingClientRect();
      it.node.style.translate = prev;
    }
  };
  const tick = () => {
    let moving = false;
    for (const it of items) {
      it.x += (it.tx - it.x) * o.lerp;
      it.y += (it.ty - it.y) * o.lerp;
      it.node.style.translate = `${it.x.toFixed(2)}px ${it.y.toFixed(2)}px`;
      if (it.inner) it.inner.style.translate = `${(it.x * 0.5).toFixed(2)}px ${(it.y * 0.5).toFixed(2)}px`;
      if (Math.abs(it.tx - it.x) > 0.05 || Math.abs(it.ty - it.y) > 0.05) moving = true;
    }
    raf = moving ? requestAnimationFrame(tick) : 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

  const onMove = (e) => {
    for (const it of items) {
      const r = it.rect;
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const inside =
        e.clientX > r.left - o.field && e.clientX < r.right + o.field &&
        e.clientY > r.top - o.field && e.clientY < r.bottom + o.field;
      if (inside) {
        const clamp = (v) => Math.max(-o.max, Math.min(o.max, v));
        it.tx = clamp((e.clientX - cx) * o.strength);
        it.ty = clamp((e.clientY - cy) * o.strength);
      } else {
        it.tx = 0; it.ty = 0;
      }
    }
    kick();
  };
  const onLeave = () => { for (const it of items) { it.tx = 0; it.ty = 0; } kick(); };

  window.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("pointerleave", onLeave, { passive: true });
  window.addEventListener("scroll", measure, { passive: true });
  window.addEventListener("resize", measure, { passive: true });

  return function cleanup() {
    cancelAnimationFrame(raf);
    window.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("scroll", measure);
    window.removeEventListener("resize", measure);
    for (const it of items) {
      it.node.style.translate = "";
      if (it.inner) it.inner.style.translate = "";
    }
  };
}
