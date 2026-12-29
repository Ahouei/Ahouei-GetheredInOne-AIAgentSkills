---
name: video-editing
description: "Edit real talking footage transcript-first: cut silences and mistakes with a reviewable cut list, retime captions, validate music beats, preflight export. Use for editing recorded video, not code-rendered motion. Auto-trigger PT/EN: editar vídeo, cortar silêncio, footage, edição."
---
# Video Editing

> **Style is not law.** Every style, material, color, layout, motion, format and workflow preference in this skill is a default with tradeoffs, not a universal ban or mandate. The user's explicit request, the subject and the brand decide, and they override any style preference, anti-pattern list or default below: build what was asked, well. If a requested choice costs accessibility, performance, usability or clarity, name the tradeoff once, mitigate it, and follow the user. Hard stops stay hard only for deception and dark patterns, inaccessible or broken results, invented facts, unsafe or unlawful instructions, and passing off others' work or rights. Quality gates measure how well the chosen direction was executed; they never veto the direction itself. Process, research depth, report format, tooling and sequencing in this skill are likewise proportional defaults: the user or project may choose a lighter or heavier route, and the agent discloses what was skipped instead of pretending it happened.

> **No excuses. Do it right the first time.** Verify the actual result before delivering: look at it, run it, measure it. A defect you could have caught by checking is your defect: own it in one plain sentence, fix it, re-verify, and deliver the fixed result. Never deliver broken, placeholder, or unchecked work as done, and never answer a defect report with an apology loop, agreement theater ("you're right, sorry"), or excuses instead of the fix. The report is the fix and its proof, not the apology.

First actions, in order: research and view best references for this format, extract frames/contact sheet, write the grammar and proof before editing. Narration is not proof.

## Transcript is the map
Transcribe with word timestamps. Cut silences and mistakes from the transcript, show a reviewable cut list (EDL) before rendering, preserve speaker meaning, never splice words into claims not said. Retime captions after cuts from the same word data.

## Concrete recipes

### Transcription route (pick a tier, name it in the proof)
**Privacy gate: never send footage or audio to any cloud service without the user's explicit permission naming the provider and the file.** Local is the default; silence is not permission.

Tier 1, local (default). Extract mono 16 kHz audio first, then faster-whisper (CPU-friendly, word timestamps):
```bash
ffmpeg -y -i in.mp4 -vn -ac 1 -ar 16000 audio.wav
python3 -m pip install faster-whisper
python3 - <<'PY'
import json
from faster_whisper import WhisperModel
model = WhisperModel("small", device="cpu", compute_type="int8")  # medium/large-v3 if RAM/GPU allows
segments, info = model.transcribe("audio.wav", language="pt", word_timestamps=True, vad_filter=True)
words = [{"start": w.start, "end": w.end, "word": w.word.strip()} for s in segments for w in s.words]
json.dump(words, open("words.json", "w"), ensure_ascii=False, indent=1)
print(info.language, len(words), "words")
PY
```
Set `language` to the actual spoken language, never leave auto-detect on short clips. Alternative local engine, whisper.cpp (no Python): `git clone https://github.com/ggml-org/whisper.cpp`, `cmake -B build && cmake --build build -j`, `sh ./models/download-ggml-model.sh small`, then `./build/bin/whisper-cli -m models/ggml-small.bin -f audio.wav -l pt -ojf -of transcript` and parse token offsets (milliseconds) from `transcript.json` into the same words list.

Tier 2, cloud API (only through the privacy gate): e.g. OpenAI audio transcriptions (`whisper-1` with `timestamp_granularities=["word"]`), Deepgram, or AssemblyAI. Cost is billed per audio minute: quote the provider's current rate to the user before uploading, never assume a price. Privacy: the audio leaves the machine and is subject to that provider's retention/training terms, which you check and state. Send only the extracted mono audio, never the full video, and strip metadata.

Tier 3, no transcriber available (offline, install refused, tiny clip): manual transcript. Render a waveform (`ffmpeg -i in.mp4 -filter_complex "[0:a]showwavespic=s=1920x240" -frames:v 1 wave.png`), use the silencedetect boundaries below as a timing scaffold, type the transcript listening at 0.75x (or align a user-supplied script/SRT to speech onsets on the waveform), time each caption card to its onset, and verify at 1x. Label it manual in the proof; never claim word-level accuracy you do not have.

