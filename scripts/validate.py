#!/usr/bin/env python3
"""Sanity-check every skill: SKILL.md exists, has frontmatter with a description, no broken symlinks,
and 1 to 3 use-case tags from the vocabulary in tags.json.

Exit code is non-zero if any check fails. `shared/` is a support folder, not a skill, and is exempt.
"""
import re
import sys
from pathlib import Path

import skilltags
import json

SKILLS = Path(__file__).resolve().parent.parent / "skills"
SUPPORT = {"shared"}


def main():
    problems, count, folders = [], 0, []
    for d in sorted(SKILLS.iterdir()):
        if not d.is_dir() or d.name in SUPPORT:
            continue
        count += 1
        folders.append(d.name)
        f = d / "SKILL.md"
        if not f.is_file():
            problems.append(f"{d.name}: missing SKILL.md")
            continue
        text = f.read_text(encoding="utf-8", errors="replace")
        m = re.match(r"---\s*\n(.*?)\n---", text, re.S)
        if not m:
            problems.append(f"{d.name}: no frontmatter")
        elif not re.search(r"^description:", m.group(1), re.M):
            problems.append(f"{d.name}: frontmatter has no description")
        for p in d.rglob("*"):
            if p.is_symlink() and not p.exists():
                problems.append(f"{d.name}: broken symlink {p.relative_to(d)}")
    problems += skilltags.problems(folders, skilltags.load())
    # Profiles may reference real skills only, with no duplicate entries.
    root = SKILLS.parent
    try:
        profiles = json.loads((root / "profiles.json").read_text(encoding="utf-8"))
        for name, profile in profiles.items():
            selected = profile.get("skills", [])
            if not selected or len(selected) != len(set(selected)):
                problems.append(f"profile {name}: empty or duplicate entries")
            for selected_name in selected:
                if selected_name not in folders: problems.append(f"profile {name}: unknown skill {selected_name}")
    except (OSError, ValueError, TypeError) as exc:
        problems.append(f"invalid profiles.json: {exc}")
    for p in problems:
        print("FAIL", p)
    print(f"checked {count} skills, {len(problems)} problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
