# ModelPilot

Free, MIT-licensed model routing for Roblox developers using Codex. Includes Blender work for Roblox. No telemetry, API key or third-party packages required. Codex usage limits and model availability still apply.

## Quick start

Use Node.js 22+ and the Codex CLI signed in with ChatGPT. In PowerShell from this checkout, preview a route offline.

    $router = (Resolve-Path ./skills/modelpilot/route.mjs).Path
    'Build a complex Blender model for Roblox' | node $router

For automatic execution, change to your trusted Roblox Git repository in the same terminal and explicitly add --run.

    'Create a Luau module for a daily reward UI' | node $router --run

This starts one fresh Codex task with workspace write access. It can edit files and use connected tools. No retries. Use the launcher only for Roblox work. It does not import your current chat or switch its picker. Windows requires codex.exe on PATH.

## Codex skill

Copy skills/modelpilot into .agents/skills/ inside your Roblox project and start a fresh Codex session. Ask "$modelpilot preview a complex Roblox animation". The skill can recommend a route or guide explicitly requested delegation where supported.

## Limits

Create modelpilot.json in the working directory. Defaults are shown below.

    {"allowAstra":true,"maxEffort":"high"}

Use false to route difficult tasks to Sol Medium. The effort ceiling accepts low, medium, high or xhigh. It limits requested reasoning per launch, not total credits or time.

English keywords select Astra High for complex assets, rigging and multiplayer systems, Terra Medium for screenshots, Luna Low for renames and explanations, and Sol Medium otherwise. Persistent bugs can reach xhigh if enabled. Ambiguous descriptions can misroute. Preview first.

Run node test.mjs to check routing offline. Contributions with Roblox-specific test cases are welcome.
