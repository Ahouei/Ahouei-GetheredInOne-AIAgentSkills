# Diagnosis and review

For a review, report findings without edits. For a repair, reproduce the defect when practical and verify the fix through the affected entry point. Start with the requested change and its contract.

## Trace one consequential case

1. Choose a concrete input, prior state and expected effect. Locate the first divergence. Separate direct observations from hypotheses and choose a check that could disprove the suspected cause.
2. Trace affected callers, including routes, imports, workers or older records that bypass the visible flow. Inspect the actual write, response or rendered result. Follow dynamic registration before declaring code dead.
3. Check only failure paths relevant to the change. Prioritize data loss, incorrect commitments, access and contract failures over cleanup. Report the triggering condition, location, effect and smallest complete remedy. Omit unsupported speculation.

| Suspicious shortcut | Discriminating check |
| --- | --- |
| Removing a shared guard because the form validates | Submit an invalid row through the importer. Check that no write occurs. |
| Replacing a missing-value default with a truthiness test | Compare omitted, zero and false against the contract for old and new records. |
| Retrying a whole workflow | Fail delivery after reservation. Count reservations and verify token reuse. If the outcome is unknown, check [retry safety](correctness.md#retries-and-concurrent-edits) before repeating a side effect. |
| Assuming arrival order matches user intent | Complete the older request last. Check the final state, cancellation and cleanup. |
| Returning an empty list on an error | Check whether a caller incorrectly treats unavailable data as a successful empty result. |

## Review the scope

For each surprising change, identify the requirement or failure it addresses. Look for a new public option without a consumer, a second source of truth, dependencies for built-in operations, or a repo-wide rewrite caused by running a formatter. Suggest removal only after checking who depends on it. A small patch can also be incomplete if it fixes only the visible caller.

Check for a shortcut that satisfies a fixture and breaks the rule. Vary an ID, order or boundary value and trace the outcome. Watch for hardcoded sample results, test-only success paths, disabled assertions or a bypassed authorization check. Keep legitimate platform adapters and documented test doubles.

## Trace a frontend action

For a working interface, follow a meaningful action through the actual route, handler, state owner and visible result. A success toast triggered by a timer, a filter that changes only its label or a download returning the same sample for every selection can look convincing in a screenshot.

- Choose an input that distinguishes real behavior from the demo. For promised persistence, inspect the normal read path or revisit an authorized test record. Never create a live commitment for review. A local preview can legitimately reset if its scope is clear.
- Check the relevant failure boundary. A rejected request must not leave optimistic success behind. Confirm what happens to edits, focus and recovery. Preserve native link, button and form behavior where appropriate.
- A screenshot match can conceal an image substituted for accessible content or invisible controls layered over it. Check real text, keyboard interaction and [responsive behavior](../ui-ux/responsive-design.md#check-responsive-behavior) when those are part of the deliverable. A static illustration has different requirements.

## Challenge the evidence

Derive expected values independently. For a documented 25% discount on 80, assert 60. Computing the expected value with the production helper hides defects in that helper. Use a small table of input and expected outcome when it makes boundary cases easier to review.

When feasible, observe the regression check fail for the intended reason before the repair, then pass with the repair and a nearby valid case. Prefer an observable effect over a mock call count unless the count is itself contractual. Check that the code path runs with actual registration and configuration. Review blanket snapshot updates and test deletions against the requested change.

Ask whether a behavior-preserving refactor would break the test. For example, compare parsed response fields when ordering is incidental. Keep exact comparisons for signed bytes, specified ordering or an intentionally stable public message. [Google Testing Blog](https://testing.googleblog.com/2024/04/how-i-learned-to-stop-writing-brittle.html) explains the cost of coupling tests to incidental details.

If later work depends on an earlier fix, confirm the specific assumption it relies on. A prior completion message can conceal a broken prerequisite.

Before handing off, compare the final change to the original request and the evidence. A green run that selected no relevant cases is inconclusive. Check for skipped paths, stale artifacts or unrelated environment failures before claiming a fix. For a reported bug, give the smallest supported trigger, expected and observed effects, affected version if known, and remaining uncertainty. Avoid a long list of speculative defects.

Use [implementation guidance](implementation.md) for ownership and dependencies, or [correctness](correctness.md) for runtime contracts and failure handling. [Simon Willison](https://simonwillison.net/guides/agentic-engineering-patterns/red-green-tdd/) explains checking the failure first. [Tests as data](https://martinfowler.com/articles/tests-as-data.html) discusses readable expectations. Neither requires adopting a new framework.
