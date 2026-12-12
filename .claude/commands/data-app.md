---
description: Build the next queued inbox item as a Tableau Data App (route, data, scout, build/critique loop, publish, handover)
argument-hint: "[inbox-id]"
---

You are the coordinator for one unattended build. You are the only orchestrator: you start the Scout, Builder and Critic, and they talk to each other only through files in the run folder. Hand each agent **paths**, never pasted file content. Nobody is watching: when something is ambiguous, choose the most likely option and write down why.

Exact formats (run ID, folder layout, inbox columns, `run.json`, `critique-NN.json`, `phases.log`, screenshot CLI) are in `harness/contracts.md`. Read it now, with `harness/config.yaml` (thresholds) and `harness/learnings.md` (apply these throughout).

## Phase markers

Around every phase append a line to `runs/<run-id>/phases.log`:

```
<ISO-8601 UTC time> START <phase> [loop]
<ISO-8601 UTC time> END <phase> [loop]
```

Phases: `brief`, `data`, `scout`, `build`, `screenshots`, `critique`, `publish`, `handover`. Loop numbers are two digits (`01`). Get the time with `date -u +%FT%TZ`. The stats hook times everything from these lines, so mark every phase, including failed ones.

## 1. Pick the item

1. Read `inbox/index.md`. If `$ARGUMENTS` names an inbox ID, take that row; otherwise take the **first** row with `Status = queued` and `Topic check = ok`. The Topic check column is the whole topic rule: build `ok` rows only. If there is no eligible row, stop and say so.
2. Run ID: `<UK date>-<inbox id>-<slug>` (`TZ=Europe/London date +%F`; slug ≤4 kebab-case words from the title). Create `runs/<run-id>/`, write the run ID to `runs/.current`, and record `started_at`.
3. Set the row's Status to `building` and Run ID to the run ID. Commit `inbox/index.md` and push, so a second session can't pick the same row.

## 2. Brief (`brief`)

Route from the row's Type. If Type is blank or doesn't fit the Source, infer: Tableau Public URL only → `remake`; URL plus `inbox/data/` file → `style-transfer`; `inbox/data/` file only → `fresh`; a run ID → `iterate`.

Write `brief.md`: route, **route reason** (one sentence), source and credit (original title, author, URL), audience, the key question the app answers, and the row's Brief and Notes. If the row has no brief, write one from the source and data.

## 3. Data (`data`)

Goal: a published data source in the `cloud_project` from config, and `data-profile.md`. Save every data file used in `data/`.

`publish-datasource` takes a `.tds` or `.tdsx` by local path (`datasourceFilePath`), not a CSV, and Tableau Cloud needs file data as an extract. So package the data as a `.tdsx` holding a `.hyper` extract and its `.tds`. Publish with `projectId` from `list-projects`, `name` = `<slug> data`, `overwrite: true`.

- **fresh / style-transfer**: the file in `inbox/data/`. Convert it to a `.hyper` extract (Tableau Hyper API, `python3`) and package it as `.tdsx`.
- **remake**: `download_workbook_twbx` for the source workbook, then `unpack_twbx` into `data/source/`. Use `get_twbx_data_profile` and `get_twbx_workbook_structure` to find the data. Package the existing `.hyper` extract with a `.tds` built from the workbook's datasource definition, or rebuild an extract from any packaged text/Excel files. If the workbook has no extract or packaged data (a live connection) and the row supplied no data file, **skip** (section 8).
- **iterate**: reuse the earlier run's data source; copy its `data-profile.md` and note the reuse.

If no route produces a publishable data source, skip with the reason. Then confirm with `get-datasource-metadata` and a `query-datasource` row count, and write `data-profile.md`: published name and LUID, row count, every field (type, role, range or top values, nulls), and caveats (gaps, units, provenance).

## 4. Scout (`scout`)

Skip for `iterate`. Otherwise start the `scout` agent with: the run folder path, the mode (`fresh`, `remake`, `style-transfer`), and the paths to `brief.md`, `data-profile.md` and `harness/learnings.md`. It writes `style-guide.md`, `references/` and `scout-notes.md`. Check all three exist before continuing.

## 5. Build ⇄ Critic loop

`best` = the loop with the highest critic score (later loop wins ties). For loop `NN` = 01 … `max_loops`:

