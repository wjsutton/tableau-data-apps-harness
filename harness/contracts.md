# Harness contracts

The shared interfaces every part of the harness relies on. The PRD (`docs/PRD.md`) says *why*; this file says *exactly what*. If a component needs to change one of these, change this file in the same PR.

## Run ID and run folder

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
  performance.json          # latest timings; performance-01.json ... one per loop, performance-final.json after a republish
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

- `runs/.current` holds the run ID of the run in progress (written by `tools/run.ts start`). At finish the coordinator runs `bash .claude/hooks/save-stats.sh` itself (no stdin; the hook finds the transcript from `CLAUDE_CODE_SESSION_ID`/the newest project transcript), then `tools/check-run.ts`, then `tools/run.ts finish`, which deletes `runs/.current`, then commits. The real SessionEnd hook then exits quietly because `.current` is gone. Usage after that point isn't counted.
- `sessions.txt` lists the build's own sessions; a build can span several. The SessionEnd hook fires for any session that ends in this folder, so `save-stats.ts` ignores sessions that aren't listed. Runs without the file (older ones) count everything in `logs/`. The agent guard (`.claude/hooks/guard-agents.mjs`) also applies only to listed sessions.
- Per-loop builds go in `runs/<id>/tmp/loop-NN/` (gitignored) so the best loop can be republished.
- The iterate route uses `critique-00.json` and `screenshots/loop-00/` for the starting critique.
- The remake route scores the original in `references/original/`: `full.png`, `tile-NN.png`, `states.json`, `state-<name>.png`, `manifest.json`, `critique.json` and optionally `corrections.md`. Its phase is `critique 00`. Its score is not in `critic_scores`.
- `brief.md` is a record (title, route, credit, goal) for the social repo's scoring session. The Builder and the Critic never get it: the goal is in their prompts, and the title, credit and subject facts are in `data-profile.md`.
- Unrecoverable errors set inbox status `skipped` with the reason in Notes.
- The VizCritique skill lives at `.claude/skills/vizcritique-pro/SKILL.md`; it reads rubric files from `vendor/vizcritique-pro/upstream/`.
- Publishing: the Builder publishes as workbook name `Data App` with `overwrite: true` in the Will project (one app at a time; the harness has no delete tool). Earlier runs' URLs therefore show the latest app; the final `.twbx` and screenshots in each run folder are the record.

## Run tools

Run from the repo root. Unattended, `npx` commands are allowed but `cp -r`, globs and `$VAR` paths are refused.

```
npx tsx tools/run.ts start <run-id> [--test]
npx tsx tools/run.ts phase <START|END> <phase> [NN]
npx tsx tools/run.ts seed <earlier-run-id>
npx tsx tools/run.ts copy-data <earlier-run-id>
npx tsx tools/run.ts save-loop <NN>
npx tsx tools/run.ts finalise <NN>
npx tsx tools/run.ts finish
npx tsx tools/check-run.ts --run <run-id>
```

- `start` makes the run folder, writes `runs/.current` and prints `started_at`. It refuses a run ID that exists, and a Claude Code older than 2.1.242, which has no `subagentPromptCacheTtl`: a subagent that waits 5 minutes there pays for its whole context again. It reads the version from the session's own transcript, because the `claude` on the PATH can be another one; if it can't tell, it starts. `--test` adds the file `test-mode` to the run folder (Publishing, `guard-names.mjs`). The other `run.ts` commands act on the run in `runs/.current`.
- `phase` adds a line with the current time to `phases.log`. `NN` is two digits; `00` is valid. It refuses `perf` and `screenshots`: `perf.ts` and `screenshot.ts` add their own START and END when they finish, failed runs included, with no loop number for `final`. `start` and `phase` add `CLAUDE_CODE_SESSION_ID` to `sessions.txt` if it isn't there yet.
- `seed` copies an earlier run's `style-guide.md`, `app/` and `data/*.tdsx` into this run, and its `app/` and `.twbx` into `tmp/loop-00/` (iterate route). The Data Gate checks against that `.tdsx`.
- `copy-data` replaces this run's `data/` with a copy of an earlier run's, and nothing else from it (`/detective`).
- `seed` and `copy-data` refuse the run in progress: it would be copied onto itself.
- `save-loop` replaces `tmp/loop-NN/app/` with a copy of `app/`, and leaves the `.twbx` there alone. Once the loop has no live test left, it refuses any app but the one the last test looked at (Live tests).
- `finalise` copies the one `.twbx` in `tmp/loop-NN/` to the run folder and replaces `app/` with `tmp/loop-NN/app/`.
- `finish` deletes `runs/.current`.

Each exits 1 with a one-line reason, changing nothing, if its sources are missing.

`check-run.ts` runs after save-stats and before the commit. It prints one line per problem and exits 1, or `run record is complete` and exits 0. It checks that:

- `sessions.txt` lists at least one session, and each has `logs/<id>.jsonl` and is in `stats.json` `sessions`. If one isn't, run `npx tsx tools/stats/save-stats.ts --run <run-id> --transcript <its .jsonl>`;
- `run.json` has every field below, `models` included. A published run may have null only in `skip_reason` and `harness_version.tag`; a skipped or blocked run needs `skip_reason`, and may have null in the fields about publishing;
- for a published run, `published_at` is the `at` of the last line of `publishes.jsonl` for `best_loop`;
- for a published or blocked run, every phase in `phases.log` has a START and an END at least 5 s apart (`perf` and `screenshots` may be shorter), and every `critique-NN.json` has a `critique NN` phase;
- for a published run, `handover.md`, `handover-check.md`, the `.twbx` and `app/` exist, and `screenshots/final/manifest.json` covers `full` and every entry of `interactions.json`, all taken after every loop's screenshots, so copies are caught;
- for a published run, the final `full` image states no number that is missing from `facts.json` and `data-profile.md` (facts.json). A blocked run needs only `handover.md`;
- `detective` in `run.json` is `used`, `off` or `failed`, and if it is `used`, `story/06_story_brief.md` exists.

Failed interaction checks in the final manifest are printed as a `note:` and don't fail it.

## Inbox

- File: `inbox/index.md`. Markdown table; columns in this order:
  `ID | Week | Type | Source | Brief | Topic check | Status | Run ID | Published URL | Posted | Notes`
