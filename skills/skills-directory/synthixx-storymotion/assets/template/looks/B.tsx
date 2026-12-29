// Style B "Paper Line" — from DQJp + DX_i (one long infographic on cream paper, the camera travels down a timeline
// with motion blur, numbers roll, pills + highlighter, bars build, a wheel that keeps turning).
import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { glide, ease, Frame, k, lin, Obj, Sfx, Sound, Spoken, timing, Voice, totalFrames } from './common';
import { useFonts } from './fonts';

const INK = '#1D1D1F', BLUE = '#2F5BFF', HI = '#CCD8FF', PAPER = '#F7F4EC';
const SMALL: React.CSSProperties = { fontFamily: 'Poppins, sans-serif', fontWeight: 500, fontSize: 38, color: INK };
const KEY: React.CSSProperties = { fontFamily: 'Sora, sans-serif', fontWeight: 600, fontSize: 92, color: INK, letterSpacing: -2 };
const LX = 170; // timeline x

const Pill: React.FC<{ a: number; x: number; y: number; text: string; dark?: boolean }> = ({ a, x, y, text, dark }) => {
  const f = useCurrentFrame(); const p = k(f, a, 14);
  return <div style={{ position: 'absolute', left: x, top: y, padding: '10px 26px', borderRadius: 999, background: dark ? INK : BLUE, color: '#fff', fontFamily: 'Poppins', fontWeight: 500, fontSize: 30, opacity: p, transform: `scale(${0.85 + 0.15 * p})`, transformOrigin: 'left center', filter: `blur(${(1 - p) * 6}px)` }}>{text}</div>;
};
const Node: React.FC<{ a: number; y: number }> = ({ a, y }) => {
  const f = useCurrentFrame(); const p = k(f, a, 12);
  return <div style={{ position: 'absolute', left: LX - 14, top: y - 14, width: 28, height: 28, borderRadius: 99, background: PAPER, border: `5px solid ${BLUE}`, transform: `scale(${p})` }} />;
};
const Hi: React.FC<{ a: number; x: number; y: number; w: number }> = ({ a, x, y, w }) => {
  const f = useCurrentFrame();
  return <div style={{ position: 'absolute', left: x, top: y, height: 40, width: w * k(f, a, 12), background: HI }} />;
};
const Bar: React.FC<{ a: number; x: number; base: number; h: number; color: string; label: string }> = ({ a, x, base, h, color, label }) => {
  const f = useCurrentFrame(); const p = k(f, a, 26);
  return (
    <>
      <div style={{ position: 'absolute', left: x, top: base - h * p, width: 120, height: h * p, background: `linear-gradient(${color}, ${color}00)` }} />
      <div style={{ position: 'absolute', left: x, top: base - h * p - 50, width: 120, textAlign: 'center', ...SMALL, fontSize: 28, opacity: p }}>{label}</div>
    </>
  );
};

