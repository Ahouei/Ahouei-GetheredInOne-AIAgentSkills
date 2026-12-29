// Style C "Studio Card" — from Da0D + Dfj (clean white studio, one floating card with a soft shadow that never
// leaves, content scrolls through it, plain sans + green italic-serif accent, faint drifting rings, depth chips).
import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { glide, ease, Frame, k, lin, Obj, Sfx, Sound, Spoken, timing, Voice, totalFrames } from './common';
import { useFonts } from './fonts';

const INK = '#111317', GREEN = '#0E9F6E';
const SANS: React.CSSProperties = { fontFamily: 'Inter, sans-serif', fontWeight: 400, fontSize: 50, color: INK, letterSpacing: -0.5 };
const ACC: React.CSSProperties = { fontFamily: '"Instrument Serif", serif', fontStyle: 'italic', fontSize: 64, color: GREEN };

const Ring: React.FC<{ x: number; y: number; r: number; sp: number }> = ({ x, y, r, sp }) => {
  const f = useCurrentFrame();
  return <div style={{ position: 'absolute', left: x - r + Math.sin(f / 90) * 30 * sp, top: y - r + Math.cos(f / 110) * 24, width: r * 2, height: r * 2, borderRadius: '50%', border: `2px solid ${GREEN}`, opacity: 0.13 }} />;
};
const Chip: React.FC<{ a: number; x: number; y: number; text: string; depth: number; out?: number }> = ({ a, x, y, text, depth, out }) => {
  const f = useCurrentFrame(); const p = k(f, a, 16), o = out ? lin(f, out, 12) : 0;
  return <div style={{ position: 'absolute', left: x, top: y + (1 - p) * 30 - (f - a) * 0.25 * depth, padding: '14px 28px', borderRadius: 999, background: '#fff', boxShadow: '0 12px 30px rgba(0,0,0,.10)', fontFamily: 'Inter', fontSize: 30, color: INK, opacity: p * (1 - o), filter: `blur(${Math.abs(depth - 1) * 3 + (1 - p) * 6}px)`, transform: `scale(${0.8 + 0.2 * depth})` }}><span style={{ color: GREEN }}>●</span> {text}</div>;
};

