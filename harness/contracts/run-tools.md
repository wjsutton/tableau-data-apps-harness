# Run tools

Run from the repo root. Unattended, `npx` commands are allowed but `cp -r`, globs and `$VAR` paths are refused.

```
npx tsx tools/run.ts start <run-id> [--test]
npx tsx tools/run.ts phase <START|END> <phase> [NN]
npx tsx tools/run.ts seed <earlier-run-id>
npx tsx tools/run.ts copy-data <earlier-run-id>
npx tsx tools/run.ts background <file>
npx tsx tools/run.ts save-loop <NN>
npx tsx tools/run.ts finalise <NN>
npx tsx tools/run.ts final-from <NN>
npx tsx tools/run.ts stamp
npx tsx tools/run.ts finish
npx tsx tools/check-run.ts --run <run-id>
```

- `start` makes the run folder, writes `runs/.current` and prints `started_at`. It refuses a run ID that exists, and a Claude Code older than 2.1.242, which has no `subagentPromptCacheTtl`: a subagent that waits 5 minutes there pays for its whole context again. It reads the version from the session's own transcript, because the `claude` on the PATH can be another one; if it can't tell, it starts. `--test` adds the file `test-mode` to the run folder (Publishing, `guard-names.mjs`). The other `run.ts` commands act on the run in `runs/.current`.
- `phase` adds a line with the current time to `phases.log`. `NN` is two digits; `00` is valid. It refuses `perf` and `screenshots`: `perf.ts` and `screenshot.ts` add their own START and END when they finish, failed runs included, with no loop number for `final`. `start` and `phase` add `CLAUDE_CODE_SESSION_ID` to `sessions.txt` if it isn't there yet.
- `seed` copies an earlier run's `style-guide.md`, `app/` and `data/*.tdsx` into this run, and its `app/` and `.twbx` into `tmp/loop-00/` (iterate route). The Data Gate checks against that `.tdsx`.
- `copy-data` replaces this run's `data/` with a copy of an earlier run's, and nothing else from it (`/detective`).
- `background` copies a `.md`, `.txt` or `.pdf` from `inbox/data/` into `data/background/` and prints its path from the repo root, for the Researcher, who can read only the run folder. `copy-data` brings it along.
- `seed` and `copy-data` refuse the run in progress: it would be copied onto itself.
- `save-loop` replaces `tmp/loop-NN/app/` with a copy of `app/`, and leaves the `.twbx` there alone. Once the loop has no live test left, it refuses any app but the one the last test looked at (Live tests).
- `finalise` copies the one `.twbx` in `tmp/loop-NN/` to the run folder and replaces `app/` with `tmp/loop-NN/app/`.
- `final-from` replaces `screenshots/final/` with a copy of `screenshots/loop-NN/` plus `from-loop.json` (`{"loop": "NN", "at"}`), and `performance-final.json` with a copy of `performance-NN.json` (removed if there is none). It refuses if a later loop left a `critique-`, `performance-`, `screenshots/loop-` or `tmp/loop-` file, or if `tested-check.ts` says the live app isn't the one loop NN tested, or if loop NN's `manifest.json` lacks an entry of `interactions.json` (it ran the critic set, not `--all`).
- `stamp` sets `finished_at` in `run.json` to the current time and prints it. It refuses if `run.json` is missing or not a JSON object.
- `finish` deletes `runs/.current`.

Each exits 1 with a one-line reason, changing nothing, if its sources are missing.

`check-run.ts` runs after save-stats and before the commit. It prints one line per problem and exits 1, or `run record is complete` and exits 0. It checks that:

- `sessions.txt` lists at least one session, and each has `logs/<id>.jsonl` and is in `stats.json` `sessions`. If one isn't, run `npx tsx tools/stats/save-stats.ts --run <run-id> --transcript <its .jsonl>`;
- `run.json` has every field below, `models` included, and `finished_at` is a time no earlier than the end of the last phase in `phases.log`. A published run may have null only in `skip_reason` and `harness_version.tag`; a skipped or blocked run needs `skip_reason`, and may have null in the fields about publishing;
- for a published run, `published_at` is the `at` of the last line of `publishes.jsonl` for `best_loop`;
- for a published or blocked run, every phase in `phases.log` has a START and an END at least 5 s apart (`perf` and `screenshots` may be shorter), and every `critique-NN.json` has a `critique NN` phase;
- for a published run, `handover.md`, `handover-check.md`, the `.twbx` and `app/` exist, and `screenshots/final/manifest.json` covers `full` and every entry of `interactions.json` (one full live run of the published app), all taken after every loop's screenshots, so copies are caught. The exception is a copy by `final-from`: its loop must be `best_loop`, no loop may come after it, `tested-check.ts` must still pass for it, and the manifest must be that loop's;
- for a published run, the final `full` image states no number that is missing from `facts.json` and `data-profile.md` (facts.json). A blocked run needs only `handover.md`;
- `detective` in `run.json` is `used`, `off` or `failed`, and if it is `used`, `story/06_story_brief.md` exists.

Failed interaction checks in the final manifest are printed as a `note:` and don't fail it.
