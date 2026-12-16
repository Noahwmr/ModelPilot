---
name: modelpilot
description: Route multi-part Roblox development requests including Roblox Blender assets to specialized Codex models. Use for ModelPilot requests and multi-step Roblox builds.
---

For Roblox requests only. Never invoke recursively from a worker. For a preview, identify independent deliverables and dependencies. Keep constraints attached and put prerequisites first. Encode as a JSON array of standalone task strings. Run node with route.mjs beside this skill, using the project directory and literal stdin (never interpolate prompts as commands). Report the preview.
For requested execution through ModelPilot, use the same array with --run once. This launches separate Codex CLI workers sequentially. Never duplicate work or retry a stopped batch automatically. Report outcomes and failures. If CLI launch is blocked, explain the limitation. Never claim to change the chat picker.
