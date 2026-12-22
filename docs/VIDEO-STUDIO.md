# AI Video Studio

A focused bundle for making and checking videos with coding agents. It does not configure or install external services.

| Skill | Where it fits | Runtime |
|---|---|---|
| [ai-video-generation](../skills/ai-video-generation/SKILL.md) | Generate short text/image/reference-to-video clips, optional lip sync or other AI editing | inference.sh `belt` CLI and user-approved account/budget; model catalog and prices may change |
| [remotion](../skills/remotion/SKILL.md) | Compose precise timelines, captions, audio, motion graphics and render media | React/Remotion; inspect current Remotion license for your use |
| [animate](../skills/animate/SKILL.md) | Code-driven motion scenes or web animation | Vite/React |
| [watch](../skills/watch/SKILL.md) | Review video evidence and timestamps; optional speech transcription | Python 3.10+, FFmpeg, ffprobe and yt-dlp for local processing; optional WhisperX or separately approved cloud service |
| [screencast](../skills/screencast/SKILL.md) | Record and caption browser demos | Browser tools, FFmpeg and project dependencies |

For a music video, plan visual beats first, generate only the shots that need AI, compose to the song in Remotion, and review exported media with watch. For explainers or product demos, deterministic motion and screencasts may suffice; AI clips are optional.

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

Both skills were statically reviewed, catalogued and copied by the standard installer. No upstream hook, external service, credential, upload, download, model installation or paid generation was run. The review is not an end-to-end video test or a security audit. For personal or internal videos, use local processing unless you specifically authorize a cloud upload.
