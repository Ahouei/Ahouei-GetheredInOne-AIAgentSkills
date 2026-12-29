// T2 "Mono + red noir" proof: first 3 cards of reference DRhM (hard cuts, notification stack, globe). Substitute heroes: man-walk silhouette, CSS globe.
import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Barcode, Cut, Flower, Grid, Ground, Line, LOOKS, Shot, at, say, SCRIPT, ITAL, POP, OSW } from './sm';
import { Hi, Hit, TypedKey } from './sm2';
import { M, ramp } from './mg';
import { TOTAL } from './timeline';

const L = LOOKS.mono;
const RED = '#e3263a';

const Arcs: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <svg viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
      {[0, 1].map((i) => <circle key={i} cx={560 + i * 260} cy={380 + i * 80} r={560 + i * 220} fill="none" stroke="rgba(255,255,255,.17)" strokeWidth={34 - i * 10} transform={`rotate(${f * 0.05 * (i ? -1 : 1)} 540 400)`} />)}
    </svg>
  );
};
const Bubble: React.FC<{ at: number; y: number; red: number }> = ({ at: a, y, red }) => {
  const f = useCurrentFrame(), t = ramp(f, a, 14, M.softLand), r = ramp(f, red, 10, M.softInOut);
  return (
    <div style={{ position: 'absolute', left: 150, top: y + (1 - t) * -60, width: 700, height: 118, borderRadius: 59, opacity: t, transform: `scale(${0.92 + 0.08 * t})`,
      background: 'linear-gradient(#9a9a9a,#6f6f6f)', boxShadow: '0 22px 28px rgba(0,0,0,.28)', display: 'flex', alignItems: 'center', fontFamily: POP, color: '#fff' }}>
      <div style={{ width: 76, height: 76, borderRadius: 38, margin: '0 26px', background: `rgb(${Math.round(70 + r * 160)},${Math.round(200 - r * 160)},${Math.round(90 - r * 40)})` }} />
      <div><div style={{ fontSize: 24, opacity: 0.85 }}>Apple</div><div style={{ fontSize: 42, fontWeight: 600 }}>New message</div></div>
    </div>
  );
};
const Globe: React.FC<{ at: number; x: number; y: number; d: number }> = ({ at: a, x, y, d }) => {
  const f = useCurrentFrame(), t = ramp(f, a, 24, M.softLand), n = f - a;
  return (
    <div style={{ position: 'absolute', left: x - d / 2, top: y - d / 2, width: d, height: d, borderRadius: '50%', opacity: ramp(f, a, 8, M.softInOut), transform: `scale(${0.8 + 0.2 * t}) rotate(${n * 0.12}deg)`,
      background: 'radial-gradient(circle at 34% 30%, #d8d8d8 0, #8d8d8d 18%, #3b3b3b 48%, #0d0d0d 78%), radial-gradient(circle at 60% 55%, rgba(255,255,255,.35) 0, transparent 30%)',
      boxShadow: '0 36px 40px rgba(0,0,0,.35)' }} />
  );
};

export const Film: React.FC = () => {
  const C = [0, at('Notifications') - 5, at('The') - 5, TOTAL];
  const k = (w: string, n = 0) => at(w, n) - 6;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* 1 · Life Moves Fast: dark card, grey arcs, white silhouette rises, red script + italic */}
      <Shot from={C[0]} to={C[1]} enter="none" exit="none" push={0.06}>
        <AbsoluteFill style={{ background: '#000' }} />
        <Arcs />
        <Cut src="img/man-walk.png" at={0} x={400} y={1080} w={400} popF={22} from={[-200, 260]} s0={0.85} shadow={false} idle={0.6} style={{ filter: 'brightness(0) invert(1) drop-shadow(0 0 18px rgba(255,255,255,.25))' }} />
        <Line w={say('Life')} look={LOOKS.noir} y={190} x={390} align="left" size={150} font={SCRIPT} stroke={0} color={RED} />
        <Line w={say('moves fast')} look={LOOKS.noir} y={300} x={520} align="left" size={86} font={ITAL} italic stroke={0} color="#f4f1f1" />
      </Shot>
      {/* 2 · Notifications never stop: grid paper, barcode, bubbles stack and turn red, pink "Never Stop" bar */}
      <Shot from={C[1]} to={C[2]} enter="none" exit="none" push={0.05}>
        <Ground look={L} />
        <Grid />
        <Barcode x={60} y={50} w={260} h={90} />
        {[0, 1, 2, 3].map((i) => <Bubble key={i} at={C[1] + 4 + i * 9} y={800 + i * 64} red={k('never') + i * 3} />)}
        <Hi text="Never Stop" at={k('never')} y={640} size={92} bar="#f7c5cc" color={RED} full align="left" />
        <Line w={say('Notifications')} look={L} y={500} size={70} font={OSW} stroke={0} color="#1b1b1b" />
        <Flower x={980} y={90} size={380} spin={0.2} />
      </Shot>
      {/* 3 · THE WORLD Pulls you Every Direction: globe, script aside, flower gobo corner */}
      <Shot from={C[2]} to={C[3]} enter="none" exit="none" push={0.05}>
        <Ground look={L} />
        <Grid />
        <Barcode x={60} y={50} w={260} h={90} />
        <Line w={say('The world')} look={L} y={230} size={104} font={OSW} weight={700} stroke={0} color="#111" />
        <Line w={say('pulls you')} look={L} y={350} size={76} font={SCRIPT} stroke={0} color="#555" />
        <Globe at={C[2]} x={540} y={980} d={620} />
        <Line w={say('in every direction')} look={L} y={1380} size={84} font={POP} weight={700} stroke={0} color="#111" />
        <Flower x={110} y={1700} size={520} spin={-0.2} />
      </Shot>
      {C.slice(1, 3).map((f, i) => <Hit key={i} f={f - 2} file="sk-airy-sweep.mp3" v={0.12} len={12} />)}
    </AbsoluteFill>
  );
};
