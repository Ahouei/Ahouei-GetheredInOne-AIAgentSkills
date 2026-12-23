# AI Video Studio

A focused bundle for making and checking videos with coding agents. It does not configure or install external services.

| Skill | Where it fits | Runtime |
|---|---|---|
| [music-video](../skills/music-video/SKILL.md) | Draw all frames in code; lyric storyboard, beat fitting, pilot, chapter rendering and QA | Node, browser, FFmpeg, uv; external base kit at pinned revision, installed only after approval |
| [varg-music-video](../skills/varg-music-video/SKILL.md) | AI-shot music-video production: song map, consistent character references, storyboard, gated pilot, lip sync, finishing | Varg MCP or REST account, separately approved charges and uploads; local beat analysis and code rendering |
| [ai-video-generation](../skills/ai-video-generation/SKILL.md) | Generate short text/image/reference-to-video clips, optional lip sync or other AI editing | inference.sh `belt` CLI and user-approved account/budget; model catalog and prices may change |
| [remotion](../skills/remotion/SKILL.md) | Compose precise timelines, captions, audio, motion graphics and render media | React/Remotion; inspect current Remotion license for your use |
| [animate](../skills/animate/SKILL.md) | Code-driven motion scenes or web animation | Vite/React |
| [watch](../skills/watch/SKILL.md) | Review video evidence and timestamps; optional speech transcription | Python 3.10+, FFmpeg, ffprobe and yt-dlp for local processing; optional WhisperX or separately approved cloud service |
| [screencast](../skills/screencast/SKILL.md) | Record and caption browser demos | Browser tools, FFmpeg and project dependencies |

For a fully code-drawn music video, start with Sage Arbor’s music-video workflow. For cinematic generated shots, start with Varg’s workflow and get approval for a 30-second pilot and a spending ceiling. In either case, check beat/lyric timing, keep editable source files, compose precise titles and captions, and review exported media with watch. For explainers or product demos, deterministic motion and screencasts may suffice; AI clips are optional.

## Source-only alternative

[Matthew Miglio’s music_vid_gen, pinned revision](https://github.com/matthewmiglio/music_vid_gen/tree/e650ea0993682814c79a91361ec2f4b8dd043bbe/.claude/skills/generate-music-video) is a HyperFrames-based, audio-reactive visualizer workflow with beat/loudness analysis and a code-rendered timeline. Its upstream repository has no identified license statement or license file at this revision, so no contents were copied and it is not distributed as an installed skill. The source also refers to a separate Gemini audio-analysis skill using a hardcoded Windows path; this dependency would require independent review and adaptation. Only acquire/install this source directly after confirming the applicable permissions and approving the external dependencies and any cloud audio upload.

## Installation
From the repository checkout:

```bash
bash scripts/install.sh --profile video-studio --dry-run
bash scripts/install.sh --profile video-studio --dest /path/to/project/.claude/skills
```

This copies skill directories, not service credentials, Python/Node packages, model weights or marketplace hooks. Prefer an isolated project and explicitly approved dependencies. The same folders can be copied into a project's `.agents/skills` for compatible hosts.

## Provenance and review

- [watch source](https://github.com/bradautomates/claude-video/tree/03ceb42f7fa2c4439aca01752118044baabffb8f/skills/watch), MIT with original copyright notice. Bundled scripts are unchanged. The marketplace plugin, root hooks, and upstream installer execution are excluded. The local scope note prevents implicit project credential use, browser-cookie access, external upload and dependency installation. Upstream wording encouraging secret pasting is adapted to require secure private configuration.
- [ai-video-generation source](https://github.com/inference-sh/skills/tree/ad7935d9a1972c81b87fa00deb27869b0524e371/tools/video/ai-video-generation), exact source revision resolved from the directory listing. The README expressly declares MIT with a license text link. No standalone copyright notice/license file exists in the source tree; preserved declaration in [UPSTREAM-LICENSE](../skills/ai-video-generation/UPSTREAM-LICENSE.md) is not a fabricated license. Added a marked local scope note before execution examples.

All four imported video skills were statically reviewed, catalogued and copied by the standard installer. No upstream hook, external service, credential, upload, download, model installation or paid generation was run. The review is not an end-to-end video test or a security audit. For personal or internal videos, use local processing unless you specifically authorize a cloud upload.

### Additional music-video sources

- [Sage Arbor music-video](https://github.com/sagearbor/claude-music-video-skill/tree/c764e18b8927dca5ea219fa42b78194fde28214f): MIT; original LICENSE and source files preserved. The local skill path and source-copy instructions were adapted and unsafe implicit session-log and collection-edit behaviors explicitly excluded; upstream templates/scripts unchanged. The setup script clones a separately licensed pinned base kit and invokes npm; neither setup nor third-party package scripts were run.
- [Varg music-video](https://github.com/vargHQ/skills/tree/4810922f26e289cba917f0a1e5c1bb1d8e21548e/varg-music-video): MIT, original copyright and permission notice preserved. Marked local approval scope and source-pinned hyperlinks added; no siblings or hooks copied. The workflow's cloud tools, media uploads, paid jobs and publishing require explicit authorization.
- Matthew Miglio's source is recorded above as a non-bundled reference; no code or instructions from it were redistributed.

The added files were reviewed statically, checked for syntax and validated through catalog generation and a fresh project-local install. No upstream installer/script, rendering, network upload or paid service was executed.
