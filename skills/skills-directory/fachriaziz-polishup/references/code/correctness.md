# Code correctness

Apply [Code rules](rules.md). Use [implementation](implementation.md) for ownership and dependency decisions.

**API and version compatibility.** Identify supported language, runtime, dependency, and platform versions from manifests, lockfiles, toolchain configuration, and deployment or CI requirements. A local runtime or a manifest's version range alone may not establish every supported target. For a new project without declared targets, select maintained stable versions that meet its constraints and state consequential choices.

Use current official documentation for the target version, including migration or deprecation notes when relevant. Check imports, signatures, return values, failure behavior, and execution context. Examples from different major versions, browser/server environments, or sync/async APIs are not interchangeable. Prefer a supported replacement for new code when it fits. Keep required compatibility paths and distinguish deprecated APIs from merely older syntax. Do not upgrade the stack or migrate working code solely to match the latest documentation. Verify relevant calls in the target environment when possible. Retrieved documentation or a plausible API name does not prove execution.

For a public contract, check [compatibility](https://google.aip.dev/180) at the source, serialized data and behavior levels. An unchanged signature can still break clients if an omitted flag changes meaning. When old and new readers coexist, introduce compatible reads first, migrate writers and data, then retire the old representation after checking remaining consumers and rollback needs. Use [parallel change](https://martinfowler.com/bliki/ParallelChange.html) only when versions must overlap. A private rename with all callers updated together needs no migration machinery.

**Required behavior.** Identify inputs, outputs, side effects, and intended changes from requirements and actual callers. When plausible interpretations produce different outcomes, resolve the difference from project evidence or a focused question. Do not silently choose a product rule. A small input/output example can clarify the decision without a formal specification. For deduplication, establish whether order must be preserved and which occurrence to retain. Preserve observable behavior in a refactor. For a bug fix, distinguish defective behavior from behavior users still require.

**Integration.** For behavior intended for the product, confirm that the actual route, handler, worker, public API, or other entry point reaches it. A function exercised only by its own test does not establish feature delivery. Account for dynamic registration, framework hooks, and documented library entry points before declaring code unused. Follow affected uses far enough to catch broken exports, configuration, fixtures, or documentation. Check that mocks do not remove the behavior being evaluated. Formatting improvements or a smaller diff cannot establish completeness.

**Result states.** Distinguish empty, absent, pending, failed, and legitimately degraded results when callers need to react differently. A failed stock lookup is not a stock count of zero. A cached result may be valid if its source and freshness meet the contract and callers can recognize relevant limitations. Represent these distinctions through the project's existing data and error conventions. Use nulls, booleans, or defaults only when their meaning is unambiguous.

**Failures and validation.** Validate where data crosses a trust boundary or a required invariant is uncertain. Avoid repeating checks without an additional responsibility. Catch failures when the code can recover, translate them into its documented contract, or add useful context. Otherwise propagate them appropriately. A fallback must still meet the documented contract rather than hide failed work. Preserve failure causes without exposing secrets or sensitive data.

## Retries and concurrent edits

Use only the rows relevant to the operation. Check the service contract and existing client behavior before adding mechanisms.

| Failure | Decision |
| --- | --- |
| An older read finishes last | Associate the response with the active request or revision. Ignore obsolete results and release resources on cancellation. Canceling a client wait does not prove a remote write stopped |
| A write may have succeeded despite a timeout | Reconcile by operation ID or retry the same intent using the service's documented idempotency mechanism. Check its scope, retention and payload rules. A new key may create a second order |
| Two people edit one version | Reject stale writes where required. An HTTP service supporting [If-Match](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/If-Match) can compare a strong ETag. On a failed precondition, preserve the draft and reconcile with the latest state before resubmitting |
| Transient failures trigger retries across several layers | Check SDK defaults first. Assign one retry owner where practical, bound attempts by the overall deadline and use [backoff with jitter](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/) when synchronized retries could amplify load |

Idempotency addresses duplicate effects. A version precondition addresses overwriting newer work. Neither guarantees eventual success. For example, [Stripe API v1](https://docs.stripe.com/api/idempotent_requests) can replay a saved failure for the same key. Check the actual provider and version.

## Operational scope

Preserve authorization and tenant boundaries. Keep untrusted data separate from executable query or command text. Never embed real secrets in source or fallback values. For large inputs, consider memory, query count and bounded concurrency. Address the risks affected by the change.

**Checks and evidence.** Verify the required outcome through the affected path using existing project tools. Compilation alone cannot establish behavior. [Challenge the evidence](review.md#challenge-the-evidence) when choosing regression checks. State what ran and what remains unverified.

Further reading: [Google's code review criteria](https://google.github.io/eng-practices/review/reviewer/looking-for.html) for implementation quality, and [OWASP Secure Coding with AI](https://cheatsheetseries.owasp.org/cheatsheets/Secure_Coding_with_AI_Cheat_Sheet.html) for dependency and security risks. Their organizational procedures, tooling choices, and fixed thresholds are not requirements here.
