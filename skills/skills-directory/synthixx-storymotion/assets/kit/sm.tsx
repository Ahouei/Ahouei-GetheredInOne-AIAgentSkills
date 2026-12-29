// sm.tsx: the storymotion kit. Every piece is measured from 9 reference reels (references/style.md has the numbers).
// All frames are ABSOLUTE (the film's frame), so a piece keyed with say()/at() stays on the voice wherever it sits.
// Pure functions of the frame: no CSS transitions, no Math.random, so Studio and render match.
import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { M, mix, ramp } from './mg';
import { FPS, words } from './timeline';

/* ---------- looks: one per film (palettes sampled from the references) ---------- */
export type Look = {
  dark: boolean; bg: string; bg2: string; ink: string; key: string; disc: string; accent: string;
  fSetup: string; fKey: string; upper: boolean; keyShadow: string; tint?: string; light: boolean; plant: boolean;
};
export const MARC = 'Marcellus, Georgia, serif', POP = 'Poppins, Inter, sans-serif', BOD = '"Bodoni Moda", Georgia, serif';
export const SCRIPT = '"Pinyon Script", cursive', OSW = 'Oswald, Impact, sans-serif', FRAK = '"UnifrakturMaguntia", serif', ITAL = '"Playfair Display", Georgia, serif';
const SOFT = '0 2px 0 rgba(255,255,255,.35), 0 8px 18px rgba(60,25,10,.22)';
export const LOOKS: Record<string, Look> = {
  // DdJiMetSQ1t: peach window light, terracotta flared-serif keys, orange discs
  peach: { dark: false, bg: '#dbb192', bg2: '#f8e3d3', ink: '#1c1410', key: '#b0562c', disc: '#ec9a5e', accent: '#d1561e', fSetup: MARC, fKey: MARC, upper: true, keyShadow: SOFT, tint: '#d9662a', light: true, plant: true },
  // DcVR-59y5Ix: the same film recoloured: off-white paper, navy keys, duotone-blue cut-outs
  navy: { dark: false, bg: '#e4e6ea', bg2: '#fdfdfb', ink: '#14203a', key: '#1d3a73', disc: '#4a64a8', accent: '#2f5aa8', fSetup: POP, fKey: POP, upper: true, keyShadow: '0 6px 14px rgba(20,32,58,.18)', tint: '#2a4890', light: true, plant: true },
  // DXtv0xbEcFD: cream editorial, orange bold sans keys, italic script accents
  cream: { dark: false, bg: '#f3e2cc', bg2: '#fdf3e6', ink: '#2a211c', key: '#f0561d', disc: '#f6c79a', accent: '#f0561d', fSetup: POP, fKey: POP, upper: false, keyShadow: '0 4px 10px rgba(120,50,10,.18)', light: false, plant: false },
  // DWbRdy8CUOf / DRhMbt3icun: grey gobo light, black flower shadows, ink + one hard colour
  mono: { dark: false, bg: '#9e9e9e', bg2: '#f5f5f5', ink: '#1a1a1a', key: '#1a1a1a', disc: '#dcdcdc', accent: '#2a3bd1', fSetup: BOD, fKey: POP, upper: true, keyShadow: '0 6px 14px rgba(0,0,0,.18)', light: true, plant: false },
  // DbYVAiyphBu: mint-white paper, red keys, green swoosh
  mint: { dark: false, bg: '#dfeee3', bg2: '#ffffff', ink: '#151515', key: '#cf1f2a', disc: '#e9333f', accent: '#1f7a2a', fSetup: POP, fKey: POP, upper: false, keyShadow: '0 4px 10px rgba(0,0,0,.15)', light: true, plant: false },
  // Da6iof3oWAl / dark half of DbYVAiyphBu: black with a red bloom, glowing red keys
  noir: { dark: true, bg: '#020000', bg2: '#5a0a0a', ink: '#f4f1f1', key: '#e3263a', disc: '#e3263a', accent: '#ff3347', fSetup: BOD, fKey: POP, upper: false, keyShadow: '0 0 18px rgba(255,40,60,.65), 0 0 42px rgba(255,20,40,.35)', light: false, plant: false },
  // DXpQrrFCP-6: yellow / white flat blocks, charcoal ink
  yellow: { dark: false, bg: '#f3c62c', bg2: '#ffd94a', ink: '#2b2622', key: '#2b2622', disc: '#ffffff', accent: '#f5c92a', fSetup: POP, fKey: POP, upper: false, keyShadow: 'none', light: false, plant: false },
};