- Statuses: `queued` → `building` → `published` → `posted` → `reviewed`, or `skipped` (reason in Notes), or `blocked` (built, but no loop passed the Gates, so nothing was published; what still fails in Notes). This supersedes PRD §6.1's `retro-due`/`done`.
- Topic check: `ok` or `flagged: <reason> — suggested angle: <angle or "none">; suggested replacement: <x>`. Written only by the topic-check workflow, which tracks what it wrote in `inbox/.topic-check-state.json` (workflow-only; never edit it). Any hand edit to a Topic check cell is reset and rescanned. The coordinator builds only rows whose cell is exactly `ok`. Edits to Type, Source, Brief or Notes trigger a rescan; Status edits don't.
- Source is a Tableau Public URL (`remake`), a URL and a data file (`style-transfer`) or a data file (`fresh`). `tools/inbox-add.ts` decides which from what it is given, and refuses the rest with what to do instead. A data file is a CSV or TSV (`.csv`, `.tsv`, `.txt`), and must pass `python3 tools/clean_csv.py <file> --check` before its row is added. `--source "<web address or credit line>"` is kept in Notes as `source: ...`.
- Data files stay on the computer they were added on: git ignores `inbox/data/`, because the repo is public. So a row with a data file can only be built there, and the topic-check workflow leaves it as it is when it can't see the file.
- The build picks the **first** row with `Status = queued` and `Topic check = ok`.
- The harness writes Status, Run ID and Published URL. The social repo's workflow (via Will) sets `posted`.

## Environment (cloud environment secrets / variables)

Locally, `tools/with-env.mjs` reads these from a gitignored `.env` (short names `SERVER`, `SITE_NAME`, `PAT_NAME`, `PAT_VALUE`, `CONNECTED_APP_*` also work) and overrides the machine's own `TABLEAU_*` values. The `tableau` MCP and `tools/screenshot.ts` both use it, and so does `.claude/hooks/load-env.sh`, which gives Bash commands the `TABLEAU_*` names. If one of the first four values below is missing from `.env`, none of it is used.

| Name | Use |
|---|---|
| `TABLEAU_SERVER` | Tableau Cloud pod URL for tilpulsebeta, e.g. `https://<pod>.online.tableau.com` |
| `TABLEAU_SITE` | `tilpulsebeta` |
| `TABLEAU_PAT_NAME` / `TABLEAU_PAT_VALUE` | PAT (secret; never written to disk or logs) |
| `TABLEAU_CONNECTED_APP_CLIENT_ID` / `_SECRET_ID` / `_SECRET_VALUE` | Connected app (direct trust) for screenshots; the value is a secret, same rules as the PAT |
| `SOCIAL_REPO` | `owner/name` of the social repo, cloned read-only into `.social/` (gitignored) |
| `ANTHROPIC_API_KEY` | GitHub Actions only (topic check) |

## run.json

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

`week` is the row's Week, or `test` for a test run, which the weekly refresh then leaves out.

`model` is the configured alias. `models` is what each role really ran on: `tools/stats/save-stats.ts` adds it from the transcripts, here and in `stats.json`. Compare runs on `models`.

`stop_reason`: `passed` means the published loop scored `pass_threshold` or more with no ethics cap, and every interaction check passed; `max_loops` means the loops ran out first. Speed doesn't count: `loop-log.md` and `handover.md` report it. Runs before v1.1.0 needed the speed targets too.

`detective` is `used`, `off` (switched off in `harness/config.yaml`, or an iterate run) or `failed` (the coordinator fell back to its own checked findings). Runs before v1.1.0 don't have it.

`status` is `published`, `skipped` or `blocked`. `blocked` (with the same `stop_reason`) means no loop passed the Gates: the live app is untouched, `published_url`, `published_at` and `best_loop` are null, and `skip_reason` says what still failed.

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

The `check-critique.mjs` hook checks the file each time the Critic saves it, and hands it any errors. It checks the format, that `notes` has a `Headline check:` with `true` or `false`, and every domain that scores 1 or more below the latest earlier `critique-NN.json`. Such a domain needs a `regressions` entry whose `description` names it, or `No regression: <domain>: <why>` in `notes`. Top-level `score` (0–100), `band` and `ethics_cap_applied` (bool) must be present; the coordinator decides on those three. `score`/`band` must equal upstream's `overall_score`/`tier` (six upstream tiers). Upstream's own `ethics_cap_applied` object is renamed `ethics_cap` (`{triggered, cap_ceiling, raw_overall_score}`). `vizcritique_version` is required (PRD §9).

- Fix IDs: unfinished fixes keep their ID across loops; new fixes continue the numbering. `fixes` is `[]` when nothing is worth changing. `location` is relative to the run folder (`app/...`). `area` is one of the 7 rubric domains or "Ethics and Privacy". `fixes` may be `[]` when no app code is available (social repo scoring session).
- Failure: with no usable screenshot the critic writes no file and ends with `NO_CRITIQUE: <reason>`; the coordinator runs `vendor/vizcritique-pro/scripts/validate-critique.mjs` on the file and sends format errors back to the same critic once. A missing file, or one that still fails, is a failed loop.
- Schema: `vendor/vizcritique-pro/schema/critique.schema.json`.

## stats.json (written by the SessionEnd hook)

```json
{
  "run_id": "...",
  "model": "sonnet",
  "model_ids": ["claude-sonnet-5-5"],
  "models": {"coordinator": ["claude-sonnet-5-5"]},
  "estimate_note": "API-equivalent cost at list Sonnet prices; an estimate, not a bill",
  "totals": {"input_tokens": 0, "output_tokens": 0, "cache_read_tokens": 0, "cache_write_tokens": 0,
             "cache_write_5m_tokens": 0, "cache_write_1h_tokens": 0, "cache_hit_rate": 0.0, "est_cost_usd": 0.0, "elapsed_s": 0},
  "by_agent": [{"agent": "coordinator|researcher|detective|builder|critic", "loop": null, "input_tokens": 0, "output_tokens": 0,
                "cache_read_tokens": 0, "cache_write_tokens": 0, "cache_write_5m_tokens": 0, "cache_write_1h_tokens": 0,
                "est_cost_usd": 0.0, "elapsed_s": 0, "restarts": 0, "most_turns": 0, "max_turns": 150}],
  "by_phase": [{"phase": "brief|data|story|design|build|perf|screenshots|critique|publish|handover", "loop": null, "elapsed_s": 0}],
  "vds_queries": {"total": 0, "by_tool": [{"tool": "screenshot|perf|local-app|data-gate", "loop": "01", "queries": 0}]},
  "sessions": ["<session id>"]
}
```

Cache hit rate = cache_read / (input + cache_read + cache_write). `cache_write_tokens` is its 5-minute and 1-hour writes added up: a subagent with 5-minute writes isn't getting the cache `.claude/settings.json` asks for. Subagents also have `restarts`, the times one was continued with SendMessage inside that loop (the message that starts its work in a loop doesn't count, nor does a new agent); `most_turns`, its longest job in API responses; and `max_turns`, the limit on that now (null if its file sets none). Runs before the Scout was merged into the Builder also have a `scout` agent and phase. `sessions` are the sessions counted. Phases are found from `runs/<id>/phases.log` (`<ISO time> START|END <phase> [loop]`). `perf` and `screenshots` can fall inside a `build`, so the phases can add up to more than the run.

