---
name: make-a-product
description: 'Take a product idea or PRD from zero to build-ready documentation. Researches the market, competitors (including their real traction), forum and review pain points, technology, legal and compliance, and integrity or abuse risks. Then writes a research report, a revised PRD with a sharp wedge, a system architecture, feature PRDs with requirement IDs, a ports/adapters/factories code-structure spec, a canonical definitions and edge-case doc built from an independent consistency check, and the pre-code engineering pack: threat model, OpenAPI/WebSocket/event JSON schemas, ADRs, UX flows and wireframes, Phase 0 spike plan, and test strategy. Use when the user says "make a product", "start a project", "research this idea/PRD in all aspects", "make this build-ready", "generate PRDs and architecture", "what docs do we need before coding", or hands over a PRD/idea file and wants it validated and turned into an engineering plan.'
license: MIT
compatibility: Designed for Claude Code (parallel subagents, AskUserQuestion, WebSearch/WebFetch). Works with reduced parallelism in other agents that have web access and file tools.
metadata:
  version: "2.0.0"
  author: DevRohit06
---

# make-a-product

This skill turns an idea or a PRD into a **validated, consistent, build-ready documentation set**, the way a big company would (PR/FAQ → PRD → design doc → ADRs → API-first contracts → security and privacy review → test plan), sized for a 1–3 person team.

**Templates and research briefs:** `references/` next to this file.
- `research-briefs.md`: prompts for the research agents.
- `doc-templates.md`: PRD, feature PRD, canonical doc and architecture outlines.
- `engineering-templates.md`: threat model, ADR, API, UX, spike plan and test strategy outlines.

---

## Operating rules
1. **Work in phases and stop at the checkpoints** (marked ⛳). Report the findings, then ask the user before taking the next big step. Use AskUserQuestion only for decisions that are the user's to make: positioning, first buyer, scope, output format. Everything else gets a sensible default that you state.
2. **Run research tracks as parallel background agents** (`general-purpose`, one message, several Agent calls). Give each one the full context it needs (the briefs are in `references/research-briefs.md`). Relay each result to the user as it arrives, in 5–8 bullets. Never predict a result that hasn't arrived.
3. **Use dated, current sources.** Tell agents today's date and to prefer the last 12–18 months. Have them mark vendor-sourced and unverified numbers. Carry those markings into the docs.
4. **Be blunt about competition.** If the idea already exists, say so, check whether the competitors have real traction, and find the wedge. "Competitors exist" is never on its own a reason to quit or to continue.
5. **One project folder:** `./<project-slug>-research/` in the current working directory, unless the user names another. Layout:
   ```
   research-report.md            Phase 1–2 findings (kept as a historical record)
   <Name>-Research.{html,pdf}    optional shareable report
   <Name>-PRD-v2.md              revised master PRD
   Architecture.md               system design
   prds/00-index.md … 07-*.md    feature PRDs (one per module)
   prds/08-adapters-factories.md code structure (ports/adapters/factories)
   prds/09-canonical-definitions-edge-cases.md   CANONICAL; wins on conflicts
   engineering/                  threat model, 02-api/, 03-adrs/, UX, spikes, tests
   ```
6. **Match the user's stack.** If you know the user's preferred languages and frameworks (from memory, CLAUDE.md/AGENTS.md or the conversation), default to them in the architecture and say why. Otherwise, ask once. Recommend scaffolding with each framework's official CLI.
7. **Never fabricate.** If a source can't be reached (Reddit, X and LinkedIn often block fetches), say so in the doc and note how it was compensated for.
8. **If your agent has persistent memory, save a project memory** at the end: where the docs live, the key decisions, and the canonical doc.

---

## Phase 1: Understand the input
- Read the idea or PRD file (for PDFs, read every page).
- Summarise it for the user in 5 lines.
- List its **structural gaps** straight away. Typical ones:
  - a missing core object (e.g. "the task")
  - protocols or tech used the wrong way
  - a thin journey for the secondary user
  - no metrics targets
  - no pricing
  - enforcement ideas that harm innocent users

