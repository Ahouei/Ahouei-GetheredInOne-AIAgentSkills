// T3 "Editorial king" proof: first 3 cards of reference DXtv, with substitute hero art (see plan). Hard cuts, typed keys, hit at each cut.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Barcode, Cut, Ground, Line, LOOKS, at, say, ITAL, POP } from './sm';
import { Handles, Hit, TypedKey } from './sm2';
import { Shot } from './sm';
import { TOTAL } from './timeline';

const L = { ...LOOKS.cream, bg: '#fbe9d3', bg2: '#fdf1e2', ink: '#1b1b1b', key: '#e8501c', upper: true, fSetup: POP, fKey: POP, keyShadow: 'none' };
const GREY = 'rgba(40,40,40,.55)';
const body = (y: number) => (
  <div style={{ position: 'absolute', left: 70, right: 70, top: y, fontFamily: POP, fontSize: 22, lineHeight: 1.35, color: GREY, textAlign: 'center' }}>
    Chaos turns into structure, and every cut starts serving a purpose. Even silence feels intentional, like the editor is guiding every emotion.
  </div>
);
const micro = (
  <div style={{ position: 'absolute', left: 60, right: 60, top: 54, display: 'flex', justifyContent: 'space-between', fontFamily: POP, fontSize: 18, color: GREY }}>
    <span><b style={{ background: '#222', color: '#fff', padding: '2px 8px', marginRight: 10 }}>4K</b>QUALITY CONTENT IS NOT ALWAYS IN 4K</span><span>feather frames</span>
  </div>
);

export const Film: React.FC = () => {
  const C = [0, at('When') - 5, at('everything') - 5, TOTAL];
  const k = (w: string, n = 0) => at(w, n) - 6;
  return (
    <AbsoluteFill>
      <Ground look={L} />
      {/* 1 · you know what real AURA is: crowned hero cropped bottom-left, selection handles, barcode */}
      <Shot from={C[0]} to={C[1]} enter="none" exit="none" push={0.07}>
        {body(1740)}
        <Barcode x={390} y={150} w={300} h={90} />
        <Line w={say('you know what real')} look={L} y={290} size={56} />
        <TypedKey text="AURA" at={k('aura')} look={L} y={350} size={140} cps={12} />
        <Cut src="img/bust.png" at={0} x={430} y={1340} w={1380} popF={22} from={[-260, 220]} s0={0.82} look={L} tint tintAmt={0.35} />
        <Handles at={0} x={430} y={1250} w={900} h={1080} />
      </Shot>
      {/* 2 · when an editor opens THE TIMELINE and suddenly: monitor-head hero, typed key, handwritten aside */}
      <Shot from={C[1]} to={C[2]} enter="none" exit="none" push={0.07}>
        {micro}
        <Line w={say('When an editor opens')} look={L} y={290} size={56} />
        <TypedKey text="THE TIMELINE" at={k('timeline')} look={L} y={350} size={114} cps={14} />
        <Line w={say('and suddenly')} look={L} y={455} size={50} font={ITAL} italic stroke={0} color={GREY} />
        <Cut src="img/tv.png" at={C[1]} x={520} y={1300} w={1240} popF={22} from={[-260, 220]} s0={0.82} />
      </Shot>
      {/* 3 · everything feels UNDER CONTROL: hero on top, aside + key over its base, body copy */}
      <Shot from={C[2]} to={C[3]} enter="none" exit="none" push={0.07}>
        {micro}
        <Cut src="img/thinker.png" at={C[2]} x={540} y={780} w={900} popF={22} from={[-260, 220]} s0={0.82} tint look={L} tintAmt={0.3} />
        <Line w={say('everything feels')} look={L} y={1330} size={50} font={ITAL} italic stroke={0} color={GREY} />
        <TypedKey text="UNDER CONTROL" at={k('under')} look={L} y={1400} size={96} cps={14} />
        {body(1700)}
      </Shot>
      {/* one short hit at every hard cut (reference: 75-215 ms) */}
      {C.slice(1, 3).map((f, i) => <Hit key={i} f={f - 2} file="sk-airy-sweep.mp3" v={0.12} len={12} />)}
    </AbsoluteFill>
  );
};