/* ---------- voice sync: words of a spoken phrase with their frames ---------- */
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}%$'-]/gu, '');
export type W = { text: string; f: number; e: number };
/** the run of spoken words matching `phrase` (nth occurrence). Display text keeps YOUR casing from the phrase. */
export const say = (phrase: string, nth = 0): W[] => {
  const p = phrase.split(/\s+/).filter(Boolean), k = p.map(norm);
  const ws = words.filter((x) => norm(x.text) !== ''); // tts.py emits punctuation as its own "words"
  let hits = 0;
  for (let i = 0; i + k.length <= ws.length; i++) {
    if (k.every((w, j) => norm(ws[i + j].text) === w) && hits++ === nth)
      return p.map((t, j) => ({ text: t, f: Math.round(ws[i + j].start * FPS), e: Math.round(ws[i + j].end * FPS) }));
  }
  throw new Error(`phrase "${phrase}" #${nth} not in words.json`);
};
/** frame where a phrase starts / ends */
export const at = (phrase: string, nth = 0) => say(phrase, nth)[0].f;
export const end = (phrase: string, nth = 0) => { const s = say(phrase, nth); return s[s.length - 1].e; };

/* ---------- ground: gradient + window light + plant shadow (+ gobo flowers, grid, barcode) ---------- */
const Plant: React.FC<{ color: string }> = ({ color }) => (
  <svg viewBox="0 0 1080 700" style={{ position: 'absolute', left: 0, bottom: 0, width: '100%', opacity: 0.05, filter: 'blur(9px)' }}>
    {[[120, 700, -38], [230, 700, -18], [330, 700, 8], [560, 700, -30], [690, 700, 14], [820, 700, 34], [930, 700, 52]].map(([x, y, r], i) => (
      <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
        <path d="M0 0 C -40 -160 -20 -330 10 -470 C 40 -330 50 -160 0 0 Z" fill={color} />
        {[...Array(7)].map((_, j) => <path key={j} d={`M2 ${-60 - j * 55} q ${j % 2 ? 90 : -90} -40 ${j % 2 ? 150 : -150} -10`} stroke={color} strokeWidth={22} fill="none" strokeLinecap="round" />)}
      </g>
    ))}
  </svg>
);
const Window: React.FC<{ f: number }> = ({ f }) => {
  const x = Math.sin(f / 70) * 22, y = Math.cos(f / 90) * 12;
  return (
    <AbsoluteFill style={{ transform: `translate(${x}px,${y}px)`, filter: 'blur(34px)', opacity: 0.4 }}>
      {[[0.06, 0.1], [0.53, 0.1], [0.06, 0.33], [0.53, 0.33]].map(([l, t], i) => (
        <div key={i} style={{ position: 'absolute', left: `${l * 100}%`, top: `${t * 100}%`, width: '41%', height: '21%', background: 'rgba(255,255,255,.75)', borderRadius: 6 }} />
      ))}
    </AbsoluteFill>
  );
};
/** black flower gobo shadow (the DWbR / DRhM / DbYV corner petals); slow spin */
export const Flower: React.FC<{ x: number; y: number; size: number; spin?: number; color?: string; blur?: number }> = ({ x, y, size, spin = 0.25, color = '#000', blur = 2 }) => {
  const f = useCurrentFrame();
  return (
    <svg viewBox="-100 -100 200 200" style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, transform: `rotate(${f * spin}deg)`, filter: `blur(${blur}px)` }}>
      {[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cx={0} cy={-52} rx={26} ry={52} fill={color} transform={`rotate(${r})`} />)}
    </svg>
  );
};
export const Grid: React.FC<{ color?: string; step?: number; style?: React.CSSProperties }> = ({ color = 'rgba(0,0,0,.13)', step = 46, style }) => (
  <AbsoluteFill style={{ backgroundImage: `linear-gradient(${color} 1px, transparent 1px), linear-gradient(90deg, ${color} 1px, transparent 1px)`, backgroundSize: `${step}px ${step}px`,
    WebkitMaskImage: 'radial-gradient(ellipse 60% 45% at 50% 50%, #000 30%, transparent 75%)', ...style }} />
);
/** deterministic barcode (decor in DRhM / DXtv) */
export const Barcode: React.FC<{ x: number; y: number; w?: number; h?: number; color?: string }> = ({ x, y, w = 150, h = 56, color = '#111' }) => {
  const bars = [...Array(34)].map((_, i) => 1 + ((i * 7 + 3) % 5 === 0 ? 3 : (i * 13) % 3));
  const tot = bars.reduce((a, b) => a + b * 2, 0);
  let cx = 0;
  return (
    <svg viewBox={`0 0 ${tot} 40`} preserveAspectRatio="none" style={{ position: 'absolute', left: x, top: y, width: w, height: h }}>
      {bars.map((b, i) => { const r = <rect key={i} x={cx} y={0} width={b} height={40} fill={color} />; cx += b * 2; return r; })}
    </svg>
  );
};
export const Ground: React.FC<{ look: Look; children?: React.ReactNode }> = ({ look, children }) => {
  const f = useCurrentFrame();
  const bg = look.dark
    ? `radial-gradient(ellipse 85% 60% at 50% 45%, ${look.bg2} 0%, ${look.bg} 70%)`
    : `radial-gradient(ellipse 62% 50% at 50% 36%, ${look.bg2} 0%, ${look.bg2} 18%, ${look.bg} 100%)`;
  return (
    <AbsoluteFill style={{ background: bg, overflow: 'hidden' }}>
      {look.light && <Window f={f} />}
      {look.plant && <Plant color={look.ink} />}
      {children}
    </AbsoluteFill>
  );
};

