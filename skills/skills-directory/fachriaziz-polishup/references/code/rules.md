# Code rules

## Before adding code

- Identify the gap at the real entry point and what must stay unchanged. Questions and reviews do not authorize patches.
- Check whether correcting an input, removing an obsolete override or using an existing option solves the problem. Otherwise change the responsible implementation directly. Prefer compatible project facilities, platform features and installed packages before building another mechanism.
- For a local fix, start at the affected symbol and nearest caller or test. Widen the search if the evidence points elsewhere. Avoid creating a generator, dependency, framework, migration or public setting for a one-off edit.
- Keep each changed hunk tied to a requirement, a real dependency, a safeguard or verification. Exclude unrelated formatting, lockfile churn and opportunistic refactors. Preserve others' edits.

## Preserve correctness

- Preserve contracts, safeguards, stored data and callers. Refactors preserve behavior. Corrections address the defect and necessary related work.
- Keep boundaries that enforce policy or isolate side effects. Similar code can represent different rules. Share logic when it must change together.
- For version-sensitive choices, identify supported targets and check official documentation for those versions. Verify uncertain APIs, imports and package identity. Prefer stable supported patterns. Avoid unrelated migrations.
- Keep control flow readable. Name important units and states. Explain non-obvious constraints and preserve required notices. Remove redundant narration, dead branches and scratch code introduced by the change.
- Propagate failures or handle them deliberately. Avoid swallowed exceptions, invented fallback data, unbounded retries, timing guesses and hardcoded success. Preserve validation, access checks and cleanup. Wait for observable completion.
- Exercise the behavior a user relies on. Derive expected results from the contract. Never hide a regression by loosening assertions, suppressing errors, bypassing types or mocking the behavior under test.

## Anti-slop checks

Keep complexity that protects a real guarantee. A passing example alone cannot establish correctness.

| Signal | Check or repair |
| --- | --- |
| New state synchronized from existing values, background polling or a global store for one view | Derive values at the point of use when cheap and deterministic. Keep independently editable drafts separate |
| A cache, queue, parallel worker or retry loop added “for scale” | Identify the actual bottleneck or delivery requirement first. Check invalidation, ordering and duplicate effects before adopting it |
| Broad type assertions, ignored errors, blanket lint exclusions or tests special-cased in production | Fix the mismatch at its owner. Validate unknown input at the boundary and check a nearby case outside the fixture |
| Another adapter, feature flag, helper or duplicate parser | Find the current owner. Compare semantics and failure behavior before reuse. Keep even a single-use boundary when it enforces a contract |
| Version guessing, preview syntax or fallback branches for unsupported runtimes | Check project targets and official docs for those versions. Avoid mixing examples across releases |
| Clever one-liners, nested guards, repeated validation and catch-and-rethrow wrappers | Make the path traceable. Retain distinct trust boundaries, recovery, cleanup and diagnostic context |
| A sleep that makes a flaky test pass | Wait for the actual event. Keep justified deadlines, scheduling and bounded retry backoff |
| Empty collections on failure, truthiness defaults and optimistic success before persistence | Distinguish failure, missing, empty, zero and false. Confirm the write or handle rollback and uncertain outcomes |
| Tests that only check mocks, copy implementation logic or refresh every snapshot | Assert an independently derived outcome through a real caller. Explain contract changes before updating expectations |
| Renaming for taste, comments describing syntax and stale commented-out versions | Follow local conventions. Keep rationale, units, constraints and required notices. Apply [Writing rules](../writing/rules.md) to new prose |
| Unused imports, debug output, scratch files, hardcoded demo responses and abandoned stubs | Clean up work introduced by the change. Keep operational logs, fixtures, evidence and unrelated user work. Regenerate artifacts through project tooling |

Confirm consequential unresolved behavior, compatibility or data choices before dependent changes. The number of affected files alone does not require approval. Continue necessary caller updates. Avoid arbitrary limits on helpers, dependencies, function length or tests.

Start with a check capable of catching the specific mistake. For a label change, checking the rendered text and accessible name may suffice. For changed logic, use an existing focused test or add a regression case when it protects meaningful behavior. Keep required suites and widen coverage for shared contracts or high consequences. Do not create a test framework just to verify a trivial edit.

For disputed scope, compare [local and shared fixes](implementation.md#choose-the-scope-from-the-failure). A short diff can omit a caller or erase a necessary distinction.

