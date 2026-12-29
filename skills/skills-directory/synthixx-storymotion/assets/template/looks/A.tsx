// Style A "Ink One-Take" — from DcL6 (one continuous world, duotone cut-outs on a lit vignette, condensed key typed
// letter by letter + tiny italic connectors, grid materialise, satellites, objects persist between beats).
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { Frame, lin, Obj, Sfx, Sound, Spoken, timing, Typed, Voice, totalFrames } from './common';
import { useFonts } from './fonts';

const INK = '#1E2A66', EDGE = '#3B4A93', MID = '#E9ECF8';
const KEY: React.CSSProperties = { fontFamily: 'Oswald, sans-serif', fontWeight: 600, fontSize: 104, letterSpacing: 1, color: INK, lineHeight: 0.95 };
const TINY: React.CSSProperties = { fontFamily: '"Playfair Display", serif', fontStyle: 'italic', fontSize: 30, color: INK, lineHeight: 1.05 };
const DUO = 'url(#duoA)';

const Star: React.FC<{ a: number; x: number; y: number; s: number; out?: number }> = ({ a, x, y, s, out }) => (
  <Obj src="img/star.png" a={a} out={out} x={x} y={y} w={s} reveal="grid" filter={DUO} spin={0.2} from={[0, 0]} shadow="rgba(0,0,0,0)" />
);

