# run.json

```json
{
  "run_id": "2026-12-15-001-marathon-splits",
  "inbox_id": "001",
  "week": "pilot",
  "detective": "used",
  "route": "remake",
  "route_reason": "Source is a Tableau Public URL with no new dataset",
  "source": "https://public.tableau.com/...",
  "status": "published",
  "skip_reason": null,
  "loops": 2,
  "best_loop": 2,
  "critic_scores": [{"loop": 1, "score": 71, "band": "On the Right Track", "ethics_cap": false}],
  "stop_reason": "passed | max_loops | blocked | error",
  "published_url": "https://.../views/...",
  "published_at": "2026-12-15T07:42:00Z",
  "started_at": "...", "finished_at": "...",
  "harness_version": {"sha": "abc1234", "tag": "v1.0.0"},
  "vizcritique_version": "0.1.0",
  "mcp_versions": {"tableau": "x.y.z"},
  "model": "sonnet",
  "models": {"coordinator": ["claude-sonnet-5-5"], "builder": ["claude-sonnet-5-5"], "critic": ["claude-sonnet-5-5"]}
}
```

`finished_at` is written by `npx tsx tools/run.ts stamp`, just before `check-run.ts`. Never work the time out yourself.

`week` is the row's Week, or `test` for a test run, which the weekly refresh then leaves out.

`model` is the configured alias. `models` is what each role really ran on: `tools/stats/save-stats.ts` adds it from the transcripts, here and in `stats.json`. Compare runs on `models`.

`stop_reason`: `passed` means the published loop scored `pass_threshold` or more with no ethics cap, and every interaction check passed; `max_loops` means the loops ran out first. Speed doesn't count: `loop-log.md` and `handover.md` report it. Runs before v1.1.0 needed the speed targets too.

`detective` is `used`, `off` (switched off in `harness/config.yaml`, or an iterate run) or `failed` (the coordinator fell back to its own checked findings). Runs before v1.1.0 don't have it.

`status` is `published`, `skipped` or `blocked`. `blocked` (with the same `stop_reason`) means no loop passed the Gates: the live app is untouched, `published_url`, `published_at` and `best_loop` are null, and `skip_reason` says what still failed.

`critic_scores` are in-loop and **never the score of record** (PRD §8).
