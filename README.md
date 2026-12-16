# ModelPilot

Free MIT-licensed Codex plugin for Roblox development and Blender assets for Roblox. Requires Node.js 22+ and Codex CLI signed in with ChatGPT. Each worker uses your Codex allowance. No separate API key or npm install required.

## Install from a downloaded or cloned checkout

    codex plugin marketplace add .
    codex plugin add modelpilot@modelpilot-local

Keep this checkout in place. Start a new Codex chat and select ModelPilot from the plugin menu. Ask “Use ModelPilot to preview these Roblox tasks” or explicitly ask to run them. Skill activation depends on Codex. The plugin cannot intercept every chat or change a running model.

## Live model switching (experimental)

![Live Windows picker](live.png)

In an interactive terminal at the repository root run

    node plugins/modelpilot/skills/modelpilot/live.mjs

Enter one line such as “Name a Roblox island; create a quest outline” or a JSON array. ModelPilot selects a model for each task in one temporary Codex thread. While text streams, click a model in the live Windows panel or enter /switch sol, /switch luna, /switch terra or /switch astra. The panel requires PowerShell 7. A terminal works without it.

A handoff cancels the running turn, waits for interruption and starts another turn in the same thread with the last 4,000 characters of partial output. Text can repeat or be skipped. Both turns consume usage. A completed response can win the race with a manual switch. Live mode requests text only. Use the existing file modes for project changes.

With retries enabled, each live task permits one handoff. A worker can request automatic escalation by starting its answer with [NEED_ASTRA]. Planned Astra tasks reserve their slots first. Set retries to 0 to disable manual and automatic handoffs or allowAstra to false to block Astra. Live mode uses the experimental Codex app-server protocol, requires a current Codex CLI with ChatGPT sign-in and does not change the main chat.

### Existing Codex thread (experimental)

From inside the target Codex session only, live.mjs --next sol requests the native thread/settings/update method for subsequent turns. Substitute luna, terra or astra as needed. This requires CODEX_THREAD_ID and a desktop host exposing the local app-server proxy for that thread. It cannot change a response in progress. The desktop picker may not reflect the update. If the socket is unavailable, the command fails without changing settings. Use the live panel for independent sessions.

## See the current worker

![ModelPilot panel showing task 2 of 3 on GPT-6.2 Sol](indicator.png)

During execution the terminal shows the selected worker model, reasoning level, task position, retries and final status. On interactive Windows desktops with PowerShell 7 (pwsh.exe on PATH and local scripts allowed), a draggable panel also appears near the bottom right. Close it to hide the panel without cancelling work. Set "overlay": false in modelpilot.json for terminal only. Previews never launch workers.

The panel shows the selection passed to Codex for each worker. It is not server telemetry. The parent chat keeps its own model by default. Split complex assignments into steps so ModelPilot can change models between steps or at a retry.

## Edit existing files

From your trusted project folder with the absolute router path set as below, try these PowerShell commands.

    $changes = '["Score.luau: Change the winning score to five"]'
    $changes | node $router --preview-edit
    $changes | node $router --edit

Each named local UTF-8 file (up to 64 KiB) is sent to its worker for full replacement. Exclude secrets. The launcher writes a .bak copy in a new modelpilot-* folder and checks for intervening edits before replacing the original. Review your diff. Restore by copying the backup over the original if required. Earlier steps stay applied on failure. Links, directory paths and duplicate targets are refused. Keep backup folders out of commits.

## Create files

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