## Phase 2: Broad research (4 parallel agents)
Launch these four together (briefs in `references/research-briefs.md`):
1. **Competitive landscape:** incumbents, AI-native startups, pricing, demand signals, an honest gap analysis.
2. **Technical building blocks:** vendor options with real numbers (pricing, limits, failure modes), the right abstractions, a recommended stack, cost per unit, the hard problems.
3. **Legal, compliance and trust:** jurisdictions relevant to the user and the buyers, sector regulation, platform and provider terms, user-trust evidence, an MVP compliance checklist.
4. **Integrity, abuse and fairness:** how users will cheat or abuse the system, what works vs theatre, a layered low-friction design.

Then write `research-report.md`. It contains:
- an executive summary
- PRD problems, as a table of issue → recommendation
- market
- technical
- integrity
- legal
- recommended next steps
- sources

Optionally, render a styled HTML file and print it to PDF with headless Chrome or Edge (`--headless=new --print-to-pdf`).

⛳ **Checkpoint:** give the headline findings. If the competition looks strong, expect the question "should we drop it?". Answer with: competition validates demand, the real risk is copying without a wedge, a list of candidate wedges, and a 2-week validation plan.

## Phase 3: Deep validation (2 parallel agents)
Run this when the user names direct competitors or wants more certainty.
1. **Traction check** on the closest competitors:
   - funding, customers and logos, team size and hiring, launch reception
   - pivots (YC directory slugs, Wayback snapshots)
   - a verdict per company: strong / some / little / no evidence
2. **Forum pain-point mining:**
   - Sources: HN through the Algolia API, Blind, G2, Capterra, Trustpilot and Reddit (or proxies if Reddit is blocked).
   - Split findings by user type.
   - Rank the top 5 unmet needs by strength of evidence, and say which ones the product could credibly own.

Append both to the research report.

⛳ **Checkpoint:** recommend a wedge grounded in the pain evidence, not in the original PRD's assumptions. If the user proposes adding big adjacent ideas (marketplaces, job agents, decision models), research them quickly. Then advise a **staged path**: core wedge first, adjacent features later through defined extension points.

## Phase 4: Revised PRD
Ask (AskUserQuestion) about: **positioning** (recommended option first), **first buyer**, and **output format**.

Write `<Name>-PRD-v2.md` using `references/doc-templates.md` §1. It covers:
- the problem, with evidence
- positioning against competitors
- users and principles
- core objects and flows for every role
- rules
- the business model (budget or pricing)
- the architecture sketch
- MVP scope in and out
- a pricing hypothesis
- metrics **with targets**
- compliance requirements
- risks
- validation before build
- open questions
- a changelog from v1

## Phase 5: Architecture
Write `Architecture.md` (template in `references/doc-templates.md` §2). It covers:
- design goals
- a system overview diagram
- components
- the data model (SQL-ish)
- the critical algorithms (e.g. budget enforcement, provenance)
- key flows (mermaid sequence diagrams)
- state machines
- security and privacy
- deployment with cost per unit
- the repository layout
- the build order
- extension points for later phases
- open technical questions

Prefer simplifications the research reveals (e.g. "no translation layer is needed because each client speaks its provider's native API").

## Phase 6: Feature PRDs
Ask about the set: MVP features (default), roadmap phases, or both. Write `prds/00-index.md` plus one PRD per module (template in `references/doc-templates.md` §3). Each one has:
- a requirement-ID prefix
- P0/P1/P2 priorities
- user stories
- numbered requirements
- UX notes
- data and API
- **testable acceptance criteria**
- edge cases
- metrics
- open questions

The index holds the cross-cutting rules, the dependency graph and the pilot-readiness checklist.

