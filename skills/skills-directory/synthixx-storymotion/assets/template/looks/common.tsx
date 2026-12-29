// Shared parts for the 3 style tests. Rules from D:\VideoArchive\refs\storymotion\DNA.md (owner's 10 points):
// smooth entries that flow into a drift that never stops, soft contact shadows, entry SFX only (none on exits,
// no whoosh), slow ornaments, quiet music bed, small type + one accent word (no giant bold).
import React from 'react';
import { AbsoluteFill, Audio, Easing, Img, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion';
import puck from './puck.json';
import fenrir from './fenrir.json';
import liam from './liam.json';

export const FPS = 30;
export type Voice = 'am_liam' | 'am_puck' | 'am_fenrir';
type Raw = { words: { text: string; start: number; end: number }[] };
const WORDS: Record<Voice, Raw> = { am_liam: liam as Raw, am_puck: puck as Raw, am_fenrir: fenrir as Raw };
const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** frame where a spoken word starts (nth occurrence), for the chosen voice */
export const timing = (voice: Voice) => {
  const W = WORDS[voice].words.filter((w) => clean(w.text));
  const at = (word: string, nth = 0) => {
    const hits = W.filter((w) => clean(w.text) === clean(word));
    if (!hits[nth]) throw new Error(`word "${word}" #${nth} not in ${voice}`);
    return Math.round(hits[nth].start * FPS);
  };
  const end = Math.round(W[W.length - 1].end * FPS);
  return { at, end };
};
export const totalFrames = (voice: Voice) => timing(voice).end + 30;

export const ease = Easing.bezier(0.16, 1, 0.3, 1); // long soft ease-out, no overshoot (entries)
export const glide = Easing.bezier(0.45, 0, 0.2, 1); // camera / page moves: soft start AND soft stop (no 1-frame jump)
export const k = (f: number, a: number, d: number) => interpolate(f, [a, a + d], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
export const lin = (f: number, a: number, d: number) => interpolate(f, [a, a + d], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

/** life = entry (soft, 22 f) → endless drift (scale grows ~2.5 %/s, slow sway) → exit (fade 12 f, silent) */
export const life = (f: number, a: number, out = 1e9, inF = 22) => {
  const i = k(f, a, inF), o = lin(f, out, 12);
  const s = Math.max(0, f - a) / FPS;
  return { i, o, op: i * (1 - o), grow: 1 + 0.025 * s, sway: Math.sin((f - a) / 38) };
};

/** grid materialise: cells appear in a hashed order over dur frames (DcL6-style pixel reveal, softened) */
export const gridMask = (p: number, n = 10) => {
  if (p >= 1) return undefined;
  let rects = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const h = ((x * 73 + y * 151) % 97) / 97;
    if (h < p * 1.15 - 0.1) rects += `<rect x='${x}' y='${y}' width='1.04' height='1.04'/>`;
  }
  return `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${n} ${n}' preserveAspectRatio='none'><g fill='black'>${rects}</g></svg>")`;
};

/** cut-out with a soft contact shadow; never stops moving after it lands */
export const Obj: React.FC<{
  src: string; a: number; out?: number; x: number; y: number; w: number; from?: [number, number];
  reveal?: 'grid' | 'blur'; filter?: string; shadow?: string; rot?: number; spin?: number; flip?: boolean; driftX?: number; style?: React.CSSProperties;
}> = ({ src, a, out, x, y, w, from = [0, 40], reveal = 'blur', filter = '', shadow = 'rgba(20,24,60,.28)', rot = 0, spin = 0, flip, driftX = 0, style }) => {
  const f = useCurrentFrame();
  if (f < a - 1 || (out !== undefined && f > out + 14)) return null;
  const L = life(f, a, out);
  const t = Math.max(0, f - a) / FPS;
  const dx = from[0] * (1 - L.i) + driftX * t, dy = from[1] * (1 - L.i) + L.sway * 6;
  const sc = (0.92 + 0.08 * L.i) * L.grow;
  const mask = reveal === 'grid' ? gridMask(lin(f, a, 14)) : undefined;
  const blur = reveal === 'blur' ? (1 - L.i) * 14 : (1 - lin(f, a, 10)) * 4;
  return (
    <div style={{ position: 'absolute', left: x - w / 2, top: y, width: w, opacity: L.op, transform: `translate(${dx}px,${dy}px) scale(${sc}) rotate(${rot + spin * (f - a) + L.sway * 0.6}deg)`, transformOrigin: '50% 100%', ...style }}>
      {/* contact shadow: soft ellipse on the floor + a light drop shadow */}
      <div style={{ position: 'absolute', left: '8%', right: '8%', bottom: -18, height: 46, borderRadius: '50%', background: `radial-gradient(closest-side, ${shadow}, transparent)`, filter: 'blur(10px)' }} />
      <Img src={staticFile(src)} style={{ width: '100%', display: 'block', transform: flip ? 'scaleX(-1)' : undefined, filter: `${filter} drop-shadow(0 18px 22px ${shadow}) blur(${blur}px)`, WebkitMaskImage: mask, maskImage: mask, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' }} />
    </div>
  );
};

/** letters type in on the voice, each with a short blur tail */
export const Typed: React.FC<{ text: string; a: number; per?: number; style: React.CSSProperties; out?: number }> = ({ text, a, per = 1.6, style, out }) => {
  const f = useCurrentFrame();
  const o = out === undefined ? 0 : lin(f, out, 10);
  return (
    <div style={{ position: 'absolute', whiteSpace: 'pre', opacity: 1 - o, ...style }}>
      {[...text].map((c, i) => {
        const p = lin(f, a + i * per, 5);
        return <span key={i} style={{ opacity: p, filter: `blur(${(1 - p) * 6}px)`, display: 'inline-block', transform: `translateY(${(1 - p) * 10}px)` }}>{c === ' ' ? '\u00a0' : c}</span>;
      })}
    </div>
  );
};

/** words turn from faint to full as they are spoken */
export const Spoken: React.FC<{ words: [string, number][]; style: React.CSSProperties; out?: number; dim?: number }> = ({ words, style, out, dim = 0 }) => {
  const f = useCurrentFrame();
  const o = out === undefined ? 0 : lin(f, out, 10);
  return (
    <div style={{ position: 'absolute', whiteSpace: 'pre', opacity: 1 - o, ...style }}>
      {words.map(([w, a], i) => {
        const p = k(f, a - 2, 8);
        return <span key={i} style={{ opacity: dim + (1 - dim) * p, filter: `blur(${(1 - p) * 4}px)` }}>{w}{i < words.length - 1 ? ' ' : ''}</span>;
      })}
    </div>
  );
};

export const Sfx: React.FC<{ f: number; file: string; v?: number }> = ({ f, file, v = 0.5 }) => (
  <Sequence from={Math.max(0, f)} durationInFrames={60} layout="none"><Audio src={staticFile(`sfx/${file}`)} volume={v} /></Sequence>
);

/** voice first (shared audio tags), then a music bed (references sit ~10-15 dB under the voice in the gaps) */
export const Sound: React.FC<{ voice: Voice; bed: string; total: number }> = ({ voice, bed, total }) => (
  <>
    <Audio src={staticFile(`audio/${voice}.wav`)} />
    <Audio src={staticFile(`music/${bed}`)} volume={(f) => 0.16 * interpolate(f, [0, 15, total - 30, total], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })} />
  </>
);

export const Frame: React.FC<{ children: React.ReactNode; bg: string }> = ({ children, bg }) => (
  <AbsoluteFill style={{ background: bg, overflow: 'hidden' }}>{children}</AbsoluteFill>
);