export const A: React.FC<{ voice: Voice }> = ({ voice }) => {
  useFonts();
  const f = useCurrentFrame();
  const { at } = timing(voice);
  const T = totalFrames(voice);
  const b2 = at('someone'), b3 = at('before'), b4 = at('after');
  const push = 1 + 0.012 * (f / 30); // the whole world keeps pushing in
  // the wheel persists: carved in beat 2, parks top-right in beat 3, rolls into the cart in beat 4
  const park = lin(f, b3, 18), land = lin(f, b4 + 4, 22);
  const wx = 700 + (860 - 700) * park + (400 - 860) * land, wy = 980 + (330 - 980) * park + (1150 - 330) * land;
  const ww = 330 - 170 * park + (150 - 160) * land;
  return (
    <Frame bg={`radial-gradient(ellipse 70% 55% at 50% 44%, #F7F8FD 0%, ${MID} 38%, ${EDGE} 100%)`}>
      <svg width="0" height="0" style={{ position: 'absolute' }}>
        <filter id="duoA" colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values="0.3 0.59 0.11 0 0  0.3 0.59 0.11 0 0  0.3 0.59 0.11 0 0  0 0 0 1 0" />
          <feComponentTransfer>
            <feFuncR type="table" tableValues="0.10 0.93" /><feFuncG type="table" tableValues="0.14 0.94" /><feFuncB type="table" tableValues="0.38 0.99" />
          </feComponentTransfer>
        </filter>
      </svg>
      <div style={{ position: 'absolute', inset: 0, transform: `scale(${push})`, transformOrigin: '50% 45%' }}>
        {/* beat 1: 5,000 years ago — the swamp */}
        <Typed text="5,000 YEARS" a={at('five')} per={1.4} out={b2 - 4} style={{ ...KEY, left: 150, top: 470 }} />
        <Spoken words={[['ago,', at('ago')]]} out={b2 - 4} style={{ ...TINY, left: 770, top: 520 }} />
        <Obj src="img/swamp.png" a={-8} out={b3 - 2} x={540} y={760} w={620} reveal="grid" filter={DUO} />
        <Star a={at('thousand')} x={250} y={760} s={70} out={b3} />
        <Star a={at('years')} x={830} y={700} s={52} out={b3} />
        <Star a={at('ago')} x={790} y={1180} s={40} out={b3} />

        {/* beat 2: someone in a swamp carved the first wheel */}
        <Spoken words={[['someone', b2], ['in', at('in')], ['a', at('a')], ['swamp', at('swamp')]]} out={b3 - 4} style={{ ...TINY, left: 150, top: 1290 }} />
        <Obj src="img/craftsman.png" a={b2 + 2} out={b3 - 2} x={400} y={700} w={520} reveal="grid" filter={DUO} />
        <Spoken words={[['carved', at('carved')], ['the', at('the')]]} out={b3 - 4} style={{ ...TINY, left: 150, top: 1340 }} />
        <Typed text="FIRST WHEEL" a={at('first')} per={1.3} out={b3 - 4} style={{ ...KEY, left: 150, top: 1385 }} />
        <div style={{ position: 'absolute', left: wx - ww / 2, top: wy, width: ww, opacity: lin(f, at('wheel') - 4, 10) * (1 - lin(f, b4 + 24, 10)) }}>
          <Obj src="img/wheel.png" a={at('wheel') - 4} x={ww / 2} y={0} w={ww} reveal="grid" filter={DUO} spin={land > 0 ? 3 : 0.15} from={[0, 0]} />
        </div>

        {/* beat 3: before it, people dragged heavy loads on sleds */}
        <Spoken words={[['Before', b3], ['it,', at('it')], ['people', at('people')]]} out={b4 - 4} style={{ ...TINY, left: 150, top: 430 }} />
        <Typed text="DRAGGED" a={at('dragged')} per={1.6} out={b4 - 4} style={{ ...KEY, left: 150, top: 475 }} />
        <Spoken words={[['heavy', at('heavy')], ['loads', at('loads')], ['on', at('on')], ['sleds', at('sleds')]]} out={b4 - 4} style={{ ...TINY, left: 150, top: 590 }} />
        <Obj src="img/sled.png" a={b3 + 6} out={b4 - 2} x={560} y={760} w={760} reveal="grid" filter={DUO} driftX={-14} />
        <div style={{ position: 'absolute', left: 170, top: 1230, width: 760, height: 120, borderRadius: '50%', border: '2px solid rgba(255,255,255,.7)', opacity: lin(f, b3 + 10, 12) * (1 - lin(f, b4 - 2, 12)), transform: `rotate(${(f - b3) * 0.15}deg)` }} />

        {/* beat 4: after it, everything started rolling */}
        <Spoken words={[['After', b4], ['it,', at('it', 1)], ['everything', at('everything')], ['started', at('started')]]} style={{ ...TINY, left: 150, top: 1330 }} />
        <Typed text="ROLLING" a={at('rolling')} per={1.6} style={{ ...KEY, left: 150, top: 1375, fontSize: 124 }} />
        <Obj src="img/cart.png" a={b4 + 18} x={540} y={830} w={860} reveal="blur" filter={DUO} driftX={28} />
        <Star a={at('everything')} x={180} y={760} s={56} />
        <Star a={at('started')} x={900} y={640} s={44} />
      </div>
      <Sound voice={voice} bed="first-light-particles.mp3" total={T} />
      {/* entry sounds only: one soft sound per arriving element, nothing on exits */}
      <Sfx f={0} file="wyz-appear-materialise.wav" v={0.35} />
      <Sfx f={at('thousand')} file="wyz-pop-small-in.wav" v={0.3} />
      <Sfx f={at('years')} file="wyz-pop-small-in.wav" v={0.25} />
      <Sfx f={b2 + 2} file="wyz-appear-materialise.wav" v={0.35} />
      <Sfx f={at('wheel') - 4} file="wyz-appear-dissolve.wav" v={0.45} />
      <Sfx f={b3 + 6} file="wyz-appear-materialise.wav" v={0.35} />
      <Sfx f={at('dragged')} file="type-tick-1.wav" v={0.3} />
      <Sfx f={b4 + 4} file="wyz-transform-grow.wav" v={0.35} />
      <Sfx f={at('rolling')} file="wyz-shimmer-short-soft.wav" v={0.35} />
    </Frame>
  );
};
