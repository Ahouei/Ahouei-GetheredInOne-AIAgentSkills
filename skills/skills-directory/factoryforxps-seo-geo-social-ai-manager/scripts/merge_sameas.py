#!/usr/bin/env python3
"""Build a sameAs JSON-LD merge PROPOSAL from verified tracker rows.

Reads the brand's existing JSON-LD (from a local HTML or JSON file, or starts fresh),
adds ONLY verified public profile URLs (registration_status VERIFIED or
PUBLISHED_TO_SCHEMA and sameAs_status not excluded), preserves every other property,
and writes a proposal file + merged result. It never edits your website.
"""
import argparse
import copy
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common  # noqa: E402

LD_RE = re.compile(
    r'<script[^>]+type\s*=\s*["\']application/ld\+json["\'][^>]*>(.*?)</script>',
    re.I | re.S,
)


def _walk(node, out):
    if isinstance(node, list):
        for item in node:
            _walk(item, out)
    elif isinstance(node, dict):
        out.append(node)
        if "@graph" in node:
            _walk(node["@graph"], out)


def extract_nodes(text, is_html=True):
    """Return all JSON-LD objects found in HTML or a plain JSON file."""
    nodes = []
    if is_html:
        for block in LD_RE.findall(text or ""):
            try:
                data = json.loads(block.strip())
            except Exception:  # noqa: BLE001 - skip malformed block
                continue
            _walk(data, nodes)
    else:
        try:
            data = json.loads(text)
        except Exception as exc:  # noqa: BLE001
            raise SystemExit(f"ERROR: existing JSON file could not be parsed: {exc}")
        _walk(data, nodes)
    return nodes


def is_organization(node):
    t = node.get("@type")
    if isinstance(t, list):
        return any(str(x).lower() in ("organization", "corporation", "localbusiness") for x in t)
    return str(t or "").lower() in ("organization", "corporation", "localbusiness")


def pick_organization(nodes, brand):
    orgs = [n for n in nodes if is_organization(n)]
    if not orgs:
        return None
    site = common.normalize_url(common.brand_value(brand, "website") or "")
    name = common.brand_value(brand, "brand_name") or ""
    for org in orgs:
        if site and common.normalize_url(str(org.get("url", ""))) == site:
            return org
    for org in orgs:
        if name and str(org.get("name", "")).strip().lower() == name.lower():
            return org
    return orgs[0]


def verified_profile_urls(rows):
    verified, pending = [], []
    for row in rows:
        url = (row.get("profile_url") or "").strip()
        if not common.is_http_url(url):
            continue
        status = (row.get("registration_status") or "").upper()
        sameas = (row.get("sameAs_status") or "").lower()
        if status in {"VERIFIED", "PUBLISHED_TO_SCHEMA"} and sameas not in {"excluded", "no"}:
            verified.append((row.get("platform_id", ""), common.normalize_url(url)))
        else:
            # keep original URL casing for reporting
            pending.append({"platform_id": row.get("platform_id", ""), "url": url, "status": status, "reason": "not VERIFIED yet"})
    return verified, pending


def as_list(value):
    if value is None:
        return []
    if isinstance(value, list):
        return [str(x) for x in value if str(x).strip()]
    return [str(value)]


def build_patch(brand, rows, existing_org=None, source="new"):
    verified, pending = verified_profile_urls(rows)

    if existing_org is not None:
        merged = copy.deepcopy(existing_org)
        existing_same = as_list(merged.get("sameAs"))
        merged["@context"] = merged.get("@context") or "https://schema.org"
        if not merged.get("@type"):
            merged["@type"] = "Organization"
    else:
        merged = {
            "@context": "https://schema.org",
            "@type": "Organization",
        }
        site = common.brand_value(brand, "website")
        name = common.brand_value(brand, "brand_name")
        if name:
            merged["name"] = name
        if site:
            merged["url"] = site
        email = common.brand_value(brand, "public_email")
        if email:
            merged["email"] = email
        phone = common.brand_value(brand, "whatsapp")
        if phone:
            merged["telephone"] = phone
        bio = common.brand_value(brand, "bio")
        if bio:
            merged["description"] = bio
        existing_same = []

    existing_norm = {common.normalize_url(u) for u in existing_same}
    added, already = [], []
    seen = set()
    for _, url in verified:
        if url in seen:
            continue
        seen.add(url)
        if url in existing_norm:
            already.append(url)
        else:
            added.append(url)

    merged["sameAs"] = existing_same + added
    patch = {
        "@context": "https://schema.org",
        "@type": "Organization",
        "url": merged.get("url") or common.brand_value(brand, "website"),
        "sameAs": added,
    }
    return {
        "generated_at": common.now_iso(),
        "generator": f"seo-geo-social-Ai-manager {common.VERSION}",
        "brand_name": common.brand_value(brand, "brand_name"),
        "source": source,
        "note": "PROPOSAL ONLY. Review, confirm with the site owner, then merge manually or publish. Nothing was published.",
        "added": added,
        "already_present": already,
        "pending_verification": pending,
        "patch": patch,
        "merged": merged,
    }


def parse_args(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("project_dir")
    p.add_argument("--existing", help="local file: HTML page containing JSON-LD, or a JSON file with schema.org data")
    p.add_argument("--out", help="output proposal JSON (default: <project>/sameas-patch.json)")
    return p.parse_args(argv)


def main(argv=None):
    a = parse_args(argv)
    brand = common.load_brand(a.project_dir)
    tp = common.tracker_path(a.project_dir)
    rows = common.read_tracker(tp)

    existing_org = None
    source = "new"
    if a.existing:
        if not os.path.exists(a.existing):
            sys.exit(f"ERROR: existing file not found: {a.existing}")
        with open(a.existing, encoding="utf-8", errors="replace") as f:
            text = f.read()
        is_html = a.existing.lower().endswith((".html", ".htm")) or "<script" in text.lower()
        nodes = extract_nodes(text, is_html=is_html)
        existing_org = pick_organization(nodes, brand)
        source = f"existing:{os.path.basename(a.existing)}" if existing_org else "new(existing had no Organization JSON-LD)"
        if existing_org is None:
            print("NOTE: no Organization JSON-LD found in --existing; creating a fresh Organization proposal.")
    result = build_patch(brand, rows, existing_org=existing_org, source=source)

    out = a.out or os.path.join(a.project_dir, "sameas-patch.json")
    common.atomic_write_json(out, result)

    print(f"OK  proposal: {out}")
    print(f"    added sameAs        : {len(result['added'])}")
    for u in result["added"]:
        print(f"      + {u}")
    print(f"    already present     : {len(result['already_present'])}")
    print(f"    pending verification: {len(result['pending_verification'])} (excluded from sameAs)")
    print("    NOTHING published. Confirm with the site owner before merging.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
