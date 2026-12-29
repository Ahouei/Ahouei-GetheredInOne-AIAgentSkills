---
name: watch-video
description: Watch a video file or stream URL and say what happens in it, with timestamps. Use when the user asks to watch, summarise, describe, review or search a video or screen recording, or asks when something appears in it. Works through the Fast MCP Gears tools.
license: Apache-2.0
compatibility: Needs the Fast MCP Gears MCP server (uv and FFmpeg 5.1 or newer).
---

# Watch a video

The steps use the tools of the Fast MCP Gears server: `probe_media`, `storyboard`, `grab_frame`. If you do not have them, tell the user this skill needs that server, link https://abhitronix.github.io/fast-mcp-gears/latest/install/ and stop. Do not install it yourself.

1. Call `probe_media` for the length and format. Mention anything in `warnings` that matters.
2. Call `storyboard`: one image with pictures from every scene. If it returns a session_id without a result, call `get_session` until it is completed.
3. The storyboard can skip a scene of a second or two. For a video of up to a minute, also call `extract_frames` with every_sec=1. For a longer one, do that only for the parts the user asks about, with `timestamps`.
4. Where a scene is unclear or looks important, look closer with `grab_frame`.
5. Summarise scene by scene with timestamps. Say what you could not see. You have not heard the audio.
