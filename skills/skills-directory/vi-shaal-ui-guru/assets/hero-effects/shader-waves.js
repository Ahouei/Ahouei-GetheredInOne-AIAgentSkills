/*
  UI Guru hero effect: Shader waves
  A WebGL colour field that flows slowly between 2 to 3 style colours, with grain; the pointer
  bends the flow. One canvas, one draw call. Falls back to a static CSS gradient without WebGL.
  Styles: warm glow, grain atmosphere, glass depth, showcase cards behind floating UI.

  import { initShaderWaves } from "./shader-waves.js";
  const stop = initShaderWaves(document.querySelector(".hero-field"), {
    colors: ["oklch(0.18 0.03 40)", "oklch(0.62 0.19 40)", "oklch(0.86 0.12 70)"]
  });

  Options:
    colors     2 or 3 CSS colours (any syntax, var() works)  default ground, accent, ground-2
    speed      flow speed                                    default 0.06
    scale      pattern scale (higher = smaller waves)        default 1.6
    grain      0..0.15 film grain                            default 0.06
    pointer    0..1 how much the pointer bends the flow      default 0.35
    resolution 0.4..1 render scale of CSS size               default 0.6
  Touch: flows without pointer bending. Reduced motion: one still frame. Paused off screen.
  DPR capped at 2 (then multiplied by resolution).
*/

const VERTEX = `
attribute vec2 aCorner;
void main() { gl_Position = vec4(aCorner, 0.0, 1.0); }`;

// The field is a stack of slow, interfering sine waves whose phase is itself bent by other waves
// (a cheap domain warp). No noise texture, no hash tables: smooth bands that never repeat visibly.
const FRAGMENT = `
precision mediump float;
uniform vec2 uSize;
uniform float uTime, uBend, uScale, uGrain;
uniform vec2 uPointer;
uniform vec3 uColorA, uColorB, uColorC;

float waves(vec2 p, float t) {
  vec2 w = p + 0.35 * vec2(sin(p.y * 1.9 + t * 0.7), cos(p.x * 1.6 - t * 0.5));
  float v = sin(w.x * 1.4 + t * 0.9);
  v += 0.8 * sin(w.y * 1.8 - t * 0.6 + sin(w.x * 0.9 + t * 0.3));
  v += 0.6 * sin((w.x - w.y) * 1.2 + t * 0.4);
  v += 0.4 * sin(length(w - vec2(0.8, 0.4)) * 3.1 - t * 0.8);
  return v / 2.8;
}

void main() {
  float aspect = uSize.x / uSize.y;
  vec2 uv = gl_FragCoord.xy / uSize;
  vec2 p = vec2(uv.x * aspect, uv.y);
  vec2 hand = vec2(uPointer.x * aspect, uPointer.y);
  vec2 away = p - hand;
  p += away * uBend * 0.3 * exp(-dot(away, away) * 6.0);

  float t = uTime * 10.0;
  float a = waves(p * uScale, t);
  float b = waves(p * uScale * 0.7 + vec2(3.7, 1.3), t * 0.8);

  float mixAB = smoothstep(-0.55, 0.65, a + (0.5 - uv.y) * 0.7);
  vec3 color = mix(uColorA, uColorB, mixAB);
  color = mix(color, uColorC, smoothstep(0.35, 0.95, mixAB + b * 0.3));

  // Interleaved gradient noise, shifted each frame: grain without visible tiling
  vec2 g = gl_FragCoord.xy + fract(uTime * 7.13) * 97.0;
  float grain = fract(52.9829189 * fract(dot(g, vec2(0.06711056, 0.00583715))));
  color += (grain - 0.5) * uGrain;
  gl_FragColor = vec4(color, 1.0);
}`;

/* Resolve CSS colours (oklch, var(), anything) to linear 0..1 RGB triples in one readback. */
function resolveColors(host, list) {
  const strip = document.createElement("canvas");
  strip.width = list.length;
  strip.height = 1;
  const ctx = strip.getContext("2d", { willReadFrequently: true });
  list.forEach((value, x) => {
    const probe = document.createElement("i");
    probe.style.cssText = `display:none;color:${value}`;
    host.append(probe);
    ctx.fillStyle = "#000";
    ctx.fillStyle = getComputedStyle(probe).color;
    probe.remove();
    ctx.fillRect(x, 0, 1, 1);
  });
  const px = ctx.getImageData(0, 0, list.length, 1).data;
  return list.map((_, x) => [px[x * 4] / 255, px[x * 4 + 1] / 255, px[x * 4 + 2] / 255]);
}

