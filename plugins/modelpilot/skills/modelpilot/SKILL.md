---
name: modelpilot
description: Route multi-part Roblox development requests and Roblox Blender assets to specialized Codex models. Use for ModelPilot requests and multi-step Roblox builds.
---

For Roblox requests only. Never invoke recursively from a worker. Order prerequisites first and include constraints in each step. Encode steps as a JSON string array. Run node with the absolute path to route.mjs beside this skill from the project directory. Pass user text through literal stdin without shell interpolation.

Prefer file generation for new source files. Give each step one unique filename followed by a colon and its complete assignment, e.g. ["Title.txt: Naming task for a race","Score.luau: Create a scoring module using the previous title"]. Use --preview-files to validate and preview. For requested execution, pass that array to --generate once. Review generated files and test them within the authorized scope. Workers only receive excerpts of earlier files. A successful write alone does not prove correctness.

For edits to existing supported UTF-8 files up to 64 KiB, use one filename-prefixed task per file. Run in the directory containing those files. Preview with --preview-edit then use --edit for requested execution. Check the diff and report backup location. Do not send secrets. For other tasks, preview with no flags and use --run for requested execution. If a batch stops, report partial results and the blocker. Never automatically repeat a stopped batch. Never claim to change the chat picker.

For a live text-only Roblox session use live.mjs instead of route.mjs. Pass a single line JSON array via stdin for automatic same-thread model selection. Keep the session in an interactive terminal for keyboard switching, or use the Windows panel. Only use live.mjs --next MODEL when expressly asked to set the current Codex thread's next model. It requires the host's proxy and CODEX_THREAD_ID. Report failure if unavailable. Never apply this to another thread. Handoffs interrupt and restart turns and may repeat text.
