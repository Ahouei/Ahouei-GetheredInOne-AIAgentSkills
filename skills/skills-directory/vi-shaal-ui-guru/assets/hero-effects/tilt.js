/*
  UI Guru hero effect: Perspective tilt
  The product frame tilts toward the pointer with a soft sheen moving across it.
  Styles: warm glow, glass depth, fintech, playful.

  import { initTilt } from "./tilt.js";
  const stop = initTilt(document.querySelector(".mk-browser"), { max: 6, zone: document.querySelector(".hero") });

  Options:
    max          max rotation in degrees            default 6
    perspective  px                                 default 1800
    zone         element that listens to the pointer default el.parentElement
    sheen        true | false (a light that follows) default true
    lerp         follow smoothing 0..1              default 0.1
    baseX        resting rotateX in degrees (a frame that leans back) default 0
  Touch and reduced motion: rests at baseX. Paused off screen.
*/
export function initTilt(el, options = {}) {
  if (!el) return () => {};
  const o = Object.assign({ max: 6, perspective: 1800, zone: null, sheen: true, lerp: 0.1, baseX: 0 }, options);
  const zone = o.zone || el.parentElement || el;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const prevTransform = el.style.transform;
  const prevWillChange = el.style.willChange;
  const prevPos = el.style.position;
  if (getComputedStyle(el).position === "static") el.style.position = "relative";

  let sheen = null;
  if (o.sheen) {
    sheen = document.createElement("div");
    sheen.className = "fx-tilt-sheen";
    sheen.setAttribute("aria-hidden", "true");
    Object.assign(sheen.style, {
      position: "absolute", inset: "0", borderRadius: "inherit", pointerEvents: "none", zIndex: "3",
      background: "radial-gradient(420px circle at var(--sx, 50%) var(--sy, 0%), rgba(255,255,255,.14), transparent 60%)",
      mixBlendMode: "soft-light", opacity: "0", transition: "opacity 300ms cubic-bezier(0.2, 0.85, 0.3, 1)",
    });
    el.appendChild(sheen);
  }

  let rx = o.baseX, ry = 0, trx = o.baseX, try_ = 0, raf = 0, visible = true;
  let zr = zone.getBoundingClientRect();
  let sx = 50, sy = 0, tsx = 50, tsy = 0;

  const apply = () => {
    el.style.transform = `perspective(${o.perspective}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    if (sheen) { sheen.style.setProperty("--sx", sx.toFixed(1) + "%"); sheen.style.setProperty("--sy", sy.toFixed(1) + "%"); }
  };
  apply();

  const tick = () => {
    rx += (trx - rx) * o.lerp;
    ry += (try_ - ry) * o.lerp;
    sx += (tsx - sx) * o.lerp;
    sy += (tsy - sy) * o.lerp;
    apply();
    const moving = Math.abs(trx - rx) > 0.01 || Math.abs(try_ - ry) > 0.01 || Math.abs(tsx - sx) > 0.1;
    raf = moving && visible ? requestAnimationFrame(tick) : 0;
  };
  const kick = () => { if (!raf && visible) raf = requestAnimationFrame(tick); };

  const onMove = (e) => {
    const nx = ((e.clientX - zr.left) / zr.width) * 2 - 1;  // -1..1
    const ny = ((e.clientY - zr.top) / zr.height) * 2 - 1;
    const cx = Math.max(-1, Math.min(1, nx)), cy = Math.max(-1, Math.min(1, ny));
    try_ = cx * o.max;
    trx = o.baseX - cy * o.max * 0.7;
    tsx = 50 + cx * 40;
    tsy = 30 + cy * 40;
    if (sheen) sheen.style.opacity = "1";
    kick();
  };
  const onLeave = () => { trx = o.baseX; try_ = 0; tsx = 50; tsy = 0; if (sheen) sheen.style.opacity = "0"; kick(); };
  const onScroll = () => { zr = zone.getBoundingClientRect(); };

  const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
  io.observe(zone);

  if (fine && !reduce) {
    el.style.willChange = "transform";
    zone.addEventListener("pointermove", onMove, { passive: true });
    zone.addEventListener("pointerleave", onLeave, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
  }

  return function cleanup() {
    cancelAnimationFrame(raf);
    io.disconnect();
    zone.removeEventListener("pointermove", onMove);
    zone.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onScroll);
    if (sheen) sheen.remove();
    el.style.transform = prevTransform;
    el.style.willChange = prevWillChange;
    el.style.position = prevPos;
  };
}
