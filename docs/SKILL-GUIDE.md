> Detailed guide. Run commands from the repository root. Start with the [main README](../README.md) for the short path.

# Ahouei-GetheredInOne-AIAgentSkills

**One repository, 944 ready-to-install agent skills.** A curated set of 112 hand-picked skills (documents, design, mobile and iOS design, accessibility, React, Telegram bots, Cloudflare, production web app patterns, testing, writing, productivity) plus 832 app-integration skills that let an agent work inside tools like Spotify, Slack, Stripe, Notion, HubSpot and hundreds more.

Everything is a plain folder with a `SKILL.md` file in it, so it works with any agent that supports the Claude Skills format. Claude Code is the primary target.

> **Find a skill by what you want to do:** [docs/BY-USE-CASE.md](BY-USE-CASE.md) groups every skill under 17 use-case tags, such as `ui-design`, `qa-testing`, `telegram-bot` or `rtl-i18n`.

> **Status:** collected and organised, not independently audited or run end to end. Read [Security and trust](#security-and-trust) before installing the lot.

---

## Contents

- [At a glance](#at-a-glance)
- [Quick start](#quick-start)
- [How skills work](#how-skills-work)
- [The 112 curated skills](#the-112-curated-skills)
- [The 832 app-integration skills](#the-832-app-integration-skills)
- [Browse by use case](#browse-by-use-case)
- [Repository layout](#repository-layout)
- [Maintaining the collection](#maintaining-the-collection)
- [Security and trust](#security-and-trust)
- [Licensing and attribution](#licensing-and-attribution)
- [Provenance](#provenance)

---

## At a glance

| | Count | Needs an account? |
|---|---:|---|
| Curated skills: documents, design, mobile and iOS design, accessibility, React, Telegram bots, Cloudflare, web app patterns, dev tooling, writing, productivity | 112 | Mostly no |
| App-integration skills (`*-automation`) | 832 | Yes: a Composio account and the Rube MCP server |
| Support folder (`shared/`, read by the accessibility skills) | 1 | n/a |
| Slash commands that drive the mobile skills (`commands/`) | 5 | No |
| **Total skill folders** | **944** (+1 support folder) | |

Size on disk varies by revision; fonts, templates and data files account for much of the bundle. You can measure your checkout with `du -sh skills`.

---

## Quick start

### Install everything

```bash
git clone https://github.com/Ahouei/Ahouei-GetheredInOne-AIAgentSkills.git
cd Ahouei-GetheredInOne-AIAgentSkills
scripts/install.sh                 # all skills -> ~/.claude/skills (every project)
```

Installing all 944 means the agent sees 944 skill descriptions at startup. If you do not use Composio, install the curated set instead:

```bash
scripts/install.sh --core          # the 112 curated skills (+ shared/) only
```

### Other ways to install

```bash
scripts/install.sh --project .                 # into ./.claude/skills for one project
scripts/install.sh frontend-design pdf xlsx    # only the skills you name
scripts/install.sh --dry-run --core            # preview, copy nothing
scripts/install.sh --force --core              # overwrite folders that already exist
scripts/install.sh --dest /some/path/skills    # any other skills directory
scripts/install.sh -- -21risk-automation       # folder names that start with a dash need "--"
```

The installer skips folders that already exist unless you pass `--force`. When you install any `accessibility-*` skill it also installs `shared/`, because those skills read `shared/methodology.md`.

### Manual install

A skill is just a folder. Copy the ones you want:

```bash
cp -R skills/frontend-design ~/.claude/skills/        # personal, all projects
cp -R skills/frontend-design ./.claude/skills/        # one project, can be committed
```

Start a new Claude Code session afterwards so the skills are picked up.

### Claude.ai and the API

The folders follow the standard skill layout, so they can also be zipped and uploaded as custom skills on Claude.ai or through the Skills API. Skills that run scripts or need an MCP server (see the notes per skill below) only work where those can run.

---

## How skills work

Each skill folder contains a `SKILL.md` with a short YAML header and the instructions:

```markdown
---
name: file-organizer
description: Intelligently organizes your files and folders ...
---
# File Organizer
...
```

The agent reads only the `name` and `description` of every installed skill up front. When a request matches a description, it loads the full `SKILL.md` and any files next to it (scripts, templates, reference documents). That keeps the context small until a skill is actually needed. Because the description decides when a skill triggers, you can also invoke one explicitly by asking for it by name.

---

## The 112 curated skills

### Documents and files (Anthropic)

| Skill | What it does |
|---|---|
| [`docx`](../skills/docx) | Create, edit and analyse Word documents, including tracked changes, comments and formatting. |
| [`pdf`](../skills/pdf) | Extract text and tables, create, merge, split and fill PDFs. |
| [`pptx`](../skills/pptx) | Build and edit PowerPoint decks, layouts, notes and templates. |
| [`xlsx`](../skills/xlsx) | Create and edit spreadsheets with formulas, formatting and analysis. |

> These four are the official **Apache 2.0** document skills from [Anthropic](https://github.com/anthropics/skills/tree/c82f95bc9d46711213adb11f692bcd915f559ce0/skills), with their original per-skill licenses and upstream notices preserved. See [Licensing](#licensing-and-attribution).

### Design, UI and UX

| Skill | What it does |
|---|---|
| [`frontend-design`](../skills/frontend-design) | Aesthetic direction, typography and layout choices that avoid generic, templated UI. |
| [`ui-ux-pro-max`](../skills/ui-ux-pro-max) | Searchable design database: styles, palettes, font pairings, UX rules, charts and stack-specific guidance, with a Python search tool. |
| [`bencium-controlled-ux-designer`](../skills/bencium-controlled-ux-designer) | Accessible, disciplined UX guidance. Asks before making design decisions. |
| [`bencium-innovative-ux-designer`](../skills/bencium-innovative-ux-designer) | Builds an original visual language through typography-led design directions. For differentiation, not routine UI fixes. |
| [`web-design-guidelines`](../skills/web-design-guidelines) | Reviews UI code against the Web Interface Guidelines (accessibility, UX, best practices). |
| [`canvas-design`](../skills/canvas-design) | Original visual art as PNG or PDF, with a bundled font library. |
| [`theme-factory`](../skills/theme-factory) | Applies one of 10 preset themes (or a generated one) to slides, docs and landing pages. |
| [`brand-guidelines`](../skills/brand-guidelines) | Applies Anthropic's brand colours and typography to artifacts. |
| [`artifacts-builder`](../skills/artifacts-builder) | Scaffolds and bundles multi-component claude.ai HTML artifacts (React, Tailwind, shadcn/ui). |
| [`slack-gif-creator`](../skills/slack-gif-creator) | Animated GIFs sized for Slack, with validators and animation primitives. |
| [`image-enhancer`](../skills/image-enhancer) | Improves resolution, sharpness and clarity of images and screenshots. |
| [`admin-panel-design`](../skills/admin-panel-design) | Internal admin panels: dense table-first views with search and filters, draft-review-publish for content that reaches users, an audit log as a real screen, and live settings instead of redeploys. |

### Accessibility (AccessLint)

Five skills that cover the whole accessibility workflow against WCAG 2.2. They share one methodology file in [`shared/`](../skills/shared).

| Skill | Role |
|---|---|
| [`accessibility-scan`](../skills/accessibility-scan) | One page, automated: runs a rule engine on a live page and returns violations with selectors and source locations. |
| [`accessibility-inspect`](../skills/accessibility-inspect) | One page, manual tier: keyboard, focus order, screen-reader names, reflow and zoom, target size. |
| [`accessibility-audit`](../skills/accessibility-audit) | Whole site: samples pages per the WCAG-EM method and writes one conformance report. |
| [`accessibility-fix`](../skills/accessibility-fix) | Applies fixes in a baseline, edit and verify loop. |
| [`accessibility-diff`](../skills/accessibility-diff) | Regression check: which violations did your change add or fix. Usable as a CI gate. |

Scanning and inspecting need a Chrome the agent can drive and a live URL to test.

### React and mobile (Vercel)

| Skill | What it does |
|---|---|
| [`react-best-practices`](../skills/react-best-practices) | React and Next.js performance rules from Vercel Engineering, ordered by impact. |
| [`composition-patterns`](../skills/composition-patterns) | Compound components, render props, context providers, avoiding boolean-prop sprawl, React 19 changes. |
| [`react-native-skills`](../skills/react-native-skills) | React Native and Expo performance and UI patterns: lists, animation, native modules. |

### Building, testing and debugging

| Skill | What it does |
|---|---|
| [`webapp-testing`](../skills/webapp-testing) | Drives local web apps with Playwright: verify behaviour, capture screenshots, read browser logs. |
| [`mcp-builder`](../skills/mcp-builder) | Guide to building good MCP servers. |
| [`skill-creator`](../skills/skill-creator) | How to design, write and package new skills. Use this to extend the collection. |
| [`langsmith-fetch`](../skills/langsmith-fetch) | Debug LangChain and LangGraph agents by fetching traces from LangSmith. |
| [`changelog-generator`](../skills/changelog-generator) | Turns git history into a user-facing changelog. |
| [`developer-growth-analysis`](../skills/developer-growth-analysis) | Reviews your recent Claude Code history for patterns and learning gaps. |
| [`qa-verification-discipline`](../skills/qa-verification-discipline) | Never call work done without a named check: measure instead of eyeballing, review the whole screenshot, test every theme, language and state, and say what the test environment could not show. |

### Writing, research and communication

| Skill | What it does |
|---|---|
| [`content-research-writer`](../skills/content-research-writer) | Research, citations, outlines and section-by-section feedback for long-form writing. |
| [`internal-comms`](../skills/internal-comms) | Status reports, leadership updates, newsletters, FAQs and similar internal writing. |
| [`meeting-insights-analyzer`](../skills/meeting-insights-analyzer) | Finds communication patterns and feedback in meeting transcripts. |
| [`tailored-resume-generator`](../skills/tailored-resume-generator) | Tailors a resume to a specific job description. |
| [`twitter-algorithm-optimizer`](../skills/twitter-algorithm-optimizer) | Rewrites tweets using insights from Twitter's open-source ranking algorithm. |

### Business and productivity

| Skill | What it does |
|---|---|
| [`lead-research-assistant`](../skills/lead-research-assistant) | Finds and ranks target companies for your product, with outreach suggestions. |
| [`competitive-ads-extractor`](../skills/competitive-ads-extractor) | Pulls competitors' ads from public ad libraries and analyses messaging. |
| [`domain-name-brainstormer`](../skills/domain-name-brainstormer) | Generates domain ideas and checks availability across TLDs. |
| [`invoice-organizer`](../skills/invoice-organizer) | Reads, renames and files invoices and receipts for tax time. |
| [`file-organizer`](../skills/file-organizer) | Finds duplicates and reorganises messy folders. |
| [`raffle-winner-picker`](../skills/raffle-winner-picker) | Fair random winner selection from lists or sheets. |
| [`video-downloader`](../skills/video-downloader) | Downloads YouTube videos in chosen quality and format. Respect the platform's terms and copyright. |

### Design craft and motion

| Skill | What it does |
|---|---|
| [`premium-web-design`](../skills/premium-web-design) | Awwwards-level sites: a named structural concept per site, typography as identity, deep reference research, verified 3D, scroll choreography, and a blacklist of AI-template tells. |
| [`emil-design-eng`](../skills/emil-design-eng) | Emil Kowalski's design-engineering skill: when to animate, custom easing, springs, press feedback, clip-path tricks, gesture physics and performance rules. |
| [`apple-design`](../skills/apple-design) | Apple's fluid-interface principles for the web: response, interruptibility, springs, velocity handoff, momentum, materials, typography and the eight design principles. |
| [`web-animation-design`](../skills/web-animation-design) | Easing, timing, springs, enter and exit transitions, performance and reduced motion for web UI animation. |
| [`animate`](../skills/animate) | Turns a description into a motion-graphics video: scaffolds a Vite + React project with Framer Motion scenes that play in the browser. |
| [`music-video`](../skills/music-video) | Generate a local code-drawn, lyric- and beat-synced music video with storyboard, pilot and chapter review. |
| [`varg-music-video`](../skills/varg-music-video) | Direct a music video with AI footage, character consistency, lip-sync and beat-grid editing; requires approved provider and budget. |
| [`ai-video-generation`](../skills/ai-video-generation) | Generate AI video clips through inference.sh; requires a separately authorized service account and CLI. |
| [`watch`](../skills/watch) | Analyze authorized video files and URLs using timestamped frames and optional transcription. |
| [`remotion`](../skills/remotion) | Programmatic video in React with Remotion: compositions, timing, audio, captions, charts, 3D and rendering. |
| [`app-ui-ux-patterns`](../skills/app-ui-ux-patterns) | Main-app patterns: bottom tab bars, two-axis theme tokens, sheets for focused actions, and the rule against explanatory sub-text, with a worked example from Leitneria. |

### Telegram bots

| Skill | What it does |
|---|---|
| [`tg-capability-map`](../skills/tg-capability-map) | What a bot can do through the Bot API and what only the client or MTProto can, checked before promising a feature. |
| [`tg-bot-ops`](../skills/tg-bot-ops) | Running a bot in production: webhook or polling, secret token, retries and 429s, bot settings from code. Ships a retry-policy test. |
| [`tg-classic-messages`](../skills/tg-classic-messages) | Ordinary messages: HTML and MarkdownV2 escaping, entities, link previews, media with captions, albums, edits. |
| [`tg-rich-messages`](../skills/tg-rich-messages) | Structured messages with `sendRichMessage`: headings, tables, details blocks, media bindings, buttons, streaming drafts. |
| [`tg-operator-cards`](../skills/tg-operator-cards) | Short cards for the person who runs the bot: receipts, review cards with buttons, the decision footer. |
| [`tg-widgets`](../skills/tg-widgets) | Interactive HTML widgets in a chat bubble with `sendWidget`: size budget, input rules, state, limits, with a measuring and sending tool. |

### Cloudflare and AI backends

| Skill | What it does |
|---|---|
| [`cloudflare-api`](../skills/cloudflare-api) | Using a Cloudflare API token directly with the REST API and `wrangler` when an MCP server does not cover the task: Workers, secrets, D1, KV, R2. |
| [`cloudflare-worker-ship-loop`](../skills/cloudflare-worker-ship-loop) | The loop from change to live: checks, commit, PR, merge, migrations, reading production D1 honestly, and confirming the new code is really served. |
| [`multi-model-ai-gateway`](../skills/multi-model-ai-gateway) | A Worker endpoint that calls LLMs for an app: provider and model routing, caching, cost caps, rate limits and output validation. |

### Production web app patterns

Written from what was learned building TriPlan, a Persian-first trip-expenses PWA on Cloudflare Workers and D1 with a Telegram bot. Each skill is grounded in that app's real code; the ones with scripts were run before publishing.

| Skill | What it does |
|---|---|
| [`persian-rtl-app-polish`](../skills/persian-rtl-app-polish) | Persian/English right-to-left apps that feel native on a phone: paired string tables, logical CSS, Persian digits in and out, mixed-direction text, calendar as its own setting, colloquial copy. Ships a lint script. |
| [`exact-money-splitting`](../skills/exact-money-splitting) | Shared-expense money that never drifts: integer minor units, largest-remainder `allocate()`, split modes, multi-currency, a group fund, balances and a settle-up plan. Ships a tested reference implementation. |
| [`versioned-state-sync`](../skills/versioned-state-sync) | One version number per record, cheap polling that answers 204 when nothing changed, writes that return fresh state, and repeat-safe creates. |
| [`api-contract-test-harness`](../skills/api-contract-test-harness) | End-to-end API tests on a fresh local database: every change must bump the version, every refusal must return its exact code and change nothing, plus a role matrix. Ships a harness template. |
| [`safe-uploads-on-workers`](../skills/safe-uploads-on-workers) | User images in a Worker: crop and shrink in the browser, check the real type from the first bytes, cap the size, serve privately with `nosniff`, delete replaced files. |
| [`soft-delete-and-purge`](../skills/soft-delete-and-purge) | Two-step deletion: a 7-day bin with restore, an hourly purge in small batches, `deleted_at` filters everywhere, and what happens to a deleted account's data. |
| [`role-scoped-access-and-audit`](../skills/role-scoped-access-and-audit) | Owner, admin, user and guest roles behind one `access()` function, admins limited to records they belong to, and an audit row for every admin action. |
| [`telegram-bot-on-workers-testing`](../skills/telegram-bot-on-workers-testing) | A webhook bot on a Worker tested without Telegram: a mock outbox, a Bot API contract checker, compact callback data, and safe account linking. Ships the checker. |
| [`llm-output-contracts`](../skills/llm-output-contracts) | AI features that cannot misbehave in the UI: the model never writes links, replies are validated and clamped, quota is reserved before the call, and tests run on an offline mock. Ships a validator. |
| [`demo-scenario-through-own-api`](../skills/demo-scenario-through-own-api) | A demo dataset built step by step through the app's own API, retry-safe, and kept in step with every new feature and its test. |
| [`browser-look-matrix-qa`](../skills/browser-look-matrix-qa) | A Playwright pass over every screen in every look (390 px, each language, light and dark, each style) that reports sideways scroll, errors, broken images and contrast. Ships the crawler. |
| [`qa-report-to-deploy`](../skills/qa-report-to-deploy) | A QA pass turned into a page where the owner ticks the fixes to ship, then each chosen fix built, checked, deployed and reported with the check that proves it. |
| [`open-licence-icon-sourcing`](../skills/open-licence-icon-sourcing) | Choosing free emoji and icon sets by licence, extracting SVGs, crediting them, serving them safely, with a letter fallback. Ships an extractor. |

### Mobile and iOS design

| Skill | What it does |
|---|---|
| [`ios-screens`](../skills/ios-screens) | Builds iPhone screens that feel native in SwiftUI, UIKit, React Native, Expo or Flutter: tab bars, navigation, sheets, safe areas, Dynamic Type, dark mode, 44 pt targets. |
| [`ios-review`](../skills/ios-review) | Reviews an existing iPhone screen or flow and lists what to fix, most important first. |
| [`ios-flows`](../skills/ios-flows) | Plans multi-step iOS flows (onboarding, sign-in, paywall, permissions, cancellation, account deletion) from how real apps handle them. |
| [`mobile-design-system`](../skills/mobile-design-system) | Bootstraps a design system for a brand-new mobile app: tokens, a full component catalogue as a living HTML style guide, and a two-screen concept. Follows Material 3, Apple HIG, or both. |
| [`mobile-release-check`](../skills/mobile-release-check) | Checks a React Native, Flutter, Android or iOS project for store-rejection and security problems before release. Ships a Python checker. |

The `ios-*` skills can optionally connect to UXKIN's MCP server for real app screens and journeys; they work without it.

Matching slash commands live in [`commands/`](../commands): `onboarding`, `paywall` and `review-screen` (for the iOS skills), and `mobile-check` and `mobile-release` (for the release check). Copy a folder's `.md` files into `~/.claude/commands/` to use them as `/onboarding`, `/paywall` and so on.

### Skills Directory selections: architecture, CI and browser evidence

Twenty-eight selected skills from original upstream repositories, with licenses and pinned provenance in [the import review](SKILLS-DIRECTORY-2026-12-22.md).

| Skill | What it does |
|---|---|
| [`aws-well-architected-review`](../skills/aws-well-architected-review) | Six-pillar AWS architecture and infrastructure review; draft evidence-based remediation, read-only by default. |
| [`cloudflare-one`](../skills/cloudflare-one) | Zero Trust, Access, tunnels, identity policies, Gateway and safe rollout planning. |
| [`workers-best-practices`](../skills/workers-best-practices) | Production Worker review: bindings, streaming, observability, runtime behavior and secrets. |
| [`web-perf`](../skills/web-perf) | Evidence-based browser performance and Core Web Vitals audit. |
| [`screencast`](../skills/screencast) | Captioned browser interaction videos, timing files, frame sheets and screenshot callouts. |
| [`gh-fix-ci`](../skills/gh-fix-ci) | Diagnose failing GitHub Actions checks; scoped fixes after approval. |
| [`gh-address-comments`](../skills/gh-address-comments) | Retrieve and triage PR review threads, then address selected comments. |


Additional specialists from the same curation:

| Skill | What it does |
|---|---|
| [`agents-sdk`](../skills/agents-sdk) | Build stateful AI agent applications on Cloudflare. |
| [`durable-objects`](../skills/durable-objects) | Stateful coordination, storage, alarms and concurrency. |
| [`wrangler`](../skills/wrangler) | Safe operations and troubleshooting for existing Wrangler projects. |
| [`turnstile-spin`](../skills/turnstile-spin) | Front-end bot verification and backend Siteverify integration. |
| [`cloudflare-email-service`](../skills/cloudflare-email-service) | Email Sending and Email Routing configuration and troubleshooting. |
| [`cloudflare-one-migrations`](../skills/cloudflare-one-migrations) | Plan migration from VPN/SWG/SASE with parity and rollout checks. |
| [`terraform-engineer`](../skills/terraform-engineer) | IaC modules, state, plans and testing. |
| [`kubernetes-specialist`](../skills/kubernetes-specialist) | K8s manifests, RBAC, network policies, Helm and troubleshooting. |
| [`sre-engineer`](../skills/sre-engineer) | SLIs/SLOs, error budgets and incident-response discipline. |
| [`monitoring-expert`](../skills/monitoring-expert) | Metrics, logs, traces, alert rules and monitoring dashboards. |
| [`security-reviewer`](../skills/security-reviewer) | Defensive security/code review with evidence and risk-ranked findings. |
| [`playwright-expert`](../skills/playwright-expert) | Maintainable browser E2E tests, fixtures, mocks and flaky test diagnosis. |
| [`test-master`](../skills/test-master) | Testing architecture, coverage, mocking and regression strategy. |
| [`architecture-designer`](../skills/architecture-designer) | System architecture, diagrams, decisions and tradeoffs. |
| [`api-designer`](../skills/api-designer) | OpenAPI, REST/GraphQL contracts and versioning. |
| [`rag-architect`](../skills/rag-architect) | Retrieval pipelines, hybrid search, reranking and evaluation. |
| [`spec-miner`](../skills/spec-miner) | Extract verified specifications from undocumented codebases. |
| [`aws-cloudwatch-investigation`](../skills/aws-cloudwatch-investigation) | CloudWatch Logs Insights and metrics correlation for investigation. |
| [`aws-resource-health-diagnose`](../skills/aws-resource-health-diagnose) | Resource health diagnosis and remediation recommendations. |
| [`aws-cost-optimize`](../skills/aws-cost-optimize) | Read-only AWS cost opportunities and remediation drafts. |
| [`ux`](../skills/ux) | Path-first UX audit, microcopy, accessibility and anti-dark-pattern checks. |

### Connecting to apps

| Skill | What it does |
|---|---|
| [`connect`](../skills/connect) | Lets the agent take real actions in Gmail, Slack, GitHub and similar apps through Composio. |
| [`connect-apps`](../skills/connect-apps) | Variant of the above, triggered by requests to send, create or post in external services. |
| [`skill-share`](../skills/skill-share) | Creates a new skill and shares it to Slack through Rube. |

`connect` and `connect-apps` overlap heavily. Keep one if you want fewer competing triggers.

---

## The 832 app-integration skills

Every folder ending in `-automation` is a skill for one service: Spotify, Slack, Stripe, Notion, HubSpot, Shopify, Cloudflare, Google Drive, Salesforce, Ahrefs, Apify and so on. Each one documents the service's tools, parameters, common workflows and known pitfalls, so the agent can call them correctly instead of guessing.

**What you need:**

1. A [Composio](https://composio.dev) account.
2. The Rube MCP server added to your agent: `https://rube.app/mcp`.
3. Authorise each service the first time you use it. The agent gives you a link.

Without those, the skills load but cannot do anything.

**Good to know:**

- They tell the agent to search for current tool schemas first, because the toolkits change.
- They act on **your real accounts** (send email, post messages, charge cards, delete records). Use them deliberately, and do not install ones you will never use.
- Some services appear twice, once with an underscore and once with a hyphen (for example `docker_hub-automation` and `docker-hub-automation`). That comes from the source collection and is kept intact.
- Two folder names begin with a dash (`-21risk-automation`, `-2chat-automation`). Use `--` before them in shell commands.

Browse the complete list with descriptions in [`docs/CATALOG.md`](CATALOG.md).

---

## Browse by use case

Every skill has 1 to 3 use-case tags from one fixed list, kept in [`tags.json`](../tags.json). [`docs/BY-USE-CASE.md`](BY-USE-CASE.md) lists the skills under each tag, and [`docs/CATALOG.md`](CATALOG.md) shows each skill's tags.

The tags: `web-app`, `backend`, `ui-design`, `motion`, `mobile`, `rtl-i18n`, `accessibility`, `qa-testing`, `deploy-ops`, `security`, `ai-llm`, `telegram-bot`, `agent-tools`, `documents`, `writing`, `business`, `app-integration`.

The 832 `*-automation` skills get `app-integration` automatically; every other skill is tagged by hand. The tags live in one file rather than in each skill's header, so a skill can be updated from its source without losing them.

---

## Repository layout

```
.
├── README.md
├── NOTICE.md                  Sources, licenses and attribution
├── skills/                    945 folders: 944 skills + shared/
│   ├── <skill-name>/
│   │   ├── SKILL.md           Required: name, description, instructions
│   │   └── ...                Optional scripts, templates, references
│   └── shared/                Support files, not a skill
├── docs/
│   ├── CATALOG.md             Generated table of every skill, with its tags
│   └── BY-USE-CASE.md         Generated list of skills under each use-case tag
├── tags.json                  Use-case tags: the allowed list and each skill's tags
├── commands/                  Slash commands for the mobile skills
└── scripts/
    ├── install.sh             Copy skills into a skills directory
    ├── validate.py            Structure and tag checks for every skill
    ├── generate_catalog.py    Rebuilds docs/CATALOG.md and docs/BY-USE-CASE.md
    └── skilltags.py           Reads tags.json (used by the two scripts above)
```

---

## Maintaining the collection

```bash
python3 scripts/validate.py          # every skill has SKILL.md, a description, no broken symlinks, and valid tags
python3 scripts/generate_catalog.py  # refresh docs/CATALOG.md and docs/BY-USE-CASE.md
```

To add a skill, create `skills/<name>/SKILL.md` (the `skill-creator` skill in this repo walks you through writing a good one), give it 1 to 3 tags in [`tags.json`](../tags.json) (only tags from its `vocabulary`; add a new tag there only when no existing one fits), run both commands, update the counts in this README, and add the source to [`NOTICE.md`](../NOTICE.md).

---

## Security and trust

A skill is instructions plus, sometimes, scripts the agent will run. Treat installing one like installing a dependency.

- **Review before you install**, especially skills that ship scripts: `mobile-release-check`, `artifacts-builder`, `docx`, `pdf`, `pptx`, `xlsx`, `mcp-builder`, `skill-creator`, `slack-gif-creator`, `ui-ux-pro-max`, `video-downloader`, `webapp-testing`, `tg-widgets`, `tg-rich-messages`, `tg-bot-ops`, `remotion`, and the production web app pattern skills that ship scripts (`persian-rtl-app-polish`, `exact-money-splitting`, `api-contract-test-harness`, `telegram-bot-on-workers-testing`, `llm-output-contracts`, `browser-look-matrix-qa`, `qa-report-to-deploy`, `open-licence-icon-sourcing`).
- **Prefer a small install.** `--core` or named skills expose far less than all 944.
- **Integration skills touch real accounts** through a third-party gateway. Only connect services you intend to automate, and use the narrowest permissions the service offers.
- **Content comes from third parties** (see below) and is bundled as found. It was not security-reviewed here.
- Pin to a commit if you rely on this repository, since skills can change on `main`.

---

## Licensing and attribution

This repository is a **collection**. It does not relicense anything: each skill keeps the terms of the place it came from, and the license files that shipped with a skill are preserved in its folder. The full source table is in [`NOTICE.md`](../NOTICE.md). In short:

| Group | Source | License |
|---|---|---|
| `artifacts-builder`, `brand-guidelines`, `canvas-design`, `frontend-design`, `internal-comms`, `mcp-builder`, `skill-creator`, `slack-gif-creator`, `theme-factory`, `webapp-testing` | Anthropic example skills | Apache-2.0 (license file in each folder) |
| `docx`, `pdf`, `pptx`, `xlsx` | [Anthropic official document skills](https://github.com/anthropics/skills/tree/c82f95bc9d46711213adb11f692bcd915f559ce0/skills) | Apache License 2.0 (`LICENSE.txt` in each folder). See [upstream third-party notices](ANTHROPIC-THIRD-PARTY-NOTICES.md). |
| `web-design-guidelines`, `react-best-practices`, `composition-patterns`, `react-native-skills` | Vercel (`vercel-labs/agent-skills`) | MIT |
| `ui-ux-pro-max` | `nextlevelbuilder/ui-ux-pro-max-skill` | MIT |
| `bencium-controlled-ux-designer`, `bencium-innovative-ux-designer` | `bencium/bencium-claude-code-design-skill` | MIT |
| `accessibility-*`, `shared` | AccessLint (`accesslint/claude-marketplace`) | MIT |
| `ios-screens`, `ios-review`, `ios-flows`, `commands/mobile-app-design` | UXKIN (`uxkin/agent`) | MIT (license file in each folder) |
| `mobile-design-system` | rikucherry1993 (`rikucherry1993/mobile-design-system-skill`) | MIT (license file in the folder) |
| `mobile-release-check`, `commands/mobile-release-check` | Stefan Petrovici | MIT (license file in each folder) |
| `tg-capability-map`, `tg-bot-ops`, `tg-classic-messages`, `tg-rich-messages`, `tg-operator-cards`, `tg-widgets` | serejaris (`serejaris/telegram-skills`) | MIT (license file in each folder) |
| `animate` | OneWave AI (`onewave-ai/claude-skills`) | MIT (license file in the folder) |
| `web-animation-design` | Vercel (`vercel-labs/open-agents`) | MIT (license file in the folder) |
| `remotion` | Remotion (`remotion-dev/skills`) | MIT, as declared in the skill's own frontmatter |
| `emil-design-eng`, `apple-design` | Emil Kowalski (`emilkowalski/skills`) | MIT (license file in each folder) |
| `premium-web-design` | Published in `davila7/claude-code-templates` | MIT according to public listings; review before reusing |
| `app-ui-ux-patterns`, `admin-panel-design`, `qa-verification-discipline`, `cloudflare-api`, `cloudflare-worker-ship-loop`, `multi-model-ai-gateway`, `persian-rtl-app-polish`, `exact-money-splitting`, `versioned-state-sync`, `api-contract-test-harness`, `safe-uploads-on-workers`, `soft-delete-and-purge`, `role-scoped-access-and-audit`, `telegram-bot-on-workers-testing`, `llm-output-contracts`, `demo-scenario-through-own-api`, `browser-look-matrix-qa`, `qa-report-to-deploy`, `open-licence-icon-sourcing` | Ahouei's own skills | Published by the owner. No license file; ask before reusing outside this collection. |
| `cloudflare-one`, `workers-best-practices`, `web-perf` | Cloudflare (`cloudflare/skills`) | Apache-2.0 (license in each folder) |
| `gh-fix-ci`, `gh-address-comments` | OpenAI (`openai/skills`) | Apache-2.0 (license in each folder) |
| `screencast` | Mads Thines (`mthines/agent-skills`) | MIT (license in folder) |
| `aws-well-architected-review` | GitHub (`github/awesome-copilot`) | MIT (license in folder) |
| Additional Skills Directory Cloudflare specialists | Cloudflare (`cloudflare/skills`) | Apache-2.0 (per-folder copy) |
| Jeffallan infrastructure, QA and architecture specialists | `Jeffallan/claude-skills` | MIT (per-folder copy) |
| Additional AWS review / UX skills | GitHub (`github/awesome-copilot`), Mads Thines (`mthines/agent-skills`) | MIT (per-folder copy) |
| Other curated skills and all `*-automation` skills | Composio's *Awesome Claude Skills* collection | Apache-2.0 for the collection. Individual skills may differ, so check each folder. |

MIT and Apache-2.0 both require keeping the copyright and license notices. The upstream `LICENSE` text for the MIT sources is not copied into every folder, so keep the attribution above and in `NOTICE.md` if you redistribute.

---

## Provenance

- **Base collection:** the contents of the `skills/` directory of [Ahouei/Telegram-Music-App](https://github.com/Ahouei/Telegram-Music-App) (commit "Skills Added"), which is a copy of Composio's Awesome Claude Skills. Container folders were flattened: the four document skills moved out of `document-skills/` and the 832 integration skills out of `composio-skills/`. The blank `template-skill` was left out. The four document skills were later replaced in full with the official Apache-2.0 versions at Anthropic revision [`c82f95bc9d46`](https://github.com/anthropics/skills/commit/c82f95bc9d46711213adb11f692bcd915f559ce0).
- **UI/UX additions:** the skills named in Snyk's article [Top Claude skills for UI/UX engineers](https://snyk.io/articles/top-claude-skills-ui-ux-engineers/), each fetched from the repository the article links to.
- **Skills used in the TriPlan project (December 2026):** the skills used while building TriPlan that were not here yet, copied from the owner's Claude skill set. Third-party ones were matched to their upstream repository and keep its license file.
- **Production web app patterns (December 2026):** 13 skills written with `skill-creator` from what was learned building TriPlan, grounded in its code. Project names, people, keys and hosts were left out.
- **Left out on purpose:** the AccessLint reviewer agent and MCP server (they are not skills), the other skills in the Bencium repository, and the community lists the article links to.
