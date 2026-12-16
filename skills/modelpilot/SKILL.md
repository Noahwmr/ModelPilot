---
name: modelpilot
description: Select a Codex model for Roblox development, including Blender assets for Roblox. Use when asked for ModelPilot routing.
---

For Roblox work only. Run node with the absolute path to route.mjs beside this file and send the task as plain text via stdin. Never interpolate untrusted prompts into shell commands. Use the current project as working directory. Report the returned model and effort. For explicitly requested delegation, use at most one matching worker if available. Never call --run from a worker, launch retries, or claim the current chat changed models. For unrelated work skip routing.
