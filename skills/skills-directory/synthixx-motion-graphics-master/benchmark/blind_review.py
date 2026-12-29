"""blind_review.py: a blind A/B/C page for benchmark films, and unblinding the result.

  python blind_review.py runs -o review              runs/<arm>/<brief>.mp4 -> review/blind.html + review/key.json
  python blind_review.py --score review results.md   results.md holds the copied lines "01-documentary: Y (reason)"
  python blind_review.py --score review results.md --need 3   V11 rule: exit 0 only when `new` was picked on >= 3
  python blind_review.py --selfcheck
"""
import html, json, random, re, shutil, sys
from pathlib import Path


def build(runs, out, seed=None):
    runs, out = Path(runs), Path(out)
    arms = sorted(p.name for p in runs.iterdir() if p.is_dir())
    briefs = sorted({f.stem for a in arms for f in (runs / a).glob("*.mp4")})
    rng = random.Random(seed)
    key, rows = {}, []
    (out / "v").mkdir(parents=True, exist_ok=True)
    for b in briefs:
        have = [a for a in arms if (runs / a / f"{b}.mp4").exists()]
        rng.shuffle(have)
        key[b] = {}
        cells = []
        for label, a in zip("XYZUVW", have):
            dst = out / "v" / f"{b}-{label}.mp4"  # copied so file names don't give the arm away
            shutil.copyfile(runs / a / f"{b}.mp4", dst)
            key[b][label] = a
            cells.append(f'<figure><video src="v/{dst.name}" controls preload="metadata"></video><figcaption>'
                         f'<label><input type="radio" name="{html.escape(b)}" value="{label}"> {label}</label></figcaption></figure>')
        rows.append(f'<section><h2>{html.escape(b)}</h2><div class="row">{"".join(cells)}</div>'
                    f'<input class="why" data-b="{html.escape(b)}" placeholder="why, in a few words"></section>')
    (out / "key.json").write_text(json.dumps(key, indent=1), encoding="utf-8")
    page = ("<!doctype html><meta charset=utf-8><title>Blind review</title><style>body{font:16px system-ui;margin:24px;background:#111;color:#eee}"
            ".row{display:flex;gap:16px;flex-wrap:wrap}video{max-height:60vh;max-width:30vw;background:#000}"
            ".why{width:60%;margin:8px 0 32px;padding:6px}button{font-size:18px;padding:8px 16px}</style>"
            "<h1>Watch each brief with sound, pick the best, say why.</h1>" + "".join(rows) +
            "<button onclick=\"const t=[...document.querySelectorAll('section')].map(s=>{const b=s.querySelector('h2').textContent;"
            "const c=s.querySelector('input[type=radio]:checked');return b+': '+(c?c.value:'-')+' ('+s.querySelector('.why').value+')'}).join('\\n');"
            "navigator.clipboard.writeText(t);this.textContent='Copied'\">Copy result</button>")
    (out / "blind.html").write_text(page, encoding="utf-8")
    return key


def score(review, results_text):
    key = json.loads((Path(review) / "key.json").read_text(encoding="utf-8"))
    wins, lines = {}, []
    for b, pick, why in re.findall(r"^\s*([\w.-]+):\s*([A-Z-])\s*(?:\((.*)\))?\s*$", results_text, re.M):
        arm = key.get(b, {}).get(pick)
        if arm:
            wins[arm] = wins.get(arm, 0) + 1
        lines.append(f"{b}: {arm or 'no pick'}" + (f" ({why})" if why else ""))
    return wins, lines


def verdict(wins, briefs, need, arm="new"):
    """V11 release rule: the owner picks `arm` on at least `need` briefs (README: 3 of the 4 V11 briefs)"""
    n = wins.get(arm, 0)
    return f"{'PASS' if n >= need else 'FAIL'}: {arm} picked on {n}/{briefs} briefs (need {need})"


def selfcheck():
    import tempfile
    t = Path(tempfile.mkdtemp())
    for a in ("none", "old", "new"):
        (t / "runs" / a).mkdir(parents=True)
        for b in ("01-doc", "02-promo"):
            (t / "runs" / a / f"{b}.mp4").write_bytes(a.encode())
    key = build(t / "runs", t / "review", seed=1)
    assert set(key["01-doc"].values()) == {"none", "old", "new"} and len(key) == 2, key
    page = (t / "review" / "blind.html").read_text(encoding="utf-8")
    srcs = re.findall(r'src="([^"]+)"', page)
    assert len(srcs) == 6 and all(re.fullmatch(r"v/0\d-\w+-[XYZ]\.mp4", x) for x in srcs) and 'name="01-doc"' in page, srcs
    new_label = [l for l, a in key["01-doc"].items() if a == "new"][0]
    wins, lines = score(t / "review", f"01-doc: {new_label} (it moves on the words)\n02-promo: - ()")
    assert wins == {"new": 1} and lines[0] == "01-doc: new (it moves on the words)" and lines[1] == "02-promo: no pick", (wins, lines)
    print("selfcheck ok")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    a = sys.argv[1:]
    if not a or a[0] == "--selfcheck":
        selfcheck()
    elif a[0] == "--score":
        w, ls = score(a[1], Path(a[2]).read_text(encoding="utf-8"))
        print("\n".join(ls)); print("wins:", w)
        if "--need" in a:
            v = verdict(w, len(ls), int(a[a.index("--need") + 1]))
            print(v)
            sys.exit(0 if v.startswith("PASS") else 1)
    else:
        out = a[a.index("-o") + 1] if "-o" in a else "review"
        k = build(a[0], out)
        print(f"{out}/blind.html: {len(k)} briefs, key in {out}/key.json (don't open it before judging)")
