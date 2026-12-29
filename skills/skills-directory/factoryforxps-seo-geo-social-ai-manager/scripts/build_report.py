#!/usr/bin/env python3
"""Generate a markdown progress report for a brand project (tracker + brand.json)."""
import argparse
import os
import sys
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common  # noqa: E402

DONE = {"VERIFIED", "PUBLISHED_TO_SCHEMA"}
BRAND_LABELS = {
    "legal_name": "法定公司名称 legal_name",
    "brand_name": "品牌名 brand_name",
    "brand_name_zh": "中文品牌名",
    "website": "官网 website",
    "public_email": "公开邮箱 public_email",
    "whatsapp": "WhatsApp",
    "address": "地址 address",
    "country_timezone": "国家/时区",
    "bio": "简介 bio",
    "keywords": "核心关键词",
    "category": "主营品类",
    "target_regions": "目标地区",
    "usp": "差异化卖点",
}


def build_report(brand, rows):
    fields = brand.get("fields") or {}
    name = common.brand_value(brand, "brand_name") or "(unnamed)"
    site = common.brand_value(brand, "website") or "TBD"
    missing = [BRAND_LABELS.get(k, k) for k, v in fields.items() if not (v or {}).get("value")]

    status_counts = Counter((r.get("registration_status") or "DISCOVERED").upper() for r in rows)
    by_tier = defaultdict(lambda: Counter())
    for r in rows:
        tier = r.get("tier") or "?"
        st = (r.get("registration_status") or "DISCOVERED").upper()
        by_tier[tier]["total"] += 1
        by_tier[tier][st] += 1

    verified = [r for r in rows if (r.get("registration_status") or "").upper() in DONE and common.is_http_url(r.get("profile_url", ""))]
    manual = [r for r in rows if (r.get("registration_status") or "").upper() == "MANUAL_REQUIRED"]
    blocked = [r for r in rows if (r.get("registration_status") or "").upper() in {"BLOCKED", "FAILED"}]
    in_progress = [r for r in rows if (r.get("registration_status") or "").upper() in {"READY", "IN_PROGRESS", "CREATED", "PROFILE_COMPLETED"}]
    need_publish = [r for r in rows if (r.get("sameAs_status") or "").lower() == "eligible" and (r.get("registration_status") or "").upper() == "VERIFIED"]

    lines = []
    lines.append(f"# GEO / SEO Matrix Report — {name}")
    lines.append("")
    lines.append(f"- Generated: {common.now_iso()}")
    lines.append(f"- Website: {site}")
    lines.append(f"- Email: {common.brand_value(brand, 'public_email') or 'TBD'}")
    lines.append(f"- WhatsApp: {common.brand_value(brand, 'whatsapp') or 'TBD'}")
    lines.append(f"- Keywords: {common.brand_value(brand, 'keywords') or 'TBD'}")
    lines.append("")
    if missing:
        lines.append("## Brand fields to complete (TBD)")
        for m in missing:
            lines.append(f"- [ ] {m}")
        lines.append("")
    lines.append("## Funnel")
    lines.append("")
    lines.append("| Status | Count |")
    lines.append("|---|---|")
    for st in common.STATUSES:
        if status_counts.get(st):
            lines.append(f"| {st} | {status_counts[st]} |")
    lines.append("")
    lines.append("## By tier")
    lines.append("")
    lines.append("| Tier | Total | Done | In progress | Manual required | Blocked/Failed | Not started |")
    lines.append("|---|---|---|---|---|---|---|")
    for tier in sorted(by_tier, key=lambda x: (len(x), x)):
        c = by_tier[tier]
        done = sum(c[s] for s in DONE)
        prog = c["READY"] + c["IN_PROGRESS"] + c["CREATED"] + c["PROFILE_COMPLETED"]
        manual_n = c["MANUAL_REQUIRED"]
        blk = c["BLOCKED"] + c["FAILED"]
        not_started = c["DISCOVERED"] + c["ELIGIBILITY_CHECKED"]
        lines.append(f"| {tier} | {c['total']} | {done} | {prog} | {manual_n} | {blk} | {not_started} |")
    lines.append("")
    lines.append(f"## Verified public profiles ({len(verified)}) — sameAs candidates")
    lines.append("")
    if verified:
        lines.append("| Platform | URL | Verified via | Checked |")
        lines.append("|---|---|---|---|")
        for r in verified:
            lines.append(
                f"| {r.get('platform', r.get('platform_id'))} | {r.get('profile_url')} | "
                f"{r.get('verification_method') or '-'} | {r.get('last_checked') or '-'} |"
            )
    else:
        lines.append("_None yet._")
    lines.append("")
    lines.append("## Needs your action")
    lines.append("")
    if manual:
        lines.append("### Manual handoff required")
        for r in manual:
            lines.append(f"- **{r.get('platform')}**: {r.get('next_action') or 'human takeover needed'}")
    if blocked:
        lines.append("### Blocked / Failed")
        for r in blocked:
            lines.append(f"- **{r.get('platform')}**: {r.get('error_reason') or 'no reason recorded'}")
    if in_progress:
        lines.append("### In progress")
        for r in in_progress:
            lines.append(f"- **{r.get('platform')}** ({r.get('registration_status')}): {r.get('next_action') or 'continue'}")
    if not (manual or blocked or in_progress):
        lines.append("_Nothing pending._")
    lines.append("")
    if need_publish:
        lines.append("## Ready for sameAs patch")
        lines.append("")
        for r in need_publish:
            lines.append(f"- {r.get('platform')}: {r.get('profile_url')} (owner approval: {r.get('human_approval') or 'pending'})")
        lines.append("")
    lines.append("## Follow-up checklist")
    lines.append("")
    lines.append("- [ ] Complete missing brand fields above (never invent values).")
    lines.append("- [ ] Finish Tier 1 profiles with avatar, bio, website link, and a first post.")
    lines.append("- [ ] Run `python scripts/check_profiles.py <project> --write` after profiles go live.")
    lines.append("- [ ] Generate the sameAs patch via `python scripts/merge_sameas.py <project> --existing site.html` and have the site owner approve.")
    lines.append("- [ ] Publish public content on community platforms before adding links (value first).")
    lines.append("- [ ] Re-check links, rel attributes and account status quarterly.")
    lines.append("")
    lines.append("> Reminder: quality over quantity. Empty-shell profiles have little SEO/GEO value; do not use registration count as the only KPI.")
    lines.append("")
    return "\n".join(lines)


def parse_args(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("project_dir")
    p.add_argument("--out", help="output markdown file (default: <project>/report.md)")
    return p.parse_args(argv)


def main(argv=None):
    a = parse_args(argv)
    brand = common.load_brand(a.project_dir)
    rows = common.read_tracker(common.tracker_path(a.project_dir))
    text = build_report(brand, rows)
    out = a.out or os.path.join(a.project_dir, "report.md")
    with open(out, "w", encoding="utf-8") as f:
        f.write(text)
    print(f"OK  report: {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
