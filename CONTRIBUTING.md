# Contributing to Agent Skills Collection

Contributions should make the collection more useful, not merely larger. Start with the [maintenance gate](docs/MAINTENANCE.md) and [licensing guidance](docs/LICENSING.md).

## Propose a new skill

- Explain the actual workflow it solves and how it differs from existing skills.
- Give the original source repository, exact revision and skill folder. Verify the applicable license and include attribution and relevant third-party notices. Do not submit proprietary or unlicensed copies without permission.
- Keep the skill under a new stable `skills/<folder>/SKILL.md` path. Preserve the upstream materials and license; explicitly mark local adaptations. Never include API keys, personal data or company-specific credentials.
- Add category tags in `tags.json`; include in a profile only when it fits without excessive overlap. Update `NOTICE.md`, document prerequisites and known risks, and regenerate catalogs.

## Validate

```bash
python3 scripts/validate.py
python3 scripts/generate_catalog.py
python3 scripts/generate_hub.py
python3 -m unittest discover -s tests -v
node tests/skill_browser.test.cjs
bash scripts/install.sh --dry-run <skill-folder>
```

Open a pull request with source/rights evidence, test commands and results, and remaining gaps. Never exercise third-party skills with live credentials just to make this repository's CI green. Existing paths should stay compatible; discuss any breaking layout change in advance.

For security-sensitive discoveries, use [SECURITY.md](SECURITY.md) instead of a public issue with details.