/* Compile and link; returns the program, or null so the caller can fall back. */
function buildProgram(gl, vertexSrc, fragmentSrc) {
  const program = gl.createProgram();
  for (const [kind, src] of [[gl.VERTEX_SHADER, vertexSrc], [gl.FRAGMENT_SHADER, fragmentSrc]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn("[ui-guru] shader-waves:", gl.getShaderInfoLog(shader));
      return null;
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

export function initShaderWaves(el, options = {}) {
  if (!el) return () => {};
  const o = {
    colors: ["var(--ground, #111)", "var(--accent, #e55b2c)", "var(--ground-2, #f2e6d8)"],
    speed: 0.06, scale: 1.6, grain: 0.06, pointer: 0.35, resolution: 0.6,
    ...options,
  };
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const palette = resolveColors(el, o.colors.slice(0, 3));
  while (palette.length < 3) palette.push(palette[palette.length - 1]);

  const saved = { position: el.style.position, isolation: el.style.isolation, background: el.style.background };
  const restore = () => Object.assign(el.style, saved);
  if (getComputedStyle(el).position === "static") el.style.position = "relative";
  el.style.isolation = "isolate";

  const rgb = ([r, g, b]) => `rgb(${r * 100}% ${g * 100}% ${b * 100}%)`;
  const paintFallback = () => {
    const [a, b, c] = palette.map(rgb);
    el.style.background = `radial-gradient(110% 80% at 15% 0%, ${c}, #0000 60%), radial-gradient(90% 90% at 90% 100%, ${b}, #0000 65%), ${a}`;
  };

  const canvas = document.createElement("canvas");
  canvas.className = "fx-shader-waves";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;border-radius:inherit";
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
  const program = gl && buildProgram(gl, VERTEX, FRAGMENT);
  if (!program) {
    paintFallback();
    return restore;
  }
  el.prepend(canvas);
  gl.useProgram(program);

  // Four corners drawn as a strip cover the canvas with two triangles
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "aCorner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const u = Object.fromEntries(
    ["uSize", "uTime", "uBend", "uScale", "uGrain", "uPointer", "uColorA", "uColorB", "uColorC"]
      .map((name) => [name, gl.getUniformLocation(program, name)])
  );
  gl.uniform3fv(u.uColorA, palette[0]);
  gl.uniform3fv(u.uColorB, palette[1]);
  gl.uniform3fv(u.uColorC, palette[2]);
  gl.uniform1f(u.uScale, o.scale);
  gl.uniform1f(u.uGrain, o.grain);

  // Pointer state eases toward its target every frame
  const hand = { x: 0.5, y: 0.5, bend: 0, tx: 0.5, ty: 0.5, tbend: 0 };
  let box = el.getBoundingClientRect();
  let frame = 0, onScreen = false, elapsed = 0, last = 0;

  const draw = (seconds) => {
    gl.uniform1f(u.uTime, seconds * o.speed);
    gl.uniform2f(u.uPointer, hand.x, hand.y);
    gl.uniform1f(u.uBend, hand.bend * o.pointer);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const fit = () => {
    box = el.getBoundingClientRect();
    const density = Math.min(devicePixelRatio || 1, 2) * o.resolution;
    canvas.width = Math.max(1, Math.round(box.width * density));
    canvas.height = Math.max(1, Math.round(box.height * density));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.uSize, canvas.width, canvas.height);
    if (still) draw(12);
  };
  const tick = (now) => {
    elapsed += Math.min(0.05, (now - last) / 1000);  // a long gap (tab hidden) never jumps the flow
    last = now;
    hand.x += (hand.tx - hand.x) * 0.06;
    hand.y += (hand.ty - hand.y) * 0.06;
    hand.bend += (hand.tbend - hand.bend) * 0.05;
    draw(elapsed);
    frame = onScreen ? requestAnimationFrame(tick) : 0;
  };

  const onMove = (e) => {
    hand.tx = (e.clientX - box.left) / box.width;
    hand.ty = 1 - (e.clientY - box.top) / box.height;
    hand.tbend = 1;
  };
  const onLeave = () => { hand.tbend = 0; };
  const onScroll = () => { box = el.getBoundingClientRect(); };

  const sizeWatch = new ResizeObserver(fit);
  sizeWatch.observe(el);
  fit();

  const viewWatch = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    if (onScreen && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  });
  if (still) draw(12);
  else viewWatch.observe(el);

  if (finePointer && !still) {
    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave, { passive: true });
    addEventListener("scroll", onScroll, { passive: true });
  }

  return function stop() {
    cancelAnimationFrame(frame);
    viewWatch.disconnect();
    sizeWatch.disconnect();
    el.removeEventListener("pointermove", onMove);
    el.removeEventListener("pointerleave", onLeave);
    removeEventListener("scroll", onScroll);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    canvas.remove();
    restore();
  };
}
