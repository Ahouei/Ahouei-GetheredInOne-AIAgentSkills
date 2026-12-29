#!/usr/bin/env python3
"""assets.py: real surfaces, props and skies for the 3D shots. Everything comes from Poly Haven (polyhaven.com), CC0: free, also for client work.

  python assets.py find "wet cobble"            textures, models and skies whose name or tags have the words
  python assets.py get tex:cobblestone_floor_08 model:wooden_crate_01 sky:kloofendal_overcast --film <dir>
                                                fetch now (plate.py also fetches by itself) and write <dir>/CREDITS.md

In a plate script: pbr("cobblestone_floor_08", 240) · model("wooden_crate_01") · s.hdri("kloofendal_overcast"). Files are kept in ~/.cache, shared by all films.
"""
import argparse, hashlib, json, re, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
CACHE, API = Path.home() / ".cache/motion-graphics-master/assets", "https://api.polyhaven.com"
KIND = {"tex": "textures", "model": "models", "sky": "hdris"}
MAPS = {"color": ("Diffuse",), "rough": ("Rough",), "height": ("Displacement",), "metal": ("Metal",), "alpha": ("Alpha",)}

def web(url, tries=3):
    for i in range(tries):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "motion-graphics-master"}), timeout=60).read()
        except Exception as e:
            if i == tries - 1: raise SystemExit(f"cannot download {url}: {e}")
            time.sleep(1 + i)

def save(path, d):
    """one file, checked against the site's own checksum; a file that is already right is not fetched again"""
    if path.exists() and path.stat().st_size == d["size"]: return path
    b = web(d["url"])
    if hashlib.md5(b).hexdigest() != d["md5"]: raise SystemExit(f"{path.name}: the download is damaged, run it again")
    path.parent.mkdir(parents=True, exist_ok=True); tmp = path.with_suffix(path.suffix + ".part"); tmp.write_bytes(b); tmp.replace(path); return path

def listing(kind):
    f = CACHE / f"{kind}.json"
    if not f.exists() or time.time() - f.stat().st_mtime > 30 * 86400: f.parent.mkdir(parents=True, exist_ok=True); f.write_bytes(web(f"{API}/assets?t={KIND[kind]}"))
    return json.loads(f.read_text(encoding="utf-8"))

def fetch(kind, name, res="1k"):
    """tex -> {color, rough, height, …: path} · model -> path of its .blend · sky -> path of its .hdr"""
    if not re.fullmatch(r"[\w-]+", name): raise SystemExit(f"not an asset name: {name}")
    d = CACHE / kind / name; done = d / f"{res}.json"
    if done.exists():
        r = json.loads(done.read_text()); r = {k: d / v for k, v in r.items()}
        if all(p.exists() for p in r.values()): return r if kind == "tex" else r["file"]
    try: files = json.loads(web(f"{API}/files/{name}", 1))
    except SystemExit: raise SystemExit(f"Poly Haven has no {kind} called {name}: python {Path(__file__).name} find \"…\"")
    if kind == "tex":
        jobs = {k: (d / f"{k}_{res}.jpg", files[n][res]["jpg"]) for k, ns in MAPS.items() for n in ns if n in files and "jpg" in files[n].get(res, {})}
    elif kind == "sky": f = files["hdri"][res]["hdr"]; jobs = {"file": (d / f"{res}.hdr", f)}
    else:
        f = files["blend"][res]["blend"]; jobs = {"file": (d / res / f"{name}.blend", f)}; root = (d / res).resolve()
        for rel, x in f.get("include", {}).items():
            p = (root / rel).resolve()
            if root not in p.parents: raise SystemExit(f"unsafe path in {name}: {rel}")
            jobs[rel] = (p, x)
    with ThreadPoolExecutor(6) as ex: list(ex.map(lambda j: save(*j), jobs.values()))
    d.mkdir(parents=True, exist_ok=True); r = {k: v[0] for k, v in jobs.items()}; done.write_text(json.dumps({k: str(p.resolve().relative_to(d.resolve())) for k, p in r.items()})); return r if kind == "tex" else r["file"]

def credit(film, used):
    """add what a film uses to its CREDITS.md. CC0 asks for no credit; the list is so you can prove where everything came from"""
    f = Path(film) / "CREDITS.md"; have = f.read_text(encoding="utf-8") if f.exists() else "# Credits\n\n"
    for kind, name in sorted(used):
        line = f"- {name} ({KIND[kind][:-1]}), Poly Haven, CC0: https://polyhaven.com/a/{name}"; have += "" if line in have else line + "\n"
    f.write_text(have, encoding="utf-8")

def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); s = a.add_subparsers(dest="cmd", required=True)
    f = s.add_parser("find"); f.add_argument("words"); f.add_argument("--max", type=int, default=20); g = s.add_parser("get"); g.add_argument("ids", nargs="+"); g.add_argument("--res", default="1k"); g.add_argument("--film"); a = a.parse_args()
    if a.cmd == "find":
        w = a.words.lower().split()
        for kind in KIND:
            rows = sorted(((-sum(x in (n.replace("_", " ") + " " + " ".join(v.get("tags", []) + v.get("categories", []))).lower() for x in w), -v.get("download_count", 0), n) for n, v in listing(kind).items()))
            for h, _, n in [r for r in rows if -r[0] >= max(1, len(w) - 1)][:a.max]: print(f"{kind}:{n}")
    else:
        ids = [i.split(":", 1) for i in a.ids]
        for i in ids:
            if len(i) != 2 or i[0] not in KIND: sys.exit(f"write tex:name, model:name or sky:name, not {':'.join(i)}")
            print(fetch(*i, a.res))
        if a.film: credit(a.film, {tuple(i) for i in ids})

if __name__ == "__main__": main()
