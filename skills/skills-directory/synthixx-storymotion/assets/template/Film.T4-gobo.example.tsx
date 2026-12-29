// T4 "Grey gobo product reel" proof: first beats of reference DWbR (grey set, flower gobo, hero tilts in, blue ribbon, dotted ring). Substitute heroes.
import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Cut, Flower, Ground, Line, LOOKS, Ring, Shot, at, say, ITAL, POP } from './sm';
import { Hit, Ribbon } from './sm2';
import { M, ramp } from './mg';
import { TOTAL } from './timeline';

const L = { ...LOOKS.mono, bg: '#a9a9a9', bg2: '#f0f0f0' };
const INK = '#2a2a2a';

/** words fade in from blur on their spoken frame; right/left aligned block (T4 moves type to a different corner each card) */
const Words: React.FC<{ w: { text: string; f: number }[]; x: number; y: number; size: number; align: 'left' | 'right' | 'center'; font?: string; weight?: number; italic?: boolean; color?: string; tracking?: number }> =
  ({ w, x, y, size, align, font = POP, weight = 800, italic, color = INK, tracking = 0.02 }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: 'absolute', top: y, left: align === 'right' ? undefined : align === 'center' ? 0 : x, right: align === 'right' ? 1080 - x : undefined, width: align === 'center' ? 1080 : undefined, textAlign: align,
      fontFamily: font, fontWeight: weight, fontStyle: italic ? 'italic' : undefined, fontSize: size, color, letterSpacing: `${tracking}em`, whiteSpace: 'nowrap', lineHeight: 1 }}>
      {w.map((x2, i) => { const t = ramp(f, x2.f - 4, 7, M.softInOut); return <span key={i} style={{ opacity: t, filter: t < 0.99 ? `blur(${(1 - t) * 8}px)` : undefined, display: 'inline-block', marginRight: '0.28em' }}>{x2.text}</span>; })}
    </div>
  );
};

/** window-light blotches: big blurred white leaf/pane shapes drifting diagonally (20-30 px per card) */
const Window: React.FC = () => {
  const f = useCurrentFrame();
  const sp: [number, number, number, number, number][] = [[200, 300, 520, 360, -20], [820, 620, 600, 440, 25], [300, 1050, 700, 420, 10], [800, 1500, 640, 460, -30], [160, 1650, 520, 360, 15], [700, 120, 480, 300, 30]];
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      {sp.map(([x, y, w, h, r], i) => (
        <div key={i} style={{ position: 'absolute', left: x - w / 2 + Math.sin(f / 90 + i) * 22, top: y - h / 2 + Math.cos(f / 110 + i) * 22, width: w, height: h, borderRadius: '50%', background: '#fff', opacity: 0.78, filter: 'blur(46px)', transform: `rotate(${r}deg)` }} />
      ))}
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => {
  const C = [0, at('Not') - 6, at('They') - 6, TOTAL];
  return (
    <AbsoluteFill>
      <Ground look={L} />
      <Window />
      {/* 1 · watch how RED BULL sold LIFESTYLE: hero tilts in from the lower-left, blue ribbon sweeps, type top-right then bottom-left */}
      <Shot from={C[0]} to={C[1]} enter="none" exit="u" push={0.05} outF={10}>
        <Flower x={1010} y={120} size={420} spin={0.2} />
        <Ribbon at={at('sold') - 8} y={1100} amp={150} t={44} color="#2a2bd9" dur={22} />
        <Cut src="img/rocket.png" at={0} x={470} y={900} w={560} popF={26} from={[-330, 330]} s0={0.86} />
        <Words w={say('Watch how')} x={1000} y={150} size={26} align="right" font={ITAL} weight={400} italic />
        <Words w={say('Red Bull')} x={1000} y={190} size={64} align="right" tracking={0.06} />
        <Words w={say('sold')} x={70} y={1430} size={30} align="left" font={ITAL} weight={400} italic />
        <Words w={say('lifestyle')} x={70} y={1475} size={76} align="left" />
      </Shot>
      {/* 2 · not only ENERGY DRINK: second hero in a dotted ring, type below, gobo bottom-left */}
      <Shot from={C[1] - 10} to={C[2]} enter="u" exit="u" push={0.05} inF={20} outF={10}>
        <Flower x={80} y={1640} size={560} spin={-0.2} />
        <Ring at={C[1]} x={540} y={800} r={330} color="#333" width={3} dash spin={0.5} />
        <Cut src="img/briefcase.png" at={C[1]} x={540} y={800} w={430} popF={26} from={[220, 260]} s0={0.86} />
        <Words w={say('Not')} x={540} y={430} size={30} align="center" font={ITAL} weight={400} italic />
        <Words w={say('energy drinks')} x={540} y={1180} size={68} align="center" />
      </Shot>
      {/* 3 · they didn't talk about SUGAR: small product bottom-left, lead-in on top */}
      <Shot from={C[2] - 10} to={C[3]} enter="u" exit="none" push={0.05} inF={20}>
        <Flower x={140} y={110} size={480} spin={0.2} />
        <Cut src="img/stopwatch.png" at={C[2]} x={300} y={1450} w={300} popF={26} from={[-200, 200]} s0={0.86} />
        <Ring at={C[2] + 6} x={300} y={1450} r={210} color="#333" width={3} dash spin={0.5} />
        <Words w={say("They didn't talk about")} x={540} y={1130} size={34} align="center" weight={700} italic font={POP} />
        <Words w={say('sugar')} x={300} y={1700} size={34} align="center" font={ITAL} weight={400} italic />
      </Shot>
      {C.slice(1, 3).map((f, i) => <Hit key={i} f={f - 10} file="sk-airy-sweep.mp3" v={0.12} />)}
    </AbsoluteFill>
  );
};