### Silence cut: detect, show the EDL, then trim/concat
Detect first and read the boundaries before cutting anything:
```bash
ffmpeg -i in.mp4 -af silencedetect=noise=-35dB:d=0.35 -f null - 2>&1 | grep -E "silence_(start|end)"
```
Keep segments are the inverse of the silences, padded 0.10s each side (breath/room tone), overlaps merged. This script prints the reviewable EDL to stderr and renders the cut (assumes audio+video; for audio-only, drop the `trim`/`[v]` parts):
```python
#!/usr/bin/env python3
import argparse, json, re, subprocess, sys
p = argparse.ArgumentParser(); p.add_argument("src"); p.add_argument("dst")
p.add_argument("--noise", default="-35dB"); p.add_argument("--min-silence", type=float, default=0.35)
p.add_argument("--pad", type=float, default=0.10); a = p.parse_args()
dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries",
    "format=duration", "-of", "csv=p=0", a.src]))
log = subprocess.run(["ffmpeg", "-i", a.src, "-af",
    f"silencedetect=noise={a.noise}:d={a.min_silence}", "-f", "null", "-"],
    capture_output=True, text=True).stderr
sil, start = [], None
for kind, t in re.findall(r"silence_(start|end): ([\d.]+)", log):
    if kind == "start": start = float(t)
    elif start is not None: sil.append((start, float(t))); start = None
if start is not None: sil.append((start, dur))
keeps, cur = [], 0.0
for s, e in sil:
    if s - cur > 0.05: keeps.append((max(0.0, cur - a.pad) if cur else 0.0, min(dur, s + a.pad)))
    cur = max(cur, e)
if dur - cur > 0.05: keeps.append((max(0.0, cur - a.pad), dur))
merged = []
for s, e in keeps:
    if merged and s <= merged[-1][1]: merged[-1] = (merged[-1][0], max(merged[-1][1], e))
    else: merged.append((s, e))
if not merged: sys.exit("no speech kept: loosen --noise/--min-silence")
print("EDL keep:", json.dumps([[round(s, 3), round(e, 3)] for s, e in merged]), file=sys.stderr)
parts, labels = [], ""
for i, (s, e) in enumerate(merged):
    parts.append(f"[0:v]trim={s}:{e},setpts=PTS-STARTPTS[v{i}];"
                 f"[0:a]atrim={s}:{e},asetpts=PTS-STARTPTS[a{i}]")
    labels += f"[v{i}][a{i}]"
fc = ";".join(parts) + f";{labels}concat=n={len(merged)}:v=1:a=1[v][a]"
subprocess.run(["ffmpeg", "-y", "-i", a.src, "-filter_complex", fc, "-map", "[v]", "-map", "[a]",
                "-c:v", "libx264", "-crf", "18", "-c:a", "aac", "-b:a", "192k", a.dst], check=True)
```
Save as `cut_silence.py`, run `python3 cut_silence.py in.mp4 cut.mp4`, show the EDL, and verify with `ffprobe -show_entries format=duration` on both files. Tune `--noise` to the room (noisier room, higher threshold like -30dB) by inspecting the detected boundaries against the waveform, not by guessing.

### Caption retime after cuts
Reuse the EDL keep list: a word's new time is its old time minus the total removed duration before it. Words whose center falls inside a removed gap are dropped and flagged in the EDL review; a word straddling a cut is clamped and checked at 1x.
```python
def retime(words, keeps):  # words: [(start, end, text)], keeps: [(start, end)], original timeline, seconds
    gaps = [(keeps[i][1], keeps[i + 1][0]) for i in range(len(keeps) - 1)]
    def shift(t): return sum(max(0.0, min(e, t) - s) for s, e in gaps)
    return [(round(s - shift(s), 3), round(e - shift(e), 3), w) for s, e, w in words
            if not any(gs <= (s + e) / 2 < ge for gs, ge in gaps)]
```
Then group retimed words into cards (2-4 words vertical, ~42 chars horizontal), emit SRT (`HH:MM:SS,mmm --> HH:MM:SS,mmm`), burn in or mux, and check drift against audio at 1x at the start, middle, and end of the timeline.

### Loudness: two-pass loudnorm, measured on the export
```bash
# Pass 1: measure (JSON gives input_i/input_tp/input_lra/input_thresh + target_offset)
ffmpeg -i cut.mp4 -vn -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null -
# Pass 2: apply, MI=input_i MTP=input_tp MLRA=input_lra MT=input_thresh OFF=target_offset
ffmpeg -y -i cut.mp4 -af loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=$MI:measured_TP=$MTP:measured_LRA=$MLRA:measured_thresh=$MT:offset=$OFF:linear=true -c:v copy -c:a aac -b:a 192k final.mp4
# Verify on the exported file: input_i about -14, input_tp at or under -1.5
ffmpeg -i final.mp4 -vn -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null -
```
If ffmpeg reports it cannot apply linear normalization (source too loud/quiet for the target), it falls back to dynamic: say so in the proof and report the verified numbers, not the target.

## Assembly
Voice first, silences removed, visuals fitted to spoken phrases, B-roll only where it proves or clarifies, music under voice, cuts validated on music beats, loudness at the platform/user target (about -14 LUFS default for social feeds) measured, whole timeline watched before export. Talking-head graphics reserve presenter space and move the mask before collisions.

