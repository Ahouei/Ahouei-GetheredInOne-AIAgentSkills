// sm2.tsx: storymotion kit v3 additions measured from DXtv / DRhM / DWbR (templates T2-T4).
// Typed keys with tick sounds, selection handles, drawn ribbon, highlight bars, corner gobo, hit sound.
import React from 'react';
import { Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { M, mix, ramp } from './mg';
import { FPS } from './timeline';
import { Look, POP } from './sm';

/** one soft sound at frame f (file in public/sfx). */
export const Hit: React.FC<{ f: number; file: string; v?: number; len?: number }> = ({ f, file, v = 0.12, len = 45 }) => (
  <Sequence from={Math.max(0, Math.round(f))} durationInFrames={len}><Audio src={staticFile(`sfx/${file}`)} volume={v} /></Sequence>
);

/** KEY typed letter by letter (DXtv: ~30 letters/s hype; calm reels 12-16/s). One soft tick per letter, a lower "land" tick on the last.
 *  All letters are laid out from frame 0 (opacity 0) so centred text never shifts while typing. */
export const TypedKey: React.FC<{ text: string; at: number; look: Look; y: number; size?: number; x?: number; align?: 'center' | 'left'; color?: string; font?: string;
  weight?: number; cps?: number; sound?: boolean; vol?: number; cursor?: boolean; upper?: boolean; tracking?: number }> =
  ({ text, at: a, look, y, size = 150, x, align = 'center', color, font, weight = 800, cps = 14, sound = true, vol = 0.1, cursor = true, upper, tracking = 0.02 }) => {
  const f = useCurrentFrame();
  const step = FPS / cps, chars = Array.from(text), n = chars.length;
  const shown = f < a ? 0 : Math.min(n, Math.floor((f - a) / step) + 1);
  const lastF = a + (n - 1) * step;
  const settle = ramp(f, lastF, 8, M.softLand);
  const typing = f >= a && f < lastF + 6;
  const col = color ?? look.key;
  return (
    <>
      <div style={{ position: 'absolute', top: y, left: x ?? 0, right: x === undefined ? 0 : undefined, textAlign: align, fontFamily: font ?? look.fKey, fontSize: size, fontWeight: weight,
        color: col, lineHeight: 1, whiteSpace: 'pre', textTransform: (upper ?? look.upper) ? 'uppercase' : undefined, letterSpacing: `${tracking}em`, textShadow: look.keyShadow,
        transform: `scale(${f > lastF ? mix(1.02, 1, settle) : 1})`, transformOrigin: align === 'left' ? 'left center' : 'center' }}>
        {chars.map((c, i) => {
          const o = Math.min(1, Math.max(0, (f - (a + i * step)) / 3));
          return <span key={i} style={{ opacity: o, display: 'inline-block', transform: `translateY(${(1 - o) * 5}px)` }}>{c === ' ' ? ' ' : c}</span>;
        })}
        {cursor && typing && shown > 0 && Math.floor(f / 2) % 2 === 0 && <span style={{ display: 'inline-block', width: size * 0.05, height: size * 0.8, background: col, marginLeft: size * 0.04, verticalAlign: 'middle' }} />}
      </div>
      {sound && chars.map((c, i) => c === ' ' ? null : (
        <Sequence key={i} from={Math.max(0, Math.round(a + i * step))} durationInFrames={8}>
          <Audio src={staticFile(`sfx/${i === n - 1 ? 'type-land.wav' : `type-tick-${(i % 3) + 1}.wav`}`)} volume={i === n - 1 ? vol * 1.4 : vol} />
        </Sequence>
      ))}
    </>
  );
};

/** Alight-style selection box: dashed rectangle + 8 handles around a hero, visible `dur` frames, then fades. */
export const Handles: React.FC<{ at: number; x: number; y: number; w: number; h: number; color?: string; dur?: number }> = ({ at: a, x, y, w, h, color = '#8a8a8a', dur = 15 }) => {
  const f = useCurrentFrame(), o = Math.min(ramp(f, a, 5, M.softInOut), 1 - ramp(f, a + dur, 8, M.softInOut));
  if (o <= 0.01) return null;
  const sq = (px: number, py: number, k: string) => <div key={k} style={{ position: 'absolute', left: px - 7, top: py - 7, width: 14, height: 14, background: color, borderRadius: 2 }} />;
  return (
    <div style={{ position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h, opacity: o, border: `2px dashed ${color}`, boxSizing: 'border-box' }}>
      {[[0, 0], [w, 0], [0, h], [w, h], [w / 2, 0], [w / 2, h], [0, h / 2], [w, h / 2]].map(([px, py], i) => sq(px, py, `${i}`))}
    </div>
  );
};

/** brand-colour ribbon drawn across the frame (DWbR): a wave of thickness `t`, drawn in `dur` f with a slight overshoot, optional tail fade. */
export const Ribbon: React.FC<{ at: number; y: number; amp?: number; t?: number; color?: string; dur?: number; fadeAt?: number; fromRight?: boolean }> = ({ at: a, y, amp = 150, t = 40, color = '#2a2bd9', dur = 20, fadeAt, fromRight }) => {
  const f = useCurrentFrame(), p = ramp(f, a, dur, M.softLand), o = fadeAt === undefined ? 1 : 1 - ramp(f, fadeAt, 10, M.softInOut);
  const len = 1500, path = `M -20 ${y - amp} C 240 ${y - amp - 40}, 380 ${y + amp}, 640 ${y + amp * 0.6} S 980 ${y - amp * 0.2}, 1100 ${y + amp * 0.5}`;
  return (
    <svg viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: o, transform: fromRight ? 'scaleX(-1)' : undefined }}>
      <path d={path} fill="none" stroke={color} strokeWidth={t} strokeLinecap="butt" strokeDasharray={len * 1.2} strokeDashoffset={len * 1.2 * (1 - p)} />
    </svg>
  );
};

