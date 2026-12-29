#!/usr/bin/env python3
"""Build a self-contained HTML workbench (dashboard.html) for a brand project.

Reads <project>/brand.json, tracker.csv, optional sameas-patch.json and writes one
offline HTML file with the data embedded (no CDN, no network, no credentials).
Open it in any browser to review progress, next actions, tier coverage and the
verified sameAs candidates.
"""
import argparse
import json
import os
import sys
import webbrowser

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common  # noqa: E402

DONE = {"VERIFIED", "PUBLISHED_TO_SCHEMA"}
ACTIVE = {"READY", "IN_PROGRESS", "CREATED", "PROFILE_COMPLETED"}
BLOCKED = {"BLOCKED", "FAILED"}
WAITING = {"MANUAL_REQUIRED"}
NOT_STARTED = {"DISCOVERED", "ELIGIBILITY_CHECKED"}

MISSING_LABELS = {
    "legal_name": "法定公司名 legal_name",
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


def _val(brand, key):
    return (common.brand_value(brand, key) or "").strip()


def _split_keywords(raw):
    return [k.strip() for k in (raw or "").replace("，", ",").split(",") if k.strip()]


def build_payload(brand, rows, patch=None, generated_at=None):
    fields = brand.get("fields") or {}
    missing = [
        MISSING_LABELS.get(k, k)
        for k, v in fields.items()
        if not ((v or {}).get("value") or "").strip()
    ]

    norm_rows = []
    for r in rows:
        norm_rows.append(
            {
                "tier": r.get("tier") or "",
                "platform": r.get("platform") or r.get("platform_id") or "",
                "platform_id": r.get("platform_id") or "",
                "account_type": r.get("account_type") or "",
                "policy": r.get("automation_policy") or "",
                "status": (r.get("registration_status") or "DISCOVERED").upper(),
                "profile_url": r.get("profile_url") or "",
                "verification_method": r.get("verification_method") or "",
                "last_checked": r.get("last_checked") or "",
                "next_action": r.get("next_action") or "",
                "error_reason": r.get("error_reason") or "",
                "sameas": r.get("sameAs_status") or "",
                "approval": r.get("human_approval") or "",
                "notes": r.get("notes") or "",
            }
        )

    total = len(norm_rows)
    done = sum(1 for r in norm_rows if r["status"] in DONE)
    active = sum(1 for r in norm_rows if r["status"] in ACTIVE)
    waiting = sum(1 for r in norm_rows if r["status"] in WAITING)
    blocked = sum(1 for r in norm_rows if r["status"] in BLOCKED)
    not_started = sum(1 for r in norm_rows if r["status"] in NOT_STARTED)

    tiers = []
    for tier in sorted({r["tier"] for r in norm_rows if r["tier"]}, key=lambda x: (len(str(x)), str(x))):
        t_rows = [r for r in norm_rows if r["tier"] == tier]
        t_done = sum(1 for r in t_rows if r["status"] in DONE)
        tiers.append(
            {
                "tier": tier,
                "total": len(t_rows),
                "done": t_done,
                "waiting": sum(1 for r in t_rows if r["status"] in WAITING),
                "blocked": sum(1 for r in t_rows if r["status"] in BLOCKED),
                "percent": round(t_done * 100 / len(t_rows)) if t_rows else 0,
            }
        )

    verified_urls = [
        r["profile_url"]
        for r in norm_rows
        if r["status"] in DONE and common.is_http_url(r["profile_url"])
    ]
    seen = set()
    unique_urls = []
    for u in verified_urls:
        key = common.normalize_url(u)
        if key and key not in seen:
            seen.add(key)
            unique_urls.append(u)

    published = sum(1 for r in norm_rows if r["status"] == "PUBLISHED_TO_SCHEMA")

    todo = []
    if missing:
        todo.append(
            {
                "kind": "brand",
                "title": "补全品牌资料",
                "detail": "、".join(missing),
            }
        )
    for r in norm_rows:
        if r["status"] in WAITING:
            todo.append(
                {
                    "kind": "manual",
                    "title": f"{r['platform']} 需要人工操作",
                    "detail": r["next_action"] or "本人登录平台完成注册 / 验证后回填公开主页 URL",
                    "url": r["profile_url"],
                }
            )
    for r in norm_rows:
        if r["status"] in BLOCKED:
            todo.append(
                {
                    "kind": "blocked",
                    "title": f"{r['platform']} {r['status']}",
                    "detail": r["error_reason"] or "记录原因后转人工",
                }
            )
    for r in norm_rows:
        if r["status"] in ACTIVE:
            todo.append(
                {
                    "kind": "active",
                    "title": f"{r['platform']} · {r['status']}",
                    "detail": r["next_action"] or "继续完善公开主页信息",
                    "url": r["profile_url"],
                }
            )
    if not_started:
        todo.append(
            {
                "kind": "info",
                "title": f"还有 {not_started} 个平台待评估",
                "detail": "按梯队顺序先评估资格，再决定人工注册或跳过",
            }
        )

    payload = {
        "version": common.VERSION,
        "generated_at": generated_at or common.now_iso(),
        "brand": {
            "name": _val(brand, "brand_name") or "(未命名品牌)",
            "legal_name": _val(brand, "legal_name"),
            "website": _val(brand, "website"),
            "email": _val(brand, "public_email"),
            "whatsapp": _val(brand, "whatsapp"),
            "address": _val(brand, "address"),
            "bio": _val(brand, "bio"),
            "keywords": _split_keywords(_val(brand, "keywords")),
            "category": _val(brand, "category"),
            "target_regions": _val(brand, "target_regions"),
            "usp": _val(brand, "usp"),
            "missing": missing,
        },
        "stats": {
            "total": total,
            "done": done,
            "active": active,
            "waiting": waiting,
            "blocked": blocked,
            "not_started": not_started,
            "percent": round(done * 100 / total) if total else 0,
            "published_to_schema": published,
            "sameas_candidates": len(unique_urls),
        },
        "tiers": tiers,
        "rows": norm_rows,
        "sameas": {
            "verified_urls": unique_urls,
            "patch_present": bool(patch),
            "patch_added": len((patch or {}).get("added") or []) if isinstance(patch, dict) else 0,
        },
        "todo": todo[:10],
        "todo_total": len(todo),
    }
    return payload


def render_html(payload):
    brand = payload["brand"]
    title = "GEO 工作台 · " + (brand.get("name") or "品牌")
    data_json = (
        json.dumps(payload, ensure_ascii=False)
        .replace("<", "\\u003c")
        .replace(">", "\\u003e")
        .replace("&", "\\u0026")
    )
    # Minimal, dependency-free page. All dynamic text is inserted with textContent
    # in the script below, so CSV / JSON-LD values are treated as untrusted data.
    html = """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex,nofollow" />
<title>__TITLE__</title>
<style>
  :root {
    --bg: #0b0d0f; --panel: #12161a; --panel2: #171c22; --line: #232a31;
    --ink: #f2eee6; --muted: #8b97a3; --dim: #5d6772;
    --orange: #ff4a17; --green: #7cffb2; --blue: #6cb6ff; --yellow: #ffc857; --red: #ff5c5c;
    --mono: ui-monospace, "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
    --sans: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; background: var(--bg); color: var(--ink); font-family: var(--sans); }
  body {
    background-image:
      linear-gradient(rgba(255,255,255,.028) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255,255,255,.028) 1px, transparent 1px);
    background-size: 48px 48px;
    line-height: 1.5;
  }
  a { color: var(--green); text-decoration: none; }
  a:hover { text-decoration: underline; }
  .wrap { max-width: 1280px; margin: 0 auto; padding: 28px 24px 64px; }
  .topbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding-bottom: 16px; border-bottom: 1px solid var(--line); }
  .topbar .mark { font-family: var(--mono); font-size: 13px; letter-spacing: .14em; color: var(--muted); }
  .topbar .mark b { color: var(--orange); font-weight: 600; }
  .topbar .meta { font-family: var(--mono); font-size: 12px; color: var(--dim); }
  .hero { display: grid; grid-template-columns: 1.35fr 1fr; gap: 28px; padding: 30px 0 22px; align-items: end; }
  h1 { font-size: 40px; line-height: 1.08; margin: 0 0 10px; letter-spacing: -.02em; }
  h1 .dot { color: var(--orange); }
  .badges { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; }
  .badge { font-family: var(--mono); font-size: 12px; color: var(--muted); border: 1px solid var(--line); padding: 4px 9px; border-radius: 999px; }
  .badge.on { color: var(--green); border-color: rgba(124,255,178,.35); }
  .bio { color: #cbd3db; font-size: 15px; max-width: 60ch; margin: 0 0 14px; white-space: pre-wrap; }
  .pills { display: flex; flex-wrap: wrap; gap: 8px; }
  .pill { font-size: 12px; padding: 4px 10px; border-radius: 4px; background: rgba(255,74,23,.12); color: #ff8a5c; border: 1px solid rgba(255,74,23,.3); }
  .nap { background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 18px 20px; }
  .nap h3 { margin: 0 0 12px; font-family: var(--mono); font-size: 11px; letter-spacing: .16em; color: var(--muted); font-weight: 500; }
  .nap dl { margin: 0; display: grid; grid-template-columns: 92px 1fr; gap: 7px 10px; font-size: 13px; }
  .nap dt { color: var(--muted); }
  .nap dd { margin: 0; word-break: break-word; color: var(--ink); }
  .kpis { display: grid; grid-template-columns: repeat(6, 1fr); gap: 12px; margin: 8px 0 10px; }
  .kpi { background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 14px 16px 12px; }
  .kpi .num { font-family: var(--mono); font-size: 30px; line-height: 1.1; font-weight: 600; }
  .kpi .lbl { font-size: 12px; color: var(--muted); margin-top: 4px; }
  .kpi.done .num { color: var(--green); }
  .kpi.active .num { color: var(--orange); }
  .kpi.waiting .num { color: var(--yellow); }
  .kpi.blocked .num { color: var(--red); }
  .progress { height: 8px; background: #1b2128; border-radius: 999px; overflow: hidden; margin: 6px 0 26px; border: 1px solid var(--line); }
  .progress > i { display: block; height: 100%; background: linear-gradient(90deg, var(--orange), var(--green)); width: 0; }
  .progress-label { display: flex; justify-content: space-between; font-family: var(--mono); font-size: 12px; color: var(--muted); margin-bottom: 6px; }
  .grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 20px; align-items: start; }
  .panel { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; }
  .panel-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 14px 16px; border-bottom: 1px solid var(--line); flex-wrap: wrap; }
  .panel-head h2 { margin: 0; font-size: 15px; letter-spacing: .02em; }
  .panel-head .sub { font-family: var(--mono); font-size: 11px; color: var(--dim); }
  .filters { display: flex; gap: 6px; flex-wrap: wrap; padding: 12px 16px 0; }
  .chip { appearance: none; border: 1px solid var(--line); background: transparent; color: var(--muted); font-size: 12px; padding: 5px 10px; border-radius: 999px; cursor: pointer; font-family: var(--mono); }
  .chip:hover { color: var(--ink); border-color: #39434e; }
  .chip.sel { color: #0b0d0f; background: var(--ink); border-color: var(--ink); }
  .search-row { padding: 10px 16px 12px; }
  .search-row input { width: 100%; background: var(--bg); border: 1px solid var(--line); color: var(--ink); border-radius: 8px; padding: 9px 12px; font-size: 13px; outline: none; }
  .search-row input:focus { border-color: var(--orange); }
  .table-wrap { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  thead th { text-align: left; font-family: var(--mono); font-weight: 500; font-size: 11px; letter-spacing: .06em; color: var(--dim); padding: 9px 10px; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); white-space: nowrap; }
  tbody td { padding: 10px 10px; border-bottom: 1px solid rgba(35,42,49,.65); vertical-align: top; }
  tbody tr:hover { background: rgba(255,255,255,.02); }
  .plat { font-weight: 600; white-space: nowrap; }
  .pid { font-family: var(--mono); font-size: 10.5px; color: var(--dim); display: block; }
  .tier { font-family: var(--mono); color: var(--muted); }
  .st { display: inline-block; font-family: var(--mono); font-size: 10.5px; padding: 2px 7px; border-radius: 4px; white-space: nowrap; border: 1px solid transparent; }
  .st.muted { color: var(--muted); border-color: var(--line); }
  .st.blue { color: var(--blue); border-color: rgba(108,182,255,.35); }
  .st.orange { color: #ff8a5c; border-color: rgba(255,74,23,.4); }
  .st.yellow { color: var(--yellow); border-color: rgba(255,200,87,.35); }
  .st.green { color: var(--green); border-color: rgba(124,255,178,.4); }
  .st.solid { color: #0b0d0f; background: var(--green); }
  .st.red { color: var(--red); border-color: rgba(255,92,92,.4); }
  .url { font-family: var(--mono); font-size: 11px; color: var(--muted); word-break: break-all; }
  .policy { font-family: var(--mono); font-size: 10.5px; color: var(--muted); }
  .policy.limited { color: var(--yellow); }
  .policy.manual_only { color: #ff9d7a; }
  .policy.no { color: var(--red); }
  .next { color: #cbd3db; min-width: 120px; }
  .empty { padding: 28px 16px; color: var(--muted); text-align: center; font-size: 13px; }
  .card { padding: 14px 16px; }
  .todo { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  .todo li { border: 1px solid var(--line); border-left: 3px solid var(--dim); border-radius: 8px; padding: 9px 11px; background: var(--panel2); }
  .todo li.manual { border-left-color: var(--yellow); }
  .todo li.blocked { border-left-color: var(--red); }
  .todo li.active { border-left-color: var(--orange); }
  .todo li.brand { border-left-color: var(--blue); }
  .todo .tt { font-size: 12.5px; font-weight: 600; }
  .todo .td { font-size: 12px; color: var(--muted); margin-top: 2px; word-break: break-word; }
  .tier-row { display: grid; grid-template-columns: 30px 1fr 54px; gap: 8px; align-items: center; margin: 9px 0; font-size: 12px; }
  .tier-row .bar { height: 6px; background: #1b2128; border-radius: 999px; overflow: hidden; }
  .tier-row .bar i { display: block; height: 100%; background: var(--orange); }
  .tier-row .num { font-family: var(--mono); color: var(--muted); text-align: right; font-size: 11px; }
  ul.urls { list-style: none; padding: 0; margin: 0 0 10px; display: grid; gap: 6px; }
  ul.urls li { font-family: var(--mono); font-size: 11px; color: var(--muted); word-break: break-all; }
  pre.json { background: var(--bg); border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; font-family: var(--mono); font-size: 11px; color: #a9e8c6; overflow: auto; max-height: 190px; margin: 0 0 10px; white-space: pre-wrap; word-break: break-all; }
  .btn { appearance: none; border: 1px solid var(--line); background: var(--panel2); color: var(--ink); border-radius: 7px; padding: 6px 11px; font-size: 12px; cursor: pointer; }
  .btn:hover { border-color: var(--orange); color: #ff8a5c; }
  .note { font-size: 11.5px; color: var(--dim); margin-top: 8px; line-height: 1.55; }
  footer { margin-top: 30px; padding-top: 16px; border-top: 1px solid var(--line); color: var(--dim); font-size: 12px; display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; font-family: var(--mono); }
  @media (max-width: 1080px) { .hero { grid-template-columns: 1fr; gap: 18px; } .kpis { grid-template-columns: repeat(3, 1fr); } .grid { grid-template-columns: 1fr; } }
  @media (max-width: 620px) { .kpis { grid-template-columns: repeat(2, 1fr); } h1 { font-size: 30px; } .wrap { padding: 20px 14px 48px; } }
</style>
</head>
<body>
<div class="wrap">
  <div class="topbar">
    <div class="mark">SEO · GEO · SOCIAL <b>— WORKBENCH</b></div>
    <div class="meta" id="m-top"></div>
  </div>

  <section class="hero">
    <div>
      <div class="badges" id="m-badges"></div>
      <h1 id="m-name"></h1>
      <p class="bio" id="m-bio"></p>
      <div class="pills" id="m-pills"></div>
    </div>
    <div class="nap">
      <h3>MASTER PROFILE · NAP</h3>
      <dl id="m-nap"></dl>
    </div>
  </section>

  <section class="kpis" id="m-kpis"></section>
  <div class="progress-label"><span id="m-prog-l"></span><span id="m-prog-r"></span></div>
  <div class="progress"><i id="m-prog-bar"></i></div>

  <div class="grid">
    <section class="panel">
      <div class="panel-head">
        <h2>平台矩阵 · 40 平台进度</h2>
        <span class="sub" id="m-count"></span>
      </div>
      <div class="filters" id="m-filters"></div>
      <div class="search-row"><input id="m-search" type="search" placeholder="搜索平台 / 状态 / 下次动作…" autocomplete="off" /></div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>平台</th><th>梯队</th><th>状态</th><th>策略</th><th>公开主页 URL</th><th>验证 / 时间</th><th>下次动作</th></tr>
          </thead>
          <tbody id="m-rows"></tbody>
        </table>
      </div>
    </section>

    <aside style="display:grid;gap:20px">
      <section class="panel">
        <div class="panel-head"><h2>下一步待办</h2><span class="sub" id="m-todo-n"></span></div>
        <div class="card"><ul class="todo" id="m-todo"></ul></div>
      </section>
      <section class="panel">
        <div class="panel-head"><h2>梯队进度</h2><span class="sub">verified / total</span></div>
        <div class="card" id="m-tiers"></div>
      </section>
      <section class="panel">
        <div class="panel-head"><h2>sameAs · JSON-LD</h2><span class="sub" id="m-sa-n"></span></div>
        <div class="card">
          <ul class="urls" id="m-sa-urls"></ul>
          <pre class="json" id="m-sa-json"></pre>
          <button class="btn" type="button" id="m-copy">复制 sameAs JSON</button>
          <div class="note" id="m-sa-note"></div>
        </div>
      </section>
    </aside>
  </div>

  <footer>
    <span id="m-foot-l"></span>
    <span>本地生成 · 数据内嵌 · 不联网 · 无凭据</span>
  </footer>
</div>

<script id="dashboard-data" type="application/json">__DATA__</script>
<script>
(function () {
  "use strict";
  var DATA = JSON.parse(document.getElementById("dashboard-data").textContent);
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null && text !== "") n.textContent = String(text);
    return n;
  }
  function safeUrl(u) {
    return typeof u === "string" && /^https?:\\/\\//i.test(u.trim()) ? u.trim() : "";
  }
  function link(u, cls) {
    var href = safeUrl(u);
    if (!href) return el("span", cls, u || "—");
    var a = el("a", cls, href);
    a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer nofollow";
    return a;
  }
  function dateShort(iso) {
    return iso ? String(iso).slice(0, 10) : "—";
  }

  var STATUS = {
    DISCOVERED: ["待评估", "muted"],
    ELIGIBILITY_CHECKED: ["已评估", "blue"],
    READY: ["可执行", "blue"],
    MANUAL_REQUIRED: ["需人工", "yellow"],
    IN_PROGRESS: ["进行中", "orange"],
    CREATED: ["已创建", "orange"],
    PROFILE_COMPLETED: ["待验证", "orange"],
    VERIFIED: ["已验证", "green"],
    PUBLISHED_TO_SCHEMA: ["已写 schema", "solid"],
    BLOCKED: ["受阻", "red"],
    FAILED: ["失败", "red"],
    SKIPPED: ["跳过", "muted"]
  };
  var B = DATA.brand, S = DATA.stats;

  $("m-top").textContent = "v" + DATA.version + " · 生成于 " + String(DATA.generated_at).replace("T", " ").replace("Z", " UTC");
  var badges = $("m-badges");
  badges.appendChild(el("span", "badge on", "LOCAL WORKBENCH"));
  badges.appendChild(el("span", "badge", "40 PLATFORMS"));
  if (B.category) badges.appendChild(el("span", "badge", B.category));
  if (B.target_regions) badges.appendChild(el("span", "badge", "TARGET: " + B.target_regions));

  $("m-name").textContent = B.name;
  $("m-name").appendChild(el("span", "dot", "."));
  $("m-bio").textContent = B.bio || "尚未填写品牌简介（TBD）。";
  var pills = $("m-pills");
  (B.keywords || []).forEach(function (k) { pills.appendChild(el("span", "pill", k)); });

  var nap = $("m-nap");
  [["官网", B.website, true], ["公开邮箱", B.email], ["WhatsApp", B.whatsapp], ["地址", B.address], ["法定名", B.legal_name], ["USP", B.usp]].forEach(function (row) {
    nap.appendChild(el("dt", "", row[0]));
    var dd = el("dd");
    if (!row[1]) { dd.textContent = "TBD"; dd.style.color = "var(--yellow)"; }
    else if (row[2] && safeUrl(row[1])) { dd.appendChild(link(row[1])); }
    else { dd.textContent = row[1]; }
    nap.appendChild(dd);
  });

  var kpiDefs = [
    ["平台总数", S.total, ""],
    ["已验证主页", S.done, "done"],
    ["进行中", S.active, "active"],
    ["需人工", S.waiting, "waiting"],
    ["受阻 / 失败", S.blocked, "blocked"],
    ["sameAs 候选", S.sameas_candidates, ""]
  ];
  kpiDefs.forEach(function (d) {
    var c = el("div", "kpi " + d[2]);
    c.appendChild(el("div", "num", d[1]));
    c.appendChild(el("div", "lbl", d[0]));
    $("m-kpis").appendChild(c);
  });
  $("m-prog-l").textContent = "OVERALL · 已验证 " + S.done + " / " + S.total + " · 未开始 " + S.not_started;
  $("m-prog-r").textContent = S.percent + "%";
  $("m-prog-bar").style.width = S.percent + "%";

  // ---- filters / search / table ----
  var FILTERS = {
    all: ["全部", function () { return true; }],
    todo: ["待处理", function (r) { return ["DISCOVERED", "ELIGIBILITY_CHECKED", "READY", "MANUAL_REQUIRED"].indexOf(r.status) >= 0; }],
    active: ["进行中", function (r) { return ["IN_PROGRESS", "CREATED", "PROFILE_COMPLETED"].indexOf(r.status) >= 0; }],
    done: ["已完成", function (r) { return ["VERIFIED", "PUBLISHED_TO_SCHEMA"].indexOf(r.status) >= 0; }],
    blocked: ["受阻", function (r) { return ["BLOCKED", "FAILED", "SKIPPED"].indexOf(r.status) >= 0; }]
  };
  var current = "all", query = "";
  Object.keys(FILTERS).forEach(function (key) {
    var b = el("button", "chip" + (key === current ? " sel" : ""), FILTERS[key][0]);
    b.type = "button";
    b.addEventListener("click", function () {
      current = key;
      Array.prototype.forEach.call(document.querySelectorAll(".chip"), function (c) { c.classList.remove("sel"); });
      b.classList.add("sel");
      drawRows();
    });
    $("m-filters").appendChild(b);
  });
  $("m-search").addEventListener("input", function (e) { query = (e.target.value || "").trim().toLowerCase(); drawRows(); });

  function drawRows() {
    var tb = $("m-rows");
    while (tb.firstChild) tb.removeChild(tb.firstChild);
    var test = FILTERS[current][1];
    var list = (DATA.rows || []).filter(function (r) {
      if (!test(r)) return false;
      if (!query) return true;
      var hay = [r.platform, r.platform_id, r.status, r.policy, r.next_action, r.profile_url, r.notes, r.error_reason].join(" ").toLowerCase();
      return hay.indexOf(query) >= 0;
    });
    $("m-count").textContent = "显示 " + list.length + " / " + (DATA.rows || []).length;
    if (!list.length) {
      var tr0 = el("tr"); var td0 = el("td", "empty", "没有符合条件的平台");
      td0.colSpan = 7; tr0.appendChild(td0); tb.appendChild(tr0); return;
    }
    list.forEach(function (r) {
      var tr = el("tr");
      var c1 = el("td"); c1.appendChild(el("span", "plat", r.platform)); c1.appendChild(el("span", "pid", r.platform_id)); tr.appendChild(c1);
      tr.appendChild(el("td", "tier", "T" + r.tier));
      var stMeta = STATUS[r.status] || [r.status, "muted"];
      var c3 = el("td"); c3.appendChild(el("span", "st " + stMeta[1], stMeta[0])); tr.appendChild(c3);
      tr.appendChild(el("td", "policy " + r.policy, r.policy || "—"));
      var c5 = el("td"); if (safeUrl(r.profile_url)) c5.appendChild(link(r.profile_url, "url")); else c5.appendChild(el("span", "url", "—")); tr.appendChild(c5);
      var c6 = el("td", "url"); c6.textContent = [r.verification_method, r.last_checked].filter(Boolean).join(" · ") || "—"; tr.appendChild(c6);
      var c7 = el("td", "next"); c7.textContent = r.error_reason || r.next_action || (r.status === "DISCOVERED" ? "评估资格" : "—"); tr.appendChild(c7);
      tb.appendChild(tr);
    });
  }
  drawRows();

  // ---- todo ----
  var todoEl = $("m-todo");
  $("m-todo-n").textContent = DATA.todo_total + " 项";
  if (!DATA.todo.length) { todoEl.appendChild(el("li", "", "暂无待办 · 全部已处理或等待下一轮检查")); }
  DATA.todo.forEach(function (t) {
    var li = el("li", t.kind);
    li.appendChild(el("div", "tt", t.title));
    var d = el("div", "td", t.detail || "");
    li.appendChild(d);
    todoEl.appendChild(li);
  });

  // ---- tiers ----
  var tiersEl = $("m-tiers");
  (DATA.tiers || []).forEach(function (t) {
    var row = el("div", "tier-row");
    row.appendChild(el("span", "tier", "T" + t.tier));
    var bar = el("div", "bar"); var fill = el("i"); fill.style.width = t.percent + "%"; bar.appendChild(fill); row.appendChild(bar);
    row.appendChild(el("span", "num", t.done + "/" + t.total));
    tiersEl.appendChild(row);
  });

  // ---- sameAs ----
  var urls = DATA.sameas.verified_urls || [];
  $("m-sa-n").textContent = urls.length + " 个已验证 URL";
  var ul = $("m-sa-urls");
  if (!urls.length) { ul.appendChild(el("li", "", "还没有已验证的公开主页 URL")); }
  urls.forEach(function (u) { var li = el("li"); li.appendChild(link(u)); ul.appendChild(li); });
  var sameAsJson = JSON.stringify({ "@context": "https://schema.org", "@type": "Organization", name: B.name, url: B.website || "", sameAs: urls }, null, 2);
  $("m-sa-json").textContent = sameAsJson;
  $("m-sa-note").textContent = DATA.sameas.patch_present
    ? "已检测到 sameas-patch.json（本次新增 " + DATA.sameas.patch_added + " 条）。发布前须经网站负责人确认。"
    : "运行 merge_sameas.py 可生成 sameas-patch.json 补丁建议；发布前须经网站负责人确认。";
  $("m-copy").addEventListener("click", function () {
    var done = function () { var b = $("m-copy"); b.textContent = "已复制 ✓"; setTimeout(function () { b.textContent = "复制 sameAs JSON"; }, 1400); };
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(sameAsJson).then(done, function () {}); }
    else {
      var ta = document.createElement("textarea"); ta.value = sameAsJson; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) {}
      document.body.removeChild(ta);
    }
  });

  $("m-foot-l").textContent = "seo-geo-social-Ai-manager " + DATA.version + " · " + B.name + " · " + dateShort(DATA.generated_at);
})();
</script>
</body>
</html>
"""
    return html.replace("__TITLE__", title.replace("<", "&lt;").replace(">", "&gt;")).replace("__DATA__", data_json)


def parse_args(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("project_dir")
    p.add_argument("--out", help="output HTML file (default: <project>/dashboard.html)")
    p.add_argument("--now", help="override generated_at timestamp (ISO 8601, for reproducible builds)")
    p.add_argument("--open", action="store_true", help="open the generated dashboard in the default browser")
    return p.parse_args(argv)


def main(argv=None):
    a = parse_args(argv)
    brand = common.load_brand(a.project_dir)
    tp = common.tracker_path(a.project_dir)
    if not os.path.exists(tp):
        sys.exit(f"ERROR: {tp} not found. Run scripts/init_brand.py first.")
    rows = common.read_tracker(tp)

    patch = None
    patch_path = os.path.join(a.project_dir, "sameas-patch.json")
    if os.path.exists(patch_path):
        try:
            with open(patch_path, encoding="utf-8") as f:
                patch = json.load(f)
        except (OSError, ValueError):
            patch = None

    payload = build_payload(brand, rows, patch=patch, generated_at=a.now or common.now_iso())
    page = render_html(payload)
    out = a.out or os.path.join(a.project_dir, "dashboard.html")
    folder = os.path.dirname(os.path.abspath(out))
    if folder:
        os.makedirs(folder, exist_ok=True)
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write(page)

    s = payload["stats"]
    print(f"OK  dashboard: {out}")
    print(f"    {s['total']} platforms · verified {s['done']} · active {s['active']} · manual {s['waiting']} · blocked {s['blocked']} · sameAs candidates {s['sameas_candidates']}")
    print("    open it in a browser (offline, data embedded, no credentials).")
    if a.open:
        try:
            webbrowser.open("file://" + os.path.abspath(out).replace("\\", "/"))
        except Exception as exc:  # pragma: no cover - browser launch is environment dependent
            print(f"    (could not launch browser: {exc})", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
