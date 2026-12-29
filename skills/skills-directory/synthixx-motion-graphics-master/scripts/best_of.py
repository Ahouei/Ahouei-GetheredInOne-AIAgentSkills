"""best_of.py: best-of-N for a Weight-3 shot. Renders one still per variant and puts them side by side for the critic.

The plan names the variants on the shot (`- Variants: a <idea>; b <idea>[; c <idea>]`, Weight 3 only, plan_check).
The film reads its variant with the kit's `variant('B3', 'a')` (mg.tsx); in Studio that returns the fallback.
The generator never picks: give the sheet to the critic (agents/critic.md) and write `- Pick: <label> — <why>`.

usage (from the project dir): python best_of.py --shot B3 --frame 240 [--comp Main] [--labels a,b] [--scale 0.5]
       python best_of.py --selfcheck
Writes out/best/<shot>-<label>.png and out/best/<shot>.png (left → right in label order). Needs npx + ffmpeg.
"""
import argparse, json, re, shutil, subprocess, sys
from pathlib import Path

NPX = shutil.which("npx") or "npx"  # npx.cmd on Windows


def labels_from_plan(text: str, shot: str) -> list:
    m = re.search(rf"^###\s+{re.escape(shot)}\b.*?(?=^###\s|\Z)", text, re.M | re.S)
    v = re.search(r"^- Variants:[ \t]*(.*)$", m.group(0), re.M) if m else None
    return [x.split()[0].lower() for x in v.group(1).split(";") if x.strip()] if v else []


def props(shot: str, label: str) -> dict:
    return {"variants": {shot: label}}


def commands(comp, shot, frame, labels, entry="src/index.ts", out=Path("out/best"), scale=0.5):
    stills = [out / f"{shot}-{l}.png" for l in labels]
    cmds = [[NPX, "remotion", "still", entry, comp, str(s), f"--frame={frame}", f"--scale={scale}",
             f"--props={out / f'{shot}-{l}.json'}"] for l, s in zip(labels, stills)]
    cmds.append(["ffmpeg", "-y", "-v", "error", *[a for s in stills for a in ("-i", str(s))],
                 "-filter_complex", f"hstack=inputs={len(labels)}", str(out / f"{shot}.png")])
    return cmds


def selfcheck():
    t = "### B3 · L1 · x\n- Weight: 3\n- Variants: a one; b two\n### B4 · L2 · y\n- Variants: z\n"
    assert labels_from_plan(t, "B3") == ["a", "b"] and labels_from_plan(t, "B4") == ["z"]
    c = commands("Main", "B3", 10, ["a", "b"])
    assert len(c) == 3 and "hstack=inputs=2" in c[-1] and c[0][2] == "still"
    print("selfcheck ok")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    if "--selfcheck" in sys.argv:
        selfcheck(); sys.exit()
    ap = argparse.ArgumentParser()
    ap.add_argument("--shot", required=True); ap.add_argument("--frame", type=int, required=True)
    ap.add_argument("--comp", default="Main"); ap.add_argument("--entry", default="src/index.ts")
    ap.add_argument("--labels", help="default: the shot's Variants in plan.md"); ap.add_argument("--scale", type=float, default=0.5)
    a = ap.parse_args()
    labels = a.labels.split(",") if a.labels else labels_from_plan(Path("plan.md").read_text(encoding="utf-8"), a.shot)
    if not 2 <= len(labels) <= 3:
        sys.exit(f"{a.shot}: need 2 or 3 variants (plan.md '- Variants: a …; b …' on a Weight-3 shot), got {labels}")
    out = Path("out/best")
    out.mkdir(parents=True, exist_ok=True)
    for l in labels:
        (out / f"{a.shot}-{l}.json").write_text(json.dumps(props(a.shot, l)), encoding="utf-8")
    for cmd in commands(a.comp, a.shot, a.frame, labels, a.entry, out, a.scale):
        subprocess.run(cmd, check=True)
    print(f"{out / (a.shot + '.png')}: left → right {', '.join(labels)}. Give it to the critic (not the builder); "
          f"write '- Pick: <label> — <why>' on {a.shot} in plan.md and make that label the variant() fallback.")
