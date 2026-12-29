/*
  UI Guru hero effect: Pointer glow
  A large soft light eases after the pointer over a field, a photo or a dark ground.
  Styles: grain atmosphere, warm glow, soft organic, luxury quiet.

  import { initPointerGlow } from "./pointer-glow.js";
  const stop = initPointerGlow(document.querySelector(".hero"), { size: 640 });

  Options:
    size    px diameter of the light                 default 640
    color   CSS colour (keep it 6 to 15% strength)   default color-mix(in oklch, var(--accent) 14%, transparent)
    blend   CSS mix-blend-mode                       default "normal" ("soft-light" over photos, "screen" on dark)
    lerp    follow smoothing (0.06 to 0.1 for a calm lag) default 0.08
    rest    [x, y] 0..1 resting position             default [0.5, 0.3]
    above   true puts the light over the content (for photos); default false (behind content)
  Touch and reduced motion: static light at the rest position. Paused off screen.
*/
export function initPointerGlow(el, options = {}) {
  if (!el) return () => {};
  const o = Object.assign(
    { size: 640, color: "color-mix(in oklch, var(--accent, #3b5bfd) 14%, transparent)", blend: "normal", lerp: 0.08, rest: [0.5, 0.3], above: false },
    options
  );
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const prevPos = el.style.position, prevIso = el.style.isolation;
  if (getComputedStyle(el).position === "static") el.style.position = "relative";
  el.style.isolation = "isolate";

  const light = document.createElement("div");
  light.className = "fx-pointer-glow";
  light.setAttribute("aria-hidden", "true");
  Object.assign(light.style, {
    position: "absolute", left: "0", top: "0", width: o.size + "px", height: o.size + "px",
    borderRadius: "50%", pointerEvents: "none", zIndex: o.above ? "5" : "-1",
    background: `radial-gradient(closest-side, ${o.color}, transparent)`,
    mixBlendMode: o.blend, willChange: "transform",
  });
  el.prepend(light);

  let rect = el.getBoundingClientRect();
  const rest = () => [rect.width * o.rest[0], rect.height * o.rest[1]];
  let [x, y] = rest(), tx = x, ty = y, raf = 0, visible = true;

  const apply = () => { light.style.transform = `translate(${(x - o.size / 2).toFixed(1)}px, ${(y - o.size / 2).toFixed(1)}px)`; };
  apply();

  const tick = () => {
    x += (tx - x) * o.lerp;
    y += (ty - y) * o.lerp;
    apply();
    raf = (Math.abs(tx - x) > 0.3 || Math.abs(ty - y) > 0.3) && visible ? requestAnimationFrame(tick) : 0;
  };
  const kick = () => { if (!raf && visible) raf = requestAnimationFrame(tick); };

  const onMove = (e) => { tx = e.clientX - rect.left; ty = e.clientY - rect.top; kick(); };
  const onLeave = () => { [tx, ty] = rest(); kick(); };
  const onScroll = () => { rect = el.getBoundingClientRect(); };
  const onResize = () => { rect = el.getBoundingClientRect(); if (!fine || reduce) { [x, y] = rest(); tx = x; ty = y; apply(); } };

  const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
  io.observe(el);
  window.addEventListener("resize", onResize, { passive: true });
  if (fine && !reduce) {
    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  return function cleanup() {
    cancelAnimationFrame(raf);
    io.disconnect();
    el.removeEventListener("pointermove", onMove);
    el.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onResize);
    light.remove();
    el.style.position = prevPos;
    el.style.isolation = prevIso;
  };
}
