"""beats.py: beat grid for music-led films (launch film, showreel, "no words").

usage: python beats.py music.mp3 [-o beats.json] [--len 20] [--fps 30]
       python beats.py --selfcheck
Writes {bpm, beat_s, offset, beats[], bars[], accents[], start, energy[]}:
  beats   = grid times (s) fitted to the onsets (tempo by autocorrelation, phase by best fit)
  bars    = every 4th beat starting on the strongest phase (downbeats, best guess)
  accents = the strongest real onsets (snap big hits to THESE, not to the grid)
  grid_fit= share of accents within 50 ms of the grid (< 0.6 = don't trust the grid, cut on accents)
  start   = suggested cut-in (a bar line) where the next --len seconds carry the most steady energy
  energy  = RMS per second; sections = [{start, end, level low|mid|high}]; peak = loudest second (the hero moment)
Needs numpy + ffmpeg (decodes any format). Then in the film: beatF(n) = round((start + n*beat_s) * fps).
"""
import argparse, json, subprocess, sys
import numpy as np

SR, HOP, WIN = 22050, 512, 2048


def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


def onset_env(x):
    """spectral flux (log magnitude, positive differences) per hop"""
    n = 1 + max(0, len(x) - WIN) // HOP
    if n < 4:
        return np.zeros(1)
    idx = np.arange(WIN)[None, :] + HOP * np.arange(n)[:, None]
    mag = np.log1p(10 * np.abs(np.fft.rfft(x[idx] * np.hanning(WIN), axis=1)))
    flux = np.maximum(0, np.diff(mag, axis=0)).sum(1)
    flux = np.concatenate([[0], flux])
    flux -= np.convolve(flux, np.ones(16) / 16, "same")  # remove slow loudness drift
    return np.maximum(flux, 0)


def tempo(env, lo=70, hi=180):
    fps = SR / HOP
    ac = np.correlate(env - env.mean(), env - env.mean(), "full")[len(env) - 1:]
    lags = np.arange(len(ac))
    ok = (lags >= fps * 60 / hi) & (lags <= fps * 60 / lo)
    if not ok.any():
        return 120.0
    lag = lags[ok][np.argmax(ac[ok])]
    # parabolic refine for sub-hop precision
    if 0 < lag < len(ac) - 1:
        a, b, c = ac[lag - 1], ac[lag], ac[lag + 1]
        lag = lag + 0.5 * (a - c) / (a - 2 * b + c + 1e-12)
    return 60 * fps / lag


def energy_map(rms, min_len=2):
    """per-second RMS → sections of low / mid / high energy (3 s median: a single hit is an accent, not a section;
    levels relative to the track's loudest) + peak second.
    Plan the film's shape on it: calm shots on low, the build on mid, the hero moment on `peak`."""
    if not len(rms):
        return {"sections": [], "peak": 0}
    p = np.pad(np.asarray(rms, float), 1, mode="edge")
    sm = np.median(np.stack([p[:-2], p[1:-1], p[2:]]), axis=0)
    rel = sm / max(sm.max(), 1e-12)
    lv = ["low" if r < 0.4 else "mid" if r < 0.75 else "high" for r in rel]
    out = []
    for i, l in enumerate(lv):
        if out and out[-1]["level"] == l:
            out[-1]["end"] = i + 1
        else:
            out.append({"start": i, "end": i + 1, "level": l})
    merged = []  # runs shorter than min_len join the run before them (a short first run takes the next run's level)
    for r in out:
        if merged and (r["end"] - r["start"] < min_len or merged[-1]["level"] == r["level"]):
            merged[-1]["end"] = r["end"]
        elif merged and merged[-1]["end"] - merged[-1]["start"] < min_len:
            merged[-1].update(end=r["end"], level=r["level"])
        else:
            merged.append(dict(r))
    return {"sections": merged, "peak": int(np.argmax(sm))}


