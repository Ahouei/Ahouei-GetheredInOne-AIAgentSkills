# Changelog

Dates below describe changes included in the proposed collection consolidation, not published release tags. No release or main-branch change is implied until merged.

## Unreleased — Skills Hub

- New compact home page, English and Persian quick starts, preserved detailed guide, contribution and security policies, and maintainer playbook.
- Added eleven named workflow profiles, offline searchable skill browser, machine-readable metadata index and catalog command line.
- Added read-only collection validation workflow and fixture tests; hardened installer selection and preserved existing path conventions.
- Combined the December 22 document skill replacement (PR #5) and 28 extra curated skills (PR #6) in a single review branch. 940 skills: 108 curated, 832 integrations; +1 support folder. Source links and licenses retained.

### December 23, 2026 — video workflows

- Added pinned `ai-video-generation` and `watch` skill folders, an AI Video Studio profile and source/permission documentation. Collection now contains 942 skills (110 curated, 832 integrations). No live service or external media access was tested.

- Added MIT-licensed `music-video` (Sage Arbor) and `varg-music-video` (Varg), expanded the Video Studio profile to seven skills, and documented `music_vid_gen` as a source-only alternative because redistribution terms are absent. Collection now contains 944 skills (112 curated, 832 integrations). No generation was run.

### December 22, 2026 — reviewed updates included

- Word, PDF, slides and spreadsheets replaced from official Anthropic Apache-2.0 revision `c82f95bc9d46`; per-folder licenses and original upstream notices preserved.
- Added 28 original-source skills discovered through Skills Directory. See [curation review](docs/SKILLS-DIRECTORY-2026-12-22.md) for exact sources, scope and test limitations.

Earlier history remains in Git commits and the detailed provenance in [NOTICE](NOTICE.md) and [Skill guide](docs/SKILL-GUIDE.md).
