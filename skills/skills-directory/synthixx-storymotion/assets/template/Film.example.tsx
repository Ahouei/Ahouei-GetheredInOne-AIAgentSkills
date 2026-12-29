// "Clients buy attention": storymotion reel (plan.md). Look peach. One card per phrase, all timing from words.json.
import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile } from 'remotion';
import { TOTAL } from './timeline';
import { Arc, Cut, Disc, Glow, Ground, Key, LOOKS, Line, Ring, Shot, Tracks, at, say, ITAL, POP } from './sm';

const L = LOOKS.peach;
const W = 1080;
const BRICKS = ['#b6562a', '#d77243', '#d1561e', '#ea9756', '#a04620', '#c26c2c'];
const icon = (n: string) => <Img src={staticFile(`img/${n}.svg`)} style={{ width: 58, filter: 'invert(1)' }} />;
const sfx = (f: number, file: string, v = 0.3) => (
  <Sequence key={`${file}${f}`} from={Math.max(0, f)} durationInFrames={45}><Audio src={staticFile(`sfx/${file}`)} volume={v} /></Sequence>
);

// owner handle: quiet, bottom-centre by default, moved to the top on cards whose hero fills the bottom
const tag = (y: number, light = false) => (
  <div style={{ position: 'absolute', left: 0, right: 0, top: y, textAlign: 'center', fontFamily: POP, fontWeight: 500, fontSize: 34, letterSpacing: 2,
    color: light ? 'rgba(255,255,255,.32)' : 'rgba(40,24,16,.3)' }}>@jawadzaheer</div>
);
const TOP = 180, BOT = 1660;

