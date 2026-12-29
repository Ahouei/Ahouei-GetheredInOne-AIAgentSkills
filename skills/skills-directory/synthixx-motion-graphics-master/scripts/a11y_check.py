"""a11y_check.py: accessibility gate for a rendered film: flashes, captions when the user asked for them (--captions), and (with --theme) text contrast.

usage: python a11y_check.py out/final.mp4 [--project .] [--words public/audio/words.json] [--captions] [--theme name]
       python a11y_check.py --selfcheck
Flash (WCAG 2.3.1, general-flash approximation): a transition is a frame-to-frame change in relative luminance of
>= 0.1 where the darker state is < 0.8, on >= 25 % of the frame; a flash is a pair of opposing transitions; more than
3 flashes in any 1 s window FAILs. Captions (V13: off by default): with --captions a voiced film needs <Captions> in the film's own code or
an .srt/.vtt file. Contrast: --theme runs theme_check.py on the project's src/themes.json.
Needs numpy + ffmpeg.
"""
import argparse, subprocess, sys
from pathlib import Path
import numpy as np

SKILL = Path(__file__).resolve().parent.parent
KIT = SKILL / "assets" / "kit"
STEP, DARK, AREA, LIMIT = 0.1, 0.8, 0.25, 3


def rel_lum(rgb: np.ndarray) -> np.ndarray:
    """sRGB uint8 (..., 3) → relative luminance 0..1 (WCAG)"""
    c = rgb.astype(float) / 255
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return c @ np.array([0.2126, 0.7152, 0.0722])


def flashes(lum: np.ndarray, fps: float) -> int:
    """max flashes in any 1-s window; lum = frames x pixels of relative luminance.
    shortcut: frame-to-frame steps only; a flash ramped over several frames in steps < 0.1 is missed (rare above 30 fps
    for full black-white swings); upgrade to per-pixel extreme tracking if a real strobe slips through."""
    if len(lum) < 2:
        return 0
    a, b = lum[:-1], lum[1:]
    dark_ok = np.minimum(a, b) < DARK
    up = ((b - a >= STEP) & dark_ok).mean(1) >= AREA
    down = ((a - b >= STEP) & dark_ok).mean(1) >= AREA
    times, last = [], 0
    for i, (u, d) in enumerate(zip(up, down)):
        s = 1 if u else -1 if d else 0
        if s and s != last:  # a run of same-direction steps is one transition
            times.append(i + 1)
        last = s or last
    times = np.array(times)
    win = int(round(fps))
    return max((int(((times >= t) & (times < t + win)).sum()) // 2 for t in times), default=0)


def captions_ok(project: Path, words, asked: bool = False) -> bool:
    """V13: motion graphics ship without captions; only when the user asked for them (--captions) must a voiced film have them"""
    if not words or not asked:
        return True
    p = Path(project)
    src = p / "src"
    for f in (src.rglob("*.tsx") if src.is_dir() else []):
        if not (KIT / f.relative_to(src)).exists() and "<Captions" in f.read_text(encoding="utf-8"):
            return True
    subs = [f for d in (p, p / "out", p / "public") if d.is_dir()  # not node_modules: tens of thousands of files
            for f in (d.glob("*") if d == p else d.rglob("*")) if f.suffix in (".srt", ".vtt")]
    return bool(subs)


def wh(probe: str):
    """ffprobe 'W,H' (some files add a trailing comma for side data)"""
    w, h = probe.strip().split(",")[:2]
    return int(w), int(h)


def decode(video):
    w, h = wh(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                              "-of", "csv=p=0", video], capture_output=True, text=True, check=True).stdout)
    fr = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=avg_frame_rate",
                         "-of", "csv=p=0", video], capture_output=True, text=True, check=True).stdout.strip().split(",")[0]
    n, d = (float(x) for x in fr.split("/")) if "/" in fr else (float(fr), 1.0)
    sw, sh = 64, max(2, int(round(64 * h / w / 2)) * 2)
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", video, "-vf", f"scale={sw}:{sh}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                         capture_output=True, check=True).stdout
    return rel_lum(np.frombuffer(raw, np.uint8).reshape(-1, sh * sw, 3)), n / d


def selfcheck():
    on = ((np.arange(60) // 3) % 2).astype(float)  # 5 Hz full-frame strobe at 30 fps
    assert flashes(np.repeat(on[:, None], 10, 1), 30) >= 4
    assert flashes(np.repeat((np.linspace(0, 1, 30) ** 2.2)[:, None], 10, 1), 30) == 0
    assert abs(rel_lum(np.array([255, 0, 0], np.uint8)) - 0.2126) < 1e-3
    assert captions_ok(Path("."), None)
    print("selfcheck ok")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    if "--selfcheck" in sys.argv:
        selfcheck(); sys.exit()
    ap = argparse.ArgumentParser()
    ap.add_argument("video"); ap.add_argument("--project", default="."); ap.add_argument("--words"); ap.add_argument("--theme")
    ap.add_argument("--captions", action="store_true", help="the user asked for captions: a voiced film must carry them")
    a = ap.parse_args()
    lum, fps = decode(a.video)
    n = flashes(lum, fps)
    cap = captions_ok(Path(a.project), a.words, a.captions)
    bad = n > LIMIT or not cap
    print(f"{'FAIL' if n > LIMIT else 'PASS'}: flashes {n} in the worst 1 s (limit {LIMIT}, WCAG 2.3.1)")
    print(f"{'PASS' if cap else 'FAIL'}: captions {'present, or off (default: on only when the user asks)' if cap else 'missing on a voiced film: add <Captions> (captions.tsx) or an .srt'}")
    if a.theme:
        r = subprocess.run([sys.executable, str(SKILL / "scripts" / "theme_check.py"), str(Path(a.project) / "src" / "themes.json"),
                            "--theme", a.theme], capture_output=True, text=True)
        print(r.stdout.strip().splitlines()[-1] if r.stdout.strip() else r.stderr.strip())
        bad = bad or r.returncode != 0
    sys.exit(1 if bad else 0)