/* ---------- shot: a group that whips in from one side and out the other (the reels' only "camera") ---------- */
export type Dir = 'u' | 'd' | 'l' | 'r' | 'ul' | 'ur' | 'dl' | 'dr' | 'none';
const V: Record<Dir, [number, number]> = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0], ul: [-0.75, -0.8], ur: [0.75, -0.8], dl: [-0.75, 0.8], dr: [0.75, 0.8], none: [0, 0] };
/** enter: where it comes FROM; exit: where it goes TO. CALM (owner 2026-12-11: "reference is calm, you never notice the
 *  next scene arriving"): a card drifts only `dist` of the frame (0.28) while it fades + blurs, so cards dissolve into
 *  each other instead of flying across the screen. Enter 30 f softLand + 20 f fade in; exit 18 f gentleIn + fade out.
 *  Overlap shots ~10 f (next.from = this.to - 10) and start a shot ~8 f BEFORE its phrase (the picture leads the voice).
 *  push: the whole shot slowly scales up over its life (the reels never hold still). Dir 'none' = no move and no fade. */
export const Shot: React.FC<{ from: number; to: number; enter?: Dir; exit?: Dir; inF?: number; outF?: number; push?: number; dist?: number; children: React.ReactNode }> = ({ from, to, enter = 'dr', exit = 'ul', inF = 36, outF = 12, push = 0.08, dist = 0.08, children }) => {
  const f = useCurrentFrame();
  const { width: Wd, height: H } = useVideoConfig();
  if (f < from || f > to) return null;
  // the outgoing card only drifts a little (6 %) while it fades under the incoming card: felt, not seen
  const pos = (t: number) => {
    const a = 1 - ramp(t, from, inF, M.softLand), b = ramp(t, to - 16, 16, M.softInOut);
    const [ex, ey] = V[enter], [xx, xy] = V[exit];
    return [(ex * a * dist + xx * b * 0.06) * Wd, (ey * a * dist + xy * b * 0.06) * H];
  };
  const [x, y] = pos(f), [x0, y0] = pos(f - 1);
  const fin = enter === 'none' ? 1 : ramp(f, from, 18, M.softInOut), fout = exit === 'none' ? 1 : 1 - ramp(f, to - outF, outF, M.softInOut);
  const op = Math.min(fin, fout), soft = (1 - fin) * 8; // blur only on the arriving card
  const bx = Math.min(30, Math.abs(x - x0) * 0.45 + soft), by = Math.min(30, Math.abs(y - y0) * 0.45 + soft);
  const id = `mb${from}`;
  return (
    <AbsoluteFill style={{ opacity: op, transform: `translate(${x}px,${y}px) scale(${1 + push * ((f - from) / Math.max(1, to - from))})`, filter: bx + by > 0.6 ? `url(#${id})` : undefined }}>
      <svg width={0} height={0} style={{ position: 'absolute' }}><filter id={id} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={`${bx.toFixed(1)} ${by.toFixed(1)}`} /></filter></svg>
      {children}
    </AbsoluteFill>
  );
};

