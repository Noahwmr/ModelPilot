---
name: modelpilot
description: Route multi-part Roblox development requests and Roblox Blender assets to specialized Codex models. Use for ModelPilot requests and multi-step Roblox builds.
---

For Roblox requests only. Never invoke recursively from a worker. Order prerequisites first and include constraints in each step. Encode steps as a JSON string array. Run node with the absolute path to route.mjs beside this skill from the project directory. Pass user text through literal stdin without shell interpolation.

Prefer file generation for new source files. Give each step one unique filename followed by a colon and its complete assignment, e.g. ["Title.txt: Naming task for a race","Score.luau: Create a scoring module using the previous title"]. Use --preview-files to validate and preview. For requested execution, pass that array to --generate once. Review generated files and test them within the authorized scope. Workers only receive excerpts of earlier files. A successful write alone does not prove correctness.

For existing project edits or ordinary tasks, preview with no flags and use --run for requested execution. If a batch stops, report partial results and the blocker. Never automatically repeat a stopped batch. Never claim to change the chat picker.