`vds_queries` totals `vds-queries.jsonl`. `screenshot.ts`, `perf.ts`, `local-app.ts` and `data-gate.ts` each add one line per run that queried Tableau: `{"at": "<ISO time>", "tool", "loop": "<NN>" | "final" | null, "queries"}`. A query is one `POST .../vizql-data-service/query-datasource`, which is what each `queryAsync` sends (`screenshot.ts` lines also have `finished` and `app_hash`: Live tests); refused ones count, and so do runs that fail part-way. `null` means nothing was recorded, not 0. Queries made through the Tableau MCP (coordinator, Builder, Critic) are not in it.

## harness-map.json

As PRD §11, filled from agent frontmatter and `stats.json`.

## Screenshots

`tools/screenshot.ts` CLI:

```
npx tsx tools/screenshot.ts --run <run-id> --loop <NN|final> --view-url <url> [--filters filters.json]
```

`--filters` file: a list of entries, one image each. Every entry starts from a fresh load, except that entries with no steps (and no `device` or `in_view`) share the load of `full`, because they change nothing. Each needs a `name` and at least one of `steps`, `device` and `expect`. An entry with `steps` must also have a check, in its own `expect` or an `expect` step, or the file is refused (`local-app.ts` too):

```json
[{"name": "men", "steps": [{"select": "Gender", "value": "Male"}], "expect": [{"number": 111, "unit": "runners"}]},
 {"name": "tooltip", "steps": [{"hover": "Heatmap of every", "at": [0.5, 0.06]}], "expect": [{"text": "Ricky Flynn"}]},
 {"name": "phone", "device": "phone"},
 {"name": "phone row", "device": "phone", "steps": [{"tap": "Heatmap of every", "at": [0.5, 0.5]}], "expect": [{"text": "Meb Keflezighi"}]},
 {"name": "pin", "steps": [{"click": "Heatmap of every", "at": [0.5, 0.9]}, {"expect": [{"text": "Pinned:"}]}, {"key": "Escape"}],
  "expect": [{"no_text": "Pinned:"}]}]
```

**Steps** work the app's own controls by accessible name:

- `{"select": <label>, "value": <option>}`, `{"fill": <label>, "value": <text>}`.
- `{"click"|"tap"|"hover": <control>, "at": [x, y]}`. `at` is optional: fractions 0 to 1 of the element's width and height, such as a row of a canvas chart. The element's headers count, and a sticky bar can cover it. `tap` sends real touch and needs `"device": "phone"`; use it instead of `click` there.
- `{"key": "Enter"}`: a Playwright key name, sent to whatever has focus. On a fresh load, `Tab` goes to the app's first control.
- `{"expect": [<check>, ...]}`: checks at that point. The entry's own `expect` runs after the last step.

`<control>` is a button, tab or label (including the `aria-label` of a canvas) that contains the name, ignoring case, or an element with exactly that text. The first visible match in the page wins (hidden ones, such as the options of an unopened list, are passed over; below the fold still counts as visible), so "Men" also matches "Women": give enough of the name.

**Checks** are retried for 5 seconds:

- `{"text": "..."}` / `{"no_text": "..."}`: text a sighted user can see, tooltips and SVG included, below the fold too, but not text scrolled out of sight inside a scrolling box. Part of the text is enough; case is ignored and whitespace is collapsed. Visually hidden (sr-only) text and values typed into fields don't count. Check for text that appears nowhere else, such as in a hint. The accessible name of something on show counts too, such as an icon button's ("Close runner detail"): `found` says when that is what matched.
- `{"announced": "..."}`: text now in an `aria-live` region (or `status`, `alert`, `log`, `output`).
- `{"pressed": <control>}` / `{"not_pressed": <control>}`: `aria-pressed`, `aria-selected`, `aria-checked` or checked. A control with no such state fails both.
- `{"focused": <control>}`: keyboard focus is on it.
- `{"value": <dropdown>, "is": <option>}`: the `<select>` with that label has exactly this option selected, ignoring case. `text` can't see it.
- `{"number": 7748, "unit": "seconds"}`: the screen shows this value in any usual form. The rules are in "facts.json".
- `{"in_view": <control, heading or exact text>}`: it is on the screen without scrolling: at least half of it (or half a screen of something big) is inside the app frame's own viewport, its middle is not covered (by a sticky header, say), and it has stopped moving. Use it for jump links and anything that should scroll. A heading with that name is judged before other matches, and a link within the page only if nothing else matches, so name the section's visible heading. Without a heading, the same text elsewhere on the screen can pass: read `found`, which says what was judged. An entry with `in_view` runs and is shot at most 1000 high, because in a capture that fits the whole app everything is in view.

Text drawn on a canvas can't be read. Check those interactions through the tooltip, the DOM or the image.

An uncaught error, unhandled rejection or console error in the app's own frame, or a file of the app's that doesn't load, is a failed check on any image, `full` included (`{"no_errors": true}`); Tableau's frames are ignored. A step that can't be done is a failed check and the later ones are marked not run.

Each load waits for the app's `<html data-app-state="ready">` (or, if the app doesn't set it, until the word "Loading" is gone); an app that stays loading or reports `error` is an error. Data Apps only load with an embed token, which the tool signs itself from the connected app settings. The capture is made as tall as the app (at most 12,000 px); `--height` fixes it instead. An app that grows with the screen can't be fitted, and stderr says how much is missing. If the computer sleeps during a run, stderr says for about how long: timeouts and failures around then are not Tableau's fault, so rerun.

**Phone** (`"device": "phone"`) is 390 x 844, 2x, touch. The image is the whole app if a taller screen moves nothing. Otherwise it is the screen as the steps left it, and `screens` lists images of the app from the top, one per screen. It also warns about horizontal overflow, content that can't be scrolled to, and controls under 24 x 24 CSS px (WCAG 2.2, 2.5.8; links inside a sentence are exempt, the spacing exception isn't applied). These are warnings, not failures. `full` and phone images also go through the Accessibility Gate's checks, on the published app: the results are in `accessibility`, and stderr warns of those that would block.

Writes to `runs/<id>/screenshots/<loop-NN|final>/`, which it empties just before its first image, so a run that can't sign in or load the app leaves the last one's evidence: `full.png`, `filter-<name>.png`, `filter-<name>-screen-2.png` and on, `<image>.aria.yml` for `full` and each phone image (the accessibility tree, then descriptions and canvases without a role, which the tree leaves out; long lists are cut to their first items, so that the file can be read in one go), and `manifest.json`:

```
[{file, taken_at: "<ISO time>", method: "playwright", filters: <steps or null>, blank_check: {...},
  checks: [{check: <the check or step>, ok, found}],
  aria: "full.aria.yml",                                      full and phone
  accessibility: [{blocks: true, issue: "..."}],              full and phone
  device: "phone", layout_warnings: ["..."], screens: ["..."]}]   phone; screens only if there is more than one image
```

