# Document templates

## §1 Master PRD (v2)
```
# <Name> PRD (v2)
Version · Owner · Status (Draft, validation pending)
> One-paragraph pitch built around the wedge.
1. Problem (numbered, each backed by evidence)
2. Positioning (table: typical competitor vs us; why users spread it)
3. Users (table)
4. Product principles (5 max)
5. Core objects (table)
6. Core flows (one subsection per role; include defaults such as the rubric or config templates)
7. Rules (integrity, security, fairness; say what is NOT in the product)
8. Business mechanics (budget, limits, billing)
9. Architecture sketch (ASCII) + key notes
10. MVP scope: in / out (with a reason for each "out")
11. Pricing hypothesis
12. Success metrics (table with TARGETS)
13. Compliance and trust requirements
14. Risks (table: risk → mitigation)
15. Validation before build (interviews, go/no-go, spikes)
16. Open questions
Changelog from v1 (table)
```

## §2 Architecture
```
1. Design goals (G1..Gn → what each means for the design)
2. System overview (ASCII diagram) + why a modular monolith
3. Components (one subsection each: responsibilities, interfaces, trust notes)
4. Data model (SQL-ish; reference the canonical enums)
5. Critical algorithms (e.g. reserve/settle budget with edge cases)
6. Domain-specific engines (e.g. provenance: tags, matching, propagation, flags)
7. Key flows (mermaid sequence diagrams) + state machines
8. Security & privacy (table)
9. Deployment (table) + cost per unit
10. Code structure: ports/adapters/factories + repository layout
11. Build order (phases → what each proves)
12. Extension points for later phases (table)
13. Open technical questions
```

## §3 Feature PRD (one per module)
```
# PRD NN: <Module>
Prefix `XX` · Phase · Users
1. Summary   2. Goals (measurable)   3. Non-goals
4. User stories (table)
5. Functional requirements (tables: ID | P | Requirement), grouped by subsection
6. UX notes   7. Data & API (tables, endpoints)
8. Acceptance criteria (checkbox list; each one testable)
9. Edge cases (link the PRD 09 §C entries + module-specific notes)
10. Metrics   11. Open questions
```
**Index (00):** a table of PRDs (prefix, area, phase), conventions (IDs, P0/P1/P2, *(config)*, EC catalog, adapters), cross-cutting rules, dependency graph, pilot-readiness checklist, and the line "PRD 09 is canonical".

## §4 Canonical definitions and edge cases (09)
```
Status: CANONICAL. If another doc disagrees, this one wins.
Part A: canonical definitions
  A1 thresholds/limits (table) + formulas
  A2 time/clock/incident rules (+ recovery)
  A3 state machines on SEPARATE axes (e.g. invite / session / review / data)
  A4 decision outcomes + who may decide
  A5 enums with extra fields (confidence, modifiers, cause) + matching bands
  A6 flags/signals (table: name, priority, rule) + statuses + visibility
  A7 event envelope, sources, actors, added events, ingest rules per state
  A8 names (tools, components, providers, allowlists, targets)
Part B: resolution log (table: # | conflict | resolution | docs fixed)
Part C: edge-case catalog by module: EC-<MOD>-<nn> · situation → expected behaviour
```

## §5 Adapters and factories (08)
```
1. Summary (why: swap vendors, contract tests, fakes, extensibility)
2. Principles P1–P8:
   domain depends only on ports; one adapter per vendor; factories only;
   init() registration + blank imports; capabilities; adapter pinned per record;
   classified errors; every port has a fake
3. Generic factory code: Registry[T,C] {Register, Build, Names}; CachedFactory (key + version, TTL, singleflight)
4. Ports & adapters: one subsection per port (interface code + adapter table: name, phase, notes);
   infrastructure ports table; later-phase ports with guardrails in their types
5. Wiring (composition root) + startup check (fail fast; refuse fakes in prod)
6. Repository layout (domain/ ports/ adapters/<port>/<vendor>/ platform/registry/ contracttest/)
7. Requirements AD-01..   8. Acceptance criteria   9. Edge cases (table)
```
