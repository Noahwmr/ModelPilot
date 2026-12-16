# ModelPilot

Free MIT-licensed Codex plugin for Roblox development and Blender assets for Roblox. Requires Node.js 22+ and Codex CLI signed in with ChatGPT. Each worker uses your Codex allowance. No separate API key or npm install required.

## Install from a downloaded or cloned checkout

    codex plugin marketplace add .
    codex plugin add modelpilot@modelpilot-local

Keep this checkout in place. Start a new Codex chat and select ModelPilot from the plugin menu. Ask “Use ModelPilot to preview these Roblox tasks” or explicitly ask to run them. Skill activation depends on Codex. The plugin cannot intercept every chat or change a running model.

## Direct launcher in PowerShell

From this checkout, save the path then switch to your trusted Roblox Git project.

    $router = (Resolve-Path ./plugins/modelpilot/skills/modelpilot/route.mjs).Path
    $tasks = 'Create a UI; build a complex Blender model; rename a button; inspect a screenshot'
    $tasks | node $router

Review the offline preview before executing with workspace write access and connected tools.

    $tasks | node $router --run

The launcher uses English keywords and preserves input order. Use semicolons or numbered lists for boundaries. Natural language can split incorrectly. For precise control pass a JSON array of task strings. Include required references in each task. Workers receive the full request and up to 900 characters per previous report, sharing project files but no chat history.

## Optional modelpilot.json in your project directory

    {"allowAstra":true,"maxEffort":"high","maxTasks":6,"maxAstra":1,"retries":1}

These defaults limit launches per batch, not tokens. Effort accepts low, medium, high or xhigh. Disable Astra with false. Complex tasks get Astra High in order until the allowance runs out, then Sol Medium. Screenshots use Terra Medium, small edits Luna Low and ordinary work Sol Medium.

A worker reporting RETRY: can trigger one Astra attempt if a slot remains after planned tasks. Set retries to 0 to disable. CLI errors, blockers and unrecognized replies stop the batch. DONE: is a self-report, not independent verification. Check partial changes before restarting. No mid-worker switching or rollback.

Run node test.mjs for offline tests.
