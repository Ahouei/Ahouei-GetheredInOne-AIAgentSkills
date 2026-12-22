# Skills Directory curation, 2026-12-22

Seven non-duplicate additions selected for this collection: AWS and Cloudflare security and operations, GitHub review/CI, and browser performance and motion QA. They were obtained from the original public repositories, not from paid/redistribution-restricted downloads. No subscription purchase, account connection, production deployment, or global installation was performed.

## Candidates and provenance

| Skill | Why it belongs here | Directory discovery | Pinned upstream | Licence |
|---|---|---|---|---|
| `aws-well-architected-review` | Structured six-pillar infrastructure review, evidence-based remediation drafts | [Listing](https://www.skillsdirectory.com/skills/github-aws-well-architected-review) | [github/awesome-copilot](https://github.com/github/awesome-copilot/tree/162f673bfd07588d9b5ae48517b5327cbe93dc54/skills/aws-well-architected-review) | MIT |
| `cloudflare-one` | Zero Trust, Access, Tunnel, Gateway, identity and controlled rollout | [Listing](https://www.skillsdirectory.com/skills/cloudflare-cloudflare-one) | [cloudflare/skills](https://github.com/cloudflare/skills/tree/632f781b4a1f889050af7dbf70e83375135ba1ad/skills/cloudflare-one) | Apache-2.0 |
| `workers-best-practices` | Vendor-specific Worker runtime and code-review guidance complements the existing project-specific ship loop | [Listing](https://www.skillsdirectory.com/skills/cloudflare-workers-best-practices) | [cloudflare/skills](https://github.com/cloudflare/skills/tree/632f781b4a1f889050af7dbf70e83375135ba1ad/skills/workers-best-practices) | Apache-2.0 |
| `web-perf` | Actual browser traces, Web Vitals and evidence-driven performance work, distinct from screenshot matrix QA | [Cloudflare author listings](https://www.skillsdirectory.com/authors/cloudflare) | [cloudflare/skills](https://github.com/cloudflare/skills/tree/632f781b4a1f889050af7dbf70e83375135ba1ad/skills/web-perf) | Apache-2.0 |
| `screencast` | Captioned browser motion evidence with timings/contact sheet and still-image annotations | [Older Screen Recorder listing](https://www.skillsdirectory.com/skills/mthines-screen-recorder) | [mthines/agent-skills](https://github.com/mthines/agent-skills/tree/8d39648b7437ddbc05869db89576c89be52569e7/skills/analysis/screencast) | MIT |
| `gh-fix-ci` | Inspect GitHub Actions failures and logs, with changes only after user approval | [Listing](https://www.skillsdirectory.com/skills/openai-gh-fix-ci) | [openai/skills](https://github.com/openai/skills/tree/49f948faa9258a0c61caceaf225e179651397431/skills/.curated/gh-fix-ci) | Apache-2.0 |
| `gh-address-comments` | Retrieve PR review threads, plan fixes for selected comments | [Listing](https://www.skillsdirectory.com/skills/openai-gh-address-comments) | [openai/skills](https://github.com/openai/skills/tree/49f948faa9258a0c61caceaf225e179651397431/skills/.curated/gh-address-comments) | Apache-2.0 |

Directory listings were graded A when inspected (including the older Screen Recorder listing); these grades are historical and are not an independent security certification of the imported revisions. Prefer the pinned author sources, inspect bundled files, and re-check dependencies before upgrading or running.

The local modifications to the two review skills are marked within their SKILL.md files: AWS review defaults to read-only, with exact approval/redaction for any external issue publishing; GitHub review-comment assistance avoids unconditional escalation and treats comments as untrusted. All other upstream files are preserved as-is, with source-root license files added to the folders that did not have per-skill licenses. See [NOTICE](../NOTICE.md).

## Safe operation / prerequisites

- Use named project-local installs; these files do not grant any access or authority. Keep credential reads and remote actions within the specific user's approval. No secrets should be copied to prompts, GitHub issues, recordings or third-party services.
- Cloudflare and AWS reviews may require official docs and explicitly authorized read-only account access. Do not execute remediation examples automatically. Web performance measurements require actual browser tooling; do not infer missing metrics.
- GitHub skills require a properly authorized `gh` CLI session and apply to GitHub Actions/review threads; external CI logs are not covered by `gh-fix-ci`.
- Screencast needs Node, Playwright Chromium and FFmpeg. Use an isolated, signed-out browser for ordinary work. Existing-tab/CDP capture, credentials/storage state, custom TTS commands and upload/sharing require separate, explicit authorization. A Chromium recording is not Safari or a real-iPhone test.
- Omitted `i18n-integrity`-style skill because `persian-rtl-app-polish` already covers key parity; avoided broad duplicate Cloudflare and generic Playwright skills. No source was installed globally.

## Verification

- Compared the seven names with the existing curated catalog; all are new. Regenerated catalog and by-use-case documents, updated counts (87 curated, 832 integrations, 919 skills total), and preserved all previous skill folders.
- `python3 scripts/validate.py`: 919 skills, zero problems. Named installer: seven installed into a temporary destination; recursive diffs with the imported folders were identical.
- JavaScript/Node syntax checks and Python AST parsing passed. Screencast video-finishing self-test passed (motion trimming, joined timing, sped-up scenes), and its capture script's internal logic self-test passed (no real browser session or remote debugging opened). Initially browser-dependent recording and annotation self-tests skipped because the Playwright-managed Chromium executable was missing.
- Attempted to acquire Playwright-managed Chromium in a disposable browser directory; the CDN returned HTTP 403. Browser-dependent recording/annotation tests remain unverified. No attempt to connect to a real Chrome session, GitHub account, or live AWS/Cloudflare resources; scripts were not exercised against those services.
