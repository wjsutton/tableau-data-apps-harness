# Tableau Data App harness

An experiment: an unattended Claude Code harness that builds Tableau Data Apps from an inbox item (a dataset, or a Tableau Public viz to remake), critiques and rebuilds them, and improves itself through weekly refresh PRs. `docs/PRD.md` is the spec (the why); `harness/contracts.md` is the exact shared interfaces (run IDs, folder layout, inbox, env vars, JSON shapes, screenshot CLI). When the two disagree, contracts.md wins.

## Where things live

- `.claude/commands/data-app.md`: the build (`/data-app`). `.claude/commands/detective.md`: the Story Detective alone, on an earlier run's data (`/detective`). `.claude/commands/refresh.md`: the weekly refresh (`/refresh --week`).
- `.claude/agents/`: `researcher` (the only one with web access), `detective`, `builder`, `critic`. `.claude/skills/vizcritique-pro/`: the critique rubric. `.claude/skills/build-data-app/`: how it builds and publishes. `.claude/skills/humanizer/`: third party, unchanged; the builder runs it over the app's words.
- `.claude/hooks/`: `save-stats.sh` writes `stats.json`, `harness-map.json` and `logs/`; `guard-agents.mjs` stops a build starting the wrong agent; `guard-researcher.mjs` limits the researcher to its own file; `guard-results.mjs` stops the Builder editing its own tests and results; `data-gate-save.mjs` checks an app's queries on every save; `check-critique.mjs` checks a critique's format as the Critic saves it; `guard-names.mjs` refuses to publish over the names in `HARNESS_PROTECT`, and in a test run under any but the test names; `guard-publish.mjs` stops a build publishing an app that hasn't passed the Data Gate and the Accessibility Gate; `log-publish.mjs` records the time of every publish; `keep-running.sh` stops an unattended build ending early.
- `.githooks/pre-commit`: secrets scan, config check, typecheck and tests.
- `harness/config.yaml`: thresholds. `harness/learnings.md`: what past runs taught, for `/refresh` only; builds never read it. `harness/CHANGELOG.md`: written by CI. `harness/tableau-notes.md`: how Data Apps, VDS and the Tableau MCP really behave, each note stamped with the versions it was seen on; add to it whenever you learn something.
- `inbox/index.md` and `inbox/data/`: the queue. Git ignores the data files: the repo is public. `runs/<run-id>/`: one folder per build.
- `tools/screenshot.ts`: screenshot CLI. `tools/tableau-public.ts`: fetches Tableau Public details before the design. `tools/twbx.py`: downloads, unpacks and describes a Tableau Public workbook. `tools/clean_csv.py`: reads an ordinary CSV or TSV, cleans it and drafts its Data card (`tools/lib/card.ts`). `tools/perf.ts` and `tools/loop-log.ts`: time each publish and log it with the critique. `tools/local-app.ts`: tries an app on real data before publishing. `tools/data-gate.ts`: checks an app's `queries.json` against the data; `tools/a11y-gate.ts` checks it against WCAG 2.2 AA; `tools/publish-check.ts` says if a `.twbx` passed both; `tools/tested-check.ts` says if a loop's published app is the one that was tested. `tools/app/dataLayer.js`: ships in every app and checks each result; `tools/data-layer.ts` installs it. `tools/quality-facts.ts` and `tools/truth-checks.ts`: write Facts, and tests from them. `tools/check-facts.ts`: works every Fact out again, and checks the detective's documents. `tools/compare-facts.ts`: compares two runs' Facts, for Will only. `tools/svg-png.ts`: the detective's draft charts as images. `tools/run.ts`: run folders, phases and copies. `tools/check-run.ts`: is a run's record complete and its own? `.social/`: read-only clone of the social repo.
- MCP server (`.mcp.json`): `tableau` (Tableau Cloud, PAT login).

## Rules

- The main session is the only orchestrator. Subagents do their one job and return; they never start other agents.
- Agents pass work only through files in the run folder. Hand over paths, never pasted content.
- Each repo reads the other and never writes to it. `.social/` is read-only: no edits, commits or pushes there.
- The Tableau PAT lives only in the environment (`TABLEAU_PAT_NAME`, `TABLEAU_PAT_VALUE`). Never write it, echo it, or put it in a file, log, commit, URL or front-end code.
- Model is `sonnet` everywhere, set at session start.
- Builds are unattended: when something is ambiguous, pick the most likely option and record why in the run folder.
