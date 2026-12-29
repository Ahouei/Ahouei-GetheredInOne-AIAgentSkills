/*
  UI Guru hero effect: Pointer parallax
  Children with data-depth drift with the pointer at different depths: collage photos,
  stickers, pre-rendered 3D objects, layers of a line figure.
  Styles: editorial warm (collage), bold kinetic (objects), sticker bold, technical line (figure layers).

  <section class="hero">
    <img data-depth="0.6" ...>  <img data-depth="-0.3" data-rotate="4" ...>
  </section>
  import { initParallax } from "./parallax.js";
  const stop = initParallax(document.querySelector(".hero"), { max: 24 });

  Attributes on children:
    data-depth   -1..1  how far and which way it moves (negative = against the pointer)
    data-rotate  degrees of extra rotation at full pointer offset (optional)
  Options:
    max    px of drift at depth 1     default 24
    lerp   follow smoothing 0..1      default 0.09
    items  selector                   default "[data-depth]"
  Uses the CSS `translate` and `rotate` properties, so existing transforms are kept.
  Touch and reduced motion: nothing moves. Paused off screen.
*/
export function initParallax(zone, options = {}) {
  if (!zone) return () => {};
  const o = Object.assign({ max: 24, lerp: 0.09, items: "[data-depth]" }, options);
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const items = Array.from(zone.querySelectorAll(o.items)).map((node) => ({
    node,
    depth: parseFloat(node.getAttribute("data-depth") || "0.5"),
    rot: parseFloat(node.getAttribute("data-rotate") || "0"),
    prevTranslate: node.style.translate,
    prevRotate: node.style.rotate,
  }));
  if (!items.length || !fine || reduce) return () => {};

  let zr = zone.getBoundingClientRect();
  let x = 0, y = 0, tx = 0, ty = 0, raf = 0, visible = true;

  const apply = () => {
    for (const it of items) {
      const dx = x * o.max * it.depth;
      const dy = y * o.max * it.depth;
      it.node.style.translate = `${dx.toFixed(2)}px ${dy.toFixed(2)}px`;
      if (it.rot) it.node.style.rotate = `${(x * it.rot).toFixed(2)}deg`;
    }
  };
  const tick = () => {
    x += (tx - x) * o.lerp;
    y += (ty - y) * o.lerp;
    apply();
    const moving = Math.abs(tx - x) > 0.001 || Math.abs(ty - y) > 0.001;
    raf = moving && visible ? requestAnimationFrame(tick) : 0;
  };
  const kick = () => { if (!raf && visible) raf = requestAnimationFrame(tick); };

  const onMove = (e) => {
    tx = Math.max(-1, Math.min(1, ((e.clientX - zr.left) / zr.width) * 2 - 1));
    ty = Math.max(-1, Math.min(1, ((e.clientY - zr.top) / zr.height) * 2 - 1));
    kick();
  };
  const onLeave = () => { tx = 0; ty = 0; kick(); };
  const onScroll = () => { zr = zone.getBoundingClientRect(); };

  const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
  io.observe(zone);
  for (const it of items) it.node.style.willChange = "translate";
  zone.addEventListener("pointermove", onMove, { passive: true });
  zone.addEventListener("pointerleave", onLeave, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });

  return function cleanup() {
    cancelAnimationFrame(raf);
    io.disconnect();
    zone.removeEventListener("pointermove", onMove);
    zone.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onScroll);
    for (const it of items) {
      it.node.style.translate = it.prevTranslate;
      it.node.style.rotate = it.prevRotate;
      it.node.style.willChange = "";
    }
  };
}
