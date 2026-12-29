#!/usr/bin/env python3
"""Check public profile URLs recorded in tracker.csv (read-only by default).

For each platform with a profile_url it fetches the page (HTTP GET, no login, no
cookies), reports reachability, login-wall suspicion, and whether the page links to
the brand's official domain (with rel attribute / dofollow candidate).

It NEVER logs in, NEVER solves CAPTCHAs, and NEVER changes registration_status.
With --write it only updates `last_checked` and appends a note for your review.
"""
import argparse
import os
import re
import sys
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common  # noqa: E402

UA = f"seo-geo-social-Ai-manager/{common.VERSION} (profile verification; human-in-the-loop)"
TAG_RE = re.compile(r"<a\b([^>]*)>", re.I)
ATTR_RE = re.compile(r"""([\w-]+)\s*=\s*["']([^"']*)["']""")
NOFOLLOW_FLAGS = {"nofollow", "ugc", "sponsored"}


def parse_links(html):
    out = []
    for m in TAG_RE.finditer(html or ""):
        attrs = {k.lower(): v for k, v in ATTR_RE.findall(m.group(1))}
        if "href" in attrs:
            out.append((attrs["href"].strip(), attrs.get("rel", "")))
    return out


def analyze_page(url, html, status, brand_domain, final_url=None):
    """Pure function: classify a fetched page. Easy to unit test offline."""
    title = ""
    m = re.search(r"<title[^>]*>(.*?)</title>", html or "", re.I | re.S)
    if m:
        title = re.sub(r"\s+", " ", m.group(1)).strip()[:160]

    link_info = None
    bd = (brand_domain or "").lower().replace("www.", "", 1)
    if bd:
        for href, rel in parse_links(html):
            if not re.match(r"^https?://", href, re.I):
                continue
            host = common.domain_of(href).replace("www.", "", 1)
            if host == bd or host.endswith("." + bd):
                tokens = [t.strip().lower() for t in rel.split() if t.strip()]
                flags = [t for t in tokens if t in NOFOLLOW_FLAGS]
                link_info = {
                    "href": href,
                    "rel": rel,
                    "flags": flags,
                    "dofollow": len(flags) == 0,
                }
                break
    final = final_url or url
    haystack = (final + " " + title).lower()
    login_wall = any(
        k in haystack
        for k in ("/login", "/signin", "/sign_in", "/auth", "log in", "sign in", "登录", "登入")
    )
    return {
        "url": url,
        "http_status": status,
        "final_url": final,
        "title": title,
        "reachable": status == 200,
        "official_site_link": link_info,
        "login_wall_suspected": bool(login_wall),
    }


def make_opener(direct):
    if direct:
        return urllib.request.build_opener(urllib.request.ProxyHandler({}))
    return urllib.request.build_opener()


def fetch(opener, url, timeout):
    req = urllib.request.Request(
        url, headers={"User-Agent": UA, "Accept": "text/html,application/xhtml+xml"}
    )
    try:
        with opener.open(req, timeout=timeout) as r:
            raw = r.read(600_000)
            ctype = (r.headers.get("Content-Type") or "").lower()
            charset = "utf-8"
            m = re.search(r"charset=([\w-]+)", ctype)
            if m:
                charset = m.group(1)
            return r.status, r.geturl(), raw.decode(charset, errors="replace")
    except urllib.error.HTTPError as e:
        try:
            body = e.read(200_000).decode("utf-8", errors="replace")
        except Exception:
            body = ""
        return e.code, url, body
    except Exception as e:  # noqa: BLE001 - report the network error for this row only
        return 0, url, f"<!-- fetch_error: {type(e).__name__}: {e} -->"


def parse_args(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("project_dir")
    p.add_argument("--platform", action="append", help="platform_id; repeatable; default = all rows with profile_url")
    p.add_argument("--timeout", type=int, default=15)
    p.add_argument("--delay", type=float, default=1.5, help="seconds between requests (be polite)")
    p.add_argument("--write", action="store_true", help="update last_checked + append note in tracker.csv")
    p.add_argument("--direct", action="store_true", help="ignore system proxy settings")
    p.add_argument("--json", action="store_true", help="print JSON list instead of text lines")
    return p.parse_args(argv)


def main(argv=None):
    a = parse_args(argv)
    brand = common.load_brand(a.project_dir)
    site = common.brand_value(brand, "website") or ""
    brand_domain = common.domain_of(site)
    tp = common.tracker_path(a.project_dir)
    rows = common.read_tracker(tp)

    wanted = {x.strip().lower() for x in (a.platform or []) if x.strip()}
    targets = []
    for row in rows:
        if wanted and row.get("platform_id", "").lower() not in wanted and row.get("platform", "").lower() not in wanted:
            continue
        if common.is_http_url(row.get("profile_url", "")):
            targets.append(row)

    if not targets:
        print("No rows with a profile_url to check.")
        return 0

    opener = make_opener(a.direct)
    results = []
    for i, row in enumerate(targets):
        url = row["profile_url"].strip()
        status, final_url, html = fetch(opener, url, a.timeout)
        info = analyze_page(url, html, status, brand_domain, final_url)
        info["platform"] = row.get("platform", row.get("platform_id", ""))
        info["platform_id"] = row.get("platform_id", "")
        results.append(info)

        link = info["official_site_link"]
        link_txt = "no-site-link"
        if link:
            link_txt = ("dofollow-candidate" if link["dofollow"] else "rel=" + ",".join(link["flags"]))
        if info["http_status"] == 0:
            link_txt = "network-error" if not html.startswith("<!-- fetch_error") else "network-error"
        summary = (
            f"{info['platform_id']:<16} HTTP {info['http_status']:<3} "
            f"reachable={'yes' if info['reachable'] else 'no':<3} "
            f"login_wall={'yes' if info['login_wall_suspected'] else 'no':<3} "
            f"link={link_txt:<16} {url}"
        )
        print(summary)

        if a.write:
            row["last_checked"] = common.today()
            note = (
                f"auto-check {common.today()}: HTTP {info['http_status']}, "
                f"login_wall={'yes' if info['login_wall_suspected'] else 'no'}, "
                f"site_link={link_txt}"
            )
            old = row.get("notes", "")
            # replace previous auto-check note to avoid unbounded growth
            parts = [p for p in old.split(" | ") if p and not p.startswith("auto-check ")]
            parts.append(note)
            row["notes"] = " | ".join(parts)

        if (
            row.get("registration_status", "").upper() == "PROFILE_COMPLETED"
            and info["reachable"]
            and not info["login_wall_suspected"]
            and link
        ):
            print(f"    hint: confirm ownership, then run update_status.py --platform {info['platform_id']} --status VERIFIED --verification-method 'public page HTTP 200 + site link'")

        if i < len(targets) - 1 and a.delay > 0:
            time.sleep(a.delay)

    if a.write:
        common.write_tracker(tp, rows)
        print(f"Updated last_checked/notes for {len(targets)} row(s) in {tp}")

    if a.json:
        print(common.json.dumps(results, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