/** words on a coloured bar that wipes in (DRhM "Discipline / Motivation"). */
export const Hi: React.FC<{ text: string; at: number; x?: number; y: number; size?: number; bar?: string; color?: string; font?: string; wipe?: number; align?: 'center' | 'left'; full?: boolean }> = ({ text, at: a, x, y, size = 70, bar = '#7a0f1c', color = '#fff', font = POP, wipe = 8, align = 'center', full }) => {
  const f = useCurrentFrame(), p = ramp(f, a, wipe, M.softInOut), tx = ramp(f, a + 2, 8, M.softInOut);
  return (
    <div style={{ position: 'absolute', top: y, left: x ?? 0, right: x === undefined ? 0 : undefined, display: 'flex', justifyContent: align === 'center' ? 'center' : 'flex-start' }}>
      <div style={{ position: 'relative', padding: `${size * 0.1}px ${size * 0.35}px`, overflow: 'hidden', width: full ? '100%' : undefined, boxSizing: 'border-box', textAlign: align }}>
        <div style={{ position: 'absolute', inset: 0, background: bar, transform: `scaleX(${p})`, transformOrigin: 'left center' }} />
        <span style={{ position: 'relative', fontFamily: font, fontWeight: 700, fontSize: size, color, opacity: tx, filter: tx < 0.99 ? `blur(${(1 - tx) * 8}px)` : undefined, whiteSpace: 'nowrap' }}>{text}</span>
      </div>
    </div>
  );
};

/** Hero with the MEASURED hard-cut motion of DXtv (ref bbox traces, matched within 5 px of 640): near-instant arrival (first 4 f),
 *  exponential settle tau ~7.5-8 f from `from` (canvas px), optional scale-in `s0`, slow `drift` px/f + `push` scale/f while held,
 *  then a fast ease-in slide-out `exit` px over the last `exitF` (7) frames before the hard cut. Anchored bottom-left (left/top = final top-left).
 *  `fade` = bottom mask for heroes that should dissolve into a cloud/ground. */
export const Hero: React.FC<{ src: string; left: number; top: number; w: number; a: number; from: [number, number]; s0?: number; tau?: number;
  drift?: [number, number]; push?: number; exit?: [number, number]; exitAt?: number; exitF?: number; fade?: boolean }> =
  ({ src, left, top, w, a, from, s0 = 1, tau = 8, drift = [0, 0], push = 0, exit = [0, 0], exitAt, exitF = 7, fade }) => {
  const f = useCurrentFrame(), n = Math.max(0, f - a);
  const k = Math.exp(-n / tau) + Math.pow(Math.max(0, 1 - n / 4), 2) * 1.6;
  const e = exitAt === undefined ? 0 : Math.pow(Math.min(1, Math.max(0, (f - exitAt) / exitF)), 2);
  const s = (1 + (s0 - 1) * Math.exp(-n / tau)) * (1 + push * n);
  return (
    <Img src={staticFile(src)} style={{ position: 'absolute', left, top, width: w, transformOrigin: '0% 100%', opacity: f < a ? 0 : 1,
      transform: `translate(${from[0] * k + drift[0] * n + exit[0] * e}px, ${from[1] * k + drift[1] * n + exit[1] * e}px) scale(${s})`,
      WebkitMaskImage: fade ? 'linear-gradient(#000 62%, transparent 92%)' : undefined }} />
  );
};

