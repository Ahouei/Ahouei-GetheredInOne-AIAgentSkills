---
name: storymotion
description: Use when the owner types /storymotion, or gives a script and wants it as a "motion graphic voice reel" in the Alight-Motion / After-Effects editor style - one card per phrase, small setup words typing in on the voice + one huge key word, a cut-out hero object (statue, compass, brain, money, clock) on a disc or ring, lit paper / gobo grounds, calm soft dissolves between cards, owner handle on every card. Also when the owner wants a reel on a topic with NO script (it writes topic + script itself) - and for every film it writes TWO prompts (one asset-sheet image prompt: isolated objects on flat green; one likeness prompt from the owner's photo) and cuts the returned sheet into cut-outs. Builds a 9:16 Remotion project and opens Studio; never renders the final.
---

# storymotion

Turns a script into a 9:16 reel in exactly the style of the 9 reference reels studied on 2026-12-11
(`D:\VideoArchive\refs\storymotion\STUDY.md`). Built on motion-graphics-master (its scaffold, eases, `bar_check.py`,
`smooth_check.py`, `ref_study.py`); this skill adds the kit `assets/kit/sm.tsx`, the fonts and the card grammar.
Load `ponytail` + `karpathy-guidelines` too. Owner speaks Roman Urdu; owner renders himself (never deliver a final render).

## EffectCraft look library: 13 looks, NO default (owner 2026-12-13: "every video must look different")
**Every film gets a different look.** `templates/INDEX.md` lists 13 looks (editorial-cream + 12 more, one per reference reel; `templates/ALL_LOOKS.jpg` shows them side by side, `templates/<id>/proof.png` has 4 cards each, built and checked in EffectCraft). Cream is ONE of them, never the house style.
**Rotation rule (details in INDEX.md):** read the channel's last 5 looks (`look:` in the video log) -> never repeat the previous look, drop any used in the last 3, prefer a different family (calm-light / hype-light / dark-noir / product / showcase) -> pick by topic + mood from the INDEX table -> write `Look: <id> - why` in `plan.md`, log it, tell the owner (his explicit choice wins). Inside a look vary accent colour, key face (allowed list), hero treatment, light direction and signature device. One look per film.
Build path for the 12 new looks: `kit/ec_core.jsx` (generic primitives) + `templates/<id>/look.jsx` + `kit/build_look.sh <project> <id>` (cream still uses `kit/ec_kit.jsx`). Each template folder: SPEC.md (numbers measured from the reel), template.json, look.jsx (ground + 4 sample cards), script-contract.md, asset-sheet.prompt.md (green-bg objects, style line per look), proof.png.

## Pick a template first (Remotion route; owner 2026-12-11: 9 reels = 9 templates; T1-T4 built + proofed, T5-T9 specced from frame sheets)
| template | reference | use for | cuts | key reveal | file |
|---|---|---|---|---|---|
| **T1 Calm peach / window light** | DdJi | ideas, mindset, creator lessons (default) | soft dissolve | blur-in | `Film.example.tsx` |
| **T2 Mono + red noir** | DRhM | discipline, mindset, business lessons, many symbols | hard cut + hit | blur-in, red highlight bars, one blackletter word | `Film.T2-mono.example.tsx`, `references/templates/T2-mono-noir.md` |
| **T3 Editorial king** | DXtv | creators, founders, premium character-led | hard cut + hit | **typed letter by letter** + handwritten aside | `Film.T3-editorial.example.tsx`, `references/templates/T3-editorial-king.md` |
| **T4 Grey gobo product** | DWbR | brand / product breakdowns | soft cross-fade | words fade in | `Film.T4-gobo.example.tsx`, `references/templates/T4-grey-gobo-product.md` |
| **T5-T9** prop parade (DbYV), biography world-hop (DaFp), silhouette→noir list (Da6i), raw-vs-edit (DXpQ), navy statue in a phone frame (DcVR) | spec only, no proof | see file | | | `references/templates/T5-T9-other-reels.md` |
`references/templates/T3-exact-recreation.md` has the measured px/timing of a 1:1 recreation (hero motion curve, type sizes, layout) and `scripts/ref_trace.py` (cuts, bbox trace, ref-vs-ours board) is how to learn any new reel with numbers. Read the template's spec before planning; its numbers beat the generic grammar below where they differ. `references/templates/PROOFS.md` has the honest comparison numbers of each proof.

## The grammar (non-negotiable; numbers in references/style.md)
1. **One spoken phrase = one card.** Each card has a small **setup line** (typed word by word on the voice), ONE huge
   **KEY word** (2-2.5x the setup size, accent colour, blur-in), and ≤ 1 **cut-out hero** (never a full-frame photo).
2. **Cards dissolve calmly (owner 2026-12-11: "the leaving scene should barely be felt").** The outgoing card only
   drifts ~6 % in its exit direction (16 f) while it fades under the next card (last 12 f). The next card drifts in
   8 % from the opposite side with fade + soft blur and a long 36 f tail. Cards overlap 14 f (`<Shot from={C[i] - 14}>`);
   the picture leads the voice by ~8 f. Never a fast whip, never a hard cut, even into dark cards. This is the kit's
   `Shot` default: do not pass bigger `dist` or shorter `inF`.
   **Hard-cut templates (T2, T3):** no dissolve; one short hit (75-200 ms, `Hit` + sk-airy-sweep, len 12 f, volume 0.12) at each cut, the first frame after a cut must already move (hero `from` slide-in starts at the cut frame).
   **Sound:** one quiet air sweep (sk-airy-sweep / sk-breath-whoosh, volume 0.12) 14 f before each card change, soft
   pops 0.14 on chips; voice loudnorm so the mix reads -14 to -16 LUFS (`mix_check.py`). No loud whooshes.
2b. **Voice pace (owner: "voice too fast, scenes vanish").** References speak 2.6-3.2 words/s. Kokoro at speed 1.0 gives ~3.8: always
   `uv run engine/tts.py ... --voice am_fenrir --speed 0.78 --max-pause 0.5` (-> ~2.8 w/s), then `ffmpeg -af loudnorm=I=-12.5:TP=-1.2:LRA=7 -ar 44100 -ac 1`
   (the sample rate matters: loudnorm alone outputs 192 kHz, which Studio cannot play, so the preview is silent). No cloned voice for these reels (owner 2026-12-11).
2c. **Typed KEY (T2/T3, optional in T1).** `TypedKey` (sm2.tsx): letters appear one by one, soft tick per letter + lower "land" tick; calm 14 letters/s,
   hype 30. Sounds are generated by `scripts/make_ticks.py` (new_story.py runs it into public/sfx). Setup words never tick (blur-fade only).
3. **Nothing is ever still.** Heroes (`Cut`) arrive in slow motion (popF 30 f; `from=[dx,dy]` slides them in from a corner) and then never rest (sway ±2.4°, drift,
   **Text stays still (owner 2026-12-11, T3 test: "text hil rha ha"):** on cards with typed/setup text pass `push={0}` to `Shot`; only heroes move (idle sway, float, spin). Then keep the card alive with a spinning gobo/star so `smooth_check` shows no freeze (last CTA card needs one too).
   **Bottoms and corners (owner 2026-12-11, "image niche se kati hui lagti hai"; "star adha bahar adha andar"):** a cut-out must never show a flat chopped bottom. Either (a) anchor torso/crowd/bust crops to the frame so their bottom edge sits BELOW y=1920 (the frame crops them, like the references), (b) fade a grounded object's base into a drifting `Mist` band (sm2.tsx; colour = the ground), or (c) show a whole object with its shadow. Spinning chrome stars / gobos sit with their CENTRE ON the frame edge (x=0 or 1080, y near a corner): half outside, half inside, 300-420 px, spin 1.1-1.2 deg/f, 4 cards of every 9.
   breathe, slow push; `idle={0}` only for stars). Chrome stars / gobos sit half off-frame in the corners (260-300 px, spin ±1.1-1.2 °/f, alternate corners). Shot push +8 %, floating heroes, spinning gobos / stars / dashed rings, drifting window light,
   sliding bricks. Reference median frame change = 5 (DdJi).
4. **Lit grounds.** Paper with a radial light, blurred window panes, faint plant shadow, or black flower gobo shadows,
   grid paper, barcode, crop marks. Dark cards: black + red bloom or a spotlight cone, neon glow keys.
5. **One look per film, a DIFFERENT look from the previous film** (EffectCraft: 13 templates + rotation rule in `templates/INDEX.md`; Remotion `LOOKS` in sm.tsx: peach, navy, cream, mono, mint, noir, yellow; tweak the accent per story).
   ≤ 2 faces per card: setup face + key face, plus at most one script/blackletter word per film.
6. **Owner handle on every card:** `tag(y)` in the template (e.g. `@jawadzaheer` for the Jawad Zaheer channel; the account's
   handle from its STRATEGY.md otherwise). Poppins 500, 34 px, ~30 % opacity, bottom centre (y 1660) by default; move it
   to the top (y 180) on cards whose hero fills the bottom; light version on dark cards. Never over a hero, key or chip.
7. **Ending:** a punch card (crowd, spotlight, walking figure) then the CTA / comment keyword the account uses.


**Invention stories:** for the Inventions channel (or any "invention story" request) follow `references/inventions-story.md`: research + script + card table + the TWO prompts (asset sheet + likeness), then STOP; build the whole video when the owner returns the sheet.

## Measured rules v2 (owner 2026-12-12, from 14 reference reels; numbers beat the older notes above)
Voice male Kokoro `am_liam` @1.0 (loudnorm -13.5). Nothing still > 0.5 s (world/hero zoom ≥ 2 %/s or camera travel).
Entries settle in 8-10 f with a fast-out ease and keep drifting; camera/page moves use a soft-start soft-stop ease.
One soft sound per ARRIVING element (1-2 f before it), exits silent, no whoosh by default, music bed always on.
Key word 5-8 % of frame height in a second face (no giant bold), small words 2.5-4 %. ≥ 4 visual events per 10 s.
Three ready looks + kit: `assets/template/looks/` (Ink One-Take, Paper Line, Studio Card). Check with
`scripts/deep.py <qa.mp4> <transcript.json> <outdir>` (settle, zoom, events, sync, text size, SFX, bed).

## Loop: script → plan → asset sheet → build → check (each step has a gate)
0. **Topic + script, only if the owner gave none** (references/script.md): pick the account, a topic not in its video
   log, and write a 12-60 s picture-first script (12-25 s for one idea) (hook → turn → proof → lesson → comment-keyword CTA), every phrase
   with one drawable KEY. Gate: the self-check in script.md. Save `projects/<slug>/script.txt`.
1. **Plan** `plan.md` in the project (format: references/plan.md): one row per phrase with setup / KEY / hero +
   treatment / device / enter → exit, plus Look, faces, assets with licences. Read only the account's STRATEGY.md.
   Think like an art director: each visual must express the KEY through a memorable symbol, surreal metaphor or interaction. A grouped miniature scene is allowed when it forms one clean cutout. Never settle for a generic stock object if a stronger visual idea is available.
2. **Asset-sheet prompt** (references/asset-sheet.md), for the owner's script too: turn the plan's asset-group column into one or more image prompts (one independent visual concept per cell; simple objects and self-contained grouped compositions are both allowed; flat green background, no text; size the grid to actual output resolution), save it as
   `projects/<slug>/sheet/prompt.md` and give it to the owner in a code block (with the script, if you wrote it).
   **This is the one pause.** Start the voice in the background meanwhile:
   `uv run engine/tts.py --file <script.txt> -o projects/<slug>/audio/vo.wav --voice <v> --max-pause 0.35`
   (Jawad Zaheer channel: his cloned voice per `Jawad Zaheer/MASTER_WORKFLOW.md`). Gate: words.json has every word.
3. **Assets.** Resolution gate: source width must be at least 1.3× the intended on-screen display width. Ask for the highest available output and size the grid to the actual resolution; complex grouped concepts need fewer cells or a separate sheet (references/asset-sheet.md). Never rely on aggressive upscaling to rescue a crowded, soft sheet.
   T3 characters: prompt cue "cinematic hyper-detailed 3D character, black chrome armour, copper and red accents, dramatic rim light, standing on soft clouds,
   isolated on flat chroma green #00B140, no text" (references/templates/T3-editorial-king.md). The owner's sheet → `python scripts/split_sheet.py <sheet> rm/<slug>/public/img --names <plan order>`
   → look at index.jpg (whole items, no halo, right names). Anything missing, or the owner says "skip": the owner's
   pack `D:\jawad zaheer\video assets` (vibe-cutter cut-outs), then `engine/asset_hunter.py search|icon|icon3d`
   (references/assets.md), every image through `scripts/prep_cut.py` (`--hard` for sticker/halftone heroes).
   Log credits.json (AI sheet items: `"source": "AI asset sheet (<generator>)"`; realistic people → AI disclosure).
4. **Scaffold:** `python scripts/new_story.py rm/<yyyy-mm-slug> --words .../words.json --audio .../vo.wav --music <bed.mp3>
   --node-modules D:/Desktop/videostudio/rm/2026-12-twitter-odeo/node_modules` (shares node_modules by junction).
5. **Build** `src/Film.tsx` from `assets/template/Film.example.tsx`: copy its pattern card by card. Key everything with
   `say('phrase')` / `at('word')` (punctuation-proof), never hand frame numbers for type.
6. **Check** (all must pass before Studio):
   - `node qa-stills.mjs <mid-frame of each card>` → look at every still: key readable, hero ≥ 55 % width, nothing
     clipped by the 9:16 safe area (top 230 px / bottom 380 px hold no key text), no two cards alike, handle clear of every object.
   - `npx remotion render src/index.ts Main out/qa.mp4 --scale 0.5` (QA only) →
     `python <mgm>/scripts/smooth_check.py out/qa.mp4` must **PASS**.
   - `uv run --with numpy --with pillow python <mgm>/scripts/bar_check.py <a reference reel> out/qa.mp4` → cuts/10s,
     motion, fill, colourful all `ok` (references/style.md lists which reference per look).
7. **Studio:** add a `.claude/launch.json` entry on a free port (`npx remotion studio src/index.ts --port <p> --no-open`),
   `preview_start`, give the owner the link. Update the account's video log. No final render.

## EffectCraft templates (owner 2026-12-13: one reference reel = one exact template, built in EffectCraft, owner watches live and renders)
Plan + method: `D:\Desktop\videostudio\docs\TEMPLATE_MASTERY_PLAN.md`. When the owner works in EffectCraft (default since 2026-12-12) use THIS instead of Remotion:
1. Pick `templates/<id>/` by the ROTATION RULE above (13 built looks, `templates/INDEX.md`; never the same look as the last video). Read its `SPEC.md`, `script-contract.md`; write the script to the contract.
2. Voice (Kokoro am_liam, untouched) -> `words.js`; asset sheet from `asset-sheet.prompt.md` -> `scripts/split_sheet.py` cut-outs (1-px erode + green despill).
3. Build (cream) / for the other 12 looks use `kit/build_look.sh <project> <id>` (ec_core.jsx + look.jsx): concatenate `words.js` + `kit/ec_kit.jsx` + `kit/ec_finish.jsx` (3D camera, grain/vignette/sweep, font trick) + the template's `build.example.jsx` (copy it, change only text/heroes/timings) -> run `step(0..8)` through the CLI bridge
   (`effectcraft-cli script --bridge 9877 file.jsx`, project renderer = software). Kit = persistent motifs (gridPaper, barcode, labels, crops, hairlines, boxFrame, brackets),
   type (`line`, `keyLine`), heroes (`img`, `idle`, `moveTo`, `popCard`), camera (`scene` push-in + `punch`).
4. Gates (all PASS before the owner sees it): stills of the first 3 s + every card (no overlap, nothing clipped, bottom 380 px empty), `motion-graphics-master/scripts/smooth_check.py`,
   `scripts/loudness_stereo.py` (STEREO; mix_check reads mono = 3 dB low), measure vs the reference with `D:\VideoArchive\refs\storymotion\_scripts\deep.py` (`picture()` only works without librosa).
5. Lessons that cost us rounds: never process the voice (no EQ/compress/gate) without the owner's OK; no rings behind every object; no tiny stars/sparkles; sfx only where something lands;
   entries 8-12 f (16 f was wrong); a settled hero must keep moving (`idle`, drift) and a second object must move besides it; check the first 3 s hardest;
   keyLine width model = ExtraBold caps 0.74 em (else long caps words clip the frame); a scythe/tool must not share pixels with the text line.
6. **Owner feedback 2026-12-13 (First Email): SFX budget + objects must be ALIVE.** (a) At most ~8 SFX in 30 s, never two within 0.8 s (`ec_core.sfx()` now skips a sound closer than `SFX_GAP` = 24 f to another): stacked sounds add up and one gets loud, and a 3 s mp3 (`sk-cartoon-pop`) overlapping itself was the culprit. One sound per real event (seal lock, number landing, hop, @ arrival, chime); no sound per key word, per card change or per landing. Prefer short wavs (< 0.3 s).
   (b) A cut-out that pops in and then only bobs is dead. Build every hero with `group()` (ec_core): the object plus anything that must move with it (typing text on a CRT, paper feeding out of a teletype, a seal) sits in ONE full-frame precomp that is placed as ONE 3D layer: it swings in (Y-rotation + rise + blur), then keeps turning (Y/X/Z sway + float, global-time cycles so frame 0 = last frame for the loop). Looks like a turntable; (c) **Every scene must differ**: a decoration (ribbon, line, ring) and a hero entry that repeat the same side/direction on every card read as a copy-paste template. Vary kind, draw side and entry side per card (see `templates/grey-gobo/SPEC.md` variety rule). `scene(..., {push: 1.1})` adds a slow camera push (push = percent per second, NOT a fraction; 0.012 did nothing) on the middle cards (not the loop cards).
   (d) **SFX level (owner 2026-12-14: "sfx ka volume thora zyada rakha kro, har bar bolna na pade"): audible by default.** `sfx(file, fr, db)`: use db -10 to -13 (hero landing / lock -10 to -11, small clicks -12 to -13), never quieter than -14; voice layer stays -1 dB, bed about -25 dB. The budget and the 24 f gap stay; louder comes from level, not from more sounds. Do not ask the owner again.
Measured on the pilot vs the reference (14 s reel): still share 0.2 % vs 16 %, settle 10 f = 10 f, events 3.8 vs 4.8 per 10 s, zoom 1.4 vs 3.5 %/s, drift 17 vs 90 px/s
(our sentences are 2x longer, so scenes are longer; shorter scenes and more punches close the gap).

## Files
- `assets/kit/sm2.tsx`: TypedKey, Hit, Handles (selection box), Ribbon, Hi (highlight bar). `scripts/make_ticks.py`: typing sounds.
- `assets/kit/sm.tsx`: LOOKS, say/at/end, Ground, Flower, Grid, Barcode, Shot, Line, Key, Cut, Disc, Tracks, Arc,
  Ring, Glow, Tape, Spot.
- `assets/template/Film.example.tsx`: "Clients buy attention" (11 cards, peach look, calm dissolves, handle tag,
  quiet SFX); the owner approved it 2026-12-11. `plan.example.md` is its plan. `Film.quiet.example.tsx` is the older
  mono sample (more devices: Flower, Grid, Barcode, Tape, Spot); copy devices from it but keep the new Shot timing.
- `assets/fonts/`: Marcellus, Poppins 500/700/800, Bodoni Moda italic, Pinyon Script, Oswald, Playfair italic,
  UnifrakturMaguntia, Instrument Serif italic (all SIL OFL).
- `scripts/new_story.py` (scaffold; also copies sm2.tsx and generates the typing sounds), `scripts/prep_cut.py` (one cut-out), `scripts/split_sheet.py` (asset sheet →
  many cut-outs + index.jpg). All have `--selfcheck`.
- `references/script.md` (topic + script formula), `references/asset-sheet.md` (image prompt template + split),
- `references/style.md` (exact numbers + proof), `references/plan.md` (plan format + card recipes),
  `references/assets.md` (sources, licences, treatments), `references/niche.md` (what this style fits).

## Legal
Never reuse the reference reels' footage, music, logos or AI images. Owner pack images are the owner's (he supplied
them); stock from Pixabay / Pexels / Wikimedia / Openverse with credits; logos only to identify. Never print `.env`.

## Premium design (owner 2026-12-13, corrected the same day; read before writing ANY prompt or scene)
**Division of labour:** the image generator makes movable assets on flat green #00B140; WE design the final poster, typography, grid, environment, camera and motion in EffectCraft. An asset may be a single object OR a self-contained grouped concept (miniature diorama, character-object interaction, forced perspective, giant-vs-tiny scale, surreal hybrid). The complete group must remain one independently removable cutout inside its cell. A full-frame finished scene, poster, text layout or background plate is still wrong.
**Every topic ends with script + TWO prompts, then STOP:** (1) one or more asset-sheet prompts built from the visual plan (one independently removable concept per cell; simple objects and complex grouped compositions are both allowed), (2) a creator-reference prompt using the owner's attached photo for selected roles/poses when useful. Attach the reference photo when a creator-based cell is requested; preserve identity. The creator is optional in each beat, not forced into every scene. Match item count to the generator's actual resolution; complex compositions get fewer cells or a separate sheet. Templates + quality gates: `references/asset-sheet.md`; check any per-template prompt for conflicts and update it to follow these rules. Also give title, caption lines, hashtags.
- Research + recipes: `references/design-research.md` (premium materials, lighting, palette, surreal composition, miniature scale, forced perspective, cutout feasibility, design-first scene card + checklist).
- Premium finish kit: `kit/ec_finish.jsx` (font trick for variable fonts, real 3D camera `camera3d`, grain + vignette + soft sweep `finish`, loop notes), tested in EffectCraft 0.26 software renderer. Keep type 2D, cut-outs 3D.
- Rules: hero = SYMBOL or clear visual metaphor of the line; grouped miniature/surreal compositions allowed as one cutout; source >= display x 1.3, no CTA ending (never like/share/follow), hard loop (last card = first card's pose + camera, last line completed by the first), ONE in-video question at ~65 % that makes viewers comment their guess, English/USA, am_liam 1.0, 22-32 s, owner exports.
- Worked example: `projects/2026-12-inventions-first-email/` (plan.md = card table, sheet/prompt.md + sheet/likeness_prompt.md = the two prompts).
