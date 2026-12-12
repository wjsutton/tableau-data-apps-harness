# Harness contracts

The shared interfaces every part of the harness relies on. The PRD (`docs/PRD.md`) says *why*; this file says *exactly what*. If a component needs to change one of these, change this file in the same PR.

## Run ID and run folder

- Run ID: `<YYYY-MM-DD>-<inbox-id>-<slug>`, e.g. `2026-12-15-001-marathon-splits`. Date is the UK build date; slug is ≤4 kebab-case words.
- Run folder: `runs/<run-id>/`, laid out as in PRD §13:

```
runs/<run-id>/
  brief.md  data-profile.md  style-guide.md  scout-notes.md  references/
  data/                     # extracted/source data files used for the run
  app/                      # Data App source (manifest .trex, html/js/css)
  <slug>.twbx               # final packaged workbook (best version)
  build-log.md
  critique-01.json ...      # one per loop, zero-padded
  screenshots/loop-01/ ...  screenshots/final/
  handover.md  stats.json  run.json  harness-map.json
  logs/                     # copied Claude transcripts (*.jsonl)
  commentary.md             # Will's, optional, added later
```

- `runs/.current` holds the run ID of the run in progress (written by the coordinator at start). At finish the coordinator runs `bash .claude/hooks/save-stats.sh` itself (no stdin; the hook finds the transcript from `CLAUDE_SESSION_ID`/the newest project transcript), then deletes `runs/.current`, then commits. The real SessionEnd hook then exits quietly because `.current` is gone. Usage after that point isn't counted.
- Per-loop builds go in `runs/<id>/tmp/loop-NN/` (gitignored) so the best loop can be republished.
- The iterate route uses `critique-00.json` and `screenshots/loop-00/` for the starting critique.
- Unrecoverable errors set inbox status `skipped` with the reason in Notes.
- The VizCritique skill lives at `.claude/skills/vizcritique-pro/SKILL.md`; it reads rubric files from `vendor/vizcritique-pro/upstream/`.
- Publishing: the Builder publishes as workbook name `Data App` with `overwrite: true` in the Will project (one app at a time; `delete-content` needs admin and a human confirmation). Earlier runs' URLs therefore show the latest app; the final `.twbx` and screenshots in each run folder are the record.

## Inbox

- File: `inbox/index.md`. Markdown table; columns in this order:
  `ID | Week | Type | Source | Brief | Topic check | Status | Run ID | Published URL | Posted | Notes`
- Statuses: `queued` → `building` → `published` → `posted` → `reviewed`, or `skipped` (reason in Notes). This supersedes PRD §6.1's `retro-due`/`done`.
- Topic check: `ok` or `flagged: <reason> — suggested angle: <angle or "none">; suggested replacement: <x>`. Written only by the topic-check workflow, which tracks what it wrote in `inbox/.topic-check-state.json` (workflow-only; never edit it). Any hand edit to a Topic check cell is reset and rescanned. The coordinator builds only rows whose cell is exactly `ok`. Edits to Type, Source, Brief or Notes trigger a rescan; Status edits don't.
- The build picks the **first** row with `Status = queued` and `Topic check = ok`.
- The harness writes Status, Run ID and Published URL. The social repo's workflow (via Will) sets `posted`.

## Environment (cloud environment secrets / variables)

| Name | Use |
|---|---|
| `TABLEAU_SERVER` | Tableau Cloud pod URL for tilpulsebeta, e.g. `https://<pod>.online.tableau.com` |
| `TABLEAU_SITE` | `tilpulsebeta` |
| `TABLEAU_PAT_NAME` / `TABLEAU_PAT_VALUE` | PAT (secret; never written to disk or logs) |
| `SOCIAL_REPO` | `owner/name` of the social repo, cloned read-only into `.social/` (gitignored) |
| `ANTHROPIC_API_KEY` | GitHub Actions only (topic check) |

## run.json