export const B: React.FC<{ voice: Voice }> = ({ voice }) => {
  useFonts();
  const f = useCurrentFrame();
  const { at } = timing(voice);
  const T = totalFrames(voice);
  const b2 = at('someone'), b3 = at('before'), b4 = at('after');
  // camera stops (world y at the top of the screen) and when it travels there (20 f moves)
  const stops = [[0, 0], [b2 - 6, 1500], [b3 - 6, 3000], [b4 - 6, 4500]];
  let camY = 0, vel = 0;
  for (let i = 1; i < stops.length; i++) {
    const [a, y] = stops[i], p = interpolate(f, [a - 6, a + 24], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: glide });
    const p1 = interpolate(f - 1, [a - 6, a + 24], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: glide });
    camY += (y - stops[i - 1][1]) * p; vel += (y - stops[i - 1][1]) * (p - p1);
  }
  camY += 0.6 * f; // slow constant scroll so the paper never holds still
  const blurY = Math.min(18, Math.abs(vel) * 0.12);
  const n = Math.round(5000 * k(f, at('five'), 26) / 10) * 10;
  return (
    <Frame bg={PAPER}>
      <svg width="0" height="0" style={{ position: 'absolute' }}><filter id="mb"><feGaussianBlur stdDeviation={`0 ${blurY}`} /></filter></svg>
      <div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 6600, transform: `translateY(${-camY}px)`, filter: 'url(#mb)' }}>
        <div style={{ position: 'absolute', left: LX - 1.5, top: 300, width: 3, height: 7000, background: INK, opacity: 0.85 }} />
        {/* stop 1: 5,000 years ago */}
        <Node a={-10} y={520} />
        <Pill a={-10} x={LX + 40} y={430} text="c. 3150 BC" />
        <Hi a={at('ago')} x={LX + 40} y={590} w={330} />
        <div style={{ position: 'absolute', left: LX + 40, top: 500, ...KEY, fontVariantNumeric: 'tabular-nums', filter: `blur(${(1 - k(f, at('five'), 26)) * 5}px)` }}>{n.toLocaleString('en-US')}</div>
        <Spoken words={[['years', at('years')], ['ago', at('ago')]]} style={{ ...SMALL, left: LX + 44, top: 640 }} />
        <Obj src="img/wheel.png" a={-12} x={760} y={820} w={420} spin={0.35} from={[60, 0]} shadow="rgba(60,40,10,.25)" />

        {/* stop 2: someone in a swamp carved the first wheel */}
        <Node a={b2 + 10} y={1800} />
        <Spoken words={[['someone', b2], ['in', at('in')], ['a', at('a')], ['swamp', at('swamp')]]} style={{ ...SMALL, left: LX + 40, top: 1750 }} />
        <Pill a={at('swamp')} x={LX + 40} y={1820} text="Ljubljana Marshes" dark />
        <Obj src="img/swamp.png" a={b2 + 12} x={640} y={2020} w={560} from={[0, 50]} shadow="rgba(60,40,10,.25)" />
        <Obj src="img/craftsman.png" a={at('carved')} x={620} y={1930} w={470} from={[0, 50]} shadow="rgba(60,40,10,.25)" />
        <Spoken words={[['carved', at('carved')], ['the', at('the')]]} style={{ ...SMALL, left: LX + 40, top: 2520 }} />
        <Hi a={at('wheel')} x={LX + 40} y={2640} w={500} />
        <Spoken words={[['first', at('first')], ['wheel', at('wheel')]]} style={{ ...KEY, left: LX + 40, top: 2570 }} />

        {/* stop 3: before it, people dragged heavy loads on sleds */}
        <Node a={b3 + 10} y={3300} />
        <Pill a={b3 + 4} x={LX + 40} y={3260} text="BEFORE" dark />
        <Spoken words={[['people', at('people')]]} style={{ ...SMALL, left: LX + 230, top: 3262 }} />
        <Spoken words={[['dragged', at('dragged')]]} style={{ ...KEY, left: LX + 40, top: 3360 }} />
        <Spoken words={[['heavy', at('heavy')], ['loads', at('loads')], ['on', at('on')], ['sleds', at('sleds')]]} style={{ ...SMALL, left: LX + 44, top: 3490 }} />
        <Obj src="img/sled.png" a={at('dragged') + 2} x={500} y={3640} w={620} from={[80, 0]} driftX={-12} shadow="rgba(60,40,10,.25)" />
        <Bar a={at('heavy')} x={880} base={4300} h={520} color={INK} label="effort" />

        {/* stop 4: after it, everything started rolling */}
        <Node a={b4 + 10} y={4800} />
        <Pill a={b4 + 4} x={LX + 40} y={4760} text="AFTER" />
        <Spoken words={[['everything', at('everything')], ['started', at('started')]]} style={{ ...SMALL, left: LX + 200, top: 4762 }} />
        <Hi a={at('rolling') + 4} x={LX + 40} y={4930} w={300} />
        <Spoken words={[['rolling', at('rolling')]]} style={{ ...KEY, left: LX + 40, top: 4860 }} />
        <Obj src="img/cart.png" a={b4 + 14} x={560} y={5120} w={760} from={[-120, 0]} driftX={30} shadow="rgba(60,40,10,.25)" />
        <Bar a={at('started')} x={300} base={6150} h={420} color="#8A8A8F" label="before" />
        <Bar a={at('rolling')} x={470} base={6150} h={120} color={BLUE} label="after" />
      </div>
      <Sound voice={voice} bed="ambient-arp-pad.mp3" total={T} />
      <Sfx f={at('five')} file="type-tick-2.wav" v={0.3} />
      <Sfx f={at('thousand')} file="wyz-pop-medium-in.wav" v={0.35} />
      <Sfx f={at('swamp')} file="sk-bubble-pop-ui-tap.mp3" v={0.35} />
      <Sfx f={at('carved')} file="wyz-pop-medium-in.wav" v={0.35} />
      <Sfx f={at('wheel')} file="wyz-tone-ding-low.wav" v={0.3} />
      <Sfx f={b3 + 4} file="sk-bubble-pop-ui-tap.mp3" v={0.35} />
      <Sfx f={at('heavy')} file="wyz-transform-grow.wav" v={0.3} />
      <Sfx f={b4 + 4} file="sk-bubble-pop-ui-tap.mp3" v={0.35} />
      <Sfx f={at('rolling')} file="wyz-tone-ding-low.wav" v={0.3} />
    </Frame>
  );
};
