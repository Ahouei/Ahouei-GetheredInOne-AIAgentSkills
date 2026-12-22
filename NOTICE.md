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
| `premium-web-design`, `emil-design-eng`, `apple-design`, `app-ui-ux-patterns`, `admin-panel-design`, `qa-verification-discipline`, `cloudflare-api`, `cloudflare-worker-ship-loop`, `multi-model-ai-gateway`, `persian-rtl-app-polish`, `exact-money-splitting`, `versioned-state-sync`, `api-contract-test-harness`, `safe-uploads-on-workers`, `soft-delete-and-purge`, `role-scoped-access-and-audit`, `telegram-bot-on-workers-testing`, `llm-output-contracts`, `demo-scenario-through-own-api`, `browser-look-matrix-qa`, `qa-report-to-deploy`, `open-licence-icon-sourcing` | Ahouei's own skills, published here by the owner. The 13 production web app pattern skills (from `persian-rtl-app-polish` on) were written from the owner's TriPlan project. `admin-panel-design` includes a worked example from Leitneria; `cloudflare-worker-ship-loop` names the owner's roadmap site as its example. `emil-design-eng` summarises Emil Kowalski's published design-engineering approach (see animations.dev); `apple-design` summarises Apple's public WWDC design talks; `app-ui-ux-patterns` includes a worked example from the owner's Leitneria project. | No license file. All rights reserved by the owner unless a license is added. |
| `changelog-generator`, `competitive-ads-extractor`, `connect`, `connect-apps`, `content-research-writer`, `developer-growth-analysis`, `domain-name-brainstormer`, `file-organizer`, `image-enhancer`, `invoice-organizer`, `langsmith-fetch`, `lead-research-assistant`, `meeting-insights-analyzer`, `raffle-winner-picker`, `skill-share`, `tailored-resume-generator`, `twitter-algorithm-optimizer`, `video-downloader` | Composio's Awesome Claude Skills collection | Apache License 2.0 for the collection. Individual skills may carry their own terms. |
| All 832 `*-automation` skills | Composio's Awesome Claude Skills collection (`composio-skills/`) | Apache License 2.0 for the collection. Individual skills may carry their own terms. |

The four MIT sources do not ship a license file inside each skill folder in this repository. The MIT license requires the copyright notice and permission text to travel with copies; when you redistribute these skills, include the license from the upstream repository linked above.

## Trademarks

Service and product names in the `*-automation` skills (Spotify, Slack, Stripe, and so on) belong to their owners. Their appearance here does not imply endorsement.

## Not covered

Composio, Rube and the connected services have their own terms of service and pricing. Using the integration skills requires accepting those separately.
