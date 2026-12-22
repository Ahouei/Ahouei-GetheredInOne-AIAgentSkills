#!/usr/bin/env python3
"""Offline search and profile lookup. Uses only metadata, never invokes skills."""
import argparse
import json
from pathlib import Path
from catalog_data import ROOT, profiles

def load_index():
    return json.loads((ROOT / "docs" / "skills-index.json").read_text(encoding="utf-8"))

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    search = sub.add_parser("search", help="Find skill names and descriptions")
    search.add_argument("query", nargs="?", default="")
    search.add_argument("--tag", action="append", default=[])
    search.add_argument("--kind", choices=["curated", "integration"])
    search.add_argument("--limit", type=int, default=25)
    search.add_argument("--json", action="store_true")
    sub.add_parser("profiles", help="Show available bundles")
    profile = sub.add_parser("profile", help="Show one bundle")
    profile.add_argument("name")
    profile.add_argument("--names", action="store_true", help="Output only folder names, one per line")
    args = parser.parse_args()
    if args.action == "profiles":
        for name, info in profiles().items(): print(f"{name:18s} {len(info['skills']):2d}  {info['title']} — {info['description']}")
        return
    if args.action == "profile":
        info = profiles().get(args.name)
        if info is None: parser.error(f"unknown profile: {args.name!r}; run profiles to list choices")
        if not args.names: print(f"{info['title']}: {info['description']}")
        print("\n".join(info["skills"]))
        return
    index = load_index()
    unknown = set(args.tag) - index["tags"].keys()
    if unknown: parser.error(f"unknown tag(s): {', '.join(sorted(unknown))}")
    if args.limit < 1: parser.error("--limit must be >= 1")
    terms = args.query.casefold().split()
    matched = []
    for record in index["skills"]:
        row = dict(zip(index["fields"], record))
        hay = " ".join([row["folder"], row["name"], row["description"], *row["tags"]]).casefold()
        if args.kind and row["kind"] != args.kind: continue
        if not set(args.tag) <= set(row["tags"]): continue
        if not all(term in hay for term in terms): continue
        matched.append(row)
    if args.json: print(json.dumps({"total_matches": len(matched), "skills": matched[:args.limit]}, ensure_ascii=False, indent=2))
    else:
        print(f"{len(matched)} matches; showing {min(len(matched), args.limit)}")
        for row in matched[:args.limit]:
            print(f"\n{row['folder']}  [{row['kind']}; {', '.join(row['tags'])}]\n  {row['description']}\n  skills/{row['folder']}/SKILL.md")
if __name__ == "__main__":
    main()
