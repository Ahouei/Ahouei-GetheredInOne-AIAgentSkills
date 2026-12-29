#!/usr/bin/env python3
"""Validate an independent critic report against the exact rendered MP4 and frame evidence."""
import argparse
import hashlib
import json
import sys
import tempfile
from pathlib import Path

CATEGORIES = (
    "opening_clarity", "mute_test", "visual_originality", "focal_hierarchy",
    "story_continuity", "depth_and_composition", "motion_quality",
    "typography", "sound", "memorable_payoff",
)


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def evaluate(report):
    errors = []
    scores = report.get("scores", {})
    for category in CATEGORIES:
        if category not in scores:
            errors.append(f"missing critic score: {category}")
            continue
        try:
            score = float(scores[category])
        except (TypeError, ValueError):
            errors.append(f"{category} score must be numeric")
            continue
        if not 1 <= score <= 10:
            errors.append(f"{category} score must be 1–10")

    render_path = Path(str(report.get("render_path", "")))
    if not render_path.is_file() or render_path.suffix.lower() != ".mp4":
        errors.append("critic report must identify an existing rendered MP4")
    elif render_path.stat().st_size < 1024:
        errors.append("critic render is too small to be a valid film")
    else:
        actual_hash = sha256_file(render_path)
        supplied_hash = str(report.get("render_sha256", "")).lower()
        if not supplied_hash:
            errors.append("critic report must include render_sha256 from qa_check.py")
        elif supplied_hash != actual_hash:
            errors.append("critic report hash does not match the current rendered MP4")

    evidence = report.get("evidence")
    if not isinstance(evidence, dict):
        errors.append("critic evidence must be a category-keyed object")
    else:
        for category in CATEGORIES:
            items = evidence.get(category)
            if not isinstance(items, list) or not items:
                errors.append(f"missing frame/timestamp evidence for {category}")
                continue
            for item in items:
                if not isinstance(item, dict):
                    errors.append(f"{category} evidence entries must be objects")
                    break
                has_frame = isinstance(item.get("frame"), int) and item["frame"] >= 0
                has_timestamp = isinstance(item.get("timestamp"), str) and bool(item["timestamp"].strip())
                if not (has_frame or has_timestamp):
                    errors.append(f"{category} evidence needs a non-negative frame or non-empty timestamp")
                    break
                if not str(item.get("observation", "")).strip():
                    errors.append(f"{category} evidence needs an observation")
                    break

    try:
        rounds = int(report.get("repair_round", 0))
    except (TypeError, ValueError):
        rounds = -1
    if rounds not in (0, 1, 2):
        errors.append("repair_round must be 0, 1 or 2")

    if errors:
        return {"errors": errors, "average": None, "minimum": None, "decision": "INVALID"}
    vals = [float(scores[c]) for c in CATEGORIES]
    average, minimum = sum(vals) / len(vals), min(vals)
    if average >= 8 and minimum >= 7:
        decision = "PASS"
    elif rounds < 2:
        decision = "REPAIR"
    else:
        decision = "STOP_AND_DISCLOSE"
    repairs = report.get("repairs")
    if decision != "PASS" or repairs is not None:
        failing = [c for c in CATEGORIES if float(scores[c]) < 7]
        errors = repair_errors(repairs, failing, needed=decision != "PASS")
        if errors:
            return {"errors": errors, "average": None, "minimum": None, "decision": "INVALID"}
    return {"errors": [], "average": round(average, 2), "minimum": minimum, "decision": decision}


SEVERITIES = ("blocker", "major", "minor")


def repair_errors(repairs, failing, needed=True):
    """V11 repair format: every repair says where (frame/timestamp), why, what to change, how bad, and what to re-check.
    A REPAIR/STOP report needs at least one, and every category scored below 7 needs its own."""
    if repairs is None or (isinstance(repairs, list) and not repairs):
        return ["repairs required: list location, cause, fix, severity and regression_checks for each defect"] if needed else []
    if not isinstance(repairs, list):
        return ["repairs must be a list"]
    errors = []
    for i, r in enumerate(repairs):
        if not isinstance(r, dict):
            errors.append(f"repair {i} must be an object")
            continue
        if r.get("category") not in CATEGORIES:
            errors.append(f"repair {i} category must be one of the 10 critic categories")
        loc = r.get("location")
        if not isinstance(loc, dict) or not (
            (isinstance(loc.get("frame"), int) and loc["frame"] >= 0)
            or (isinstance(loc.get("timestamp"), str) and loc["timestamp"].strip())
        ):
            errors.append(f"repair {i} location needs a non-negative frame or a timestamp")
        for key in ("cause", "fix"):
            if not str(r.get(key, "")).strip():
                errors.append(f"repair {i} needs a {key}")
        if r.get("severity") not in SEVERITIES:
            errors.append(f"repair {i} severity must be blocker, major or minor")
        checks = r.get("regression_checks")
        if not isinstance(checks, list) or not checks or not all(str(c).strip() for c in checks):
            errors.append(f"repair {i} needs regression_checks (what to re-run so the fix breaks nothing)")
    covered = {r.get("category") for r in repairs if isinstance(r, dict)}
    errors += [f"category {c} scored below 7 but has no repair" for c in failing if c not in covered]
    return errors


def selfcheck():
    with tempfile.TemporaryDirectory() as folder:
        render = Path(folder) / "draft.mp4"
        render.write_bytes(b"synthetic MP4 placeholder for validator selfcheck" * 100)
        evidence = {
            category: [{"frame": i * 30, "observation": f"observed {category}"}]
            for i, category in enumerate(CATEGORIES)
        }
        report = {
            "render_path": str(render),
            "render_sha256": sha256_file(render),
            "evidence": evidence,
            "repair_round": 0,
            "scores": dict.fromkeys(CATEGORIES, 8),
        }
        assert evaluate(report)["decision"] == "PASS"
        report["scores"]["sound"] = 6
        assert evaluate(report)["decision"] == "INVALID"  # a failing category needs a structured repair
        report["repairs"] = [{"category": "sound", "location": {"frame": 90}, "cause": "hit is late", "fix": "move it to frame 84",
                              "severity": "major", "regression_checks": ["sync_check render"]}]
        assert evaluate(report)["decision"] == "REPAIR"
        report["repair_round"] = 2
        assert evaluate(report)["decision"] == "STOP_AND_DISCLOSE"
        report["render_sha256"] = "0" * 64
        assert evaluate(report)["decision"] == "INVALID"
    print("PASS critic_check selfcheck")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("report", nargs="?")
    parser.add_argument("--selfcheck", action="store_true")
    args = parser.parse_args()
    if args.selfcheck:
        selfcheck()
        return
    if not args.report:
        parser.error("critic report JSON is required")
    result = evaluate(json.loads(Path(args.report).read_text(encoding="utf-8")))
    print(json.dumps(result, indent=2))
    if result["decision"] != "PASS":
        sys.exit(1)


if __name__ == "__main__":
    main()
