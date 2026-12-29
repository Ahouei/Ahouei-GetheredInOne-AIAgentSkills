#!/usr/bin/env python3
"""sounds.py: free, CC0 recorded effects and real music with beat maps, found by word and fetched one file at a time.

  python sounds.py find "ceramic bowl"            recorded effects first (foley packs), then designed ones
  python sounds.py music --bpm 70-90 --mood lofi   tracks with tempo, energy, where the drums enter
  python sounds.py get <id> [<id> …] --to <film>/audio     downloads, adds a line to <film>/audio/CREDITS.md
  python sounds.py grid <music id> --at 3.0        the `from` that puts the track's drop on that second of the film, and its beat error

Libraries: github.com/Robj1925/free-sfx-library (7,863 files, CC0 / public domain) and github.com/seyedpouramir/alvana-audio
(157 tracks with cue files; five `corporate` ones are CC BY 4.0 and need the credit line that `get` writes).
"""
import argparse, csv, io, json, re, sys, time, urllib.parse, urllib.request
from pathlib import Path
SFX, MUS = "https://raw.githubusercontent.com/Robj1925/free-sfx-library/HEAD/", "https://raw.githubusercontent.com/seyedpouramir/alvana-audio/HEAD/"
CACHE = Path.home() / ".cache/motion-graphics-master"
REAL = re.compile(r"BB_Retail|/bb - |Micro Pack|100-CC0-SFX|100-cc0-sfx-2|water-splash|breaking-falling|kenney_(impact|rpg|casino)|barty-motion|VCSL")   # packs made of recordings
SYNTH = re.compile(r"plinkfx|sfx-kit|soundkit|[Rr]etro|digitalaudio|sci-?fi|warfork|voiceover|[Aa]rcade")

def fetch(url, tries=3):
    for i in range(tries):
        try: return urllib.request.urlopen(url, timeout=60).read()
        except Exception as e:
            if i == tries - 1: sys.exit(f"cannot download {url}: {e}")
            time.sleep(1 + i)

def cached(name, url):
    f = CACHE / name
    if not f.exists() or time.time() - f.stat().st_mtime > 30 * 86400: CACHE.mkdir(parents=True, exist_ok=True); f.write_bytes(fetch(url))
    return f.read_text(encoding="utf-8", errors="replace")

def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); s = a.add_subparsers(dest="cmd", required=True)
    f = s.add_parser("find"); f.add_argument("words"); f.add_argument("--max", type=int, default=25); f.add_argument("--dur", default="0-6")
    m = s.add_parser("music"); m.add_argument("--bpm", default="60-200"); m.add_argument("--mood", default=""); m.add_argument("--max", type=int, default=25)
    g = s.add_parser("get"); g.add_argument("ids", nargs="+"); g.add_argument("--to", required=True)
    r = s.add_parser("grid"); r.add_argument("id"); r.add_argument("--at", type=float, required=True); r.add_argument("--len", type=float, default=16)
    a = a.parse_args()
    if a.cmd == "find":
        lo, hi = map(float, a.dur.split("-")); w = [x.lower() for x in a.words.split()]; rows = []
        for q in csv.DictReader(io.StringIO(cached("sfx.csv", SFX + "CATALOG.csv"))):
            p = q["path"]; hit = sum(x in p.lower() for x in w)
            if hit and lo <= float(q["duration_s"] or 0) <= hi: rows.append((-hit, 0 if REAL.search(p) else 2 if SYNTH.search(p) else 1, p, q["duration_s"]))
        for h, k, p, d in sorted(rows)[:a.max]: print(f"{['recorded', 'unknown ', 'designed'][k]}  {float(d):5.2f} s  {p}")
        if not rows: print("nothing: try the physical event (tap, drop, slide, cloth, bowl, switch)")
    elif a.cmd == "music":
        lo, hi = map(float, a.bpm.split("-"))
        for q in [q for q in json.loads(cached("music.json", MUS + "index.json"))["music"] if lo <= q["bpm"] <= hi and a.mood in q["mood"]][:a.max]: print(f"{q['id']:44} {q['bpm']:5.1f} bpm  {q['intensity']:4}  {q['start']:8} {q['dur']:4.0f} s  {q['lic']}")
    elif a.cmd == "grid":
        d = json.loads(fetch(MUS + a.id + ".json")); drops = d.get("drops") or [d["bars"][0]]; b = 60 / d["bpm"]
        for x in drops:
            o = x - a.at
            if o < 0: continue
            e = [abs(((t - x) / b + .5) % 1 - .5) * b * 1000 for t in d["beats"] if o <= t <= o + a.len]; print(f"drop at {x:.3f} s -> \"from\": {o:.3f}   beat = {b:.4f} s ({d['bpm']} bpm)   worst beat error {max(e):.0f} ms")
    else:
        to = Path(a.to); to.mkdir(parents=True, exist_ok=True); cr = to / "CREDITS.md"; have = cr.read_text(encoding="utf-8") if cr.exists() else "# Sound credits\n\n"
        for i in a.ids:
            if i.startswith("music/"):
                q = next((q for q in json.loads(cached("music.json", MUS + "index.json"))["music"] if q["id"] == i), None) or sys.exit("unknown music id " + i)
                n = i.split("/")[-1] + ".mp3"; (to / n).write_bytes(fetch(MUS + i + ".mp3")); (to / (n[:-4] + ".json")).write_bytes(fetch(MUS + i + ".json")); line = f"- {n}: \"{q['title']}\" by {q['artist']}, {q['lic']}, via alvana-audio"
            else: n = re.sub(r"[^\w.-]+", "_", "_".join(i.split("/")[-2:])); (to / n).write_bytes(fetch(SFX + urllib.parse.quote(i))); line = f"- {n}: {i}, CC0 / public domain, via free-sfx-library"
            have += "" if line in have else line + "\n"; print(to / n)
        cr.write_text(have, encoding="utf-8")

if __name__ == "__main__": main()
