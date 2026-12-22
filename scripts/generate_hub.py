#!/usr/bin/env python3
"""Generate the machine-readable skill index and one-file offline browser."""
import json
import re
from catalog_data import ROOT, catalog

def main():
    index = catalog()
    payload = json.dumps(index, ensure_ascii=False, separators=(",", ":"))
    (ROOT / "docs" / "skills-index.json").write_text(payload + "\n", encoding="utf-8")
    template = (ROOT / "docs" / "assets" / "skill-browser.template.html").read_text(encoding="utf-8")
    assert template.count("__SKILLS_INDEX__") == 1
    # Embedded data is never executable; prevent closing script tags from being interpreted as HTML.
    html = template.replace("__SKILLS_INDEX__", payload.replace("<", "\\u003c").replace("&", "\\u0026"))
    (ROOT / "docs" / "skill-browser.html").write_text(html, encoding="utf-8")
    n = len(index["skills"])
    curated = sum(row[4] == "curated" for row in index["skills"])
    counts = ("<!-- collection-stats:start -->\n"
              f"| **{n} skills** | **{curated} curated** | **{n - curated} integrations** | **{len(index['profiles'])} workflow profiles** |\n"
              "|---:|---:|---:|---:|\n"
              f"| {len(index['tags'])} categories | Engineering · Design · AI | Composio/Rube-powered | Pick a focused bundle |\n"
              "<!-- collection-stats:end -->")
    readme = ROOT / "README.md"
    text = readme.read_text(encoding="utf-8")
    updated, count = re.subn(r"<!-- collection-stats:start -->.*?<!-- collection-stats:end -->", counts, text, flags=re.S)
    if count != 1: raise ValueError("README must have exactly one collection-stats block")
    readme.write_text(updated, encoding="utf-8")
    print("wrote docs/skills-index.json and docs/skill-browser.html; refreshed README stats")
if __name__ == "__main__":
    main()