export const C: React.FC<{ voice: Voice }> = ({ voice }) => {
  useFonts();
  const f = useCurrentFrame();
  const { at } = timing(voice);
  const T = totalFrames(voice);
  const b2 = at('someone'), b3 = at('before'), b4 = at('after');
  // content inside the card scrolls up one "page" per beat (the card itself never leaves)
  const pages = [b2 - 4, b3 - 4, b4 - 4].reduce((s, a) => s + interpolate(f, [a - 10, a + 12], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: glide }), 0);
  const cardIn = k(f, -14, 24); // first frame already shows the card
  const breathe = 1 + 0.01 * (f / 30);
  const tilt = Math.sin(f / 70) * 2.5;
  const PH = 900; // page height inside the card
  return (
    <Frame bg="radial-gradient(ellipse 80% 60% at 50% 40%, #FFFFFF 0%, #F4F6F5 70%, #E9EDEB 100%)">
      <Ring x={120} y={300} r={260} sp={1} />
      <Ring x={980} y={1650} r={340} sp={-1} />
      <Ring x={950} y={420} r={120} sp={0.6} />
      {/* text above the card: plain sans line + green italic accent under it */}
      <Spoken words={[['Five', at('five')], ['thousand', at('thousand')], ['years', at('years')]]} out={b2 - 6} style={{ ...SANS, left: 140, top: 250 }} />
      <Spoken words={[['ago', at('ago')]]} out={b2 - 6} style={{ ...ACC, left: 140, top: 312 }} />
      <Spoken words={[['someone', b2], ['in', at('in')], ['a', at('a')], ['swamp', at('swamp')], ['carved', at('carved')]]} out={b3 - 6} style={{ ...SANS, left: 140, top: 250 }} />
      <Spoken words={[['the', at('the')], ['first', at('first')], ['wheel', at('wheel')]]} out={b3 - 6} style={{ ...ACC, left: 140, top: 312 }} />
      <Spoken words={[['Before', b3], ['it,', at('it')], ['people', at('people')], ['dragged', at('dragged')]]} out={b4 - 6} style={{ ...SANS, left: 140, top: 250 }} />
      <Spoken words={[['heavy', at('heavy')], ['loads', at('loads')], ['on', at('on')], ['sleds', at('sleds')]]} out={b4 - 6} style={{ ...ACC, left: 140, top: 312 }} />
      <Spoken words={[['After', b4], ['it,', at('it', 1)], ['everything', at('everything')], ['started', at('started')]]} style={{ ...SANS, left: 140, top: 250 }} />
      <Spoken words={[['rolling.', at('rolling')]]} style={{ ...ACC, left: 140, top: 312, fontSize: 84 }} />

      {/* the card */}
      <div style={{ position: 'absolute', left: 120, top: 470, width: 840, height: PH, borderRadius: 36, background: 'linear-gradient(160deg, #FBFCFB, #EEF2F0)', boxShadow: '0 40px 80px rgba(20,40,30,.16), 0 6px 18px rgba(20,40,30,.08)', overflow: 'hidden', opacity: cardIn, transform: `perspective(1600px) rotateY(${tilt}deg) translateY(${(1 - cardIn) * 60}px) scale(${breathe})` }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: 840, height: PH * 4, transform: `translateY(${-pages * PH}px)` }}>
          <Obj src="img/wheel.png" a={-6} x={420} y={170} w={520} spin={0.25} shadow="rgba(20,40,30,.22)" />
          <Obj src="img/swamp.png" a={b2 + 2} x={420} y={PH + 380} w={600} shadow="rgba(20,40,30,.22)" />
          <Obj src="img/craftsman.png" a={at('carved')} x={420} y={PH + 140} w={520} shadow="rgba(20,40,30,.22)" />
          <Obj src="img/sled.png" a={b3 + 2} x={430} y={PH * 2 + 230} w={720} driftX={-12} shadow="rgba(20,40,30,.22)" />
          <Obj src="img/oxcart.png" a={b4 + 2} x={420} y={PH * 3 + 250} w={780} driftX={20} shadow="rgba(20,40,30,.22)" />
        </div>
      </div>
      {/* depth chips: near ones sharp, far ones soft */}
      <Chip a={at('years')} x={640} y={1430} text="3150 BC" depth={1} out={b2 - 6} />
      <Chip a={at('swamp')} x={150} y={1440} text="Ljubljana Marshes" depth={1} out={b3 - 6} />
      <Chip a={at('wheel')} x={680} y={1520} text="oak + ash" depth={0.7} out={b3 - 6} />
      <Chip a={at('sleds')} x={600} y={1440} text="drag = friction" depth={1} out={b4 - 6} />
      <Chip a={at('rolling')} x={180} y={1450} text="roll = freedom" depth={1} />
      <Chip a={at('ago')} x={170} y={1530} text="oldest wheel found" depth={0.7} out={b2 - 6} />
      <Chip a={at('people')} x={170} y={1530} text="no wheels yet" depth={0.7} out={b4 - 6} />
      <Chip a={at('everything')} x={620} y={1540} text="oxen + cart" depth={0.7} />
      <Sound voice={voice} bed="first-light-particles.mp3" total={T} />
      <Sfx f={6} file="wyz-pop-medium-in.wav" v={0.35} />
      <Sfx f={at('years')} file="sk-bubble-pop-ui-tap.mp3" v={0.3} />
      <Sfx f={b2 + 2} file="wyz-pop-medium-in.wav" v={0.3} />
      <Sfx f={at('swamp')} file="sk-bubble-pop-ui-tap.mp3" v={0.3} />
      <Sfx f={at('wheel')} file="wyz-shimmer-short-soft.wav" v={0.3} />
      <Sfx f={b3 + 2} file="wyz-pop-medium-in.wav" v={0.3} />
      <Sfx f={at('sleds')} file="sk-bubble-pop-ui-tap.mp3" v={0.3} />
      <Sfx f={b4 + 2} file="wyz-pop-medium-in.wav" v={0.3} />
      <Sfx f={at('rolling')} file="wyz-shimmer-short-soft.wav" v={0.35} />
      <Sfx f={at('ago') - 2} file="sk-bubble-pop-ui-tap.mp3" v={0.22} />
      <Sfx f={at('people') - 2} file="sk-bubble-pop-ui-tap.mp3" v={0.22} />
      <Sfx f={at('everything') - 2} file="sk-bubble-pop-ui-tap.mp3" v={0.22} />
    </Frame>
  );
};
