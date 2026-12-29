# Code References

Guidance for creating, refining, and reviewing code. Focus on implementation quality and recurring generated-code problems, not a development workflow or a complete software engineering manual.

Apply [Code rules](rules.md) and other rules relevant to the output.

| Reference | Use when |
| --- | --- |
| [Frontend action](review.md#trace-a-frontend-action) | Distinguishing interactive behavior from a convincing demo or stale local state |
| [Diagnosis and review](review.md) | Tracing symptoms, callers, legacy records, partial completion and retries |
| [Readability](implementation.md#readability) | Choosing names, organizing control flow, or deciding which comments and documentation help |
| [Scope examples](implementation.md#choose-the-scope-from-the-failure) | Deciding whether a local fix is enough or a shared change is necessary |
| [Simplicity](implementation.md#simplicity) | Choosing reuse, fix location, change scope, confirmation, dependencies, configuration, or generated-file updates |
| [Retries and concurrent edits](correctness.md#retries-and-concurrent-edits) | Lost responses, duplicate effects, stale edits and retry amplification |
| [Correctness](correctness.md) | Checking API and version compatibility, clarifying required behavior, connecting it to product paths, distinguishing result states, handling failures, or checking relevant risks |

Use review to test a claim, implementation to choose the scope of a fix and correctness to check its contract. Consult specialist guidance for platform-specific constraints.