/** Code-built motion-graphic edit timeline (replaces the AI-painted bars of DXtv card 2): perspective-tilted tracks of rounded clips scrolling
 *  left, purple/pink audio markers rising from the top track, soft depth blur; slides in with the hero. x,y = left/top of the block (canvas px). */
export const TimelineBars: React.FC<{ a: number; x: number; y: number; w?: number; speed?: number; from?: number; tilt?: number }> = ({ a, x, y, w = 620, speed = 1.3, from = -420, tilt = -3 }) => {
  const f = useCurrentFrame(), n = Math.max(0, f - a);
  const k = Math.exp(-n / 8) + Math.pow(Math.max(0, 1 - n / 4), 2);
  const rows: [string, number[]][] = [
    ['#f2b630', [260, 120, 190, 90, 240, 150, 200]], ['#3fb6d3', [150, 220, 110, 260, 130, 210]],
    ['#f2b630', [200, 90, 250, 140, 180, 120, 160]], ['#2f9fb8', [240, 140, 180, 100, 230, 170]], ['#2f7fd6', [130, 260, 150, 200, 120, 240]],
  ];
  const loop = 1200;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: 330, overflow: 'visible', transform: `translateX(${from * k}px) perspective(900px) rotateY(8deg) rotateZ(${tilt}deg)`, transformOrigin: '0% 50%', opacity: f < a ? 0 : 1 }}>
      {Array.from({ length: 14 }, (_, i) => {
        const bx = (i * 47 + 20) % 330, hh = 30 + ((i * 53) % 90), c = i % 3 === 0 ? '#d36bd8' : i % 3 === 1 ? '#b894f0' : '#e48be0';
        return <div key={'m' + i} style={{ position: 'absolute', left: bx, top: 10 - hh * 0.15 - (i % 2) * 8, width: 12, height: hh, borderRadius: 3, background: c, opacity: 0.9, transform: `translateY(${Math.sin((f + i * 7) / 9) * 6}px)` }} />;
      })}
      {rows.map(([col, lens], r) => {
        let acc = 0; const off = (n * speed * (1 + r * 0.12)) % loop;
        return (
          <div key={r} style={{ position: 'absolute', left: 0, top: 80 + r * 62, width: w, height: 48, overflow: 'hidden', filter: `blur(${r % 2 ? 1.2 : 0.4}px)` }}>
            {[...lens, ...lens, ...lens].map((l, i) => { const lx = acc - off; acc += l * 1.5 + 10;
              return <div key={i} style={{ position: 'absolute', left: lx, width: l * 1.5, height: 46, borderRadius: 8, background: `linear-gradient(${col}, ${col}cc)`, boxShadow: '0 4px 8px rgba(0,0,0,.18)' }} />; })}
          </div>
        );
      })}
    </div>
  );
};

/** Soft drifting mist/smoke band: hides the flat bottom of a cut-out (references either crop the hero with the frame edge or fade its base into smoke/cloud).
 *  y/h = band position (canvas px); `color` = r,g,b of the ground so it melts into it. Drifts 0.15 px/f, never still. */
export const Mist: React.FC<{ y?: number; h?: number; color?: string }> = ({ y = 1500, h = 420, color = '252,244,230' }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: 'absolute', left: 0, top: y, width: 1080, height: h, overflow: 'hidden', pointerEvents: 'none' }}>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} style={{ position: 'absolute', left: i * 210 - 160 + Math.sin(f / 60 + i) * 40 + f * 0.15 * (i % 2 ? 1 : -1), top: h * 0.3 + Math.cos(f / 50 + i) * 18 + (i % 3) * 30,
          width: 520, height: 260, borderRadius: '50%', background: `rgb(${color})`, opacity: 0.6, filter: 'blur(46px)' }} />
      ))}
      <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(rgba(${color},0), rgba(${color},.96) 80%)` }} />
    </div>
  );
};
