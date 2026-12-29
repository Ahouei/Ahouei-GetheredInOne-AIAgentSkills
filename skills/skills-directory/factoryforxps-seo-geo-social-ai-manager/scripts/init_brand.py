#!/usr/bin/env python3
"""Create a brand project: brand.json (single source of truth) + tracker.csv + history.log.

Only values supplied by the user are recorded as user_confirmed. Missing fields stay
null and are listed as follow-up items; nothing is invented.
"""
import argparse
import json
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common  # noqa: E402

FIELDS = [
    "legal_name",
    "brand_name",
    "brand_name_zh",
    "website",
    "public_email",
    "whatsapp",
    "address",
    "country_timezone",
    "bio",
    "keywords",
    "category",
    "target_regions",
    "usp",
]


def parse_args(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("project_dir", help="e.g. projects/acme-brake")
    p.add_argument("--name", required=True, help="brand_name (external brand name)")
    p.add_argument("--legal-name", help="legal entity name (if different from brand)")
    p.add_argument("--name-zh", help="Chinese brand name, if any")
    p.add_argument("--website", help="official website, http(s)://...")
    p.add_argument("--email", help="PUBLIC contact email only (never the login credential)")
    p.add_argument("--whatsapp", help="E.164 format, e.g. +8613800000000")
    p.add_argument("--address", help="public address (optional; local listings only)")
    p.add_argument("--country-timezone", help="e.g. CN / Asia/Shanghai")
    p.add_argument("--bio", help="short public bio (<=160 chars ideal)")
    p.add_argument("--keywords", help="comma separated, 3-5 English keywords")
    p.add_argument("--category", help="business category / main products")
    p.add_argument("--target-regions", help="target customer regions")
    p.add_argument("--usp", help="differentiation / selling points")
    p.add_argument("--force", action="store_true", help="overwrite existing brand.json")
    return p.parse_args(argv)


def main(argv=None):
    a = parse_args(argv)
    name = (a.name or "").strip()
    if not name:
        sys.exit("ERROR: --name must not be empty")
    if a.website and not common.is_http_url(a.website):
        sys.exit("ERROR: --website must start with http:// or https://")
    if a.email and "@" not in a.email:
        sys.exit("ERROR: --email does not look like an email address")
    if a.whatsapp and not a.whatsapp.strip().startswith("+"):
        sys.exit("ERROR: --whatsapp must be E.164 format starting with + and country code")

    for label, val in (
        ("name", a.name),
        ("legal-name", a.legal_name),
        ("email", a.email),
        ("bio", a.bio),
        ("keywords", a.keywords),
        ("address", a.address),
        ("usp", a.usp),
    ):
        if val and common.looks_like_secret(val):
            sys.exit(
                f"ERROR: --{label} looks like it contains a password/OTP/cookie. "
                "Never store credentials or verification codes in project files."
            )

    pdir = a.project_dir
    os.makedirs(pdir, exist_ok=True)
    brand_path = os.path.join(pdir, "brand.json")
    if os.path.exists(brand_path) and not a.force:
        sys.exit(f"ERROR: {brand_path} already exists (use --force to overwrite)")

    values = {
        "legal_name": a.legal_name,
        "brand_name": name,
        "brand_name_zh": a.name_zh,
        "website": a.website,
        "public_email": a.email,
        "whatsapp": a.whatsapp,
        "address": a.address,
        "country_timezone": a.country_timezone,
        "bio": a.bio,
        "keywords": a.keywords,
        "category": a.category,
        "target_regions": a.target_regions,
        "usp": a.usp,
    }
    fields = {}
    for key in FIELDS:
        val = values.get(key)
        val = val.strip() if isinstance(val, str) else None
        if val:
            fields[key] = {"value": val, "source": "user_confirmed"}
        else:
            fields[key] = {"value": None, "source": None}

    doc = {
        "schema": "seo-geo-social/brand@1",
        "generator": f"seo-geo-social-Ai-manager {common.VERSION}",
        "generated_at": common.now_iso(),
        "fields": fields,
    }
    common.atomic_write_json(brand_path, doc)

    tpl = os.path.join(os.path.dirname(HERE), "templates", "profile-tracker.csv")
    tracker_target = os.path.join(pdir, "tracker.csv")
    rows = []
    if os.path.exists(tpl):
        rows = common.read_tracker(tpl)
        for row in rows:
            row["registration_status"] = row.get("registration_status") or "DISCOVERED"
            if not row.get("sameAs_status"):
                row["sameAs_status"] = "pending"
            if not row.get("human_approval"):
                row["human_approval"] = "pending"
        common.write_tracker(tracker_target, rows)
    else:
        common.write_tracker(tracker_target, [])
        print("WARN: templates/profile-tracker.csv not found; tracker is empty")

    with open(os.path.join(pdir, "history.log"), "a", encoding="utf-8") as f:
        f.write(
            json.dumps(
                {
                    "ts": common.now_iso(),
                    "event": "init_brand",
                    "brand_name": name,
                    "website": a.website or None,
                    "platforms": len(rows),
                },
                ensure_ascii=False,
            )
            + "\n"
        )

    missing = [k for k in FIELDS if fields[k]["value"] is None]
    print(f"OK  project: {pdir}")
    print(f"    brand.json    : {len(FIELDS) - len(missing)}/{len(FIELDS)} fields confirmed")
    print(f"    tracker.csv   : {len(rows)} platform rows (status DISCOVERED)")
    if missing:
        print("    missing (TBD): " + ", ".join(missing))
    print("    next: python scripts/update_status.py %s --platform facebook --status ELIGIBILITY_CHECKED" % pdir)
    return 0


if __name__ == "__main__":
    sys.exit(main())
