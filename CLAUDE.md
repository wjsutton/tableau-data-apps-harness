# Tableau Data App harness

An experiment: an unattended Claude Code harness that builds Tableau Data Apps from an inbox item (a dataset, or a Tableau Public viz to remake), critiques and rebuilds them, and improves itself through weekly refresh PRs. `harness/contracts/` is the spec: the exact shared interfaces (run IDs, folder layout, inbox, env vars, JSON shapes, screenshot CLI), one file per section, indexed in `harness/contracts.md`. "PRD §n" in a comment points to a private planning document that is not in the repo.

## Where things live

- `harness/components.md`: every tool, hook, shared file and CI script, with what it does and who runs it. Look there first, and change its row when you add, move or delete one. Changing the harness? Read its "How to change this harness" first, and `harness/CHANGELOG.md` for what has been tried. Full retros and investigations are in `docs/history/` in the main checkout only (git ignores `docs/`): look there before starting another, and write new ones there, not in `harness/`.
- `.claude/commands/data-app.md`: the build (`/data-app`). `.claude/commands/detective.md`: the Story Detective alone, on an earlier run's data (`/detective`). `.claude/commands/refresh.md`: the weekly refresh (`/refresh --week`).
- `.claude/agents/`: `researcher` (the only one with web access), `detective`, `concept`, `art-director`, `builder`, `reader`, `checker`, `critic`. `.claude/skills/component-selector/`: what award-winning data stories do, what to build for, and which components a story needs, one `viz-*` skill each. `harness/style-rules.yaml`: the general style rules, checked by `tools/style-check.ts`. `.claude/skills/vizcritique-pro/`: the critique rubric. `.claude/skills/build-data-app/`: how it builds and publishes. `.claude/skills/humanizer/`: third party, unchanged; the builder runs it over the app's words.
- `harness/kit.md`: the story kit in `tools/app/kit/`, and which part solves what. New apps are written in Svelte on top of it: skill `svelte-story`.
- `.githooks/pre-commit`: secrets scan, config check, typecheck and tests.
- `harness/config.yaml`: thresholds. `harness/learnings.md`: what past runs taught, for `/refresh` only; builds never read it. `harness/CHANGELOG.md`: written by CI. `harness/tableau-notes.md`: how Data Apps, VDS and the Tableau MCP really behave, each note stamped with the versions it was seen on; add to it whenever you learn something.
- `inbox/index.md` and `inbox/data/`: the queue. Git ignores the data files: the repo is public. `runs/<run-id>/`: one folder per build. Git ignores them, apart from the README's examples.
- `.social/`: read-only clone of the social repo.
- MCP servers (`.mcp.json`): `tableau` (Tableau Cloud, PAT login); `svelte` (Svelte's own documentation, no login, for the Builder).

## Rules

- The main session is the only orchestrator. Subagents do their one job and return; they never start other agents.
- Agents pass work only through files in the run folder. Hand over paths, never pasted content.
- Each repo reads the other and never writes to it. `.social/` is read-only: no edits, commits or pushes there.
- The Tableau PAT lives only in the environment (`TABLEAU_PAT_NAME`, `TABLEAU_PAT_VALUE`). Never write it, echo it, or put it in a file, log, commit, URL or front-end code.
- Model is `sonnet`, set at session start, but for the last `opus_critics` Critics of each panel (`harness/config.yaml`), which run on Opus.
- Builds are unattended: when something is ambiguous, pick the most likely option and record why in the run folder.