/* ---------- type ---------- */
/** small setup words, revealed word by word ON the voice: blur 8→0, y +10→0, opacity in 7 f */
export const Line: React.FC<{ w: W[]; look: Look; y: number; size?: number; x?: number; align?: 'center' | 'left'; color?: string; font?: string; italic?: boolean; weight?: number; stroke?: number }> = ({ w, look, y, size = 64, x, align = 'center', color, font, italic, weight = 400, stroke = 1.2 }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: 'absolute', top: y, left: x ?? 0, right: x === undefined ? 0 : undefined, textAlign: align, fontFamily: font ?? look.fSetup, fontSize: size, color: color ?? look.ink,
      fontStyle: italic ? 'italic' : undefined, fontWeight: weight, lineHeight: 1.1, whiteSpace: 'nowrap', WebkitTextStroke: `${stroke}px ${color ?? look.ink}` }}>
      {w.map((x2, i) => {
        const t = ramp(f, x2.f - 4, 7, M.softInOut); // words land ~4 f before they are spoken (reference)
        return <span key={i} style={{ display: 'inline-block', marginRight: i < w.length - 1 ? '0.26em' : 0, opacity: t, filter: t < 0.99 ? `blur(${((1 - t) * 8).toFixed(1)}px)` : undefined, transform: `translateY(${(1 - t) * 10}px)` }}>{x2.text}</span>;
      })}
    </div>
  );
};
/** the big key word: blur 14→0 + scale 1.18→1 + tracking .14→.02em over 10 f (measured 0.67-0.83 s) */
export const Key: React.FC<{ text: string; at: number; look: Look; y: number; size?: number; x?: number; align?: 'center' | 'left'; color?: string; font?: string; italic?: boolean; weight?: number; dur?: number; tracking?: number; upper?: boolean }> = ({ text, at: a, look, y, size = 150, x, align = 'center', color, font, italic, weight = 400, dur = 13, tracking = 0.02, upper }) => {
  const f = useCurrentFrame();
  const t = ramp(f, a, dur, M.softLand), o = ramp(f, a, dur * 0.8, M.softInOut);
  return (
    <div style={{ position: 'absolute', top: y, left: x ?? 0, right: x === undefined ? 0 : undefined, textAlign: align, fontFamily: font ?? look.fKey, fontSize: size, color: color ?? look.key,
      fontStyle: italic ? 'italic' : undefined, fontWeight: weight, lineHeight: 1, whiteSpace: 'nowrap', textTransform: (upper ?? look.upper) ? 'uppercase' : undefined,
      letterSpacing: `${mix(0.14, tracking, t)}em`, opacity: o, filter: t < 0.99 ? `blur(${((1 - t) * 14).toFixed(1)}px)` : undefined,
      transform: `scale(${mix(1.18, 1, t)})`, transformOrigin: align === 'left' ? 'left center' : 'center', textShadow: look.keyShadow }}>{text}</div>
  );
};

