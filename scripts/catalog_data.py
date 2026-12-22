"""Read the collection's local metadata, without running any bundled skill."""
from __future__ import annotations
import json
from pathlib import Path
from generate_catalog import collect, parse_frontmatter
import skilltags

ROOT = Path(__file__).resolve().parent.parent
PROFILES = ROOT / "profiles.json"
FIELDS = ["folder", "name", "description", "tags", "kind", "license_signal", "bundled_code"]
CODE_EXTENSIONS = {".py", ".sh", ".bash", ".js", ".mjs", ".cjs", ".ts", ".tsx", ".ps1", ".cmd", ".rb", ".go", ".rs"}

def profiles():
    return json.loads(PROFILES.read_text(encoding="utf-8"))

def catalog():
    data = skilltags.load()
    rows = []
    for folder, name, desc in collect():
        root = ROOT / "skills" / folder
        fm = parse_frontmatter((root / "SKILL.md").read_text(encoding="utf-8", errors="replace"))
        local_license = any(p.is_file() and p.name.lower().startswith(("license", "licence", "copying")) for p in root.iterdir())
        license_signal = "local-file" if local_license else "frontmatter" if fm.get("license") else "review"
        code = any(p.is_file() and p.suffix.lower() in CODE_EXTENSIONS for p in root.rglob("*"))
        rows.append([folder, name, desc, skilltags.tags_for(folder, data), "integration" if folder.endswith("-automation") else "curated", license_signal, code])
    return {"schema_version": 1, "fields": FIELDS, "tags": data["vocabulary"], "profiles": profiles(), "skills": rows}