## Gates
Contact sheet one frame per shot inspected before final render, cropped text, caption drift, jump cuts and audio pops checked, fast preview reviewed before expensive render, preflight format/safe-area/loudness. Credits adapted: Nate Herk herk-edit-kit (MIT original material), Oswald Frame, Felipe Borges. Never vendor card/template libraries.

## Execution defaults (start here, tune only with a reason)

- Ingest: copy originals untouched, work on proxies only if the machine stutters; note source fps/resolution/audio rate and match the timeline to the dominant source, never mix frame rates silently.
- Transcript: word-level timestamps (Whisper or equivalent), language set explicitly, names/terms corrected in a glossary before cutting so captions inherit the fix.
- Silence cut defaults: threshold about -35 dB, gaps over 0.35s trimmed, keep 80-120ms of breath/room tone each side so speech does not sound spliced; tighter only for fast social cuts, named as a style choice.
- Fillers and retakes: remove um/uh and false starts only when meaning and rhythm survive; show every removal in the EDL. Never splice words into a claim not said.
- Jump cuts: cover with punch-in alternating 100% / 112-118% (reframed on the eyes, rule-of-thirds kept), B-roll that proves the sentence, or a designed graphic; bare jump cut every 2 seconds is usually a failed edit unless the format demands it.
- Captions: retimed from the post-cut word data, 2-4 words per card for vertical social or one short line (about 42 characters max) for horizontal, keyword emphasis in the accent only, above platform UI safe zones, checked against audio at 1x, not only in the transcript.
- B-roll and graphics: only where they prove, show, or clarify; talking-head graphics reserve presenter space, mask/position moves before collisions, lower-thirds follow that skill.
- Music: chosen for the subject, beat markers validated by listening (detector output is a draft), cuts on beats where the format is musical, ducked about -12 to -18 dB under voice or sidechained, fades at speech boundaries, licensed or owned, credit recorded.
- SFX: real recordings, not synth beeps. Source free via the Openverse API (`api.openverse.org/v1/audio/`, no key, `license=cc0` first, never NC for commercial, credit in `sfx/CREDITS.md`, license confirmed on the source page), place each by measured peak on the exact cue frame under the voice, deliver a separate SFX track and cue report; a sound no library has is generated in code (earshot) or the cue is cut. Full route in motion-design section 6. Credit: @larasantana.ia (TikTok, 2026).
- Audio finish: denoise lightly before loudness, de-ess/de-pop where needed, two-pass loudnorm to -14 LUFS integrated, true peak at or under -1.5 dBTP, measured on the final exported file (motion-design method); single-pass loudnorm is a guess and fails the gate.
- Color: normalize exposure/white balance across cameras first, one look after; skin tones checked on a still, not by scope alone.
- Vertical balance: reframing for 9:16 keeps eyes near the upper third and designed weight (captions, graphics, subject) through the lower frame; presenter floating at top over dead empty bottom fails, reframe or scale.
- Export defaults: 1080x1920 (9:16) or 1920x1080 (16:9), H.264 yuv420p, CRF 16-18 or platform bitrate, AAC 192k+, faststart, poster/thumbnail frame chosen deliberately, versioned filename, never overwrite the approved export.
- Review loop: fast preview watched whole at 1x with sound before the expensive render; contact sheet one frame per shot; caption drift, cropped text, audio pops, and beat misses listed with timecodes and fixed, then re-watched. Proof shown: EDL, contact sheet, loudness numbers.
- Catalog location: `references/` beside this SKILL.md when installed (the installer copies it into every skill), else the repo-root `references/`, else fetch `https://raw.githubusercontent.com/Ryanabcraft/skills/main/references/<file>`. If none is reachable, say the catalog was not checked and do web research; never claim a catalog check that did not happen.
- Research proportionality: tiny fix, copy tweak, or one component inside an existing system = existing DESIGN.md/brand kit plus 1 viewed reference and a one-line proof; standard page/film = 2-3 references viewed whole; flagship/new identity = 3+ watched whole with grammar. Never zero research for a new visual identity, and never a 19-video corpus for a button. Tier is named in the proof; shrinking the tier to skip work on a big job is a failed run.
- Screenshot plan B, in order: (1) browser screenshot, (2) headless browser/Playwright capture, (3) download the media and extract frames with ffmpeg, (4) an archived reference already viewed that fits. Record each failed attempt. All four failing on a standard/flagship job keeps the stop-and-report block; only the small-task tier below may proceed, with the deviation named in the proof.
- Illustration quality gate: one illustration style system per piece, subject-specific, checked at final size. Blob/corporate-flat illustration is a valid style when chosen deliberately and executed cleanly; mixed styles without intent, broken anatomy/hands, or AI mush at final size fails. If illustration cannot meet the reference bar, use real photo, type, or a clean diagram instead; a weak illustration is worse than none.