/* ---------- cut-outs (PNG with alpha): pop, tint, sticker outline, halftone ---------- */
export type CutProps = { src: string; at: number; x: number; y: number; w: number; look?: Look; pop?: 'pop' | 'fade' | 'none'; tint?: boolean | string;
  sticker?: boolean; halftone?: boolean; shadow?: boolean; rot?: number; float?: number; flip?: boolean; tintAmt?: number; spin?: number; idle?: number; popF?: number; from?: [number, number]; s0?: number; style?: React.CSSProperties };
/** x,y = centre in px. pop: scale .7→1 + blur 12→0, 16 f with a long tail (measured 0.0-0.6 s decay). float: idle bob px. */
export const Cut: React.FC<CutProps> = ({ src, at: a, x, y, w, look, pop = 'pop', tint, sticker, halftone, shadow = true, rot = 0, float = 6, flip, tintAmt = 0.7, spin = 0, idle = 1, popF = 30, from, s0 = 0.7, style }) => {
  const f = useCurrentFrame();
  const t = pop === 'none' ? 1 : ramp(f, a, popF, pop === 'pop' ? M.softLand : M.softInOut), o = pop === 'none' ? 1 : ramp(f, a, 8, M.softInOut);
  const n = Math.max(0, f - a); // slow arrival (popF), then the hero never rests: sway, drift, breathe, slow push
  const s = (pop === 'pop' ? mix(s0, 1, t) : 1) * (1 + idle * (0.025 * Math.sin(n / 78) + n * 0.0003)), bob = Math.sin((f - a) / 34) * float;
  const sway = idle * 2.4 * Math.sin(n / 52), dx = idle * 9 * Math.sin(n / 64);
  const url = staticFile(src), col = typeof tint === 'string' ? tint : look?.tint;
  const outline = sticker ? 'drop-shadow(5px 0 0 #fff) drop-shadow(-5px 0 0 #fff) drop-shadow(0 5px 0 #fff) drop-shadow(0 -5px 0 #fff) ' : '';
  const filt = `${outline}${shadow ? 'drop-shadow(0 22px 26px rgba(40,20,10,.35)) ' : ''}${t < 0.99 ? `blur(${((1 - t) * 12).toFixed(1)}px)` : ''}`;
  const mask = { WebkitMaskImage: `url(${url})`, WebkitMaskSize: '100% 100%', maskImage: `url(${url})`, maskSize: '100% 100%' } as React.CSSProperties;
  return (
    <div style={{ position: 'absolute', left: x - w / 2, top: y, width: w, transform: `translateY(-50%) translate(${dx + (from ? (1 - t) * from[0] : 0)}px, ${bob + (from ? (1 - t) * from[1] : 0)}px) rotate(${rot + sway + (f - a) * spin + (1 - t) * -18}deg) scale(${s}) ${flip ? 'scaleX(-1)' : ''}`, opacity: o, filter: filt || undefined, ...style }}>
      <div style={{ position: 'relative', filter: halftone ? 'grayscale(1) contrast(1.3) brightness(1.05)' : undefined }}>
        <Img src={url} style={{
          width: '100%',
          display: 'block',
          translate: "6px 6px"
        }} />
        {tint && col && <div style={{ position: 'absolute', inset: 0, background: col, mixBlendMode: 'color', opacity: tintAmt, ...mask }} />}
        {halftone && <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(circle, rgba(0,0,0,.8) 1.6px, transparent 2.3px)', backgroundSize: '7px 7px', mixBlendMode: 'multiply', ...mask }} />}
      </div>
    </div>
  );
};
/** the coloured disc behind a hero (bevelled, as in the reference): scales in with snapSettle in 11 f */
export const Disc: React.FC<{ at: number; x: number; y: number; d: number; color: string; dur?: number }> = ({ at: a, x, y, d, color, dur = 16 }) => {
  const f = useCurrentFrame();
  const t = ramp(f, a, dur, M.snapSettle);
  return <div style={{ position: 'absolute', left: x - d / 2, top: y - d / 2, width: d, height: d, borderRadius: '50%', background: color, transform: `scale(${t})`,
    boxShadow: 'inset 0 -14px 26px rgba(90,30,0,.16), inset 0 10px 16px rgba(255,255,255,.4), 0 26px 50px rgba(80,35,10,.22)' }} />;
};

/* ---------- graphic devices ---------- */
/** editing-timeline bricks: rows of rounded bars + a playhead. Enters tilted (rotate -14°, skewY 8°) and flattens in 16 f.
 *  head = [frame, 0..1 x][] keys for the playhead. */
export const Tracks: React.FC<{ at: number; x: number; y: number; w: number; rows: number[][]; colors: string[]; head?: [number, number][]; rowH?: number; gap?: number }> = ({ at: a, x, y, w, rows, colors, head = [], rowH = 58, gap = 18 }) => {
  const f = useCurrentFrame();
  const t = ramp(f, a, 16, M.softLand);
  let c = 0;
  let hx = -1;
  if (head.length) {
    let i = 0;
    while (i < head.length - 2 && f >= head[i + 1][0]) i++;
    const [f0, v0] = head[i], [f1, v1] = head[Math.min(i + 1, head.length - 1)];
    hx = mix(v0, v1, ramp(f, f0, Math.max(1, f1 - f0), M.softInOut));
  }
  const H = rows.length * (rowH + gap) - gap;
  return (
    <div style={{ position: 'absolute', left: x - w / 2, top: y - H / 2, width: w, height: H, opacity: ramp(f, a, 6, M.softInOut), transform: `rotate(${mix(-14, 0, t)}deg) skewY(${mix(8, 0, t)}deg) scale(${mix(1.08, 1, t)})` }}>
      {rows.map((r, i) => {
        const sum = r.reduce((p, q) => p + q, 0);
        let left = 0;
        return r.map((seg, j) => {
          const ww = (seg / sum) * (w - gap * (r.length - 1));
          const el = <div key={`${i}-${j}`} style={{ position: 'absolute', top: i * (rowH + gap), left: left + Math.sin((f - a) / 26 + i * 2.1) * 18, width: ww, height: rowH, borderRadius: 14, background: colors[c++ % colors.length], boxShadow: '0 8px 14px rgba(80,30,10,.22), inset 0 2px 0 rgba(255,255,255,.18)' }} />;
          left += ww + gap;
          return el;
        });
      })}
      {hx >= 0 && <div style={{ position: 'absolute', left: hx * w, top: -40, width: 4, height: H + 80, background: '#111', transform: 'translateX(-2px)' }}>
        <div style={{ position: 'absolute', top: -2, left: -14, width: 0, height: 0, borderLeft: '16px solid transparent', borderRight: '16px solid transparent', borderTop: '26px solid #111' }} /></div>}
    </div>
  );
};
/** one huge thin arc (circle centre off-frame) with icon chips riding along it; chips pop in at their frame and travel. */
export const Arc: React.FC<{ at: number; cx: number; cy: number; r: number; items: { at: number; label: string; icon: React.ReactNode }[]; look: Look; speed?: number; a0?: number }> = ({ at: a, cx, cy, r, items, look, speed = 0.55, a0 = 150 }) => {
  const f = useCurrentFrame();
  const draw = ramp(f, a, 20, M.softInOut);
  return (
    <AbsoluteFill>
      <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={look.ink} strokeWidth={3} strokeDasharray={2 * Math.PI * r} strokeDashoffset={(1 - draw) * 2 * Math.PI * r} transform={`rotate(-200 ${cx} ${cy})`} />
      </svg>
      {items.map((it, i) => {
        const t = ramp(f, it.at, 10, M.snapSettle), ang = ((a0 + (f - it.at) * speed) * Math.PI) / 180;
        const px = cx + Math.cos(ang) * r, py = cy - Math.sin(ang) * r;
        return (
          <div key={i} style={{ position: 'absolute', left: px, top: py, transform: `translate(-50%,-50%) scale(${t})`, opacity: t }}>
            <div style={{ width: 112, height: 112, borderRadius: '50%', background: look.accent, border: '6px solid #fff', boxShadow: '0 10px 18px rgba(60,20,0,.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>{it.icon}</div>
            <div style={{ position: 'absolute', left: 132, top: 26, fontFamily: POP, fontWeight: 600, fontSize: 46, color: look.ink, whiteSpace: 'nowrap', opacity: ramp(f, it.at + 4, 8, M.softInOut) }}>{it.label}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
/** circle stroke that draws itself (from 12 o'clock), as around "To turn ordinary moments into MEMORABLE"; dash = dashed orbit */
export const Ring: React.FC<{ at: number; x: number; y: number; r: number; color: string; width?: number; dur?: number; dash?: boolean; spin?: number }> = ({ at: a, x, y, r, color, width = 5, dur = 24, dash, spin = 0 }) => {
  const f = useCurrentFrame();
  const t = ramp(f, a, dur, M.softInOut), C = 2 * Math.PI * r;
  return (
    <svg style={{ position: 'absolute', left: x - r - width, top: y - r - width, width: 2 * (r + width), height: 2 * (r + width), overflow: 'visible', transform: `rotate(${-90 + (f - a) * spin}deg)` }}>
      <circle cx={r + width} cy={r + width} r={r} fill="none" stroke={color} strokeWidth={width} strokeDasharray={dash ? '10 12' : `${C}`} strokeDashoffset={dash ? 0 : (1 - t) * C} opacity={dash ? t : 1} strokeLinecap="round" />
    </svg>
  );
};
/** neon glow word for dark looks ("Convert?", "Content", "EDITORS"): flickers on for 12 f */
export const Glow: React.FC<{ text: string; at: number; y: number; size: number; color: string; font?: string }> = ({ text, at: a, y, size, color, font = POP }) => {
  const f = useCurrentFrame();
  const t = ramp(f, a, 10, M.softLand), fl = f - a < 12 ? 0.75 + 0.25 * Math.abs(Math.sin((f - a) * 1.7)) : 1;
  return <div style={{ position: 'absolute', top: y, left: 0, right: 0, textAlign: 'center', fontFamily: font, fontWeight: 800, fontSize: size, color, opacity: t * fl,
    filter: t < 0.99 ? `blur(${((1 - t) * 10).toFixed(1)}px)` : undefined, textShadow: `0 0 14px ${color}, 0 0 40px ${color}99`, transform: `scale(${mix(1.12, 1, t)})` }}>{text}</div>;
};
/** yellow caution tape band (DbYV "NEW POST") that slides in and keeps crawling */
export const Tape: React.FC<{ at: number; y: number; rot?: number; text?: string; dir?: 1 | -1 }> = ({ at: a, y, rot = -6, text = 'NEW POST', dir = 1 }) => {
  const f = useCurrentFrame();
  const t = ramp(f, a, 12, M.softLand), slide = (f - a) * 2.2 * dir;
  return (
    <div style={{ position: 'absolute', left: -200, right: -200, top: y, height: 62, background: '#f5d21c', transform: `rotate(${rot}deg) translateX(${(1 - t) * -1400 * dir}px)`, overflow: 'hidden', boxShadow: '0 8px 18px rgba(0,0,0,.4)' }}>
      <div style={{ whiteSpace: 'nowrap', fontFamily: POP, fontWeight: 800, fontSize: 40, lineHeight: '62px', color: '#111', transform: `translateX(${(slide % 400) - 400}px)` }}>{Array(14).fill(text).join('   ')}</div>
    </div>
  );
};
/** red stage light cone from the top (DRhM / DbYV endings) */
export const Spot: React.FC<{ at: number; color?: string }> = ({ at: a, color = '#ff2a3d' }) => {
  const f = useCurrentFrame();
  const t = ramp(f, a, 18, M.softInOut);
  return <AbsoluteFill style={{ opacity: t, background: `linear-gradient(180deg, ${color} 0%, ${color}cc 40%, ${color}00 62%)`, clipPath: 'polygon(36% 0, 64% 0, 92% 62%, 8% 62%)', filter: 'blur(8px)' }} />;
};
