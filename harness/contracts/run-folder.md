# Run ID and run folder

- Run ID: `<YYYY-MM-DD>-<inbox-id>-<slug>`, e.g. `2026-12-15-001-marathon-splits`. Date is the UK build date; slug is ≤4 kebab-case words. If that folder exists, the run ID gets `-2`, `-3` and so on; an earlier run is never overwritten.
- Run folder: `runs/<run-id>/`, laid out as in PRD §13:

```
runs/<run-id>/
  brief.md  data-profile.md  style-guide.md  references/
  data/                     # one CSV and one .tdsx; source/ (the original); card.json for a data file (Data card)
  app/                      # Data App source (manifest .trex, html/js/css)
  <slug>.twbx               # final packaged workbook (best version)
  build-log.md              # facts for the other agents: controls, interactions, URLs
  loop-log.md               # speed, tests and critique of every loop (Loop log)
  scratchpad/               # the Builder's: notes.md, and tableau-public/ fetched for it before the design
  critique-01.json ...      # one per loop, zero-padded
  interactions.json         # interaction tests, run every loop (Screenshots, --filters). The coordinator's; the Builder can't edit it
  screenshots/loop-01/ ...  screenshots/final/
  handover.md  stats.json  run.json  harness-map.json
  handover-check.md         # a Critic's check of every claim in handover.md
  performance.json          # latest timings; performance-01.json ... one per loop, performance-final.json after a republish, or copied by `run.ts final-from`
  publishes.jsonl           # every publish of the app: time, loop, name and app hash (Publishing)
  vds-queries.jsonl         # live queries each tool run made (stats.json, vds_queries)
  facts.json                # Facts about the dataset (facts.json)
  story/                    # the Story Detective's documents, scripts and draft charts (story/)
  gates/                    # Gate reports, one per attempt, and log.md (Data Gate, Accessibility Gate)
  logs/                     # copied Claude transcripts (*.jsonl)
  test-mode                 # only in a test run (`/data-app <id> --test`)
  sessions.txt              # Claude session IDs of this build, one per line (Run tools)
  phases.log                # phase times (Run tools)
  commentary.md             # Will's, optional, added later
```

- `runs/.current` holds the run ID of the run in progress (written by `tools/run.ts start`). At finish the coordinator runs `npx tsx tools/stats/save-stats.ts < /dev/null` itself (no stdin; the hook finds the transcript from `CLAUDE_CODE_SESSION_ID`/the newest project transcript), then `tools/check-run.ts`, then `tools/run.ts finish`, which deletes `runs/.current`, then commits. The real SessionEnd hook then exits quietly because `.current` is gone. Usage after that point isn't counted.
- `sessions.txt` lists the build's own sessions; a build can span several. The SessionEnd hook fires for any session that ends in this folder, so `save-stats.ts` ignores sessions that aren't listed. Runs without the file (older ones) count everything in `logs/`. The agent guard (`.claude/hooks/guard-agents.mjs`) also applies only to listed sessions.
- Per-loop builds go in `runs/<id>/tmp/loop-NN/` (gitignored) so the best loop can be republished. `tmp/loop-NN/humanized.json` (`tools/humanized.ts`) is `{"loop", "at", "words_hash", "words"}`: the app's words (`tools/lib/app-words.ts`) at the Builder's last humanizer pass in that loop.
- The iterate route uses `critique-00.json` and `screenshots/loop-00/` for the starting critique.
- The remake route scores the original in `references/original/`: `full.png`, `tile-NN.png`, `states.json`, `state-<name>.png`, `manifest.json`, `critique.json` and optionally `corrections.md`. Its phase is `critique 00`. Its score is not in `critic_scores`.
- `brief.md` is a record (title, route, credit, goal) for the social repo's scoring session. The Builder and the Critic never get it: the goal is in their prompts, and the title, credit and subject facts are in `data-profile.md`.
- Unrecoverable errors set inbox status `skipped` with the reason in Notes.
- The VizCritique skill lives at `.claude/skills/vizcritique-pro/SKILL.md`; it reads rubric files from `vendor/vizcritique-pro/upstream/`.
- Publishing: the Builder publishes as workbook name `Data App` with `overwrite: true` in the Will project (one app at a time; the harness has no delete tool). Earlier runs' URLs therefore show the latest app; the final `.twbx` and screenshots in each run folder are the record.