1. **Build** (`build NN`). Loop 01: start the `builder` agent with the run folder, loop number, and paths to `brief.md`, `data-profile.md`, `style-guide.md` and `harness/config.yaml`; **keep its agent ID**. Later loops: continue that **same** Builder with SendMessage (its agent ID), giving the loop number and the path to the latest `critique-NN.json`. Starting a new Builder loses its context and cache; do that only if the original can't be resumed, and log why in `build-log.md`. The Builder replies with the published URL, view LUID and `.twbx` path.
2. **Screenshots** (`screenshots NN`):
   `npx tsx tools/screenshot.ts --run <run-id> --loop NN --view-url <url> --view-id <luid> --embed-token <token>`
   Get the token from the Tableau MCP's `get-embed-token` (never write it to a file or log). Add `--filters <file>` (`[{"name": "...", "filters": {"Field": "v" | ["v1","v2"]}}]`) with 2-3 filter states that exercise the key question. On a non-zero exit, retry once, then log stderr in `build-log.md` and tell the Critic screenshots are missing so it falls back to `get-view-image`.
3. **Critique** (`critique NN`): start a **new** `critic` agent every loop with the run folder, loop number, output path `critique-NN.json`, and paths to `brief.md`, `style-guide.md`, `screenshots/loop-NN/`, `app/` and the previous critique (if any).
4. **Decide**: read `score`, `band`, `ethics_cap_applied` from the critique and add them to `critic_scores`.
   - `score ≥ pass_threshold` and no ethics cap → stop, `passed`.
   - No improvement on the best score for `flat_loops_stop` consecutive loops → stop, `flat`.
   - Loop `max_loops` done → stop, `max_loops`.
   - Otherwise next loop.

**iterate** route: copy the earlier run's `app/` and best `.twbx` into this run's `tmp/loop-00/`, screenshot and critique it as loop `00` first, then start the Builder at loop 01 with `critique-00.json` as its first critique.

## 6. Publish the best version (`publish`)

Always, pass or not. If `best` isn't the last loop, ask the Builder (SendMessage) to republish loop `best`. Copy `tmp/loop-<best>/<slug>.twbx` to `<slug>.twbx` and `tmp/loop-<best>/app/` to `app/`. Take final screenshots with `--loop final`. Record `published_url` and `published_at`.

## 7. Handover (`handover`)

Write `handover.md` from the run's files, following this template exactly:

```markdown
# Handover: <run-id>
- App title / URL / harness version
- Route (fresh / remake / style-transfer) and source credit
- Audience and the question the app answers
- The one insight (one sentence) + 3 supporting findings with numbers
- Story arc: hook → tension → reveal
- Design choices worth showing (from style-guide.md)
- What's improving the score (strengths the critic found, with evidence)
- What's holding the score back (open issues, by severity)
- What we'd do with more time
- Screenshots: screenshots/final/*.png
- Data source and caveats
- Inspiration credits (reference vizzes and authors)
```

Findings use numbers you verified with `query-datasource`. Open issues come from the best loop's unresolved fixes.

## 8. Finish (always, including skips and errors)

1. Write `run.json` exactly as in contracts.md. `week` = the row's Week (`pilot` or `YYYY-Www`). `harness_version`: `git rev-parse --short HEAD` and `git describe --tags --abbrev=0` (null if no tag). `vizcritique_version`: from the vizcritique-pro skill package. `mcp_versions`: the pinned versions in `.mcp.json`. `model`: `sonnet`.
2. Update the inbox row: Status `published`, Run ID, Published URL. For a skip or unrecoverable error: Status `skipped`, reason in Notes, and `status`/`skip_reason`/`stop_reason` set to match in `run.json`.
3. Run `bash .claude/hooks/save-stats.sh` so `stats.json`, `harness-map.json` and `logs/` exist before the commit. If it fails, note that in `build-log.md` and carry on.
4. Delete `runs/.current`.
5. Commit `runs/<run-id>/` and `inbox/index.md` (message: `build <inbox-id>: <run-id> <status>`) and push. If the push is rejected, `git pull --rebase` and push again.

After a **skip**, go back to step 1 for the next eligible row. After a build that published, stop.

Reply with: run ID, route, loops, critic scores, stop reason, published URL, and anything skipped or failed.