## Phase 7: Verify, make one doc canonical, add edge cases, set the code structure
1. **Independent consistency review.** Spawn one `general-purpose` agent with read-only instructions. Give it the file list, **not** your conclusions. It hunts for:
   - contradictions (numbers, thresholds, enums, states, names)
   - references in one doc that are missing from another (tables, jobs, events, states)
   - ambiguous or untestable requirements
   - about 15 missing edge cases per module
2. While it runs, write `prds/08-adapters-factories.md` (template in `references/doc-templates.md` §5). Every external dependency sits behind a **port**, with one **adapter** per vendor, built by a generic **registry factory** keyed by a name stored in config or on the DB record. It also covers:
   - capability checks
   - error classification
   - a fake adapter for every port
   - contract test suites
   - a `depguard`-style import rule
   - the composition root
   - later-phase ports with guardrails built into their types
3. Write `prds/09-canonical-definitions-edge-cases.md` (template in `references/doc-templates.md` §4):
   - **Part A:** canonical definitions (thresholds, state machines on separate axes, enums, event catalog, names).
   - **Part B:** a resolution log with one row per conflict.
   - **Part C:** an edge-case catalog `EC-<MODULE>-<nn>`, each entry as situation → expected behaviour.
4. **Patch every source document** to match. Use a strict find-and-replace helper that fails unless each target matches exactly once. Keep it in a temporary folder and delete it afterwards. Then grep for stale terms and fix any leftovers.
5. Add the "PRD 09 is canonical" rule and links to 08 and 09 in the index.

⛳ **Checkpoint:** report the number of conflicts fixed and the judgement calls you made, so the user can overrule them.

## Phase 8: Pre-code engineering pack
Explain how big companies gate a launch, show which documents already exist, and list what's missing in priority order. Then, if the user agrees, write `engineering/` (outlines in `references/engineering-templates.md`):
1. `01-threat-model.md`:
   - STRIDE analysis: assets, actors (treat the end user as an adversary where relevant), trust boundaries, and a threats table with severity, mitigation, requirement and test.
   - Residual risks, plus new `SEC-xx` requirements.
   - Always consider: injection into your own AI pipelines; XSS from user-controlled content in replays or viewers; tenant isolation; secrets; archive extraction; SSRF.
2. `02-api/openapi.yaml`, `02-api/websocket.md`, `02-api/events.schema.json`. Enums must match the canonical doc. Validate the JSON (and the YAML if PyYAML is available).
3. `03-adrs/`: a README index plus one file per decision (Status, Context, Decision, Alternatives, Consequences). Decisions waiting on spikes are marked "Proposed". **Write each ADR with the Write tool**; large multi-heredoc shell batches tend to break.
4. `04-ux-flows-wireframes.md`: principles, route map, flows per role, ASCII wireframes of the key screens, component inventory.
5. `05-spike-plan.md`: S0 skeleton (ports, registry, fakes), then one spike per architecture-killing risk, each with experiments and a **go/no-go table**, and an exit meeting.
6. `06-test-strategy.md`: test layers, named critical suites (`TS-*`) mapped to requirements, edge-case-to-test mapping enforced in CI, environments, the CI pipeline, release gates, and what you deliberately don't test yet.

Patch the architecture or canonical doc with anything new the engineering pack introduces (e.g. new settings or columns).

## Phase 9: Wrap-up
- If your agent has persistent memory, record the project (paths, key decisions, the canonical doc) there.
- Final message:
  - the file table
  - the decisions you made that need confirming
  - what was **not** verified (blocked sources, unparsed YAML)
  - the recommended next step: usually Phase 0 spikes plus the customer interview script

## Quality bar
- Every requirement can be tested.
- Every threshold is either canonical or marked *(config)*.
- No enum is defined in two places with different values.
- Every flag or automated signal is advisory, and a human decides wherever people are judged.
- No surveillance or biometrics unless a legal review supports it.
- Costs are given per unit.
- Sources are listed, with vendor and unverified figures marked.