```json
{
  "run_id": "2026-12-15-001-marathon-splits",
  "inbox_id": "001",
  "week": "pilot",
  "route": "remake",
  "route_reason": "Source is a Tableau Public URL with no new dataset",
  "source": "https://public.tableau.com/...",
  "status": "published",
  "skip_reason": null,
  "loops": 2,
  "best_loop": 2,
  "critic_scores": [{"loop": 1, "score": 71, "band": "On the Right Track", "ethics_cap": false}],
  "stop_reason": "passed | max_loops | flat | error",
  "published_url": "https://.../views/...",
  "published_at": "2026-12-15T07:42:00Z",
  "started_at": "...", "finished_at": "...",
  "harness_version": {"sha": "abc1234", "tag": "v0.1.0"},
  "vizcritique_version": "0.1.0",
  "mcp_versions": {"tableau": "x.y.z", "tableau-public": "x.y.z"},
  "model": "sonnet"
}
```

`critic_scores` are in-loop and **never the score of record** (PRD §8).

## critique-NN.json

VizCritique Pro `viz_critique_report/1` (see `vendor/vizcritique-pro/`) plus:

```json
{
  "fixes": [{"id": "F1", "severity": "high|medium|low", "area": "<rubric area>",
             "location": "app/main.js:applyFilters", "issue": "...", "suggested_fix": "..."}],
  "previous_fixes_verified": [{"id": "F1", "status": "fixed|partial|not_fixed", "evidence": "..."}],
  "regressions": [{"description": "...", "severity": "high|medium|low"}]
}
```

Top-level `score` (0–100), `band` and `ethics_cap_applied` (bool) must be present; the coordinator decides on those three. `score`/`band` must equal upstream's `overall_score`/`tier` (six upstream tiers). Upstream's own `ethics_cap_applied` object is renamed `ethics_cap` (`{triggered, cap_ceiling, raw_overall_score}`). `vizcritique_version` is required (PRD §9).

- Fix IDs: unfinished fixes keep their ID across loops; new fixes continue the numbering. `location` is relative to the run folder (`app/...`). `area` is one of the 7 rubric domains or "Ethics and Privacy". `fixes` may be `[]` when no app code is available (social repo scoring session).
- Failure: with no usable screenshot the critic writes no file and ends with `NO_CRITIQUE: <reason>`; if output fails `vendor/vizcritique-pro/scripts/validate-critique.mjs`, it writes `<output>.invalid.json` and ends with `INVALID_CRITIQUE: <reason>`. The coordinator treats either as a failed loop.
- Schema: `vendor/vizcritique-pro/schema/critique.schema.json`.

## stats.json (written by the SessionEnd hook)

```json
{
  "run_id": "...",
  "model": "sonnet",
  "estimate_note": "API-equivalent cost at list Sonnet prices; an estimate, not a bill",
  "totals": {"input_tokens": 0, "output_tokens": 0, "cache_read_tokens": 0, "cache_write_tokens": 0,
             "cache_hit_rate": 0.0, "est_cost_usd": 0.0, "elapsed_s": 0},
  "by_agent": [{"agent": "coordinator|scout|builder|critic", "loop": null, "input_tokens": 0, "output_tokens": 0,
                "cache_read_tokens": 0, "cache_write_tokens": 0, "est_cost_usd": 0.0, "elapsed_s": 0}],
  "by_phase": [{"phase": "brief|data|scout|build|screenshots|critique|publish|handover", "loop": null, "elapsed_s": 0}]
}
```

Cache hit rate = cache_read / (input + cache_read + cache_write). Phases are found from `PHASE:` markers the coordinator writes to `build-log.md`-adjacent `runs/<id>/phases.log` (`<ISO time> START|END <phase> [loop]`).

## harness-map.json

As PRD §11, filled from agent frontmatter and `stats.json`.

## Screenshots

`tools/screenshot.ts` CLI:

```
npx tsx tools/screenshot.ts --run <run-id> --loop <NN|final> --view-url <url> [--view-id <luid>] [--filters filters.json]
```

`--filters` file: `[{"name": "...", "filters": {"Field": "v" | ["v1","v2"]}}]`. Optional `--embed-token` (from `get-embed-token`), `--method auto|view-image|playwright`, `--verbose`. Exit 2 means images were written but `full.png` still looks blank.

Writes `runs/<id>/screenshots/<loop-NN|final>/*.png` (`full.png`, `filter-<name>.png`) plus `manifest.json` (`[{file, method: "view-image|playwright", filters, blank_check: {...}}]`). Tries the REST view image first, falls back to Playwright when the image is blank or half-drawn. Exit 0 on success, non-zero with a reason on stderr.
