"""Use-case tags for the skills, read from tags.json at the repository root.

tags.json holds:
  vocabulary  the only allowed tags, each with a one-line meaning
  automatic   folder-name patterns (fnmatch) that get tags without being listed
  skills      hand-picked tags for every other skill, 1 to 3 each
"""
import fnmatch
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TAGS_FILE = ROOT / "tags.json"
MIN_TAGS, MAX_TAGS = 1, 3


def load():
    return json.loads(TAGS_FILE.read_text(encoding="utf-8"))


def tags_for(folder, data):
    if folder in data["skills"]:
        return list(data["skills"][folder])
    for pattern, tags in data.get("automatic", {}).items():
        if fnmatch.fnmatch(folder, pattern):
            return list(tags)
    return []


def problems(folders, data):
    """Return a list of human-readable problems with the tags."""
    out = []
    vocab = data["vocabulary"]
    folders = set(folders)
    for folder in sorted(folders):
        tags = tags_for(folder, data)
        if not tags:
            out.append(f"{folder}: no tags (add it to tags.json)")
            continue
        if not MIN_TAGS <= len(tags) <= MAX_TAGS:
            out.append(f"{folder}: {len(tags)} tags, want {MIN_TAGS} to {MAX_TAGS}")
        if len(set(tags)) != len(tags):
            out.append(f"{folder}: repeated tag")
        for t in tags:
            if t not in vocab:
                out.append(f"{folder}: unknown tag '{t}' (not in the vocabulary)")
    for folder in sorted(set(data["skills"]) - folders):
        out.append(f"tags.json lists '{folder}', but there is no such skill folder")
    used = {t for f in folders for t in tags_for(f, data)}
    for t in sorted(set(vocab) - used):
        out.append(f"vocabulary tag '{t}' is not used by any skill")
    return out
