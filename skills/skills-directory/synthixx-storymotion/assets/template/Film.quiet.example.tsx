// "Quiet is where it's built": storymotion sample short. One card per phrase (plan.md), all timing from words.json.
import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile } from 'remotion';
import { TOTAL } from './timeline';
import { Arc, Barcode, Cut, Disc, Flower, Glow, Grid, Ground, Key, LOOKS, Line, Ring, Shot, Spot, Tracks, at, say, SCRIPT } from './sm';

const L = { ...LOOKS.mono, accent: '#d7263d' };
const W = 1080;
const icon = (n: string) => <Img src={staticFile(`img/${n}.svg`)} style={{ width: 58, filter: 'invert(1)' }} />;
const sfx = (f: number, file: string, v = 0.35) => (
  <Sequence key={`${file}${f}`} from={Math.max(0, f)} durationInFrames={45}><Audio src={staticFile(`sfx/${file}`)} volume={v} /></Sequence>
);

export const Film: React.FC = () => {
  const s = { quit: at('quit'), works: at('works'), inv: at('invisible'), moves: at('moves'), stack: at('stacking'), once: at('once'), quiet: at('quiet'), built: at('built') };
  const C = [0, 34, 70, 140, 196, 226, 300, 366, 414]; // card change frames (picture leads the voice ~8 f)
  return (
    <AbsoluteFill>
      <Ground look={L}>
        <Flower x={-60} y={260} size={520} spin={0.6} color="#111" blur={3} />
        <Flower x={1130} y={1750} size={640} spin={-0.5} color="#111" blur={3} />
      </Ground>

      {/* 1 · Why do most people QUIT */}
      <Shot from={0} to={C[1]} enter="none" exit="ul">
        <Line w={say('Why do most people')} look={L} y={300} size={62} italic />
        <Key text="quit" at={s.quit - 8} look={L} y={370} size={190} weight={800} color={L.accent} />
        <Disc at={2} x={W / 2} y={1200} d={880} color="#1a1a1a" />
        <Cut src="img/man-head-in-hands.png" at={0} x={W / 2} y={1180} w={800} style={{ filter: 'grayscale(1)' }} />
      </Shot>
      {/* 2 · right before it WORKS */}
      <Shot from={C[1] - 6} to={C[2]} enter="dr" exit="r">
        <Disc at={C[1] - 4} x={W / 2} y={1100} d={760} color={L.accent} />
        <Cut src="img/fist.png" at={C[1] - 2} x={W / 2} y={1080} w={560} sticker halftone />
        <Cut src="img/star.png" at={C[1] + 6} x={860} y={720} w={170} shadow={false} spin={1.2} />
        <Line w={say('right before it')} look={L} y={330} size={62} italic />
        <Key text="works" at={s.works - 8} look={L} y={400} size={180} weight={800} color={L.accent} />
      </Shot>
      {/* 3 · Because progress is INVISIBLE at first */}
      <Shot from={C[2] - 6} to={C[3]} enter="l" exit="ul" push={0.14}>
        <Ring at={C[2]} x={W / 2} y={1080} r={380} color={L.ink} width={4} dash spin={0.4} />
        <Cut src="img/hourglass.png" at={C[2]} x={W / 2} y={1080} w={420} style={{ opacity: 0.95 }} />
        <Line w={say('Because progress is')} look={L} y={300} size={62} italic />
        <Key text="invisible" at={s.inv - 8} look={L} y={370} size={150} weight={800} color="rgba(26,26,26,.28)" />
        <Line w={say('at first')} look={L} y={1560} size={56} italic />
      </Shot>
      {/* 4 · You train, you post, you build: chips ride a giant arc */}
      <Shot from={C[3] - 6} to={C[4]} enter="dr" exit="none">
        <Line w={say('You')} look={L} y={880} x={70} align="left" size={120} weight={800} font="Poppins, sans-serif" />
        <Arc at={C[3]} cx={1500} cy={960} r={1050} look={L} speed={-0.6} a0={198}
          items={[{ at: at('train') - 6, label: 'Train', icon: icon('dumbbell') }, { at: at('post') - 6, label: 'Post', icon: icon('send') }, { at: at('build') - 6, label: 'Build', icon: icon('hammer') }]} />
      </Shot>
      {/* 5 · and nothing MOVES (noir card, hard cut in and out) */}
      <Shot from={C[4]} to={C[5]} enter="none" exit="none" push={0.03}>
        <Ground look={LOOKS.noir} />
        <Cut src="img/clock.png" at={C[4]} x={W / 2} y={1200} w={520} pop="none" float={0} style={{ filter: 'grayscale(1) brightness(.8)' }} />
        <Line w={say('and nothing')} look={LOOKS.noir} y={520} size={62} />
        <Glow text="MOVES" at={s.moves - 6} y={600} size={190} color="#ff2a3d" />
      </Shot>
      {/* 6 · But growth is quietly STACKING underneath: bricks land row by row */}
      <Shot from={C[5]} to={C[6]} enter="none" exit="u" push={0.14}>
        <Line w={say('But growth is')} look={L} y={330} x={W / 2 - 310} align="left" size={62} italic />
        <Line w={say('quietly')} look={L} y={312} x={W / 2 + 130} align="left" size={84} font={SCRIPT} stroke={0} color={L.accent} />
        <Key text="stacking" at={s.stack - 8} look={L} y={410} size={170} weight={800} />
        {[0, 1, 2].map((i) => (
          <Tracks key={i} at={C[5] + 18 + i * 12} x={W / 2} y={1340 - i * 130} w={860} rows={[[[3, 5, 2], [5, 4], [2, 6, 3]][i]]}
            colors={['#1a1a1a', '#d7263d', '#5c5c5c', '#2b2b2b', '#b31d2f', '#7a7a7a', '#1a1a1a', '#d7263d']} rowH={100} />
        ))}
        <Line w={say('underneath')} look={L} y={1500} size={52} italic />
      </Shot>
      {/* 7 · Then one day it all shows up AT ONCE */}
      <Shot from={C[6] - 6} to={C[7]} enter="d" exit="ul">
        <Cut src="img/star.png" at={C[6] + 10} x={230} y={1050} w={140} shadow={false} spin={1.5} />
        <Cut src="img/star.png" at={C[6] + 16} x={880} y={1380} w={110} shadow={false} spin={-1.2} />
        <Cut src="img/rocket.png" at={C[6]} x={W / 2} y={1230} w={640} float={14} />
        <Line w={say('Then one day it all shows up')} look={L} y={330} size={54} italic />
        <Key text="at once" at={s.once - 10} look={L} y={400} size={180} weight={800} color={L.accent} />
      </Shot>
      {/* 8 · So don't stop when it's QUIET */}
      <Shot from={C[7] - 6} to={C[8]} enter="dr" exit="l">
        <Spot at={C[7] + 4} color="#d7263d" />
        <Cut src="img/bust-profile-pd.png" at={C[7]} x={W / 2 + 40} y={1260} w={820} style={{ filter: 'grayscale(1) contrast(1.1)' }} />
        <Line w={say("So don't stop when it's")} look={L} y={300} size={58} italic />
        <Key text="quiet" at={s.quiet - 8} look={L} y={370} size={190} weight={800} />
      </Shot>
      {/* 9 · Quiet is where it's BUILT */}
      <Shot from={C[8] - 6} to={TOTAL} enter="r" exit="none" push={0.05}>
        <Grid color="rgba(0,0,0,.14)" />
        <Barcode x={80} y={1700} w={170} h={60} />
        <Cut src="img/man-walking.png" at={C[8]} x={W / 2 + 60} y={1240} w={480} style={{ filter: 'grayscale(1)' }} float={0} />
        <Line w={say("Quiet is where it's")} look={L} y={300} size={62} italic />
        <Key text="built" at={s.built - 8} look={L} y={370} size={210} weight={800} color={L.accent} />
      </Shot>

      {/* sound: a whoosh on every whip, a pop on each arc chip */}
      {[C[1] - 6, C[2] - 6, C[3] - 6, C[6] - 6, C[7] - 6, C[8] - 6].map((f, i) => sfx(f - 2, i % 2 ? 'sk-big-whoosh-swipe.mp3' : 'sk-air-whoosh.mp3', 0.3))}
      {['train', 'post', 'build'].map((w) => sfx(at(w) - 6, 'sk-bubble-pop-ui-tap.mp3', 0.25))}
    </AbsoluteFill>
  );
};
