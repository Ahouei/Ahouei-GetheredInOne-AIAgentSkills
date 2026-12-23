# Agent Skills Collection

**A practical library of reusable AI-agent workflows.** Find, review, and install a small set of skills for the work in front of you, rather than loading an entire directory blindly.

<!-- collection-stats:start -->
| **944 skills** | **112 curated** | **832 integrations** | **11 workflow profiles** |
|---:|---:|---:|---:|
| 17 categories | Engineering · Design · AI | Composio/Rube-powered | Pick a focused bundle |
<!-- collection-stats:end -->

[**Start here →**](docs/START-HERE.md) · [Browse by category](docs/BY-USE-CASE.md) · [Full catalog](docs/CATALOG.md) · [Offline skill browser](docs/skill-browser.html) · [Persian quick start / راهنمای فارسی](docs/START-HERE.fa.md)

<a id="the-80-curated-skills"></a>
<a id="the-108-curated-skills"></a>
<a id="the-110-curated-skills"></a>
<a id="the-112-curated-skills"></a>

## Choose the right skills

| Workflow | Start with |
|---|---|
| UI/UX, portfolio and motion | `web-design` |
| Cloudflare Workers, agents and Turnstile | `cloudflare` |
| AWS, Kubernetes, Terraform and incidents | `aws-devops` |
| Defensive review and access policies | `security` |
| Browser tests, API contracts and GitHub CI | `qa-ci` |
| Mobile and Persian-first PWA | `mobile-pwa` |
| RAG and AI-powered products | `ai-products` |
| Word, PDF, slides and spreadsheets | `documents` |
| API design, data sync and transactions | `product-backend` |
| Telegram Bots | `telegram` |
| AI video generation, motion, and review | `video-studio` |

Profiles are optional named bundles from [`profiles.json`](profiles.json). They do not install anything by themselves or grant access to apps or accounts. Open the **[full catalog](docs/CATALOG.md)** for every folder or download the **[offline skill browser](docs/skill-browser.html)** and open it locally to search, filter and build a named install command. GitHub displays the HTML source; use Download raw file for the interactive view. Its source links target the main branch.

## Quick start

Requires Bash; the optional catalog and profile functions use Python 3 (standard library only). Start from a checkout of this repository:

```bash
git clone https://github.com/Ahouei/Ahouei-GetheredInOne-AIAgentSkills.git
cd Ahouei-GetheredInOne-AIAgentSkills

# Inspect all curated matches for a topic.
python3 scripts/skill_catalog.py search "kubernetes" --kind curated
python3 scripts/skill_catalog.py profiles

# Preview a small named bundle. No files are copied on dry-run.
bash scripts/install.sh --profile aws-devops --dry-run

# Install only that bundle into a project you choose (Claude Code example).
bash scripts/install.sh --dest /path/to/project/.claude/skills --profile aws-devops

# Or choose exact folders. Existing folders are skipped unless --force is given.
bash scripts/install.sh --dest /path/to/project/.agents/skills api-designer gh-fix-ci
```

Legacy commands remain supported: `scripts/install.sh`, `--core`, `--project`, `--global`, named folders, `--dest`, `--dry-run`, and `--force`. The existing default is a global Claude skills directory; prefer an explicit project destination and a small set. See [installation and platform guidance](docs/START-HERE.md) before using a new target.

## How the repository is organized

```text
skills/              One stable directory per skill; each contains SKILL.md
commands/            Optional Claude slash-command entry points
profiles.json        Named bundles: just lists of skill folder names
tags.json            Controlled category vocabulary + folder mappings
scripts/             Installer, validator, deterministic catalog generators, query CLI
docs/                Guides, full index, offline browser, source and review notes
tests/               Collection-level checks that never run bundled skill scripts
.github/             Read-only validation workflow and contribution templates
NOTICE.md            Per-source attribution and license notices
```

Skills remain at their original `skills/<name>/SKILL.md` paths. Categories and profiles are an index, not a destructive folder migration. The `shared/` folder supports AccessLint and is not counted as a skill. Installation automatically includes it when a selected AccessLint skill needs it.

## Documentation

- **[Start here](docs/START-HERE.md)** – prerequisites, selection, installation and troubleshooting.
- **[Skill guide](docs/SKILL-GUIDE.md)** – the preserved detailed walkthrough for the curated set, commands, integrations and source context.
- **[Categories](docs/BY-USE-CASE.md)** and **[catalog](docs/CATALOG.md)** – generated inventory; **[JSON index](docs/skills-index.json)** for tools and agents.
- **[Workflow profiles](docs/PROFILES.md)** – examples and how to define a bundle.
- **[Maintenance](docs/MAINTENANCE.md)** – import, license verification, validation, releases and dependency review.
- **[Licensing](docs/LICENSING.md)** and [NOTICE](NOTICE.md) – per-source terms and limits; no blanket license is asserted.
- **[Security](SECURITY.md)**, **[Contributing](CONTRIBUTING.md)** and [changelog](CHANGELOG.md).
- **[Video workflow and provenance](docs/VIDEO-STUDIO.md)** – AI and code-drawn music video skills, setup boundaries, and source-only alternatives.
- **[Skills Directory curation review](docs/SKILLS-DIRECTORY-2026-12-22.md)** – pinned sources and tests for the 28 added skills.

<a id="licensing-and-attribution"></a>

## Trusted workflows, not blind execution

A skill can contain scripts and agent instructions. Inspect its source, terms, dependencies, required credentials and side effects before using it. Use a disposable project for new skills, least-privilege accounts and explicit approval for live writes. App-integration skills typically require Composio/Rube and separately authorized service accounts. Nothing in this collection grants permission to access them. A catalog entry or automated grade is not proof of security, redistribution permission, or runtime compatibility.

The repository is a mixed-license collection, not a relicensing of upstream work. Preserve each relevant license and attribution. If a folder has no clear license, do not assume public means reusable. See [the security and licensing guidance](docs/LICENSING.md) and [maintenance checklist](docs/MAINTENANCE.md).

## Maintain the collection

```bash
python3 scripts/validate.py
python3 scripts/generate_catalog.py
python3 scripts/generate_hub.py
python3 -m unittest discover -s tests -v
node tests/skill_browser.test.cjs
```

CI checks the generated documents, metadata, profiles, and installer behavior in isolation. It does not execute third-party skills, connect accounts, or deploy anything. Report issues or propose additions via [the contribution guide](CONTRIBUTING.md).
