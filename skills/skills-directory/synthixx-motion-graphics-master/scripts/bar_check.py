"""bar_check.py: hold our video up to a reference the user likes, by numbers + one side-by-side board.

usage: python bar_check.py <reference.mp4> <ours.mp4> [-o board.jpg]      (needs ffmpeg, numpy, Pillow)
       python bar_check.py --selfcheck
Measures (both videos, sampled at 4 fps, 270 px wide):
  cuts/10s     hard picture changes per 10 s (pace)
  motion       median frame-to-frame change (how alive the picture is)
  fill         % of the frame that is NOT background (how big the subject plays; flat empty frames score low)
  colourful    Hasler-Süsstrunk colourfulness (a flat grey frame ~0, a rich designed ground 30+)
  palette      5 dominant colours per video (does ours have a designed palette or random colours?)
It does not judge taste. It flags where ours is FAR from the reference (< 0.6x or > 1.6x), which is where to look
on the board first. The reference is the quality bar, not a template: match its finish, not its layout.
"""
import subprocess, sys
from pathlib import Path


def frames(path: str, fps: int = 4, w: int = 270):
    import numpy as np
    probe = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", path],
                           capture_output=True, text=True).stdout.strip().split(",")
    W, H = int(probe[0]), int(probe[1])
    h = int(round(H * w / W / 2) * 2)
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vf", f"fps={fps},scale={w}:{h}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                         capture_output=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3).astype(np.float32)


def stats(F, fps: int = 4) -> dict:
    import numpy as np
    diff = np.abs(np.diff(F.mean(axis=3), axis=0)).mean(axis=(1, 2)) if len(F) > 1 else np.zeros(1)
    cuts = int((diff > max(18.0, 4 * np.median(diff))).sum())
    bgc = np.median(F.reshape(len(F), -1, 3), axis=1)[:, None, None, :]
    fill = float((np.abs(F - bgc).max(axis=3) > 28).mean() * 100)
    rg, yb = F[..., 0] - F[..., 1], 0.5 * (F[..., 0] + F[..., 1]) - F[..., 2]
    colour = float(np.sqrt(rg.std() ** 2 + yb.std() ** 2) + 0.3 * np.sqrt(rg.mean() ** 2 + yb.mean() ** 2))
    q = (F.reshape(-1, 3)[:: max(1, F.size // 3 // 40000)] // 32).astype(int)
    keys, counts = np.unique(q[:, 0] * 64 + q[:, 1] * 8 + q[:, 2], return_counts=True)
    top = keys[np.argsort(-counts)[:5]]
    pal = ["#%02X%02X%02X" % ((k // 64) * 32 + 16, ((k // 8) % 8) * 32 + 16, (k % 8) * 32 + 16) for k in top]
    secs = len(F) / fps
    return {"cuts/10s": cuts / max(secs, 1) * 10, "motion": float(np.median(diff)), "fill": fill, "colourful": colour, "palette": pal, "secs": secs}


def compare(ref: dict, ours: dict) -> list[str]:
    flags = []
    for k in ("cuts/10s", "motion", "fill", "colourful"):
        r, o = ref[k], ours[k]
        ratio = o / r if r > 1e-6 else (1.0 if o < 1e-6 else 9.9)
        tag = "LOW " if ratio < 0.6 else "HIGH" if ratio > 1.6 else "ok  "
        flags.append(f"{tag} {k:<10} ref {r:7.2f}   ours {o:7.2f}   ({ratio:.2f}x)")
    return flags


def board(Fr, Fo, out: Path, n: int = 6):
    from PIL import Image
    import numpy as np
    pick = lambda F: [F[int(i * (len(F) - 1) / (n - 1))] for i in range(n)]
    rows = [np.concatenate(pick(F), axis=1) for F in (Fr, Fo)]
    w = max(r.shape[1] for r in rows)
    rows = [np.pad(r, ((0, 0), (0, w - r.shape[1]), (0, 0))) for r in rows]
    Image.fromarray(np.concatenate(rows, axis=0).astype(np.uint8)).save(out, quality=88)
    print(f"board: {out}  (top = reference, bottom = ours, {n} evenly spaced moments)")


def selfcheck():
    import numpy as np
    flat = np.full((20, 48, 27, 3), 128, np.float32)
    rich = flat.copy(); rich[:, 10:38, 5:22, 0] = 250; rich[::2, :, :, 2] = 40
    a, b = stats(flat), stats(rich)
    assert a["fill"] < 1 and b["fill"] > 30 and b["colourful"] > a["colourful"] + 10, (a, b)
    assert any(x.startswith("HIGH") for x in compare(a, b))
    print("selfcheck ok")


if __name__ == "__main__":
    a = sys.argv[1:]
    if "--selfcheck" in a:
        selfcheck(); sys.exit()
    if len(a) < 2:
        print(__doc__); sys.exit(2)
    out = Path(a[a.index("-o") + 1]) if "-o" in a else Path(a[1]).with_name("bar_board.jpg")
    Fr, Fo = frames(a[0]), frames(a[1])
    r, o = stats(Fr), stats(Fo)
    for line in compare(r, o):
        print(line)
    print(f"palette ref  {' '.join(r['palette'])}\npalette ours {' '.join(o['palette'])}")
    board(Fr, Fo, out)