Exit codes: 0 ok; 1 error, reason on stderr; 2 images written but `full.png` still looks blank; 3 images written but a check failed (each one is on stderr). Never use `get-view-image` for a Data App: Tableau can return its sign-in page as a valid-looking image.

## Local app

```
npx tsx tools/local-app.ts --run <run-id> [--filters <file>] [--datasource <LUID>] [--engine hyper|vds] [--width 1600] [--height 1000]
```

For the Builder, before it publishes. Runs the code in `app/` in a headless browser with a stand-in for the Extensions API (`initializeAsync`, `workbook.getAllDataSourcesAsync`, `worksheetContent.worksheet.getDataSourcesAsync`, `queryAsync`, `readMetadataAsync`) and answers each query, with its options, from the published extract: the one `.tdsx` in the run's `data/`, opened in a local Hyper. That costs no VDS quota and takes milliseconds. A refused query is a failed check. The data source has the name in `queries.json` (`datasource.name`), or "local" without one, and an `id` that is not the LUID, as in Tableau. Field roles come from the extract's columns (a number is a MEASURE, anything else a DIMENSION), or with `--engine vds` from Tableau.

Hyper answers plain queries on a single table: SUM, AVG, MEDIAN, COUNT, COUNTD, MIN, MAX, STDEV and VAR, `disaggregate`, `rowLimit`, sorting, and SET, QUANTITATIVE_NUMERICAL, QUANTITATIVE_DATE and TOP filters, context filters included. Anything else (a calculation, a date function such as YEAR, a MATCH or relative DATE filter, two TOP filters, a date-and-time column) is "can't check locally". That query goes to Tableau, once however often it is asked, using `--datasource` or else `datasource.luid` in `queries.json`; with neither, it is a failed check. `--engine vds` sends every query to Tableau: use it for a run with no `.tdsx`, such as `iterate`. Either way the last line says how many queries Tableau got, and `vds-queries.jsonl` records them. It always runs the run's `interactions.json`, if there is one yet; `--filters` adds the Builder's own file, in the same format (a repeated name gets `-2`). Every state also goes through the Accessibility Gate's checks ("Accessibility Gate"). Replaces `runs/<id>/tmp/local/` with `full.png` and one image per entry. Last, it lists words in the app that read as AI's, to rewrite, and sentences that say something about everybody else ("the only", "almost anyone"), to count (`tools/lib/ai-tells.ts`); neither changes the exit code. It says nothing about speed or about problems that only happen inside Tableau, so it doesn't replace the screenshot run. Exit 0 ok; 1 error; 3 a check failed, accessibility included.

If the app has a `content/queries.json`, `src/queries.js` is first brought up to date with it, then every query in it is dry-run (Data Gate tier 3): its own `options`, then the rows against its `expect`. If one is wrong, the command prints one line per issue and exits 3 without loading the app.

**Untested controls.** If the run has an `interactions.json`, `local-app.ts` also exits 3 when the app has a dropdown (`<select>`) or chart tooltips that it doesn't test, under `interactions.json doesn't test`. A dropdown is tested by a `select` step with a check before the next control is worked, or by a `value` check that names it. Tooltips are tested by one `hover` step with a check after it. The tool finds them by moving the mouse over the charts of the default load until text appears. It can't see other kinds of dropdown, or tooltips that appear only in another state. The Builder's `--filters` file doesn't count, and the Accessibility Gate leaves this out, so it never costs a try.

## Data card

`data/card.json` says what a data file holds and which of its numbers may be added up. `fresh` and `style-transfer` runs have one; other runs don't, and every tool then works as it did without cards. Types: `tools/lib/card.ts`.

```
python3 tools/clean_csv.py <file> --check
python3 tools/clean_csv.py <file> --out runs/<run-id>/data --name <slug> [--source "<web address or credit line>"]
```

`clean_csv.py` finds the encoding, the delimiter and the header row, names blank and repeated columns, turns a column per year into rows, reads thousands separators, `%`, one currency sign and signs for "missing" in columns of numbers, blanks those signs in columns of dates or of nothing else, and lists each change. What is ambiguous (`03/04/2026`, a column that mixes `$` and `£`) is left as text and reported, and so is any other column that is mostly numbers, or has whole numbers over 64 bits (long IDs). It also reports blanks in the time column. It refuses a file with no rows, no header or one column, or with more than 5% of its rows a different width (exit 1, with the reason). With `--out` it writes `source/<file>` (the original), `<slug>.csv` and the draft card.

```json
{"source": {"status": "supplied", "url": "https://datahub.io/core/working-age-population", "publisher": "UN DESA Population Division",
            "licence": "CC BY 3.0 IGO", "credit": "UN Population Division, World Population Prospects 2024"},
 "changes": [], "notes": [],
 "grain": ["location", "location_type", "year"],
 "time": {"field": "year", "forecast_from": 2024, "flag": {"field": "period", "value": "projection"}},
 "levels": {"field": "location_type", "total": "world", "adds_up": ["country"]},
 "measures": {"working_age": {"kind": "stock", "unit": "people aged 15 to 64"}, "dependency_ratio": {"kind": "rate", "unit": "per 100 aged 15 to 64"}},
 "avoid": {"workers": "working-age people"}}
```

- `source.status`: `supplied` (came with the file), `identified` (the Researcher recognised it, and nobody has confirmed it) or `unknown`. The first two need a `credit`.
- `changes`: what cleaning did. `notes`: the titles and notes found above and below the table.
- `grain`: the fields that name one row. `time.forecast_from`: the first value that is a forecast.
- `levels`: only if some rows are totals of others. `adds_up` lists the values of `field` that add up to `total` by themselves; groupings that overlap don't. `"rest"`: everything but `total`, for a "Total" row among the rows it totals.
- `measures.<field>.kind`: `stock` (a count at one moment: add across places, never across time), `flow` (a count over a period: add across both) or `rate` (a share, ratio or average: never add up or average).
- `avoid`: words the app must not use, and what to say instead.

Code drafts `source`, `grain`, `time`, `levels` and any `kind` it can tell from a name; the rest is `null`. The Story Detective checks and completes it (the coordinator, if the Detective is off or failed), and `check-facts.ts --story` fails until it is complete. The Data Gate uses it ("Data Gate", tier 2), `quality-facts.ts` leaves out totals that mean nothing, and `local-app.ts` lists words in `avoid` and a forecast with no label.

## queries.json

`content/queries.json` holds every query the app runs. The Builder writes it, before any chart code. Types: `tools/lib/queries.ts`.

```json
{"datasource": {"luid": "f0010f3b-...", "name": "marathon-mile-splits data", "dimensions": ["mile_number"]},
 "queries": [
   {"name": "splits",
    "fields": [{"fieldCaption": "name"}, {"fieldCaption": "mile_number"}, {"fieldCaption": "split_time_seconds", "function": "SUM"}],
    "filters": [], "options": {},
    "expect": {"uniqueKey": ["name", "mile_number"], "controlTotals": ["split_time_seconds"]}}]}
