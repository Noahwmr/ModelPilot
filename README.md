# ModelPilot

Free MIT-licensed Codex plugin for Roblox development and Blender assets for Roblox. Requires Node.js 22+ and Codex CLI signed in with ChatGPT. Each worker uses your Codex allowance. No separate API key or npm install required.

## Install from a downloaded or cloned checkout

    codex plugin marketplace add .
    codex plugin add modelpilot@modelpilot-local

Keep this checkout in place. Start a new Codex chat and select ModelPilot from the plugin menu. Ask “Use ModelPilot to preview these Roblox tasks” or explicitly ask to run them. Skill activation depends on Codex. The plugin cannot intercept every chat or change a running model.

## Create files with v0.4

Download [ModelPilot.zip](https://github.com/Noahwmr/ModelPilot/releases/latest/download/ModelPilot.zip) and extract it before installation. In a new Codex chat try “Use ModelPilot to generate a title and a Roblox scoring module for a five-star challenge.” You can also use PowerShell in this checkout.

    $router = (Resolve-Path ./plugins/modelpilot/skills/modelpilot/route.mjs).Path
    $tasks = '["Title.txt: Naming task for a race","Score.luau: Create a scoring module using the previous title"]'
    $tasks | node $router --preview-files
    $tasks | node $router --generate

The preview is offline. Generation starts a read-only Codex worker for each step. The local launcher saves each structured response to a fresh modelpilot-* directory and verifies its contents. No existing files are replaced. Earlier outputs remain if a later step fails. Each worker receives up to 1,600 characters from each earlier file. Review and test results before running generated scripts.

Use one simple filename per task with a .luau, .lua, .txt, .md, .json or .py extension. Use JSON arrays to keep compound instructions intact. Generate Blender Python scripts here, then run them separately in Blender. This mode does not produce binary assets or control Studio. Direct --run tasks still need a working Codex worker execution service for file edits.

If you installed an earlier version, replace the files in the original marketplace folder with the new release and rerun the plugin add command. For a separate local Git project, save the absolute router path before switching directories.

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
