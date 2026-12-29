#!/usr/bin/env python3
"""Shared helpers for seo-geo-social-Ai-manager scripts. Python standard library only."""
from __future__ import annotations

import csv
import json
import os
import re
import tempfile
from datetime import datetime, timezone

VERSION = "1.2.0"

TRACKER_FIELDS = [
    "tier",
    "platform",
    "platform_id",
    "entry_url",
    "account_type",
    "automation_policy",
    "registration_status",
    "profile_url",
    "verification_method",
    "last_checked",
    "error_reason",
    "next_action",
    "human_approval",
    "sameAs_status",
    "credential_ref",
    "date",
    "notes",
]

STATUSES = [
    "DISCOVERED",
    "ELIGIBILITY_CHECKED",
    "READY",
    "MANUAL_REQUIRED",
    "IN_PROGRESS",
    "CREATED",
    "PROFILE_COMPLETED",
    "VERIFIED",
    "PUBLISHED_TO_SCHEMA",
    "BLOCKED",
    "SKIPPED",
    "FAILED",
]

# Allowed forward transitions. "BLOCKED / SKIPPED / FAILED" are branch states that
# can only re-enter through re-checking eligibility or resuming work.
TRANSITIONS = {
    "DISCOVERED": {"ELIGIBILITY_CHECKED", "SKIPPED", "BLOCKED"},
    "ELIGIBILITY_CHECKED": {"READY", "MANUAL_REQUIRED", "SKIPPED", "BLOCKED"},
    "READY": {"IN_PROGRESS", "MANUAL_REQUIRED", "BLOCKED", "SKIPPED"},
    "MANUAL_REQUIRED": {"IN_PROGRESS", "BLOCKED", "SKIPPED"},
    "IN_PROGRESS": {"CREATED", "BLOCKED", "FAILED"},
    "CREATED": {"PROFILE_COMPLETED", "BLOCKED", "FAILED"},
    "PROFILE_COMPLETED": {"VERIFIED", "IN_PROGRESS", "FAILED"},
    "VERIFIED": {"PUBLISHED_TO_SCHEMA", "PROFILE_COMPLETED"},
    "PUBLISHED_TO_SCHEMA": {"VERIFIED"},
    "BLOCKED": {"ELIGIBILITY_CHECKED"},
    "FAILED": {"IN_PROGRESS"},
    "SKIPPED": {"ELIGIBILITY_CHECKED"},
}

POLICY_VALUES = {"yes", "limited", "no", "manual_only"}
APPROVAL_VALUES = {"approved", "pending", "no"}
SAMEAS_VALUES = {"eligible", "pending", "published", "excluded", "no"}

# Fields that must never be written into shared project files.
SECRET_PATTERNS = [
    re.compile(p, re.I)
    for p in (
        r"password",
        r"passwd",
        r"\bpwd\b",
        r"\botp\b",
        r"验证码",
        r"2fa\s*code",
        r"recovery\s*code",
        r"backup\s*code",
        r"cookie",
        r"session[_-]?id",
        r"bearer\s+[a-z0-9._-]{10,}",
    )
]


def now_iso() -> str:
    """UTC timestamp, e.g. 2026-12-18T13:50:00Z."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def today() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def looks_like_secret(text: str) -> bool:
    return any(p.search(text or "") for p in SECRET_PATTERNS)


def is_http_url(url: str) -> bool:
    return bool(re.match(r"^https?://[^\s]+$", (url or "").strip(), re.I))


def normalize_url(url: str) -> str:
    """Lowercase scheme/host, drop fragment and trailing slash. For dedupe only."""
    url = (url or "").strip()
    if not url:
        return ""
    if not re.match(r"^https?://", url, re.I):
        url = "https://" + url
    url = url.split("#")[0]
    m = re.match(r"^(https?://)([^/]+)(.*)$", url, re.I)
    if m:
        url = m.group(1).lower() + m.group(2).lower() + m.group(3)
    return url.rstrip("/")


def domain_of(url: str) -> str:
    m = re.match(r"^https?://([^/?#:]+)", (url or "").strip(), re.I)
    return m.group(1).lower() if m else ""


def load_brand(project_dir: str) -> dict:
    path = os.path.join(project_dir, "brand.json")
    if not os.path.exists(path):
        raise SystemExit(
            f"ERROR: {path} not found. Run scripts/init_brand.py first."
        )
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def brand_value(brand: dict, key: str):
    field = (brand.get("fields") or {}).get(key) or {}
    return field.get("value")


def tracker_path(project_dir: str) -> str:
    return os.path.join(project_dir, "tracker.csv")


def read_tracker(path: str):
    with open(path, newline="", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        rows = []
        for raw in reader:
            row = {(k or "").strip(): (v or "").strip() for k, v in raw.items() if k}
            rows.append(row)
    return rows


def write_tracker(path: str, rows, fields=None):
    fields = fields or TRACKER_FIELDS
    with open(path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
        writer.writeheader()
        for row in rows:
            writer.writerow({k: row.get(k, "") for k in fields})


def atomic_write_json(path: str, data):
    folder = os.path.dirname(os.path.abspath(path))
    os.makedirs(folder, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=".tmp-", suffix=".json", dir=folder)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.write("\n")
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)
