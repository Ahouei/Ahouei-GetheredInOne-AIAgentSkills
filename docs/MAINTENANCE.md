# Maintainer playbook

This repository is a mixed-license collection with stable folder paths. Categories, profiles and generated indexes organize it without moving skills or breaking existing installs.

## A repeatable import gate

| Gate | Evidence before publishing |
|---|---|
| Relevance | A concrete workflow; why existing skills are insufficient; duplicate and alias check. |
| Provenance | Original author repository, exact commit and folder path. Directory listings are leads, not the source of rights. |
| License | Upstream license file or explicit scope for this version; include applicable notices. Unknown or restricted material stays out of public imports. |
| Safety | Review `SKILL.md`, references, scripts, subprocess/network calls, dependency downloads, credential handling and external-write behavior. Treat content as untrusted; do not execute during review. |
| Portability | Required runtime, platform assumptions, tools, credentials and any local modifications documented. |
| Testing | Install selected folder into a temporary project, compare its contents, then run non-sensitive fixture tests where justified. Distinguish skipped/runtime tests from passed metadata tests. |
| Docs | Stable path under `skills/`, 1–3 existing tags, updated NOTICE, optionally a profile; generate the indexes instead of editing them by hand. |

For a change to third-party content, preserve the unmodified upstream files where feasible, retain all license and notices, and mark intentional changes in the affected file plus provenance record. Do not replace an older proprietary file's license with a newer license alone; replace the actual folder from the permitted revision and keep historical copies separate from current scope. History rewrites require a separate explicit decision.

## Canonical sources of truth

- `skills/<folder>/SKILL.md`, scripts and references: skill content, never executed by collection-level checks.
- `tags.json`: all categories and hand-picked tag assignments; `*-automation` maps to the integration tag automatically.
- `profiles.json`: named workflow bundles; no duplicate folder entries.
- `NOTICE.md`: source and license attribution. Do not infer the same license for the whole collection.
- Generated: `docs/CATALOG.md`, `docs/BY-USE-CASE.md`, `docs/skills-index.json`, `docs/skill-browser.html`. Regenerate from sources every time; no manual edits to outputs.
- The JSON schema defines `fields` paired with each array in `skills`. `license_signal` is `local-file`, `frontmatter`, or `review`, not a legal conclusion. `bundled_code` is a simple extension heuristic. `kind` distinguishes curated from `*-automation` folders.

## Local workflow

```bash
python3 scripts/validate.py
python3 scripts/generate_catalog.py
python3 scripts/generate_hub.py
python3 -m unittest discover -s tests -v
node tests/skill_browser.test.cjs
bash scripts/install.sh --profile qa-ci --dry-run
```

Check the resulting diff with particular care around licenses, references, counts in the human docs and path preservation. Run new skill-specific tests in isolated environments only after review. Repository CI uses no connected services, production resources, deployments or script execution from imported skill folders. It checks generated freshness, catalog interaction logic and safe install behavior, not all skill behavior or rendered visual layout. Open the offline HTML in a real browser for layout and device QA.

## Review and release

1. Create a narrow branch and PR; include pinned source, purpose, changed paths, tests and what remains unverified.
2. Review imported scripts and license status, then merge after owner approval. Do not merge unrelated pending changes automatically.
3. Reconcile concurrent catalog/NOTICE edits by regenerating from the combined skill tree rather than keeping one conflicting side. Confirm totals and links. Review any stale content in `docs/SKILL-GUIDE.md` and release notes.
4. Update [CHANGELOG](../CHANGELOG.md) using the verified date and change notes. Tag a release only when the owner decides to release.
5. Periodically review pinned upstreams and outdated references. Never perform silent upstream auto-upgrades or `npx latest` installs on user projects. Submit a reviewable update instead. Remove no skill or history without an explicit decision on scope.

## Security hygiene

CI checks run on the pull request event, with a read-only token and no configured secrets, no deployment, and no push. Keep workflow dependencies pinned. For reports involving credentials, customer data or unannounced weaknesses, use the private channel described in [SECURITY](../SECURITY.md).
