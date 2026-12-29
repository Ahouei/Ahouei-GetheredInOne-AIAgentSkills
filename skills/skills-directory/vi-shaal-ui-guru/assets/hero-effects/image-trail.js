/*
  UI Guru hero effect: Image trail
  Moving the pointer leaves a short trail of images that appear and fade out.
  Styles: editorial warm, portfolios, fashion, studios. Motion intensity 4 to 5.

  import { initImageTrail } from "./image-trail.js";
  const stop = initImageTrail(document.querySelector(".hero"), {
    images: ["work-1.webp", "work-2.webp", "work-3.webp"], width: 220
  });

  Options:
    images     array of URLs (or omit: uses <img data-trail> inside the zone, hidden)
    width      px width of each image          default 200
    ratio      height / width                  default 1.25
    distance   px the pointer travels per drop default 90
    pool       images alive at once            default 8
    life       ms each image lives             default 900
    radius     px corner radius                default 6
  Images are decorative (alt=""). Keep files small (under 60KB each), preloaded.
  Touch and reduced motion: off.
*/
export function initImageTrail(zone, options = {}) {
  if (!zone) return () => {};
  const o = Object.assign({ images: null, width: 200, ratio: 1.25, distance: 90, pool: 8, life: 900, radius: 6 }, options);
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!fine || reduce) return () => {};

  let urls = o.images;
  if (!urls) {
    urls = Array.from(zone.querySelectorAll("img[data-trail]")).map((img) => {
      img.hidden = true;
      return img.currentSrc || img.src;
    });
  }
  if (!urls || !urls.length) return () => {};
  urls.forEach((u) => { const i = new Image(); i.decoding = "async"; i.src = u; });

  const prevPos = zone.style.position, prevIso = zone.style.isolation;
  if (getComputedStyle(zone).position === "static") zone.style.position = "relative";
  zone.style.isolation = "isolate"; // images pass behind the text, above the ground
  const layer = document.createElement("div");
  layer.className = "fx-image-trail";
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:-1";
  zone.prepend(layer);

  const h = Math.round(o.width * o.ratio);
  const pool = Array.from({ length: o.pool }, () => {
    const img = document.createElement("img");
    img.alt = "";
    img.decoding = "async";
    Object.assign(img.style, {
      position: "absolute", left: "0", top: "0", width: o.width + "px", height: h + "px",
      objectFit: "cover", borderRadius: o.radius + "px", opacity: "0", willChange: "transform, opacity",
    });
    layer.appendChild(img);
    return img;
  });

  let lastX = null, lastY = null, idx = 0, urlIdx = 0, z = 1;
  const ease = "cubic-bezier(0.2, 0.85, 0.3, 1)"; // --ease-out

  const drop = (x, y, angle) => {
    const img = pool[idx];
    idx = (idx + 1) % pool.length;
    img.src = urls[urlIdx];
    urlIdx = (urlIdx + 1) % urls.length;
    img.style.zIndex = String(z++);
    const left = x - o.width / 2, top = y - h / 2;
    const rot = Math.max(-6, Math.min(6, angle));
    img.animate(
      [
        { opacity: 0, transform: `translate(${left}px, ${top}px) scale(0.86) rotate(${rot}deg)` },
        { opacity: 1, transform: `translate(${left}px, ${top}px) scale(1) rotate(${rot}deg)`, offset: 0.18 },
        { opacity: 1, transform: `translate(${left}px, ${top + 4}px) scale(1) rotate(${rot}deg)`, offset: 0.6 },
        { opacity: 0, transform: `translate(${left}px, ${top + 16}px) scale(0.96) rotate(${rot}deg)` },
      ],
      { duration: o.life, easing: ease, fill: "forwards" }
    );
  };

  const onMove = (e) => {
    const box = zone.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    if (lastX === null) { lastX = x; lastY = y; return; }
    const dx = x - lastX, dy = y - lastY;
    if (Math.hypot(dx, dy) >= o.distance) {
      drop(x, y, dx * 0.04);
      lastX = x; lastY = y;
    }
  };
  const onLeave = () => { lastX = null; lastY = null; };

  zone.addEventListener("pointermove", onMove, { passive: true });
  zone.addEventListener("pointerleave", onLeave, { passive: true });

  return function cleanup() {
    zone.removeEventListener("pointermove", onMove);
    zone.removeEventListener("pointerleave", onLeave);
    layer.remove();
    zone.style.position = prevPos;
    zone.style.isolation = prevIso;
  };
}
