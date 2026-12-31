# Notice: sources, licenses and attribution

This repository bundles third-party agent skills. It is a collection and does not relicense any of them. Each skill remains under the terms of its original source. License files that shipped inside a skill folder are preserved there (for example `skills/docx/LICENSE.txt`, `skills/frontend-design/LICENSE.txt`).

## Sources

| Skills | Source | License |
|---|---|---|
| `artifacts-builder`, `brand-guidelines`, `canvas-design`, `internal-comms`, `mcp-builder`, `skill-creator`, `slack-gif-creator`, `theme-factory`, `webapp-testing` | Anthropic example skills, via Composio's Awesome Claude Skills collection | Apache License 2.0 (`LICENSE.txt` in each folder) |
| `frontend-design` | Anthropic example skills, https://github.com/anthropics/skills | Apache License 2.0 (`LICENSE.txt` in the folder) |
| `docx`, `pdf`, `pptx`, `xlsx` | [Anthropic official document skills](https://github.com/anthropics/skills/tree/c82f95bc9d46711013adb11f692bcd915f559ce0/skills), revision `c82f95bc9d46711013adb11f692bcd915f559ce0` | Apache License 2.0 (`LICENSE.txt` in each folder). The complete upstream [third-party notices](docs/ANTHROPIC-THIRD-PARTY-NOTICES.md) are preserved separately. |
| `web-design-guidelines`, `react-best-practices`, `composition-patterns`, `react-native-skills` | Vercel, https://github.com/vercel-labs/agent-skills | MIT |
| `ui-ux-pro-max` | Next Level Builder, https://github.com/nextlevelbuilder/ui-ux-pro-max-skill | MIT (Copyright (c) 2024 Next Level Builder) |
| `bencium-controlled-ux-designer`, `bencium-innovative-ux-designer` | bencium.io, https://github.com/bencium/bencium-claude-code-design-skill | MIT (Copyright (c) 2026 bencium.io) |
| `accessibility-audit`, `accessibility-diff`, `accessibility-fix`, `accessibility-inspect`, `accessibility-scan`, `shared` | AccessLint, https://github.com/accesslint/claude-marketplace (`plugins/accesslint/skills/`) | MIT |
| `ios-screens`, `ios-review`, `ios-flows`, and the commands in `commands/mobile-app-design/` | UXKIN, plugin "Mobile App Design (iOS)", https://github.com/uxkin/agent | MIT (Copyright (c) 2026 UXKIN), `LICENSE` in each folder |
| `mobile-design-system` | rikucherry1993, https://github.com/rikucherry1993/mobile-design-system-skill | MIT (Copyright (c) 2026 rikucherry1993), `LICENSE` in the folder |
| `mobile-release-check`, and the commands in `commands/mobile-release-check/` | Stefan Petrovici, plugin "Mobile Release Check" | MIT (Copyright (c) 2026 Stefan Petrovici), `LICENSE` in each folder |
| `tg-capability-map`, `tg-bot-ops`, `tg-classic-messages`, `tg-rich-messages`, `tg-operator-cards`, `tg-widgets` | serejaris, https://github.com/serejaris/telegram-skills | MIT (Copyright (c) 2026 serejaris), `LICENSE` in each folder |
| `animate` | OneWave AI, https://github.com/onewave-ai/claude-skills (an earlier version of `animate/SKILL.md`) | MIT (Copyright (c) 2025 OneWave AI), `LICENSE` in the folder |
| `web-animation-design` | Vercel, https://github.com/vercel-labs/open-agents (`.agents/skills/web-animation-design`, an earlier version via mcpmarket) | MIT (Copyright (c) 2026 Vercel, Inc.), `LICENSE.md` in the folder |
| `remotion` | Remotion, https://github.com/remotion-dev/skills (an earlier single-skill version) | MIT as declared in the skill's frontmatter (`license: MIT`). The upstream repository ships no license file. Remotion itself has its own license for companies; see remotion.dev/license. |
| `emil-design-eng`, `apple-design` | Emil Kowalski, https://github.com/emilkowalski/skills (earlier versions of both skills) | MIT (Copyright (c) 2026 Emil Kowalski), `LICENSE` in each folder |
| `premium-web-design` | Published by Daniel Avila in https://github.com/davila7/claude-code-templates (`cli-tool/components/skills/creative-design/premium-web-design`). That repository also collects work by others, so the original author is not confirmed. | MIT according to public listings of that repository. No license file here yet: review before reusing. |
| `app-ui-ux-patterns`, `admin-panel-design`, `qa-verification-discipline`, `cloudflare-api`, `cloudflare-worker-ship-loop`, `multi-model-ai-gateway`, `persian-rtl-app-polish`, `exact-money-splitting`, `versioned-state-sync`, `api-contract-test-harness`, `safe-uploads-on-workers`, `soft-delete-and-purge`, `role-scoped-access-and-audit`, `telegram-bot-on-workers-testing`, `llm-output-contracts`, `demo-scenario-through-own-api`, `browser-look-matrix-qa`, `qa-report-to-deploy`, `open-licence-icon-sourcing` | Ahouei's own skills, published here by the owner. The 13 production web app pattern skills (from `persian-rtl-app-polish` on) were written from the owner's TriPlan project. `admin-panel-design` includes a worked example from Leitneria; `cloudflare-worker-ship-loop` names the owner's roadmap site as its example. `app-ui-ux-patterns` includes a worked example from the owner's Leitneria project. | No license file. All rights reserved by the owner unless a license is added. |
| `changelog-generator`, `competitive-ads-extractor`, `connect`, `connect-apps`, `content-research-writer`, `developer-growth-analysis`, `domain-name-brainstormer`, `file-organizer`, `image-enhancer`, `invoice-organizer`, `langsmith-fetch`, `lead-research-assistant`, `meeting-insights-analyzer`, `raffle-winner-picker`, `skill-share`, `tailored-resume-generator`, `twitter-algorithm-optimizer`, `video-downloader` | Composio's Awesome Claude Skills collection | Apache License 2.0 for the collection. Individual skills may carry their own terms. |
| All 832 `*-automation` skills | Composio's Awesome Claude Skills collection (`composio-skills/`) | Apache License 2.0 for the collection. Individual skills may carry their own terms. |

The four MIT sources do not ship a license file inside each skill folder in this repository. The MIT license requires the copyright notice and permission text to travel with copies; when you redistribute these skills, include the license from the upstream repository linked above.

## Skills Directory selections (December 22, 2026)

| Skills | Upstream pinned revision | License |
|---|---|---|
| `cloudflare-one`, `workers-best-practices`, `web-perf` | [cloudflare/skills@632f781](https://github.com/cloudflare/skills/tree/632f781b4a1f889050af7dbf70e83375135ba1ad) | Apache-2.0; upstream license copied into each folder. |
| `gh-fix-ci`, `gh-address-comments` | [openai/skills@49f948f](https://github.com/openai/skills/tree/49f948faa9258a0c61caceaf225e179651397431) | Apache-2.0; original licenses preserved. Local authorization adaptation in `gh-address-comments/SKILL.md`. |
| `screencast` | [mthines/agent-skills@8d39648](https://github.com/mthines/agent-skills/tree/8d39648b7437ddbc05869db89576c89be52569e7) | MIT; upstream license copied into folder. |
| `aws-well-architected-review` | [github/awesome-copilot@162f673](https://github.com/github/awesome-copilot/tree/162f673bfd07588d9b5ae48517b5327cbe93dc54) | MIT; upstream license copied into folder. Local read-only/authorization guardrails added. |

See the [selection and verification report](docs/SKILLS-DIRECTORY-2026-12-22.md) for directory listings, scope and limitations.

### Expanded selection

| Skills | Pinned upstream | Licence |
|---|---|---|
| `agents-sdk`, `durable-objects`, `wrangler`, `turnstile-spin`, `cloudflare-email-service`, `cloudflare-one-migrations` | [cloudflare/skills@632f781](https://github.com/cloudflare/skills/tree/632f781b4a1f889050af7dbf70e83375135ba1ad) | Apache-2.0; upstream license included in each folder. |
| `terraform-engineer`, `kubernetes-specialist`, `sre-engineer`, `monitoring-expert`, `security-reviewer`, `playwright-expert`, `test-master`, `architecture-designer`, `api-designer`, `rag-architect`, `spec-miner` | [Jeffallan/claude-skills@2a77592](https://github.com/Jeffallan/claude-skills/tree/2a775921812cc1621a104c29adc2a72d0d243b9d) | MIT; upstream license included in each folder. |
| `aws-cloudwatch-investigation`, `aws-resource-health-diagnose`, `aws-cost-optimize` | [github/awesome-copilot@162f673](https://github.com/github/awesome-copilot/tree/162f673bfd07588d9b5ae48517b5327cbe93dc54) | MIT; upstream license included in each folder. |
| `ux` | [mthines/agent-skills@8d39648](https://github.com/mthines/agent-skills/tree/8d39648b7437ddbc05869db89576c89be52569e7) | MIT; upstream license included in each folder. |

All 21 expanded skills retain full upstream folders and license; each `SKILL.md` carries a marked local scope/authorization note. The other source files are unmodified.

## Trademarks

Service and product names in the `*-automation` skills (Spotify, Slack, Stripe, and so on) belong to their owners. Their appearance here does not imply endorsement.

## Not covered

Composio, Rube and the connected services have their own terms of service and pricing. Using the integration skills requires accepting those separately.

## Video workflow additions (December 23, 2026)

| Skill | Pinned upstream | License and provenance |
|---|---|---|
| `watch` | [bradautomates/claude-video@03ceb42](https://github.com/bradautomates/claude-video/tree/03ceb42f7fa2c4439aca01752118044baabffb8f/skills/watch) | MIT, copyright Bradley Bonanno; original root LICENSE preserved inside skill. No marketplace hooks imported. |
| `ai-video-generation` | [inference-sh/skills@ad7935d](https://github.com/inference-sh/skills/tree/ad7935d9a1972c81b87fa00deb27869b0524e371/tools/video/ai-video-generation) | Explicit MIT declaration and MIT text link from upstream README; retained in UPSTREAM-LICENSE.md. No standalone license file or named copyright notice was present; no notice fabricated. |

Both SKILL.md files contain marked local approval/privacy notes; watch key handling is adapted to avoid secrets in chat. All bundled script files are unchanged. See [video workflow review](docs/VIDEO-STUDIO.md).

## Music video workflow additions (December 23, 2026)

| Skill / source | Pinned upstream | License and provenance |
|---|---|---|
| `music-video` | [sagearbor/claude-music-video-skill@c764e18](https://github.com/sagearbor/claude-music-video-skill/tree/c764e18b8927dca5ea219fa42b78194fde28214f) | MIT, copyright Sage Arbor. Original LICENSE preserved. Includes the original reference examples, scripts, tests and template; excludes upstream .gitignore. |
| `varg-music-video` | [vargHQ/skills@4810922](https://github.com/vargHQ/skills/tree/4810922f26e289cba917f0a1e5c1bb1d8e21548e/varg-music-video) | MIT, copyright vargai Inc. Original root LICENSE preserved. Sibling Varg skills, MCP connection configuration and hooks are not copied. |
| `music_vid_gen` (reference only) | [matthewmiglio/music_vid_gen@e650ea0](https://github.com/matthewmiglio/music_vid_gen/tree/e650ea0993682814c79a91361ec2f4b8dd043bbe) | No license or permission statement identified at pinned revision. Source link only; not bundled, indexed as a skill or installed. |

Local safety notes specify approvals, privacy, dependency and publishing controls. Sage instructions are adapted for project-local paths and to avoid moving source assets, private session logs and implicit collection edits; Varg's links to unbundled siblings now point to the source repository. Bundled scripts and templates are unchanged. See [video workflow review](docs/VIDEO-STUDIO.md).
