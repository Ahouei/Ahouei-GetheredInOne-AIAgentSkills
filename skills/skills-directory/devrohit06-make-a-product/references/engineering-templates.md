# Engineering pack templates

## How big companies gate a launch (explain this to the user, then size it down)
| Stage | Practice | Small-team equivalent |
|---|---|---|
| Why | Amazon PR/FAQ | The PRD's problem and positioning sections |
| What | PRD + UX specs | PRD v2 + feature PRDs + wireframes |
| How | Design doc / RFC with alternatives | Architecture + ADRs |
| Interfaces | API-first review (Stripe) | OpenAPI + WebSocket + event JSON Schema |
| Security | Threat model (Microsoft's STRIDE) | `01-threat-model.md` |
| Privacy | Privacy review, DPIA | Compliance section + legal docs before the pilot |
| Quality | Test plan | `06-test-strategy.md` |
| Ops | Production readiness review (Google SRE) | SLOs, alerts, runbooks before the pilot |
| Launch | Launch checklist, pre-mortem | Pilot-readiness checklist in the index |

**Before code:** threat model, API contracts, ADRs, UX flows, spike plan, test strategy.
**Before the pilot:** terms, privacy policy, DPA, sub-processor list, user notice, retention policy, DPIA template; RBAC permission matrix; SLOs, alerts, runbooks, incident response; analytics tracking plan; unit economics; content (templates, guides); customer interview script.
**At general availability:** SOC 2 readiness, VPAT, regulatory technical documentation, on-call, status page.

## 01 Threat model
```
Method: STRIDE per trust boundary · scope · review cadence
1. Assets (A1..: what + why it matters)
2. Actors (trust level + capability; the end user can be an adversary)
3. Trust boundaries (ASCII diagram TB1..)
4. Threats by area (table: ID | STRIDE | threat | severity | mitigation | requirement | test)
   Always check: bypassing outbound controls; key or secret theft; telemetry tampering; sandbox escape;
   denial of wallet; budget bypass; XSS from user content in viewers; prompt injection into
   your own AI pipelines; invite or link forwarding; ID enumeration; tenant isolation; role escalation;
   silent decision changes; zip slip / archive bombs; over-broad OAuth tokens; SSRF; vendor breach.
5. Residual risks (accepted, stated to customers)
6. New security requirements SEC-01.. (owner PRD)
```

## 02 API contracts
- `openapi.yaml` (3.1): tags per area; company routes vs end-user routes; RFC 9457 Problem errors; cursor pagination; enums copied **exactly** from the canonical doc; `writeOnly` for secrets; 409/422/425 used meaningfully.
- `websocket.md`: per channel: auth, a direction/type/data table, close codes.
- `events.schema.json` (2020-12): the envelope plus `$defs` per payload, with `if/then` keyed by `type`.

## 03 ADRs
README index table (ADR | decision | status). Each file:
```
# ADR-NNN: <Decision>
Status: Accepted | Proposed (confirm after spike Sx) | Superseded by ADR-xxx · date
Context: …  Decision: …  Alternatives: …  Consequences: …
```
Typical set: record decisions; language and runtime; datastores; build vs buy for the riskiest component; billing or keys model; main vendor (Proposed); code-structure pattern; automation limits (human-in-the-loop); detection approach; event storage; privacy exclusions; network or edge topology (Proposed).

## 04 UX flows and wireframes
Principles (4) → route map → flows per role (arrow chains with a time target) → ASCII wireframes of the 8–10 key screens, with requirement IDs → component inventory → open UX questions.

## 05 Spike plan
A goal, a 2-week timebox, and an outputs table (spike | risk | timebox | depends on). S0 is always the skeleton (ports, registry, fakes, CI import rule). Each spike: hypothesis, build, experiments, **go/no-go table (metric | go | no-go action)**. Exit meeting: results doc, ADR status updates, canonical threshold updates, Phase 1 decision.

## 06 Test strategy
Principles (test the promises; fakes first; every acceptance criterion and edge case gets a test) → layers table (unit, property, contract, integration, authorization matrix, schema conformance, end to end, security, load, chaos, accessibility, dogfood) → named critical suites `TS-*` mapped to requirements → an edge-case coverage file enforced in CI → environments (local, ci, staging, prod; prod refuses fakes) → CI pipeline → release gates → what we deliberately don't test yet.
