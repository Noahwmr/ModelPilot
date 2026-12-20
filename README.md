# ModelPilot

ModelPilot splits a request into tasks and chooses a Codex model and reasoning level for each one. It explains the choices, applies your limits and passes earlier results to the steps that need them. Use it across subjects and languages. The plugin is free and MIT-licensed. Model calls use your Codex allowance.

[Download ModelPilot for Windows or Linux](https://github.com/Noahwmr/ModelPilot/releases/latest/download/ModelPilot.zip). Both platforms use the same ZIP. Extract it to a permanent folder. Use Node.js 22+ and Codex CLI signed in with ChatGPT. No npm dependencies or separate API key are required.

Model selection, task splitting, limits and result handoffs use the same code on Windows and Linux. The status panel differs by platform. Windows uses a PowerShell 7 and WPF panel with the animated mascot. Linux uses a small GTK dialog through optional `yad` or `zenity`. The terminal displays model status on either platform, including Linux systems without a graphical session. The Windows panel has been live tested. The Linux panel awaits a live desktop test.

## Try it in Codex

From the extracted folder run

    codex plugin marketplace add .
    codex plugin add modelpilot@modelpilot-local

For upgrades update the original folder and rerun the second command. Start a new chat, select ModelPilot and try the following request.

> Use ModelPilot to preview these tasks. Proofread a short email, inspect a dashboard screenshot, draft a project proposal and design a zero-downtime database migration.

| Task | Default model | Effort |
| --- | --- | --- |
| Simple transformations and short answers | GPT-6 Luna | Low |
| Visual inspection and layout review | GPT-6.1 Terra | Medium |
| Everyday writing, research, planning and code | GPT-6.2 Sol | Medium |
| Difficult reasoning, design and diagnosis | GPT-6.3 Astra | High |
| Exceptional problems | GPT-6.3 Astra | Extra High if enabled |

When selected, the skill uses your conversation to identify tasks and their dependencies. Ask for a preview to see the plan, or ask it to do the work. For a standing preference, add this line to the project's `AGENTS.md` where the skill is installed.

> Use ModelPilot for my work requests. Choose a model per task, respect project limits, and pass required results forward. When I ask for a preview, stop after planning. Skip routing inside ModelPilot workers.

Routing depends on Codex loading the skill and the selected models being available. The plugin cannot intercept ordinary ChatGPT messages. Child sessions need access to the relevant files and tools. A reference to an attachment alone does not transfer it.

## Direct terminal use

    $router = (Resolve-Path ./plugins/modelpilot/skills/modelpilot/route.mjs).Path
    $tasks = '["Translate a greeting", "Review the layout in dashboard.png", "Draft a proposal"]'
    $tasks | node $router
    $tasks | node $router --smart

The first command previews offline using local rules, mostly English with some multilingual cues. The second uses one Luna Low call for semantic planning. A JSON array fixes task boundaries. Fully labeled arrays skip the planning call. Both commands preview the routes.

For a single natural language prompt, try this in PowerShell.

    $request = 'Translate "Good morning" into German. Entwirf einen Workshop für neue Mitarbeiter. Summarize that workshop in one sentence. Diagnose a distributed race condition across services.'
    $plan = $request | node $router --smart
    $plan

The planner identifies where tasks start, classifies them and lists dependencies. ModelPilot extracts the text from the original prompt. If it cannot locate a boundary uniquely or the plan exceeds your limits, it stops before launching workers. Review the split for requests containing code or source material. For explicit control, supply one JSON entry per task.

In this example, the summary needs step 2. In general execution, `"dependsOn":[2]` passes that worker's full report. An empty list skips earlier reports. References must point to earlier steps, starting at 1. If selected reports exceed 64,000 characters in total, execution stops before the next worker. Use shared files for larger results. Omitting the field keeps the original behavior of passing a 900-character excerpt from each previous report. All general workers also see the request for shared context.

After review, run `$plan | node $router --run` in a trusted project to reuse the classifications. Model and effort limits are applied again at execution time.

In a trusted project, add --run to execute the selected tasks with workspace write access and connected tools. Use --smart --run to analyze and execute in one invocation. To reuse an already classified plan without another analysis call, pass an array such as [{"task":"Review the slide layout","kind":"visual"}]. Valid kinds are routine, visual, standard, complex and exceptional. The CLI uses Sol Medium for unrecognized requests.

## Linux desktop support

ModelPilot's command line routing works with Node.js 22+ and a signed-in Codex CLI on Linux. During execution, the selected model and reasoning level always appear in the terminal. In a graphical session, the plugin also opens a small status panel when `yad` or `zenity` is installed. The panel uses GTK dialogs, so it does not depend on a particular distribution or desktop shell. Live mode exposes model buttons through either dialog tool.

On Linux Mint, Ubuntu and Debian, install a dialog tool with `sudo apt install yad` or `sudo apt install zenity`. On Fedora use `sudo dnf install yad` or `sudo dnf install zenity`. On Arch and Manjaro use `sudo pacman -S yad` or `sudo pacman -S zenity`. On openSUSE use `sudo zypper install yad` or `sudo zypper install zenity`. On Gentoo use `sudo emerge x11-misc/yad` or `sudo emerge gnome-extra/zenity`. These are optional packages. Use `"overlay":false` in `modelpilot.json` for terminal status only.

Graphical sessions need `DISPLAY` or `WAYLAND_DISPLAY`. GTK's display backend determines whether the dialog works under X11 or Wayland. Install a supported Codex CLI and Node.js version for your architecture. Distribution support is based on these common runtimes and packages. Native desktop validation remains pending until testing on a Linux computer.

## Live model switching (experimental)

![Live Windows picker](live.png)

The Windows mascot follows the pointer, blinks and winks on completion. Its three hair strands move independently. Set `MODELPILOT_REDUCED_MOTION=1` for a still portrait. To try the panel without running a worker, use PowerShell 7 from the repository root.

```powershell
pwsh -NoProfile -STA -File .\plugins\modelpilot\skills\modelpilot\indicator.ps1 -Preview
```

In an interactive terminal at the repository root run

    node plugins/modelpilot/skills/modelpilot/live.mjs

Enter one line such as “Plan a workshop; write an invitation” or a JSON array. Add `--smart` to the launch command for semantic planning. ModelPilot selects a model for each task in one temporary Codex thread. Live steps share the thread history. While text streams, click a model in the live Windows panel or enter /switch sol, /switch luna, /switch terra or /switch astra. The panel requires PowerShell 7. A terminal works without it.

A handoff cancels the running turn, waits for interruption and starts another turn in the same thread with the last 4,000 characters of partial output. Text can repeat or be skipped. Both turns consume usage. A completed response can win the race with a manual switch. Live mode requests text only. Use the existing file modes for project changes.

With retries enabled, each live task permits one handoff. A worker can request automatic escalation by starting its answer with [NEED_ASTRA]. Planned Astra tasks reserve their slots first. Set retries to 0 to disable manual and automatic handoffs or allowAstra to false to block Astra. Live mode uses the experimental Codex app-server protocol, requires a current Codex CLI with ChatGPT sign-in and does not change the main chat.

### Existing Codex thread (experimental)

From inside the target Codex session only, live.mjs --next sol requests the native thread/settings/update method for subsequent turns. Substitute luna, terra or astra as needed. This requires CODEX_THREAD_ID and a desktop host exposing the local app-server proxy for that thread. It cannot change a response in progress. The desktop picker may not reflect the update. If the socket is unavailable, the command fails without changing settings. Use the live panel for independent sessions.

## See the current worker

![ModelPilot panel showing task 2 of 3 on GPT-6.2 Sol](indicator.png)

During execution the terminal shows the selected worker model, reasoning level, task position, retries and final status. On interactive Windows desktops with PowerShell 7 (pwsh.exe on PATH and local scripts allowed), a draggable panel also appears near the bottom right. Close it to hide the panel without cancelling work. Set "overlay": false in modelpilot.json for terminal only. Smart previews use the planner only.

The panel shows the selection passed to Codex for each worker. It is not server telemetry. The parent chat keeps its own model by default. Split complex assignments into steps so ModelPilot can change models between steps or at a retry.

## Edit existing files

From your trusted project folder with the absolute router path set as below, try these PowerShell commands.

    $changes = '["Score.luau: Change the winning score to five"]'
    $changes | node $router --preview-edit
    $changes | node $router --edit

Each named local UTF-8 file (up to 64 KiB) is sent to its worker for full replacement. Exclude secrets. The launcher writes a .bak copy in a new modelpilot-* folder and checks for intervening edits before replacing the original. Review your diff. Restore by copying the backup over the original if required. Earlier steps stay applied on failure. Links, directory paths and duplicate targets are refused. Keep backup folders out of commits.

## Create files

Download [the shared Windows and Linux ZIP](https://github.com/Noahwmr/ModelPilot/releases/latest/download/ModelPilot.zip) and extract it before installation. In a new Codex chat try “Use ModelPilot to generate a title and a Roblox scoring module for a five-star challenge.” You can also use PowerShell in this checkout.

    $router = (Resolve-Path ./plugins/modelpilot/skills/modelpilot/route.mjs).Path
    $tasks = '["Title.txt: Naming task for a race","Score.luau: Create a scoring module using the previous title"]'
    $tasks | node $router --preview-files
    $tasks | node $router --generate

The preview is offline. Generation starts a read-only Codex worker for each step. The local launcher saves each structured response to a fresh modelpilot-* directory and verifies its contents. No existing files are replaced. Earlier outputs remain if a later step fails. Each worker receives up to 1,600 characters from each earlier file. Review and test results before running generated scripts.

Use one simple filename per task. Supported text formats include Markdown, CSV, JSON, HTML, TypeScript, SQL, Python, Luau and SRT. See generate.mjs for the complete list. For binary files such as slides or workbooks use --run with appropriate tools. Use JSON arrays to keep compound instructions intact. Generate Blender Python scripts here, then run them separately in Blender. This mode does not produce binary assets or control Studio. Direct --run tasks still need a working Codex worker execution service for file edits.

If you installed an earlier version, replace the files in the original marketplace folder with the new release and rerun the plugin add command. For a separate local Git project, save the absolute router path before switching directories.

## Optional modelpilot.json in your project directory

    {"allowAstra":true,"maxEffort":"high","maxTasks":6,"maxAstra":1,"retries":1}

These limits control launches and effort per batch. Token consumption varies. Effort accepts low, medium, high or xhigh. Disable Astra with false. Exceptional tasks get first claim on Astra slots, followed by complex tasks in order. Overflow goes to Sol Medium. Execution keeps the original step order. The preview explains which limits affected a selection.

A worker reporting RETRY: can trigger one Astra attempt if a slot remains after planned tasks. Set retries to 0 to disable. CLI errors, blockers and unrecognized replies stop the batch. DONE: is a self-report, not independent verification. Check partial changes before restarting. No mid-worker switching or rollback.

Run node test.mjs for offline tests.
