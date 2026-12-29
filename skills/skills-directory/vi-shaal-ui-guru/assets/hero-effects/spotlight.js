/*
  UI Guru hero effect: Spotlight grid
  A hairline grid (or dot pattern) that is faint everywhere and bright around the pointer,
  plus an optional soft light. Quiet, universal. Styles: swiss, dark precision, technical.

  import { initSpotlight } from "./spotlight.js";
  const stop = initSpotlight(document.querySelector(".hero"), { pattern: "grid", cell: 48 });
  // stop() removes listeners and the layer

  Options:
    pattern  "grid" | "dots"        default "grid"
    cell     px between lines/dots  default 48 (grid) / 22 (dots)
    radius   px of the bright area  default 320
    base     0..1 visibility away from the pointer   default 0.22
    color    CSS colour of the lines                   default color-mix(in oklch, var(--ink) 16%, transparent)
    glow     CSS colour of the soft light, or false    default color-mix(in oklch, var(--accent) 9%, transparent)
    lerp     0..1 follow smoothing                     default 0.16
    rest     [x, y] 0..1 resting position (touch, reduced motion, pointer away)  default [0.5, 0.18]
  Touch and reduced motion: static light at the rest position. Paused off screen.
*/
export function initSpotlight(el, options = {}) {
  if (!el) return () => {};
  const o = Object.assign(
    { pattern: "grid", cell: null, radius: 320, base: 0.22, color: null, glow: null, lerp: 0.16, rest: [0.5, 0.18] },
    options
  );
  const cell = o.cell || (o.pattern === "dots" ? 22 : 48);
  const line = o.color || "color-mix(in oklch, var(--ink, #111) 16%, transparent)";
  const glow = o.glow === false ? null : o.glow || "color-mix(in oklch, var(--accent, #3b5bfd) 9%, transparent)";
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const prevPos = el.style.position;
  const prevIso = el.style.isolation;
  if (getComputedStyle(el).position === "static") el.style.position = "relative";
  el.style.isolation = "isolate";

  const layer = document.createElement("div");
  layer.className = "fx-spotlight";
  layer.setAttribute("aria-hidden", "true");
  const pattern =
    o.pattern === "dots"
      ? `radial-gradient(circle at 1px 1px, ${line} 1px, transparent 1.5px)`
      : `linear-gradient(to right, ${line} 1px, transparent 1px), linear-gradient(to bottom, ${line} 1px, transparent 1px)`;
  const mask = `radial-gradient(circle ${o.radius}px at var(--mx) var(--my), #000 0%, rgba(0,0,0,.55) 45%, transparent 100%), linear-gradient(rgba(0,0,0,${o.base}), rgba(0,0,0,${o.base}))`;
  Object.assign(layer.style, {
    position: "absolute", inset: "0", zIndex: "-1", pointerEvents: "none",
    backgroundImage: pattern,
    backgroundSize: `${cell}px ${cell}px`,
    backgroundPosition: "center top",
    webkitMaskImage: mask, maskImage: mask,
  });
  el.prepend(layer);

  let glowLayer = null;
  if (glow) {
    glowLayer = document.createElement("div");
    glowLayer.className = "fx-spotlight-glow";
    glowLayer.setAttribute("aria-hidden", "true");
    Object.assign(glowLayer.style, {
      position: "absolute", inset: "0", zIndex: "-1", pointerEvents: "none",
      background: `radial-gradient(${o.radius * 1.6}px circle at var(--mx) var(--my), ${glow}, transparent 70%)`,
    });
    el.prepend(glowLayer);
  }

  let rect = el.getBoundingClientRect();
  const restX = () => rect.width * o.rest[0];
  const restY = () => rect.height * o.rest[1];
  let x = restX(), y = restY(), tx = x, ty = y, raf = 0, visible = true;

  const apply = () => {
    el.style.setProperty("--mx", x.toFixed(1) + "px");
    el.style.setProperty("--my", y.toFixed(1) + "px");
  };
  apply();

  const tick = () => {
    x += (tx - x) * o.lerp;
    y += (ty - y) * o.lerp;
    apply();
    if (Math.abs(tx - x) > 0.3 || Math.abs(ty - y) > 0.3) raf = requestAnimationFrame(tick);
    else raf = 0;
  };
  const kick = () => { if (!raf && visible) raf = requestAnimationFrame(tick); };

  const onMove = (e) => {
    tx = e.clientX - rect.left;
    ty = e.clientY - rect.top;
    kick();
  };
  const onLeave = () => { tx = restX(); ty = restY(); kick(); };
  const onResize = () => { rect = el.getBoundingClientRect(); if (!fine || reduce) { x = tx = restX(); y = ty = restY(); apply(); } };
  const onScroll = () => { rect = el.getBoundingClientRect(); };

  const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
  io.observe(el);
  window.addEventListener("resize", onResize, { passive: true });

  const interactive = fine && !reduce;
  if (interactive) {
    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  return function cleanup() {
    cancelAnimationFrame(raf);
    io.disconnect();
    window.removeEventListener("resize", onResize);
    window.removeEventListener("scroll", onScroll);
    el.removeEventListener("pointermove", onMove);
    el.removeEventListener("pointerleave", onLeave);
    layer.remove();
    if (glowLayer) glowLayer.remove();
    el.style.position = prevPos;
    el.style.isolation = prevIso;
    el.style.removeProperty("--mx");
    el.style.removeProperty("--my");
  };
}
