/*
  UI Guru hero effect: Dot field
  A canvas grid of dots; dots near the pointer grow and take the accent colour.
  Styles: technical line, dark precision, fintech.

  import { initDotField } from "./dot-field.js";
  const stop = initDotField(document.querySelector(".hero"), { gap: 22 });

  Options:
    gap      px between dots                 default 22
    size     base dot radius px              default 1
    grow     max extra radius px near pointer default 1.6
    radius   px of influence                 default 180
    color    CSS colour of dots              default var(--ink) at alpha 0.22
    accent   CSS colour near the pointer     default var(--accent)
    alpha    base dot opacity 0..1           default 0.22
    lerp     follow smoothing 0..1           default 0.14
    maxDots  safety cap                      default 6000
  Touch and reduced motion: static dots. Paused off screen. DPR capped at 2.
*/
export function initDotField(el, options = {}) {
  if (!el) return () => {};
  const o = Object.assign(
    { gap: 22, size: 1, grow: 1.6, radius: 180, color: "var(--ink, #111)", accent: "var(--accent, #3b5bfd)", alpha: 0.22, lerp: 0.14, maxDots: 6000 },
    options
  );
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const prevPos = el.style.position, prevIso = el.style.isolation;
  if (getComputedStyle(el).position === "static") el.style.position = "relative";
  el.style.isolation = "isolate";

  const canvas = document.createElement("canvas");
  canvas.className = "fx-dot-field";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none";
  el.prepend(canvas);
  const ctx = canvas.getContext("2d");

  // Resolve CSS colours (var(), oklch, color-mix) to something canvas accepts
  const resolve = (c) => {
    const probe = document.createElement("span");
    probe.style.color = c;
    probe.style.display = "none";
    el.appendChild(probe);
    const v = getComputedStyle(probe).color;
    probe.remove();
    return v;
  };
  const dotColor = resolve(o.color);
  const accent = resolve(o.accent);

  let w = 0, h = 0, dpr = 1, cols = 0, rows = 0, offX = 0, offY = 0, gap = o.gap;
  let base = null; // offscreen canvas with the static dots
  let rect = el.getBoundingClientRect();
  let px = -9999, py = -9999, tx = -9999, ty = -9999, energy = 0, targetEnergy = 0;
  let raf = 0, visible = true;

  function layout() {
    rect = el.getBoundingClientRect();
    w = Math.max(1, Math.round(rect.width));
    h = Math.max(1, Math.round(rect.height));
    dpr = Math.min(2, devicePixelRatio || 1);  // sharper than 2x costs more than it shows
    gap = o.gap;
    while ((Math.ceil(w / gap) + 1) * (Math.ceil(h / gap) + 1) > o.maxDots) gap += 2;
    cols = Math.ceil(w / gap) + 1;
    rows = Math.ceil(h / gap) + 1;
    offX = (w - (cols - 1) * gap) / 2;
    offY = (h - (rows - 1) * gap) / 2;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    base = document.createElement("canvas");
    base.width = canvas.width;
    base.height = canvas.height;
    const b = base.getContext("2d");
    b.scale(dpr, dpr);
    b.fillStyle = dotColor;
    b.globalAlpha = o.alpha;
    b.beginPath();
    for (let row = 0; row < rows; row++) {
      const y = offY + row * gap;
      for (let col = 0; col < cols; col++) {
        const x = offX + col * gap;
        b.moveTo(x + o.size, y);
        b.arc(x, y, o.size, 0, Math.PI * 2);
      }
    }
    b.fill();
    draw();
  }

  function draw() {
    ctx.resetTransform();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(base, 0, 0);
    if (energy < 0.01) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const R = o.radius;
    const c0 = Math.max(0, Math.floor((px - R - offX) / gap));
    const c1 = Math.min(cols - 1, Math.ceil((px + R - offX) / gap));
    const r0 = Math.max(0, Math.floor((py - R - offY) / gap));
    const r1 = Math.min(rows - 1, Math.ceil((py + R - offY) / gap));
    ctx.fillStyle = accent;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const x = offX + c * gap, y = offY + r * gap;
        const d = Math.hypot(x - px, y - py);
        if (d > R) continue;
        const k = (1 - d / R);
        const t = k * k * (3 - 2 * k) * energy; // smoothstep falloff
        ctx.globalAlpha = Math.min(1, o.alpha + t * 0.85);
        ctx.beginPath();
        ctx.arc(x, y, o.size + o.grow * t, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function tick() {
    px += (tx - px) * o.lerp;
    py += (ty - py) * o.lerp;
    energy += (targetEnergy - energy) * 0.12;
    draw();
    const moving = Math.abs(tx - px) > 0.3 || Math.abs(ty - py) > 0.3 || Math.abs(targetEnergy - energy) > 0.005;
    raf = moving && visible ? requestAnimationFrame(tick) : 0;
  }
  const kick = () => { if (!raf && visible) raf = requestAnimationFrame(tick); };

  const onMove = (e) => {
    const nx = e.clientX - rect.left, ny = e.clientY - rect.top;
    if (px < -9000) { px = nx; py = ny; }
    tx = nx; ty = ny; targetEnergy = 1; kick();
  };
  const onLeave = () => { targetEnergy = 0; kick(); };
  const onScroll = () => { rect = el.getBoundingClientRect(); };
  let resizeTimer = 0;
  const onResize = () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(layout, 120); };

  const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) kick(); });
  io.observe(el);
  const ro = new ResizeObserver(onResize);
  ro.observe(el);
  layout();

  if (fine && !reduce) {
    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  return function cleanup() {
    cancelAnimationFrame(raf);
    clearTimeout(resizeTimer);
    io.disconnect();
    ro.disconnect();
    el.removeEventListener("pointermove", onMove);
    el.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("scroll", onScroll);
    canvas.remove();
    el.style.position = prevPos;
    el.style.isolation = prevIso;
  };
}