```

- `fields` and `filters` are in VDS query shape, the same as `query-datasource`. `options` takes only `disaggregate` and `rowLimit`.
- `datasource.name` is the published name: the app finds its data source by it, because the `id` Tableau gives an app is not the LUID.
- `datasource.dimensions` lists the number fields that are categories (a mile marker, a year, a rating), not amounts. Tableau gives every number the role MEASURE, so the app has to say. A number not listed needs a `function` in every query's `fields`, unless the query has `allowDisaggregate`. A listed one may be grouped by, counted, or given MIN or MAX, but not summed or averaged.
- `expect`: `uniqueKey`, `minRows`, `maxRows`, `rowsEqualDistinct` (one column), `maxNullRate` (0 to 1, every column), `controlTotals` (field captions) and `allowDisaggregate` (the reason, as text: needed for `"disaggregate": true`) and `allowMixed` (the reason, as text: lets a query add up what the Data card says doesn't add up). `uniqueKey` and `rowsEqualDistinct` use the result's column names. An unknown key fails tier 1, because a misspelled one would turn a check off without a word.
- **Top N.** Tableau applies context filters, then picks the top N, then applies the other filters. So in a query with a TOP filter, every other filter must say `"context": true` (filter first, then find the top N) or `"context": false` (find the top N, then filter: fewer may be left). A TOP filter doesn't sort: add `sortPriority`. Or sort, and set `rowLimit` and `expect.maxRows` to N: every filter then comes first.

Three files in `content/src/` belong to the harness; the Builder never edits them:

| File | What it is |
|---|---|
| `dataLayer.js` | Copy of `tools/app/dataLayer.js`. The only file that may call `queryAsync` or `readMetadataAsync`. Gives the app `getData("<name>")`, a promise of the rows |
| `queries.js` | `queries.json` as a script, because a packaged app can't fetch its own files |
| `tableau.extensions.*.js` | Tableau's library, from the scaffold |

`npx tsx tools/data-layer.ts install --run <run-id>` writes the first two, and the Data Gate rewrites `queries.js` whenever `queries.json` changes. `index.html` loads the library, `queries.js`, `dataLayer.js`, then the app's own scripts.

On every load `dataLayer.js` refuses a query that breaks `expect` (`uniqueKey`, `minRows`, `maxRows`), returns no rows (unless `minRows` is 0), fills its own `rowLimit` without being a sorted top N, sets `disaggregate` without `allowDisaggregate`, or uses an amount with no `function`. It then sets `data-app-state="error"` and shows the message. With `maxRows` set it asks for one row more, so a result that was cut short fails instead of looking complete.

## facts.json

```json
{"facts": [
  {"id": "Q1", "kind": "quality", "claim": "The data has 7,315 rows", "value": 7315, "unit": "rows",
   "check": {"fields": [{"fieldCaption": "name", "function": "COUNT"}]}, "caveat": null},
  {"id": "F3", "kind": "insight", "claim": "Meb Keflezighi won the men's race in 2:09:08", "value": 7748, "unit": "seconds",
   "check": {"fields": [{"fieldCaption": "elapsed_time_seconds", "function": "MIN"}], "filters": []}, "caveat": null}]}