export const Film: React.FC = () => {
  // card change frames: picture leads the voice by ~8 f
  const C = [0, 38, 70, 106, 176, 252, 288, 336, 382, 430, 482];
  const k = (w: string, n = 0) => at(w, n) - 8;
  return (
    <AbsoluteFill>
      <Ground look={L} />

      {/* 1 · Clients don't buy EDITS: timeline bricks, playhead sweeps */}
      <Shot from={0} to={C[1]} enter="none" exit="ul">
        <Line w={say("Clients don't buy")} look={L} y={300} size={66} />
        <Key text="edits" at={k('edits')} look={L} y={372} size={150} />
        <Tracks at={2} x={W / 2} y={1040} w={880} rows={[[5, 4], [2, 7], [5, 5]]} rowH={104} gap={26} colors={BRICKS} head={[[2, 0.15], [36, 0.85]]} />
        {tag(BOT)}
      </Shot>
      {/* 2 · They buy ATTENTION: eyeball sticker on a disc */}
      <Shot from={C[1] - 14} to={C[2]} enter="dr" exit="r">
        <Disc at={C[1] - 4} x={W / 2} y={1080} d={800} color={L.disc} />
        <Cut src="img/eye.png" at={C[1] - 2} x={W / 2} y={1070} w={600} sticker />
        <Line w={say('They buy')} look={L} y={330} size={66} />
        <Key text="attention" at={k('attention')} look={L} y={400} size={140} />
        {tag(BOT)}
      </Shot>
      {/* 3 · In the first three SECONDS: alarm clock in a dashed orbit */}
      <Shot from={C[2] - 14} to={C[3]} enter="l" exit="ul">
        <Ring at={C[2]} x={W / 2} y={1100} r={400} color={L.key} width={4} dash spin={0.5} />
        <Cut src="img/clock.png" at={C[2]} x={W / 2} y={1100} w={540} tint look={L} tintAmt={0.35} />
        <Line w={say('In the first three')} look={L} y={300} size={66} />
        <Key text="seconds" at={k('seconds')} look={L} y={372} size={150} />
        {tag(BOT)}
      </Shot>
      {/* 4 · the viewer decides to STAY or scroll: hand with phone rises huge from the bottom-right */}
      <Shot from={C[3] - 14} to={C[4]} enter="dr" exit="dl">
        <Disc at={C[3] - 4} x={800} y={1500} d={1150} color={L.disc} />
        <Cut src="img/phone-hand.png" at={C[3] - 2} x={700} y={1350} w={900} float={4} />
        <Line w={say('the viewer decides to')} look={L} y={360} x={50} align="left" size={66} />
        <Key text="stay" at={k('stay')} look={L} y={438} x={44} align="left" size={170} />
        <Line w={say('or scroll')} look={L} y={630} x={60} align="left" size={56} font={ITAL} italic stroke={0} color="rgba(28,20,16,.55)" />
        {tag(TOP)}
      </Shot>
      {/* 5 · A great edit uses timing, sound and motion: chips ride a giant arc */}
      <Shot from={C[4] - 14} to={C[5]} enter="ur" exit="ul">
        <Line w={say('A great edit uses')} look={L} y={300} size={70} />
        <Arc at={C[4]} cx={1700} cy={960} r={1050} look={L} speed={-0.6} a0={198}
          items={[{ at: k('timing'), label: 'Timing', icon: icon('timer-outline') }, { at: k('sound'), label: 'Sound', icon: icon('volume-high') }, { at: k('motion'), label: 'Motion', icon: icon('motion-play') }]} />
        {tag(BOT)}
      </Shot>
      {/* 6 · to hold that MOMENT: compass on a disc */}
      <Shot from={C[5] - 14} to={C[6]} enter="dr" exit="d">
        <Disc at={C[5] - 4} x={W / 2} y={1080} d={860} color={L.disc} />
        <Cut src="img/compass.png" at={C[5] - 2} x={W / 2} y={1080} w={600} tint look={L} tintAmt={0.4} spin={0.15} />
        <Line w={say('to hold that')} look={L} y={300} size={66} />
        <Key text="moment" at={k('moment')} look={L} y={372} size={150} />
        {tag(BOT)}
      </Shot>
      {/* 7 · Raw clips are just FOOTAGE: noir card, hard cut in and out */}
      <Shot from={C[6] - 14} to={C[7]} enter="u" exit="u" push={0.04}>
        <Ground look={LOOKS.noir} />
        <Cut src="img/tv.png" at={C[6]} x={W / 2} y={1220} w={560} pop="none" float={0} style={{ filter: 'grayscale(1) brightness(.75)' }} />
        <Line w={say('Raw clips are just')} look={LOOKS.noir} y={500} size={66} />
        <Glow text="FOOTAGE" at={k('footage')} y={580} size={170} color="#ff2a3d" />
        {tag(BOT, true)}
      </Shot>
      {/* 8 · Edited, they become a STORY: statue head huge from the corner */}
      <Shot from={C[7] - 14} to={C[8]} enter="d" exit="ul">
        <Disc at={C[7]} x={820} y={1480} d={1180} color={L.disc} />
        <Cut src="img/bust.png" at={C[7]} x={640} y={1440} w={1180} tint look={L} pop="fade" float={3} />
        <Line w={say('Edited they become a')} look={L} y={385} x={40} align="left" size={70} />
        <Key text="story" at={k('story')} look={L} y={460} x={40} align="left" size={160} />
        {tag(TOP)}
      </Shot>
      {/* 9 · So stop selling VIDEOS: money halftone sticker on a disc */}
      <Shot from={C[8] - 14} to={C[9]} enter="dr" exit="r">
        <Disc at={C[8] - 4} x={W / 2} y={1100} d={820} color={L.disc} />
        <Cut src="img/money.png" at={C[8] - 2} x={W / 2} y={1100} w={720} sticker halftone rot={-6} />
        <Cut src="img/star.png" at={C[8] + 6} x={880} y={760} w={150} shadow={false} spin={1.2} />
        <Line w={say('So stop selling')} look={L} y={300} size={66} />
        <Key text="videos" at={k('videos')} look={L} y={372} size={150} />
        {tag(BOT)}
      </Shot>
      {/* 10 · Sell the feeling people REMEMBER: brain on a disc inside a drawn ring */}
      <Shot from={C[9] - 14} to={C[10]} enter="l" exit="u">
        <Ring at={C[9] + 2} x={W / 2} y={1120} r={470} color={L.key} width={5} dur={30} />
        <Disc at={C[9] - 4} x={W / 2} y={1120} d={780} color={L.disc} />
        <Cut src="img/brain.png" at={C[9] - 2} x={W / 2} y={1110} w={620} />
        <Line w={say('Sell the')} look={L} y={300} x={W / 2 - 330} align="left" size={66} />
        <Line w={say('feeling')} look={L} y={290} x={W / 2 - 80} align="left" size={76} font={ITAL} italic stroke={0} color={L.key} />
        <Line w={say('people')} look={L} y={300} x={W / 2 + 180} align="left" size={66} />
        <Key text="remember" at={k('remember')} look={L} y={372} size={150} />
        {tag(1720)}
      </Shot>
      {/* 11 · Comment "EDIT": the Thinker, ring, CTA hold */}
      <Shot from={C[10] - 14} to={TOTAL} enter="d" exit="none" push={0.05}>
        <Ring at={C[10]} x={W / 2} y={1260} r={430} color={L.key} width={4} dash spin={0.4} />
        <Cut src="img/thinker.png" at={C[10]} x={W / 2} y={1270} w={720} tint look={L} />
        <Cut src="img/star.png" at={C[10] + 8} x={200} y={900} w={120} shadow={false} spin={1.4} />
        <Line w={say('Comment')} look={L} y={300} size={70} />
        <Key text={'"EDIT"'} at={k('EDIT', 1)} look={L} y={380} size={190} />
        <Line w={say("and I'll show you how")} look={L} y={1730} size={56} />
        {tag(TOP)}
      </Shot>

      {/* calm premium sound: a soft air sweep under each dissolve, quiet; a breath on the two big moments */}
      {[C[1], C[2], C[3], C[4], C[5], C[6], C[7], C[8], C[9], C[10]].map((f, i) => sfx(f - 14, i % 3 === 2 ? 'sk-breath-whoosh.mp3' : 'sk-airy-sweep.mp3', 0.12))}
      {['timing', 'sound', 'motion'].map((w) => sfx(k(w), 'sk-bubble-pop-ui-tap.mp3', 0.14))}
    </AbsoluteFill>
  );
};
