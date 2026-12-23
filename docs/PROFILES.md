# Workflow profiles

Profiles group existing folders for a practical job. They are metadata only, not copies of skills. The source of truth is [`profiles.json`](../profiles.json).

| Profile | Primary use |
|---|---|
| `web-design` | Design systems, UI, typography, motion and browser QA |
| `cloudflare` | Workers, Cloudflare platform, identity, bot protection |
| `aws-devops` | AWS architecture, Kubernetes, Terraform, observability and SRE |
| `security` | Defensive review, access controls, release safety |
| `qa-ci` | Automated tests, evidence, GitHub check and review workflows |
| `mobile-pwa` | Native/phone-first design, responsiveness, RTL and QA |
| `ai-products` | RAG, gateways, output contracts and API/system design |
| `documents` | Word, PDF, spreadsheet and slides |
| `product-backend` | APIs, access control, synchronization and transactions |
| `telegram` | Telegram Bot API, presentation and test workflows |
| `video-studio` | AI or code-drawn music videos, generation, precise editing, screen recording and video review |

```bash
python3 scripts/skill_catalog.py profiles
python3 scripts/skill_catalog.py profile aws-devops
bash scripts/install.sh --profile aws-devops --profile security --dest /path/to/sandbox/.claude/skills --dry-run
```

Use a profile as a **starting point**, not a mandate to use every skill. More overlapping skills can make activation less predictable. Named/profile installs deduplicate folders and retain the AccessLint support dependency when needed. Project-local is recommended, and credentials and external actions always require the relevant independent authorization.

## Add or edit a profile

1. Choose a stable lowercase identifier, concise title, and one-sentence workflow description.
2. List exact existing `skills/` folder names, not frontmatter aliases; never add `shared` manually unless testing it separately.
3. Minimize overlap, keep the bundle small, and note prerequisites in the relevant skill/guide.
4. Run `python3 scripts/validate.py` and regenerate both catalogs plus the hub. Add or adjust tests as needed.
