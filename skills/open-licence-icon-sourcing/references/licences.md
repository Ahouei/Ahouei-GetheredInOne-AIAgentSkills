# Licence quick reference for icons, emoji and other reusable assets

Always confirm against the licence file of the exact version you download: projects change licences, and a
package can relicense the drawings separately from the code. The SPDX id in an Iconify package's `info.json`
is the fastest first check, not the last one.

## Common sets

| Set                         | Drawings licence     | Visible credit needed | Notes                                                        |
|-----------------------------|----------------------|-----------------------|--------------------------------------------------------------|
| Microsoft Fluent Emoji      | MIT                  | No (ship the notice)  | Flat, colour and high-contrast styles; skin-tone variants     |
| Twemoji (graphics)          | CC BY 4.0            | Yes                   | The code is MIT; the images are not                           |
| Google Noto Emoji           | Apache 2.0 (images)  | No (ship the notice)  | The font files are under the SIL Open Font Licence            |
| OpenMoji                    | CC BY-SA 4.0         | Yes                   | Share-alike: edited drawings must stay CC BY-SA               |
| Font Awesome Free (icons)   | CC BY 4.0            | Yes                   | Fonts OFL, code MIT; Pro icons are paid and not redistributable |
| Material Symbols / Icons    | Apache 2.0           | No (ship the notice)  |                                                              |
| Lucide                      | ISC                  | No (ship the notice)  |                                                              |
| Heroicons, Tabler, Phosphor, Bootstrap Icons | MIT | No (ship the notice)  |                                                              |
| Apple / Samsung / vendor emoji images | Proprietary | Not allowed          | Showing the system character is fine; shipping the images is not |

## What each licence asks of you

- **MIT, ISC, BSD:** keep the copyright line and the licence text with copies. A third-party notices file in
  the repository and in the shipped bundle (or reachable from the app) does it.
- **Apache 2.0:** as MIT, plus keep any NOTICE file the project ships, and state changes if you modify files.
- **CC BY 4.0:** credit the author, link the licence, say if you changed the drawing. In an app, an About or
  settings line such as "Emoji graphics by <author>, CC BY 4.0" is the usual place.
- **CC BY-SA 4.0:** as CC BY, and drawings you derive must be released under CC BY-SA too.
- **CC0 / public domain:** nothing required; crediting is still polite.
- **OFL (fonts):** use and embed freely; do not sell the font on its own; renamed modified fonts only.
- **No licence:** all rights reserved. Do not copy, bundle or republish.

## The same rule for skills, prompts and code snippets

A public repository of agent skills was assembled from several sources. A skill whose upstream had no licence
could not be republished there, even though it was readable on GitHub, and a skill under a licence that
requires attribution needed its notice carried along. Before republishing anything:

1. Find the licence file at the root of the upstream repository (and in the skill's own folder).
2. No licence: leave it out, or write your own skill from scratch that teaches the idea in your own words.
3. Permissive licence: copy, keep the copyright line, and list it in a NOTICE file with the source URL.
4. Record what you reused and under which licence in the repository's NOTICE file.

## Attribution templates

README section:

```markdown
## Third-party assets
- Avatar presets: Fluent Emoji Flat by Microsoft, MIT licence (people in the medium skin tone).
  Full licence text: THIRD_PARTY_NOTICES.md.
```

THIRD_PARTY_NOTICES.md entry:

```text
Fluent Emoji (https://github.com/microsoft/fluentui-emoji)
Copyright (c) Microsoft Corporation.
MIT License
<the full MIT licence text from the upstream LICENSE file>
Files: public/av/*.svg (extracted from the @iconify-json/fluent-emoji-flat package, renamed to short keys)
```

## Getting drawings from the upstream repository instead of Iconify

The upstream Fluent Emoji repository keeps one folder per emoji under `assets/`, with a sub-folder per style
(Flat, Color, High Contrast, 3D) and, for people, a sub-folder per skin tone. Folder and file names use spaces
and mixed case and differ between emoji, so list the tree first (for example with the GitHub contents API)
instead of guessing paths. The Iconify package is easier: one JSON file, stable kebab-case names, the licence
in `info.json`.
