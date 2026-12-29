#!/usr/bin/env python3
"""mix.py: the film's sound, built from its event list. Needs numpy and ffmpeg.

  python mix.py <film dir>        reads <dir>/cues.json, writes <dir>/out/mix.wav (render.mjs muxes it), prints the measured levels

cues.json
{ "dur": 13.5,
  "music": {"file": "audio/bed.mp3", "from": 8.983, "db": 0, "fade_out": 0.9},
  "voice": {"file": "audio/vo.wav", "at": 0.4},                                   (optional: the music then sits 14 dB under it)
  "cues": [ {"t": 0.75, "file": "audio/drop.wav", "db": -14, "pan": 0, "semi": 0, "hp": 160, "why": "the drop lands"} ] }
`t` is when the SOUND'S LOUDEST MOMENT is heard, so give the frame of contact, not a start time. `db` is the level of that moment
(50 ms RMS, dBFS): hits -13, clicks and lands -18, ticks -24, air -24. Every cue also opens a 70 ms, 5 dB hole in the music.
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np
SR = 48000

def load(p, semi=0., hp=0):
    af = []
    if hp: af.append(f"highpass=f={hp}")
    if semi: af.append(f"asetrate={round(SR * 2 ** (semi / 12))},aresample={SR}")
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(p), "-ar", str(SR), "-ac", "2", *(["-af", f"aresample={SR}," + ",".join(af)] if af else []), "-f", "f32le", "-"], capture_output=True)
    a = np.frombuffer(r.stdout, np.float32).reshape(-1, 2).astype(np.float64)
    if not len(a): sys.exit(f"cannot read {p}: {r.stderr.decode()[:200]}")
    return a

def rms_env(a, win=.05):
    n = int(win * SR); c = np.cumsum(np.pad((a ** 2).mean(1), (n, 0))); return np.sqrt(np.maximum(c[n:] - c[:-n], 0) / n)

def place(bus, a, start):
    i = int(round(start * SR)); j = max(0, -i); i = max(0, i); n = min(len(a) - j, len(bus) - i)
    if n > 0: bus[i:i + n] += a[j:j + n]

def loud(a):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af", "ebur128=peak=true", "-f", "null", "-"], input=a.astype(np.float32).tobytes(), capture_output=True).stderr.decode()
    t = r[r.rfind("Summary"):]; num = lambda k: float(t.split(k)[1].split()[0]); return num("I:"), num("Peak:")

def limit(a, ceil=.82, look=.004, rel=.09):
    """look-ahead limiter: gain falls before the peak, returns slowly"""
    pk = np.abs(a).max(1); need = np.minimum(1, ceil / np.maximum(pk, 1e-9)); n = int(look * SR)
    pad = np.pad(need, (0, n), constant_values=1); g = np.lib.stride_tricks.sliding_window_view(pad, n + 1).min(1)[:len(need)]
    out, k, v = np.empty_like(g), np.exp(-1 / (rel * SR)), 1.
    for i, x in enumerate(g): v = x if x < v else x + (v - x) * k; out[i] = v
    w = np.hanning(2 * n + 1); w /= w.sum(); out = np.minimum(np.convolve(np.pad(out, n, mode="edge"), w, "valid"), g * 1.02); return a * out[:, None]

def main(d):
    d = Path(d); c = json.loads((d / "cues.json").read_text(encoding="utf-8")); N = int(round(c["dur"] * SR)); notes = []
    music, fx, voice = np.zeros((N, 2)), np.zeros((N, 2)), np.zeros((N, 2)); cues = sorted(c.get("cues", []), key=lambda q: q["t"])
    if m := c.get("music"):
        a = load(d / m["file"]); a = a[int(m.get("from", 0) * SR):][:N]; place(music, a, m.get("at", 0)); I, _ = loud(music); music *= 10 ** ((-17 + m.get("db", 0) - I) / 20)
        f = int(m.get("fade_in", .01) * SR); music[:f] *= np.linspace(0, 1, f)[:, None]; f = int(m.get("fade_out", .8) * SR); music[-f:] *= (np.cos(np.linspace(0, np.pi, f)) * .5 + .5)[:, None]
    if v := c.get("voice"):
        a = load(d / v["file"]); I, _ = loud(a); place(voice, a * 10 ** ((-16 - I) / 20), v.get("at", 0)); e = rms_env(voice, .35); talk = np.convolve((e > .01).astype(float), np.ones(4800) / 4800, "same"); music *= (10 ** (-14 * talk / 20))[:, None]
    dip = np.ones(N); last = {}
    for q in cues:
        a = load(d / q["file"], q.get("semi", 0), q.get("hp", 120)); a = a[:int(q["cut"] * SR)] if "cut" in q else a; e = rms_env(a); k = int(np.argmax(e)); peak = max(0, k / SR - .025)
        a = a * 10 ** (q.get("db", -18) / 20) / max(e[k], 1e-6); f = min(len(a) // 3, int(.06 * SR)); a[-f:] *= np.linspace(1, 0, f)[:, None]; p = q.get("pan", 0); a = a * [np.sqrt(1 - max(0, p) * .8), np.sqrt(1 + min(0, p) * .8)]
        place(fx, a, q["t"] - peak); i = int(q["t"] * SR); w = np.hanning(int(.07 * SR)); s = max(0, i - len(w) // 3); n = min(len(w), N - s)
        if n > 0: dip[s:s + n] = np.minimum(dip[s:s + n], 1 - (1 - 10 ** (-5 / 20)) * w[:n])
        if q["t"] - last.get((q["file"], q.get("semi", 0)), -9) < 2 and not q.get("repeat"): notes.append(f"{q['file']} repeats unchanged within 2 s at {q['t']}: use another take or a `semi`")
        last[(q["file"], q.get("semi", 0))] = q["t"]
    for q in cues:
        if sum(abs(x["t"] - q["t"] - .125) <= .125 for x in cues) > 8: notes.append(f"more than 8 sounds in a quarter second at {q['t']}"); break
    mix = music * dip[:, None] + fx + voice; target = c.get("lufs", -14)
    for _ in range(3): I, _ = loud(mix); mix = limit(mix * 10 ** ((target - I) / 20))
    I, P = loud(mix); (d / "out").mkdir(exist_ok=True); out = d / "out/mix.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "pcm_s24le", str(out)], input=mix.astype(np.float32).tobytes(), check=True)
    fi = loud(fx)[0] if cues else float("nan"); print(f"{out}  {I:.1f} LUFS, true peak {P:.1f} dBTP, {len(cues)} cues, effects alone {fi:.1f} LUFS")
    for n in notes: print("note:", n)
    if P > -1 or abs(I - target) > 1: sys.exit("FAIL: loudness or true peak is out of range")

if __name__ == "__main__":
    if len(sys.argv) < 2 or sys.argv[1] in ("-h", "--help"): sys.exit(__doc__)
    main(sys.argv[1])