def analyse(x, length=20.0):
    fps = SR / HOP
    env = onset_env(x)
    dur = len(x) / SR
    lat = WIN / SR  # flux peaks one window after the onset's frame start: shift reported times by it
    t_env = np.arange(len(env)) / fps + lat
    wide = np.maximum.reduce([np.roll(env, s) for s in (-1, 0, 1)])  # ±1 hop tolerance

    def fit(bpm_, e):
        """best phase for this tempo on envelope e and its score (onset energy the grid collects)"""
        p = 60 / bpm_
        best = (-1.0, 0.0)
        for o in np.linspace(0, p, 48, endpoint=False):
            s = e[np.clip(np.round(np.arange(o, dur, p) * fps).astype(int), 0, len(env) - 1)].sum()
            if s > best[0]:
                best = (float(s), float(o))
        return best

    bpm = tempo(env)
    # autocorrelation is only hop-accurate: a 0.5 % tempo error drifts half a beat over 100 s, so refine by grid fit
    # (tolerant envelope for tempo, exact envelope for phase so the phase does not smear over ±1 hop)
    cands = np.arange(bpm * 0.985, bpm * 1.015, 0.02)
    bpm = float(cands[int(np.argmax([fit(b, wide)[0] for b in cands]))])
    period = 60 / bpm
    offset = (fit(bpm, env)[1] + lat) % period
    beats = np.arange(offset, dur, period)
    bi = np.clip(np.round((beats - lat) * fps).astype(int), 0, len(env) - 1)
    phase = int(np.argmax([env[bi[k::4]].sum() for k in range(4)])) if len(bi) >= 8 else 0
    bars = beats[phase::4]
    # accents: local maxima above the 97th percentile, at least half a beat apart
    thr = np.percentile(env, 97)
    peaks = [i for i in range(1, len(env) - 1) if env[i] >= thr and env[i] >= env[i - 1] and env[i] >= env[i + 1]]
    acc = []
    for i in sorted(peaks, key=lambda i: -env[i]):
        if all(abs(t_env[i] - a) > period / 2 for a in acc):
            acc.append(float(t_env[i]))
    # energy per second, then best steady window starting on a bar
    sec = max(1, int(dur))
    rms = [float(np.sqrt(np.mean(x[int(s * SR):int((s + 1) * SR)] ** 2) + 1e-12)) for s in range(sec)]
    best, start = -1.0, float(bars[0]) if len(bars) else 0.0
    for b in bars:
        if b + length > dur:
            break
        w = np.array(rms[int(b):int(b + length)])
        if len(w) and (s := w.mean() - 0.5 * w.std()) > best:
            best, start = s, float(b)
    off = [min((x - offset) % period, period - (x - offset) % period) for x in acc[:24]]
    grid_fit = sum(o < 0.05 for o in off) / max(1, len(off))  # < 0.6: swing/tempo drift, snap hits to accents only
    return {"grid_fit": round(grid_fit, 2), "bpm": round(float(bpm), 2), "beat_s": round(period, 4), "offset": round(offset, 3),
            "beats": [round(float(b), 3) for b in beats], "bars": [round(float(b), 3) for b in bars],
            "accents": sorted(round(a, 3) for a in acc[:24]), "start": round(start, 3),
            "energy": [round(e, 4) for e in rms], "duration": round(dur, 2), **energy_map(rms)}


def selfcheck():
    # synthetic 128 bpm track: kick every beat, louder every bar, starting at 0.3 s, quiet first 8 s
    bpm, dur = 128.0, 40.0
    x = np.zeros(int(SR * dur), np.float32)
    t = np.arange(int(0.05 * SR)) / SR
    kick = (np.sin(2 * np.pi * 60 * t) * np.exp(-t * 40)).astype(np.float32)
    for k, b in enumerate(np.arange(0.3, dur - 0.1, 60 / bpm)):
        i = int(b * SR)
        x[i:i + len(kick)] += kick * (1.0 if k % 4 == 0 else 0.6) * (0.15 if b < 8 else 1.0)
    r = analyse(x, length=20)
    assert abs(r["bpm"] - bpm) < 1.0, r["bpm"]
    assert abs((r["offset"] - 0.3) % r["beat_s"]) < 0.03 or abs((r["offset"] - 0.3) % r["beat_s"] - r["beat_s"]) < 0.03, r["offset"]
    assert r["start"] >= 7.5, r["start"]  # skips the quiet intro
    assert len(r["accents"]) > 0 and r["grid_fit"] > 0.9, r["grid_fit"]
    assert r["sections"][0]["level"] == "low" and r["sections"][-1]["level"] == "high" and r["peak"] >= 8, r["sections"]
    assert analyse(np.zeros(100, np.float32))["bpm"] > 0  # too short: no crash
    print("selfcheck ok")


if __name__ == "__main__":
    if "--selfcheck" in sys.argv:
        selfcheck(); sys.exit()
    ap = argparse.ArgumentParser()
    ap.add_argument("music")
    ap.add_argument("-o", default="beats.json")
    ap.add_argument("--len", type=float, default=20.0)
    a = ap.parse_args()
    r = analyse(load(a.music), a.len)
    json.dump(r, open(a.o, "w"), indent=1)
    print(f"{r['bpm']} bpm, beat {r['beat_s']} s, {len(r['beats'])} beats, cut in at {r['start']} s, "
          f"{len(r['accents'])} accents, grid fit {r['grid_fit']:.0%} -> {a.o}")
