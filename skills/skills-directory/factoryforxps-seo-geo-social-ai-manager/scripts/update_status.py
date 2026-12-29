#!/usr/bin/env python3
"""Validate and apply ONE status transition to a brand project's tracker.csv.

Enforces the state machine, requires a real public URL for created/completed profiles,
requires explicit human approval before PUBLISHED_TO_SCHEMA, and refuses notes that
look like credentials / OTPs.
"""
import argparse
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common  # noqa: E402

NEEDS_URL = {"CREATED", "PROFILE_COMPLETED", "VERIFIED", "PUBLISHED_TO_SCHEMA"}


def find_row(rows, key):
    key_l = (key or "").strip().lower()
    for row in rows:
        if row.get("platform_id", "").lower() == key_l:
            return row
    for row in rows:
        if row.get("platform_id", "").lower().replace("-", " ") == key_l.replace("-", " ") or row.get("platform_id", "").lower() == key_l.replace(" ", ""):
            return row
    for row in rows:
        if row.get("platform", "").lower() == key_l:
            return row
    return None


def parse_args(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("project_dir")
    p.add_argument("--platform", required=True, help="platform_id or platform name, e.g. facebook")
    p.add_argument("--status", required=True, help="target status: " + ", ".join(common.STATUSES))
    p.add_argument("--policy", choices=sorted(common.POLICY_VALUES), help="automation_policy")
    p.add_argument("--profile-url", help="real public profile URL (http/https)")
    p.add_argument("--verification-method", help="how the public profile was verified")
    p.add_argument("--sameas", choices=sorted(common.SAMEAS_VALUES), help="sameAs_status")
    p.add_argument("--approval", choices=sorted(common.APPROVAL_VALUES), help="human_approval")
    p.add_argument("--next-action", help="next concrete step")
    p.add_argument("--error-reason", help="why BLOCKED / FAILED")
    p.add_argument("--note", help="free-text note (no secrets)")
    p.add_argument("--credential-ref", help="reference only, e.g. 1password:item/xyz; never the secret")
    return p.parse_args(argv)


def main(argv=None):
    a = parse_args(argv)
    common.load_brand(a.project_dir)  # fail early if project is missing
    tp = common.tracker_path(a.project_dir)
    if not os.path.exists(tp):
        sys.exit(f"ERROR: {tp} not found")
    rows = common.read_tracker(tp)
    row = find_row(rows, a.platform)
    if row is None:
        sys.exit(f"ERROR: unknown platform '{a.platform}'. Check tracker.csv / references/platforms.md")

    new = (a.status or "").strip().upper()
    if new not in common.STATUSES:
        sys.exit(f"ERROR: unknown status '{a.status}'. Valid: {', '.join(common.STATUSES)}")
    cur = (row.get("registration_status") or "DISCOVERED").strip().upper()
    if cur not in common.STATUSES:
        cur = "DISCOVERED"
    allowed = sorted(common.TRANSITIONS.get(cur, set()))
    if new != cur and new not in common.TRANSITIONS.get(cur, set()):
        sys.exit(f"ERROR: illegal transition {cur} -> {new}. Allowed next from {cur}: {', '.join(allowed) or '(none)'}")

    for label in ("note", "next_action", "error_reason", "verification_method", "credential_ref"):
        val = getattr(a, label)
        if val and common.looks_like_secret(val):
            sys.exit(
                f"ERROR: --{label.replace('_', '-')} looks like it contains a password/OTP/cookie. "
                "Store only a credential reference (e.g. 1password:item/xyz)."
            )

    updates = {}
    if a.policy:
        updates["automation_policy"] = a.policy
    if a.profile_url:
        if not common.is_http_url(a.profile_url):
            sys.exit("ERROR: --profile-url must be a real public URL starting with http:// or https://")
        if "example.com" in a.profile_url.lower() or "示例" in a.profile_url:
            sys.exit("ERROR: --profile-url looks like a placeholder; report only real URLs returned by the browser")
        updates["profile_url"] = a.profile_url.strip()
    if a.verification_method:
        updates["verification_method"] = a.verification_method.strip()
    if a.sameas:
        updates["sameAs_status"] = a.sameas
    if a.approval:
        updates["human_approval"] = a.approval
    if a.next_action:
        updates["next_action"] = a.next_action.strip()
    if a.error_reason:
        updates["error_reason"] = a.error_reason.strip()
    if a.credential_ref:
        updates["credential_ref"] = a.credential_ref.strip()
    if a.note:
        old = row.get("notes", "")
        updates["notes"] = (old + " | " + a.note.strip()) if old else a.note.strip()

    prospective = dict(row)
    prospective.update(updates)

    if new in NEEDS_URL and not common.is_http_url(prospective.get("profile_url", "")):
        sys.exit(f"ERROR: status {new} requires --profile-url (or an existing profile_url) with a real public http(s) URL")
    if new == "VERIFIED" and not (prospective.get("verification_method") or "").strip():
        sys.exit("ERROR: VERIFIED requires --verification-method (how you confirmed the public profile)")
    if new == "PUBLISHED_TO_SCHEMA":
        if (prospective.get("human_approval") or "").lower() != "approved":
            sys.exit("ERROR: PUBLISHED_TO_SCHEMA requires --approval approved (site owner confirmed)")
        if (prospective.get("sameAs_status") or "").lower() != "published":
            sys.exit("ERROR: PUBLISHED_TO_SCHEMA requires --sameas published")
    if new in {"BLOCKED", "FAILED"} and not (prospective.get("error_reason") or "").strip():
        sys.exit(f"ERROR: status {new} requires --error-reason")

    row.update(updates)
    row["registration_status"] = new
    row["last_checked"] = common.today()
    if new not in {"BLOCKED", "FAILED"}:
        row["error_reason"] = ""
    if new in {"IN_PROGRESS", "CREATED", "PROFILE_COMPLETED", "VERIFIED"}:
        row["date"] = common.today()

    common.write_tracker(tp, rows)
    record = {
        "ts": common.now_iso(),
        "event": "status",
        "platform_id": row.get("platform_id", ""),
        "from": cur,
        "to": new,
        "profile_url": row.get("profile_url", ""),
        "note": a.note or "",
        "error_reason": row.get("error_reason", ""),
    }
    with open(os.path.join(a.project_dir, "history.log"), "a", encoding="utf-8") as f:
        f.write(json.dumps(record, ensure_ascii=False) + "\n")

    tail = f"  {row['profile_url']}" if row.get("profile_url") else ""
    print(f"OK  {row.get('platform', row.get('platform_id'))}: {cur} -> {new}{tail}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