```

`check` is a query in VDS shape (`fields`, `filters`, `options`) that returns one cell, the value. With `"count": "rows"` the value is the number of rows it returns. It is `null` only if one query cell can't express it. `script` then names what works it out: a Python script in the run folder, such as `story/analysis/halves.py`, whose **last printed line** is a JSON object of Fact IDs and values (`{"F7": 10, "F8": 4.2}`), run with the run folder as the current folder; or, for a quality Fact, `tools/quality-facts.ts`. The `claim` states the value. `unit` decides which forms of the number match: use `seconds`, `minutes`, `%`, `USD` and so on, or a plain word such as `runners`. Types: `tools/lib/facts.ts`.

`npx tsx tools/quality-facts.ts --run <run-id> --grain <field,field>` writes the quality Facts from the extract: row count, distinct values of each grain field, repeated rows on the grain, filled values per column, and SUM, MIN and MAX of each number (with a Data card, SUM only where it means something). It replaces the quality Facts already there and leaves the insight Facts alone.

`npx tsx tools/check-facts.ts --run <run-id> [--story]` works every Fact out again on the extract, in Hyper or by its script, and compares at the places the Fact gives. It also wants each claim to state its value. It makes no Tableau query, so a `check` that Hyper can't translate has to be a script. One line per issue; exit 0 all right, 1 error, 3 something is wrong. `--story` also checks the documents (next section).

**Numbers on the first screen.** If the run has a `facts.json`, every number the app states in words on its first screen must be in a Fact (its value, claim or caveat) or in `data-profile.md`. The first screen is the top 1000 px at most, however tall the capture. Numbers inside charts, tables, grids, axes, legends, form controls and SVG don't count: they are data, not statements. Buttons and labels do count. The check compares values, not what they count: "7,315 runners" passes if 7,315 is the row count, so a Critic still has to read the words. `local-app.ts` fails on one that isn't, `screenshot.ts` records it in the manifest as `{"numbers_are_facts": true}`, and `check-run.ts` reports it.

`npx tsx tools/truth-checks.ts --run <run-id> --facts F1,F3` adds an entry named `facts` to `interactions.json`, with a `{"number": 7748, "unit": "seconds"}` check for each Fact the app shows. It replaces an earlier `facts` entry. A `number` check passes if the screen shows that value in any usual form: `7748`, `7,748`, `2:09:08`, `129 min`, `12%` for 0.12 or 12, or rounded to the places shown. Whole numbers under 100 must be exact, or "10" would stand for any average near 10. Units must agree: a bare `12` isn't 12%, and `2:09:08` needs a unit of time. Quality Facts for SUM, MIN and MAX have no unit, so a time shown as `2:09:08` needs an insight Fact in seconds.

`npx tsx tools/compare-facts.ts <run-a> <run-b>` compares the Facts of two runs on the same dataset. It is for Will only: no agent in a build reads another run. It says first if the data differs, going by the quality Facts. Two Facts are the same claim if their `check` asks the same query, whatever the order, aliases or IDs. Insight Facts and scripted ones with no query in common are paired by value and wording, and listed as possible matches to check by eye. It shows the pairs whose values differ, the claims only one run made, and how many agree. Values are compared by the rules for `number` checks above. It reads only the two `facts.json` files and writes nothing; exit 0 whatever the differences, 1 bad input.

## story/

Written by the `researcher` agent (`00_research.md`) and then the `detective` agent (the rest), once per run, after the data is published and before the design. `detective: off` in `harness/config.yaml` skips it. `/detective <run-id>` runs it alone, on an earlier run's data in a new folder (`<run-id>-story`).

| File | What it holds | Who reads it |
|---|---|---|
| `00_research.md` | What the web says about the subject: the data's origin, layout, benchmarks, events, people and beliefs, each claim tagged with its page. The researcher is the only agent with web access | Detective |
| `01_domain_brief.md` | The data and its subject, every claim tagged `[data]`, `[web: <URL>, <date>]` (a page it opened), `[web search: <URL>, <date>]` (search results only), `[web+data]` or `[inferred]` | |
| `02_audience_profile.md` | First line `**Audience summary:** <one line>`, then the profile and 8-12 public questions | Builder; the Critic gets the first line only |
| `03_question_map.md` | Each question's columns, analysis, feasibility and priority | |
| `04_sceptic_report.md` | Checks rated OK, Caveat or Blocks the claim | |
| `analysis/*.py`, `charts/*.svg` and `.png` | The scripts behind the Facts, and draft charts (`npx tsx tools/svg-png.ts <folder>` makes the PNGs) | Builder (charts) |
| `06_story_brief.md` | 3-5 ranked stories with Fact IDs, questions the data can't answer, data health, open questions for Will | Builder; the coordinator, for the handover |

There is no `05`: stage 5's output is `analysis/`, `charts/` and the insight Facts. It also adds "The subject", "Caveats" and "Findings" to `data-profile.md`.

`check-facts.ts --story` fails if a document is missing, the Audience summary isn't the first line, the audience profile cites a Fact, a document cites a page that isn't in `00_research.md` with the same tag, the story brief lacks a heading (Summary, Assumptions, Candidate stories, Questions the data can't answer, Data health, Open questions for Will, and What the original answers if `data/source/unpacked/` exists), the brief cites an insight Fact without its value on the same line at least once, the Data card is incomplete, or the story brief states a number that is in no Fact and not in `data-profile.md`. Lines with a `[web` tag are left out: a reader has to check those. It can't tell whether the words around a number are true.

## Data Gate

```
npx tsx tools/data-gate.ts --run <run-id> [--loop NN] [--tier 1|2|3|4] [--trigger save]
```

Checks the app's queries on this computer, cheapest tier first, and stops at the first tier that fails. `--tier` is the last tier to run (default 4). `--loop` defaults to the loop of the last `START build NN` in `phases.log`, or `00`.

| Tier | Checks |
|---|---|
| 1. Static | `queries.json` is valid, has no unknown keys and names this run's data source; `disaggregate` has its reason; only `dataLayer.js` queries Tableau, and it is unchanged; no literal array of more than 20 rows in the app's code; no secrets; `index.html` loads the scripts in order |
| 2. Schema | fields exist (the closest name is suggested); functions suit the type; amounts in `fields`, or ranked by a TOP filter, have a function; query names are unique; no field twice in a query; filters beside a TOP filter say `context`. With a Data card, for SUM and AVG, unless the query returns single rows of the file or has `allowMixed`: no `rate`; no totals beside their parts; no `stock` added up over time |
| 3. Dry run | each query runs with its own options, and its rows meet `expect` |
| 4. Reconcile | for each query that names them, `controlTotals` against a grand total with the same filters, and against the quality Facts; `rowsEqualDistinct` against the source's own distinct count |

Tiers 3 and 4 run on Hyper ("Local app"). A query Hyper can't translate is asked of Tableau once, using `datasource.luid`, and counted. Answers are kept in `gates/cache.json` by query and options, so an unchanged query isn't run again, and changing only `expect` costs nothing. `gates/metadata.json` keeps the field names and types. Both start again if the extract changes. A run with no `.tdsx` in `data/` can't be checked (exit 1).

Failures print one line per issue, `- <query>: <problem>. <fix>.`, at most 10. Exit 0 passed; 1 error, such as no answer from Tableau, which is not an attempt and leaves no report; 3 failed.

`--trigger save` is for the save hook: it stops at tier 2 and leaves out what can't be true yet in a half-written app (the script tags).

Every attempt writes `gates/data-<NN>-<n>.json` and a line in `gates/log.md`; nothing is overwritten, and a report appears only once it is whole. One that can't be read is skipped with a note on stderr, and is never a pass:

```json
{"gate": "data", "loop": "02", "attempt": 1, "trigger": "run|check|save", "at": "<ISO time>", "app_hash": "<sha256 of content/>",
 "passed": false, "tier": 3, "issues": [{"query": "runners", "problem": "...", "fix": "..."}],
 "query_hashes": {"runners": "..."}, "engine": "hyper", "vds_queries": 0}
```

`tier` is the last tier reached. A pass at tier 4 for the current `app_hash` is what a publish needs. `<n>` counts every report in the loop, `attempt` only full runs (`"trigger": "run"`): a run with a lower `--tier` is a `check`, which the Builder may do as often as it likes. `gate_attempts` in `harness/config.yaml` is how many a loop gets: after that many failures the command says to stop, and the loop ends with no publish.

## Accessibility Gate

```
npx tsx tools/a11y-gate.ts --run <run-id> [--loop NN]
```

Checks the app against WCAG 2.2 AA, as far as a machine can tell. It runs the app as `local-app.ts` does, in the default load and every state in `interactions.json`, each at its own size (1600 x 1000, or the phone for a phone entry) and again at 390 px wide. The default load is also checked at 320 px. `local-app.ts` makes the same checks and writes a report too, as a `check`, which uses up no tries. If any pass in `gates/` is for the same app and the same `interactions.json`, the Gate accepts it and runs nothing.

| Check | WCAG | Blocks? |
|---|---|---|
| axe-core's WCAG 2.0 to 2.2 A and AA rules | several | `critical` and `serious` |
| Marks (SVG shapes, coloured cells, HTML bars) have 3:1 contrast with the background, by fill or outline | 1.4.11 | yes, except a graded colour scale and marks with `data-a11y-context` |
| Text in charts and their cells has 4.5:1, or 3:1 if large, against what is behind it | 1.4.3 | yes |
| Every chart, canvas included, has a name and a text alternative | 1.1.1 | yes |
| Series are told apart by more than colour; no two look alike to someone with deuteranopia or protanopia | 1.4.1 | no |
| At 320 px the page doesn't scroll sideways, and boxes that do have a name | 1.4.10 | yes |
| Bars start at zero: their lengths are in proportion to their `data-bar-value` | none | yes; bars without the attribute are only reported |
| Controls are at least 24 x 24 CSS px (a label counts; links in a sentence are exempt; the spacing exception isn't applied) | 2.5.8 | yes, except marks in a chart |

- **A chart** is an `svg` or `canvas` of at least 80 x 40 px, a table whose cells are coloured by value, or five or more empty coloured HTML boxes together. Smaller ones count as icons.
- **Name:** `aria-label`, `aria-labelledby`, `<title>`, `figcaption` or `caption`, on the chart or the `figure`, `role="img"` or `role="group"` around it. For HTML bars, a heading will do.
- **Text alternative:** at least 40 characters from `aria-describedby`, `aria-details`, `aria-description`, `<desc>` or a `figcaption`, other than the name; or a table in the same `figure`, `section`, `article` or group; or cells or bars whose values are there as text.
- **`data-a11y-context="<reason>"`**, on a mark or a group around it, says the marks are only background. With a reason they are reported but don't block; with none they do.
- **`data-bar-value="<number>"`**, on a bar, is the number its length shows; for a bar drawn from an average, the gap from it. Bars are alike shapes in one chart that share a starting line, within 3 px or 4% of the longest. Stacked bars and bars with no common line aren't judged. SVG `rect`s without the attribute are reported; HTML bars without it aren't noticed.
- **A graded colour scale** is more than 8 colours, or 4 or more running from light to dark within one hue, or 5 or more within two. WCAG exempts heat maps.
- Left out: gridlines, ticks, and shapes whose class or ID names an axis, grid, band, background or the like.
- Long runs of alike siblings (30 or more table rows) are sampled for axe. The contrast of chart cells is measured on all of them.

Failures print one line per issue, `- <element>: <rule>: <measured>. <fix>. [<states>]`, at most 10, then what is worth fixing but doesn't block. Exit 0 passed; 1 error, such as a wrong query, which is not an attempt; 3 failed. An app that doesn't load fails. A state whose steps fail is listed as not reached, and doesn't block.

Every run writes `gates/a11y-<NN>-<n>.json` and a line in `gates/log.md`, in the same way as the Data Gate:

```json
{"gate": "a11y", "loop": "02", "attempt": 1, "trigger": "run|check", "at": "<ISO time>", "app_hash": "<sha256 of content/>",
 "interactions_hash": "<or null>", "passed": false,
 "issues": [{"element": "rect.bar in svg", "rule": "1.4.11 contrast of marks", "measured": "...", "fix": "...", "blocks": true, "states": ["full"]}],
 "feedback": [], "states": ["full", "filter-men"], "not_reached": [], "not_checked": ["canvas: contrast and colours inside a canvas"],
 "reused": null}
```

`feedback` has the issues that don't block, and `not_checked` what no check could measure. The report is for the Builder, who works through it before publishing; the Critic never gets it. `reused` names the report a pass rests on. `gate_attempts` applies to each Gate separately.

## Publishing

### Publish check

```
npx tsx tools/publish-check.ts --run <run-id> --twbx <file>
```

Run it on the `.twbx` before every `publish-workbook`. Exit 0 if `gates/` has a tier 4 pass of the Data Gate and a pass of the Accessibility Gate with the `app_hash` of the app inside the file, 1 with the reason if not. Any loop's pass counts, so an earlier loop can be published again. A change after the pass, however small, needs a new pass and a new package. For a `.twbx` in `tmp/loop-NN/`, it also refuses an app that loop can no longer test (Live tests). `--hash --twbx <file>` only prints the app's hash.

### Live tests

The Builder times and tests its own published app, in the same job as the fixes. The coordinator writes `interactions.json`, and runs the live tools only for loop `00`, `--loop final` and a test it has corrected. The Builder ends a loop's job with one of:

| Reply | Means |
|---|---|
| `TESTS NEEDED` | `interactions.json` is missing or no longer fits the app. Nothing is published yet. The coordinator updates it and continues the Builder. Always in loop 01, at most once a loop |
| `READY FOR CRITIC` | The last publish is tested and is the loop's work |
| `NOT PUBLISHED` | A Gate said `STOP`. An earlier publish of the loop, if it was tested, is the loop's work |

A live test is one `screenshot.ts` run that finished: exit 0 or 3, the app not blank, and the computer awake throughout. A loop gets `test_attempts` of them; `screenshot.ts` then refuses to start, except for `--loop final`. Each `screenshot` line in `vds-queries.jsonl` has `finished`, and `app_hash`, the app that was live when the run began (from the last line of `publishes.jsonl`; null if that has none).

Once a loop has used its tests, `save-loop` and the publish check refuse any app but the one the last test looked at, so nothing untested can become that loop's work. If nothing recorded which app that was, they don't refuse.

```
npx tsx tools/tested-check.ts --run <run-id> --loop <NN>
```

The coordinator runs it before it sends a loop to the Critic. Exit 0 if the run's last publish is from that loop, the loop's last test finished on that same app, and `tmp/loop-NN/` still holds it (`app/` and the `.twbx`). Otherwise it prints `Not ready: <reason>` and exits 1.

### Gate hooks

Registered in `.claude/settings.json`, except `guard-results.mjs`, which is in `.claude/agents/builder.md` and so acts on the Builder only. Like the agent guard, they act only in sessions listed in the current run's `sessions.txt`; subagents share their session's ID.

| Hook | Fires on | Does |
|---|---|---|
| `data-gate-save.mjs` | after Write or Edit of `queries.json` or a `.js` file in the run's `app/.../content/` | Runs the Data Gate with `--trigger save` (tiers 1 and 2). Issues go to the agent that saved (exit 2). If the Gate can't run, the agent carries on |
| `guard-names.mjs` | before `publish-workbook` and `publish-datasource` | With `HARNESS_PROTECT` set, denies the names in it (separated by `;`, ignoring case and spacing), and a publish with no name, in every session. In a test run (`test-mode` in the run folder), denies every workbook name but `Data App test`, and every data source name that doesn't end in ` test data` |
| `guard-publish.mjs` | before `publish-workbook` | Runs the publish check on `workbookFilePath` and denies the call with its reason. If the check can't run, or the hook can't tell whether this is a build, it denies too |
| `log-publish.mjs` | after a `publish-workbook` that worked | Adds `{"at": "<ISO time>", "loop": "03", "workbook": "Data App", "app_hash": "<hash>"}` to `publishes.jsonl`. `loop` comes from `tmp/loop-NN/` in the path, and is null without it; `app_hash` is null if the file can't be read |
| `guard-results.mjs` | before the Builder's Write, Edit and Bash | In any run folder, denies writing `interactions.json`, `performance*.json`, `vds-queries.jsonl`, `publishes.jsonl`, `screenshots/` and `gates/`, and running `tools/truth-checks.ts`. Reading and copying from them are allowed. A script could still get round the Bash check. It doesn't look at `sessions.txt` |

Changes made through Bash don't fire the save hook. The publish hook still catches them.

## Tableau Public workbook

```
python3 tools/twbx.py all <Tableau Public URL> --out <dir>
python3 tools/twbx.py structure <file.twb> [--fields]
```

For the data step of a remake; no login or MCP server. `all` writes `<dir>/<workbook>.twbx` and `<dir>/unpacked/`, then prints one JSON object: `download` (title, author, URL, description), `unpack` (files, `main_twb_path`), `profile` (columns of every CSV, Excel, JSON and `.hyper` file; `csv` also holds `.tsv` and `.txt`, each with its `delimiter`, and `unsupported` lists every file it couldn't read, so check it before saying a workbook has no data) and `structure` (data sources, sheets, dashboards, actions, parameters, calculated fields with readable formulas). A data source with `"extract": false` and no file in `unpack` is a live connection. On failure it prints `{"success": false, "error": ...}` and exits 1, including when the author has turned downloads off. `python3 tools/twbx.py --help` lists the single steps.

## Tableau Public details

`tools/tableau-public.ts` calls the Tableau Public API (https://github.com/wjsutton/tableau_public_api, no login) before the design, so the Builder needs no Tableau Public tools:

```
npx tsx tools/tableau-public.ts --search "<words>" --out runs/<id>/scratchpad/tableau-public [--count 20]
npx tsx tools/tableau-public.ts --viz <url> --out runs/<id>/scratchpad/tableau-public/<original | n-slug> [--images <dir>]
```

- `--search` writes `search.json`: `{query, results: [{title, author, url, favourites, views, description}]}`.
- `--viz` writes `viz.json`: `{title, author, url, description, last_published, views: ["<sheet>"], style: {colours, fonts, sizes: [{value, uses}]} | null, style_note}`. `style` is read from the workbook; it is `null` if the author doesn't allow downloads or the file can't be read. It also saves `full.png`, the tiles and `manifest.json` (next section) to `--images`, or to `--out`.

Exit 1 if the viz, its details or its image can't be fetched.

## Original viz images

`tools/public-image.ts` saves a Tableau Public view:

```
npx tsx tools/public-image.ts --viz <Tableau Public URL> --out <dir> [--states states.json]
```

`tools/tableau-public.ts --viz` does the same as a run without `--states`, which must come first. It writes `full.png`, `tile-NN.png` (canvas sections, top to bottom) and `manifest.json`. With `--states` it opens the live view and adds one `state-<name>.png` for each entry, each from a fresh load:

```json
[{"name": "tooltip", "steps": [{"hover": [500, 900]}]},
 {"name": "women", "steps": [{"click": [790, 565]}, {"click": "Female"}]}]
```

A step is a `hover` or a `click`. Its target is `[x, y]` in `full.png` pixels, or the exact text of something on the page, such as a filter option. Marks and their labels can't be found by text, so use pixels. `manifest.json` entries are `{file, method: "view-image|playwright", filters: <steps or null>, blank_check, changed}`; `changed` is only on states. Exit 1 if a state failed (the others are still written). If the view itself doesn't load, it stops there: the states after it would each wait 90 s for the same view, so they count as failed.

## Performance

`tools/perf.ts` CLI:

```
npx tsx tools/perf.ts --run <run-id> --view-url <url> [--loop NN|final] [--samples 5]
  [--click "<button, tab or text>" | --select "<dropdown>=<option>"]
```

Opens the app the same way as the screenshot tool, in a new browser context for each sample (cold cache), and times it from inside the page. `--click` also times one click that changes the view, and `--select` one choice in a dropdown, named by its label; without either the two `interaction_*` metrics are left out, and `--select` leaves out `interaction_inp`, because the browser counts no key or click for it. If the control can't be worked, or changes nothing, in the first load, it stops there with exit 1 and no timings. The build runs it every loop and compares `query_time` and the app's share of the load (`data_ready` minus `tableau_load` in each load), both p75, with `target_query_s` and `target_app_s` (`tools/loop-log.ts` does the sum); the ratings never change the exit code. Exit 0 if at least one load was measured, 1 on error. If port 8765 is busy it retries for 5 minutes.

Prints a table and writes `runs/<id>/performance.json`, and with `--loop` the same file as `performance-<loop>.json`. Times are in seconds; CLS has no unit. If the computer slept during the run, stderr and `warnings` say so: rerun before trusting the times.

```json
{
  "run_id": "...", "view": "<workbook>/<sheet>", "measured_at": "<ISO time>",
  "test_type": "lab", "note": "...",
  "environment": {"chromium": "...", "platform": "...", "cpu": "...", "viewport": {"width": 1600, "height": 1000}},
  "samples_requested": 5, "click": "Women", "select": null, "warnings": [],
  "overall": {"rating": "good|needs improvement|poor", "because": ["<metric id>"],
              "by_owner": {"tableau": "...", "app": "...", "both": "..."}},
  "metrics": [{"id": "query_time", "label": "...", "unit": "s", "owner": "tableau|app|both",
               "good": 1, "poor": 4, "basis": "standard|own", "source": "<url>", "why": "...",
               "median": 0.0, "p75": 0.0, "min": 0.0, "max": 0.0, "n": 5, "rating": "..."}],
  "phases": [{"id": "tableau_load", "label": "...", "median": 0.0, "p75": 0.0, "min": 0.0, "max": 0.0, "n": 5}],
  "samples": [{"metrics": {"query_time": 0.0}, "phases": {"query": 0.0}, "queries": 1, "query_kb": 0}]
}
```

- Metrics, thresholds, sources and phases live only in `tools/lib/perf-metrics.ts`. `basis: "own"` marks a threshold we chose; it is not an industry standard.
- Ratings use p75 before rounding: at or below `good` is good, above `poor` is poor. `overall` is the worst rating, and `owner` is who can fix the metric.
- `data_ready` = `tableau_load` + `app_files` + `api_setup` + `query` + `render` within each sample; medians don't add up exactly. `query_wait` and `query_download` split `query` and appear only when the first view uses one `queryAsync` call.
- `query_time` covers the queries answered before the first view was drawn, not any the app sends or finishes after that. It runs from the first of those calls reaching Tableau to their last result arriving in the app, so it covers Tableau's query service and the network, not just the database. If no query had come back when the app signalled ready, it is the first query's time, measured after drawing (with a warning); it is left out only if none comes back within 15 s.
- A metric that couldn't be measured is missing, never 0. Tableau's server caches can't be cleared, so the query may be served warm.

## Loop log

```
npx tsx tools/loop-log.ts --run <run-id>
```

A loop can be tested up to `test_attempts` times, and `screenshot.ts` keeps count (Live tests): the Builder fixes what a test finds, and a retest with the same `--loop` replaces that loop's timings and screenshots. The Critic sees only the last. So run this after each test and again after the critique.

Writes `runs/<id>/loop-log.md` from `performance-NN.json`, `critique-NN.json` and `screenshots/loop-NN/manifest.json`: one table row per loop (score, query time, data drawn, the app's share of the load, failed checks), then each loop's domain scores, fixes, regressions, failed checks and load phases. It is rebuilt each time, so never edit it. Anything missing shows as "not measured", "no critique" or "not tested". The original's score is not in it. The Builder reads it; a Critic never does.
