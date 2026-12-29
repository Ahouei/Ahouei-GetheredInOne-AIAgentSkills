# Code Implementation

Use the sections relevant to the current decision. They support creation, refinement, and review without prescribing a coding workflow. Apply [Code rules](rules.md). Review findings do not authorize edits.

For tracing failures and checking retries, see [Diagnosis and review](review.md).

## Readability

**Names and conventions.** Choose terms used by the project and its domain. Make important distinctions visible, such as a duration's unit or a value's validated state. Use ordinary language and established language idioms. Short local names can be clear. Public names may need more context. Preserve public compatibility and avoid renaming for taste. Check whether the caller can understand the operation without inspecting its implementation.

**Control flow and structure.** Keep related work together and make conditions, state changes, and side effects easy to follow. Flatten nesting when it improves the main path, but preserve cleanup and ordering. Extract a function when its name explains a meaningful operation or it isolates a responsibility. A helper used once can be useful. A wrapper that only forwards arguments may add navigation without explaining anything. Prefer explicit branches over compressed expressions when outcomes differ materially.

**Comments and documentation.** Explain information the code cannot show clearly: a constraint, decision, invariant, workaround, or external contract. Describe complex algorithms when needed. API documentation may explain inputs, outputs, failures, and side effects even when the implementation is short. For example, “Returns None when no matching record exists” can define essential behavior. Keep it if callers need that distinction. Update misleading comments when behavior changes. Do not replace them with line-by-line narration.

## Simplicity

### Choose the scope from the failure

| Request and evidence | Complete change | What would justify more |
| --- | --- | --- |
| Rename a button with an existing translation key | Edit the intended locale value and verify the visible and accessible names | A shared key would rename an unrelated action. Split only those meanings |
| Zero is replaced by a default | Check what counts as missing and correct that decision. Try zero, absent and an ordinary value | Persisted records also use a documented sentinel. Support that representation at its owner |
| One table shows dates incorrectly | Reuse the project formatter with the right locale and time zone. Check a date near midnight | The formatter violates its own contract across views. Test its callers and fix it centrally |
| Produce a one-time filtered export | Use the existing export path or a bounded local transformation. Verify row selection and escaping | A recurring job needs scheduling, access controls or recovery. Confirm the operating requirement |
| A submit action duplicates orders | Trace the write and retry semantics. Prevent duplicate effects where the commitment happens | Multiple clients or lost acknowledgments can require reconciliation or durable idempotency. Disabling a button alone cannot cover them |

If a test fails outside the change, establish whether it is related before expanding scope. Preserve diagnostic evidence. Never silence it just to finish. If a solution needs more machinery than expected, identify the constraint it protects and check for a simpler existing mechanism.

[Ponytail](https://github.com/DietrichGebert/ponytail/blob/main/skills/ponytail/SKILL.md) illustrates checking reuse before writing code. A [study of agent patches](https://arxiv.org/abs/2612.04613) found that scope prompts reduced excess edits, especially test code. Patch length is a weak proxy. Judge whether each change protects an outcome.

### Implementation choices

**Reuse and responsibility.** Locate the existing owner and a comparable implementation before adding behavior. Reuse only when behavior fits: a direct database call is not equivalent to a service that also enforces access or filtering. Share logic that represents the same policy and should change together. Similar-looking code with different responsibilities can remain separate. Fix a caller that violates a valid contract. Repair shared code when its behavior or contract conflicts with requirements. Check the cause rather than adding a local workaround or copying an existing defect. Preserve documented extension or platform boundaries. A single implementation does not make an interface unnecessary.

**Scope and confirmation.** Use project evidence to choose routine implementation details within the user's scope. When not already authorized, ask before a redesign, breaking contract change, dependency replacement, or data migration. Ask about an unresolved product decision when its consequences materially affect the work and project evidence offers no defensible default. Inspect enough to present a concrete reason, affected behavior, and a smaller alternative when available. Continue independent authorized work while awaiting the decision. Wait before making dependent changes. Do not ask again for approved work. If clarification is unavailable, preserve the current contract and report the limitation. An authorized API rename may require many caller updates. A local bug fix does not authorize replacing the storage layer.

**Abstraction and configuration.** Choose the smallest design that meets the actual requirements and remains understandable. A direct function may suffice where a factory and registry add no present capability. Introduce a shared abstraction when it clarifies ownership, prevents inconsistent policy, or supports required variation. An option needs a real consumer or operating requirement. Inline a constant when its name adds no meaning, but retain names that communicate units, domain concepts, or coordinated values. Judge the information gained, not the number of uses.

**Dependencies.** Compare existing, native, and external solutions by behavior, compatibility, maintenance, security, and implementation cost. A maintained dependency can be simpler than custom protocol or parsing code. Before recommending or installing a package, match the import to the distribution and publisher using official installation docs and available project records. A registry hit alone cannot resolve a [hallucinated dependency](https://www.usenix.org/conference/usenixsecurity25/presentation/spracklen). For added or changed dependencies, check relevant security advisories and supported releases with available tools. A clean scan is not a safety guarantee. Update affected manifests and lockfiles through project conventions without unrelated upgrades. Identify material checks that could not be performed.

**Generated files.** Update the owning source and regenerate affected artifacts through the project's existing process when required. Do not hand-edit output contrary to project policy or regenerate unrelated artifacts. If regeneration is unavailable, identify the affected deliverable and what remains incomplete or unverified.

## Correctness

For API compatibility, behavior, integration and failure handling, use [Correctness](correctness.md).
