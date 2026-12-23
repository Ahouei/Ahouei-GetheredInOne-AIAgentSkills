# Start here

[Home](../README.md) · [Profile guide](PROFILES.md) · [Persian guide](START-HERE.fa.md)

## 1. Download the collection, not 944 active skills

Clone or download the repository. The catalog is for discovery; installation copies only what you choose. Bash is required for the installer; Python 3 (standard library only) runs the catalog, profiles and validator. Individual skills may require other tools, accounts or permissions. Check their `SKILL.md` and source files.

```bash
git clone https://github.com/Ahouei/Ahouei-GetheredInOne-AIAgentSkills.git
cd Ahouei-GetheredInOne-AIAgentSkills
```

## 2. Find an appropriate skill

- [Offline catalog](skill-browser.html): download the raw HTML and open it locally; choose a profile or filter and select folder names. Its links point at the main branch.
- [By use case](BY-USE-CASE.md): find categories.
- [Full catalog](CATALOG.md): every skill, including integrations.
- Command line: `python3 scripts/skill_catalog.py search "Cloudflare" --kind curated --limit 15`.
- To combine tags: `python3 scripts/skill_catalog.py search --tag deploy-ops --tag security --json`.

License signals in the offline catalog identify an in-folder license file or a frontmatter declaration. They are not a determination that publication or reuse is allowed. The code marker indicates common script/code file extensions, not whether a skill will execute code.

## 3. Install project-local first

Preview before writing, especially when testing a bundle:

```bash
bash scripts/install.sh --profile qa-ci --dry-run
bash scripts/install.sh --dest /path/to/test-project/.claude/skills --profile qa-ci
```

| Runtime | Project-local destination | Notes |
|---|---|---|
| Claude Code | `.claude/skills` | Use `--project /path/to/project` or `--dest`. |
| Codex | `.agents/skills` | Use explicit `--dest /path/to/project/.agents/skills`. See [Codex skills docs](https://developers.openai.com/codex/skills) for supported discovery. |
| Other agents | Runtime's documented skill directory | Use `--dest` only if that runtime supports Agent Skills. Check its official docs; not all features or tool bindings are portable. |

For Claude Code's user scope, the legacy installer default is `~/.claude/skills`. Do not install every skill there unless you actually intend to load the full collection. Installer examples and detailed command usage remain in [Skill guide](SKILL-GUIDE.md). The repo is not an official marketplace, plugin, or a connector authorization.

Named install:

```bash
bash scripts/install.sh --dest /path/to/project/.claude/skills docx pdf
```

Profiles can be combined with explicitly named folders and other profiles; the installer deduplicates folder names. A named/profile selection takes precedence over `--core`. Existing destination skill folders are skipped; `--force` replaces only selected folders, so review existing project modifications before using it. Unknown or invalid names are rejected before copying. The `shared` AccessLint support folder is automatically included if needed.

## 4. Prove it works in a small task

1. Verify the runtime recognizes the copied skill; explicit activation may vary by agent.
2. Start a non-sensitive local task and compare with/without the skill. For a test skill, use a small fixture and assert the resulting behavior.
3. Keep side effects disabled unless deliberately authorized. Do not hand over broad tokens or run examples against production by default.
4. Review the generated result and tell reviewers which runtime/OS was tested. Offline metadata/installer checks do not prove all third-party scripts work.

## Troubleshooting

| Symptom | Check |
|---|---|
| Installer skipped a skill | It already exists at the target. Compare first; use `--force` deliberately. |
| `unknown profile` | Run `python3 scripts/skill_catalog.py profiles`. |
| Skill does not appear | Check `SKILL.md` lives one level under your runtime's skill directory; open a new session or use the agent's official refresh controls. |
| Agent sees wrong skill | Install fewer overlapping skills and explicitly name the intended workflow. |
| Script needs more dependencies | Read the pinned source and requirements; install only approved dependencies. |
| Integration asks for sign-in | Configure Composio/Rube or the relevant provider separately, using scoped permissions. Never paste secrets into chat. |
| Catalog is stale | `python3 scripts/generate_catalog.py && python3 scripts/generate_hub.py` from repository root. |

See [Security](../SECURITY.md), [Licensing](LICENSING.md) and [Maintenance](MAINTENANCE.md) for adoption and contribution guardrails.
