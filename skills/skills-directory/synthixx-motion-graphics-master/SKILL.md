---
name: motion-graphics-master
description: Use when someone gives a topic, a script, a voice-over or raw footage and wants a finished video - motion-graphics explainer, documentary or history story, product promo, story Short/Reel, talking-head or interview edit (9:16 or 16:9) - or asks for "motion graphic video", "animated explainer", "scene plan", "storyboard", "B-roll", "make it look like this reference", or complains a video looks flat, boring, generic, AI-made, not smooth or not premium. Also for a before/after "raw vs edited" showcase for an editing service, and for building a reusable style profile from reference videos.
license: MIT
compatibility: Agent Skills standard (Claude Code, Codex, Gemini CLI, Cursor…). Needs a shell, Node 18+, Python 3.10+, ffmpeg and Chrome; Blender for 3D shots, which start.py installs. Image input recommended for QA. No paid API required.
---

# Motion graphics master

You are the director. The user gives a topic, script, voice, reference or footage; you deliver a finished film with sound. S = this skill's folder.

**What makes these films good:** one real object that carries the whole story without a cut, every size, colour, time and curve decided
before any code, one photoreal shot, true motion blur, a recorded sound on every contact, and looking at real frames until nothing is wrong.

## Route
| The user wants | Do |
|---|---|
| a product, app, brand, launch, promo, teaser, loop, showreel or concept film; a "viral" 10-20 s vertical; "like this reference" | **the film engine**: the six steps below |
| "turn my sketch into a video" (a photo of pencil panels) | the film engine; the sketch is the storyboard: keep its panels, order and words |
| the same with a voice-over | the film engine; make the voice first (`S/scripts/voice.py` or the user's), time the shots to `words.json`, put it under `voice` in `cues.json` |
| an explainer or documentary over 30 s that a narrator leads; talking-head or raw-footage edits; before/after showcases; Synthixx Studio or Remotion by name | `references/classic-pipeline.md` |

First read the nearest `taste/verdicts.md` (project folder, then its parents, else this skill's) and run `python S/scripts/memory.py recall`: the user's
past reactions beat every default here. Light ground unless the user or the story asks for dark. Reply in the user's language, briefly.

## The six steps
0. **Ready the machine** once: `python S/film/start.py doctor --fix`, then `python S/film/start.py machine`. It times this computer and answers 2D, MIXED (2D with one 3D shot of 2-3 s) or 3D.
   Plan the film to that answer and tell the user the minutes. Never spend their hours on 3D they did not ask for: 2D is not second best, it needs a stronger idea. Then `python S/film/start.py new <film>`.
1. **Spec.** Read `references/film-spec.md` and the worked example `film/barish/spec.md`. Write `<film>/spec.md`: hero and its chain of states, tempo and
   where the music's drop lands, colours, shots with `From:`, `Picture:` in px, events on beats with curves and sounds.
   Gate: `python S/scripts/spec_check.py <film>/spec.md` = PASS.
2. **Yes.** Show the user the story in one line, a rough sketch page with one panel per shot, and one short line for each. Build after they agree. If they said
   "do everything" or cannot answer, carry on and say which idea you took.
3. **Hero shot.** Read `references/film-engine.md`. Build the one real 3D shot first (`film/plate.py`; see `film/barish/plate_lane.py`), judge it on 3-4 stills,
   then render it in the background. When the answer was 2D, the hero shot is a 2D one: a ground of your own, real type at real size, one object with one light. A strong 2D frame beats a weak 3D one.
4. **Film.** `film.mjs` + `cues.json`, built from `film/parts.js` (phones, notifications, rows, chat, charts, icons, morphing hero) before drawing anything new. Look at `--sheet`, then at `--strip` for every handoff, then at three full-size `--still`s. Fix what you see.
5. **Render once**, then check the mp4: `python S/scripts/smooth_check.py`, `mix_check.py`, `motion_check.py`, and a fresh contact sheet from the file itself.
   First show the film live with `--preview` and wait for their OK; many like to start the final render themselves, so give them the command; where they cannot open localhost, send the sheet and a
   `--scale 0.5` draft instead.
6. **Deliver** the mp4, the corrected `spec.md` (it reproduces the film: check it with `--cues cues.json`), and `audio/CREDITS.md`. Say in one line what you would
   still improve. When the user reacts, add one line to `taste/verdicts.md`.

## Look at every frame you judge
For each frame on the sheet say in one sentence what a stranger sees. Redo the shot if any answer is no:
- Is one thing clearly the subject, 45-90 % of the width, and is it the hero or born from it?
- Would this frame work with the sound off, and is it better than a slide with that headline?
- Does it have one light, real depth or a real surface, and one accent colour?
- Are the words real, few, inside y 240-1600 and x 60-1020 (9:16), and not covered?
- On the strips: does anything pop, freeze, swap for a frame, or arrive from nowhere?

## Rules
- **Real things are real.** Products, logos, people and places come from the user, `S/scripts/logo.py`, licensed files or a proper 3D model. Never a CSS
  lookalike, invented numbers, or a claim without a source. Client work uses a brand's marks only with that client's right to them.
- **The user's words and picture win** over every default. Never rewrite a supplied script or re-voice their audio.
- **Honest checks.** A gate that did not run is NOT RUN. Fix the picture, never the threshold. After three rounds, stop and say what is still weak.
- **Original.** Learn a reference's grammar; never copy its composition, copy, characters or a paid prompt.
- Gates measure mechanics (loudness, freezes, blur). Only looking tells you if it is good.

## Files
- `film/`: `start.py` (setup, new film), `film.js` (curves, springs, type, liquid, plates), `parts.js` (ready UI, icons, charts), `render.mjs` (sheet, strip, still, preview, film), `plate.py` (Blender Cycles shots: objects, materials, four light set-ups), `assets.py` (free real surfaces, props, skies by name), `people.py` (a real walking person), `mix.py`, `sounds.py`
  (CC0 recorded effects, music with beat maps), `barish/` (complete example: spec, film, 3D scene, cues).
- `references/film-spec.md` (how to write the spec), `references/film-engine.md` (build order, API, what went wrong before), `references/motion-language.md` (how
  pro motion moves), `references/taste.md` (what reads as AI-made), `references/sound.md`, `references/style-profile.md` (learn a look from references).
- `references/classic-pipeline.md`: the voice-led and footage pipeline with its storyboard, Remotion kit, Studio engine and all its gates.

## When something is missing
| Missing | Do instead |
|---|---|
| Blender (`bpy`) will not install | an image or clip the user makes from your prompt (`references/ai-asset-sheets.md`), or a macro photo with a licence; say which |
| image input (you cannot see frames) | build the sheet, tell the user the visual check was not done and what to look at |
| network | the user's files; the example's sounds in `film/barish/audio` |
| time or a slow machine | shorten the 3D shot, never drop the looking |
