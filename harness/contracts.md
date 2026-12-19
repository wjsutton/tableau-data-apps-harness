# Harness contracts

The shared interfaces every part of the harness relies on. The PRD (`docs/PRD.md`) says *why*; this file says *exactly what*. If a component needs to change one of these, change this file in the same PR.

## Run ID and run folder

- Run ID: `<YYYY-MM-DD>-<inbox-id>-<slug>`, e.g. `2026-12-15-001-marathon-splits`. Date is the UK build date; slug is ≤4 kebab-case words. If that folder exists, the run ID gets `-2`, `-3` and so on; an earlier run is never overwritten.
- Run folder: `runs/<run-id>/`, laid out as in PRD §13:

```
runs/<run-id>/
  brief.md  data-profile.md  style-guide.md  references/
  data/                     # extracted/source data files used for the run
  app/                      # Data App source (manifest .trex, html/js/css)
  <slug>.twbx               # final packaged workbook (best version)
  build-log.md              # facts for the other agents: controls, interactions, URLs
  loop-log.md               # speed, tests and critique of every loop (Loop log)
  scratchpad/               # the Builder's: notes.md, and tableau-public/ fetched for it before the design
  critique-01.json ...      # one per loop, zero-padded
  interactions.json         # interaction tests, run every loop (Screenshots, --filters)
  screenshots/loop-01/ ...  screenshots/final/
  handover.md  stats.json  run.json  harness-map.json
  handover-check.md         # a Critic's check of every claim in handover.md
  performance.json          # latest timings; performance-01.json ... one per loop, performance-final.json after a republish
  vds-queries.jsonl         # live queries each tool run made (stats.json, vds_queries)
  logs/                     # copied Claude transcripts (*.jsonl)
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
npx tsx tools/run.ts start <run-id>
npx tsx tools/run.ts phase <START|END> <phase> [NN]
npx tsx tools/run.ts seed <earlier-run-id>
npx tsx tools/run.ts save-loop <NN>
npx tsx tools/run.ts finalise <NN>
npx tsx tools/run.ts finish
npx tsx tools/check-run.ts --run <run-id>
```

- `start` makes the run folder, writes `runs/.current` and prints `started_at`. It refuses a run ID that exists. The other `run.ts` commands act on the run in `runs/.current`.
- `phase` adds a line with the current time to `phases.log`. `NN` is two digits; `00` is valid. `start` and `phase` add `CLAUDE_CODE_SESSION_ID` to `sessions.txt` if it isn't there yet.
- `seed` copies an earlier run's `style-guide.md` and `app/` into this run, and its `app/` and `.twbx` into `tmp/loop-00/` (iterate route).
- `save-loop` replaces `tmp/loop-NN/app/` with a copy of `app/`, and leaves the `.twbx` there alone.
- `finalise` copies the one `.twbx` in `tmp/loop-NN/` to the run folder and replaces `app/` with `tmp/loop-NN/app/`.
- `finish` deletes `runs/.current`.

Each exits 1 with a one-line reason, changing nothing, if its sources are missing.

`check-run.ts` runs after save-stats and before the commit. It prints one line per problem and exits 1, or `run record is complete` and exits 0. It checks that:

- `sessions.txt` lists at least one session, and each has `logs/<id>.jsonl` and is in `stats.json` `sessions`. If one isn't, run `npx tsx tools/stats/save-stats.ts --run <run-id> --transcript <its .jsonl>`;
- `run.json` has every field below, `models` included. A published run may have null only in `skip_reason` and `harness_version.tag`; a skipped run needs `skip_reason`, and may have null in the fields about the build;
- for a published run, every phase in `phases.log` has a START and an END at least 5 s apart;
- for a published run, `handover.md`, `handover-check.md`, the `.twbx` and `app/` exist, and `screenshots/final/manifest.json` covers `full` and every entry of `interactions.json`, all taken after every loop's screenshots, so copies are caught.

Failed interaction checks in the final manifest are printed as a `note:` and don't fail it.

## Inbox

- File: `inbox/index.md`. Markdown table; columns in this order:
  `ID | Week | Type | Source | Brief | Topic check | Status | Run ID | Published URL | Posted | Notes`
- Statuses: `queued` → `building` → `published` → `posted` → `reviewed`, or `skipped` (reason in Notes). This supersedes PRD §6.1's `retro-due`/`done`.
- Topic check: `ok` or `flagged: <reason> — suggested angle: <angle or "none">; suggested replacement: <x>`. Written only by the topic-check workflow, which tracks what it wrote in `inbox/.topic-check-state.json` (workflow-only; never edit it). Any hand edit to a Topic check cell is reset and rescanned. The coordinator builds only rows whose cell is exactly `ok`. Edits to Type, Source, Brief or Notes trigger a rescan; Status edits don't.
- The build picks the **first** row with `Status = queued` and `Topic check = ok`.
- The harness writes Status, Run ID and Published URL. The social repo's workflow (via Will) sets `posted`.

## Environment (cloud environment secrets / variables)

Locally, `tools/with-env.mjs` reads these from a gitignored `.env` (short names `SERVER`, `SITE_NAME`, `PAT_NAME`, `PAT_VALUE`, `CONNECTED_APP_*` also work) and overrides the machine's own `TABLEAU_*` values. The `tableau` MCP and `tools/screenshot.ts` both use it.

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
  "route": "remake",
  "route_reason": "Source is a Tableau Public URL with no new dataset",
  "source": "https://public.tableau.com/...",
  "status": "published",
  "skip_reason": null,
  "loops": 2,
  "best_loop": 2,
  "critic_scores": [{"loop": 1, "score": 71, "band": "On the Right Track", "ethics_cap": false}],
  "stop_reason": "passed | max_loops | error",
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

`model` is the configured alias. `models` is what each role really ran on: `tools/stats/save-stats.ts` adds it from the transcripts, here and in `stats.json`. Compare runs on `models`.

`stop_reason`: `passed` means the published loop met every target in `harness/config.yaml` (score, interactions, query time, load time); `max_loops` means the loops ran out first.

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
             "cache_hit_rate": 0.0, "est_cost_usd": 0.0, "elapsed_s": 0},
  "by_agent": [{"agent": "coordinator|builder|critic", "loop": null, "input_tokens": 0, "output_tokens": 0,
                "cache_read_tokens": 0, "cache_write_tokens": 0, "est_cost_usd": 0.0, "elapsed_s": 0}],
  "by_phase": [{"phase": "brief|data|design|build|screenshots|critique|publish|handover", "loop": null, "elapsed_s": 0}],
  "vds_queries": {"total": 0, "by_tool": [{"tool": "screenshot|perf|local-app", "loop": "01", "queries": 0}]},
  "sessions": ["<session id>"]
}
```

Cache hit rate = cache_read / (input + cache_read + cache_write). Runs before the Scout was merged into the Builder also have a `scout` agent and phase. `sessions` are the sessions counted. Phases are found from `runs/<id>/phases.log` (`<ISO time> START|END <phase> [loop]`).

`vds_queries` totals `vds-queries.jsonl`. `screenshot.ts`, `perf.ts` and `local-app.ts` each add one line per run that queried Tableau: `{"at": "<ISO time>", "tool", "loop": "<NN>" | "final" | null, "queries"}`. A query is one `POST .../vizql-data-service/query-datasource`, which is what each `queryAsync` sends; refused ones count, and so do runs that fail part-way. `null` means nothing was recorded, not 0. Queries made through the Tableau MCP (coordinator, Builder, Critic) are not in it.

## harness-map.json

As PRD §11, filled from agent frontmatter and `stats.json`.

## Screenshots

`tools/screenshot.ts` CLI:

```
npx tsx tools/screenshot.ts --run <run-id> --loop <NN|final> --view-url <url> [--filters filters.json]
```

`--filters` file: a list of entries, one image each. Every entry starts from a fresh load and needs a `name` and at least one of `steps`, `device` and `expect`:

```json
[{"name": "men", "steps": [{"select": "Gender", "value": "Male"}]},
 {"name": "tooltip", "steps": [{"hover": "Heatmap of every", "at": [0.5, 0.06]}], "expect": [{"text": "Ricky Flynn"}]},
 {"name": "phone", "device": "phone"},
 {"name": "phone row", "device": "phone", "steps": [{"tap": "Heatmap of every", "at": [0.5, 0.5]}]},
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

- `{"text": "..."}` / `{"no_text": "..."}`: text a sighted user can see, tooltips and SVG included, below the fold too, but not text scrolled out of sight inside a scrolling box. Part of the text is enough; case is ignored and whitespace is collapsed. Visually hidden (sr-only) text and values typed into fields don't count. Check for text that appears nowhere else, such as in a hint.
- `{"announced": "..."}`: text now in an `aria-live` region (or `status`, `alert`, `log`, `output`).
- `{"pressed": <control>}` / `{"not_pressed": <control>}`: `aria-pressed`, `aria-selected`, `aria-checked` or checked. A control with no such state fails both.
- `{"focused": <control>}`: keyboard focus is on it.
- `{"in_view": <control, heading or exact text>}`: it is on the screen without scrolling: at least half of it (or half a screen of something big) is inside the app frame's own viewport, its middle is not covered (by a sticky header, say), and it has stopped moving. Use it for jump links and anything that should scroll. A heading with that name is judged before other matches, and a link within the page only if nothing else matches, so name the section's visible heading. Without a heading, the same text elsewhere on the screen can pass: read `found`, which says what was judged. An entry with `in_view` runs and is shot at most 1000 high, whatever `--height` says, because in a capture that fits the whole app everything is in view.

Text drawn on a canvas can't be read. Check those interactions through the tooltip, the DOM or the image.

An uncaught error, unhandled rejection or console error in the app's own frame is a failed check on any image, `full` included (`{"no_errors": true}`); Tableau's frames are ignored. In an entry with checks, a step that can't be done is a failed check and the later ones are marked not run. Without checks, a step that can't be done, or steps that change nothing on screen, stop the run with exit 1.

Each load waits for the app's `<html data-app-state="ready">` (or, if the app doesn't set it, until the word "Loading" is gone); an app that stays loading or reports `error` is an error. Data Apps only load with an embed token, which the tool signs itself from the connected app settings. If the app is taller than the capture, stderr says which `--height` to rerun with. If the computer sleeps during a run, stderr says for about how long: timeouts and failures around then are not Tableau's fault, so rerun.

**Phone** (`"device": "phone"`) is 390 x 844, 2x, touch. The image is the whole app if a taller screen moves nothing. Otherwise it is the screen as the steps left it, and `screens` lists images of the app from the top, one per screen. It also warns about horizontal overflow, content that can't be scrolled to, and controls under 24 x 24 CSS px (WCAG 2.2, 2.5.8; links inside a sentence are exempt, the spacing exception isn't applied). These are warnings, not failures.

Writes to `runs/<id>/screenshots/<loop-NN|final>/`: `full.png`, `filter-<name>.png`, `filter-<name>-screen-2.png` and on, `<image>.aria.yml` for `full` and each phone image (the accessibility tree, then descriptions and canvases without a role, which the tree leaves out), and `manifest.json`:

```
[{file, taken_at: "<ISO time>", method: "playwright", filters: <steps or null>, blank_check: {...},
  checks: [{check: <the check or step>, ok, found}],
  aria: "full.aria.yml",                                      full and phone
  device: "phone", layout_warnings: ["..."], screens: ["..."]}]   phone; screens only if there is more than one image
```

Exit codes: 0 ok; 1 error, reason on stderr; 2 images written but `full.png` still looks blank; 3 images written but a check failed (each one is on stderr). Never use `get-view-image` for a Data App: Tableau can return its sign-in page as a valid-looking image.

## Local app

```
npx tsx tools/local-app.ts --run <run-id> [--filters <file>] [--datasource <LUID>] [--engine hyper|vds] [--width 1600] [--height 1000]
```

For the Builder, before it publishes. Runs the code in `app/` in a headless browser with a stand-in for the Extensions API (`initializeAsync`, `workbook.getAllDataSourcesAsync`, `worksheetContent.worksheet.getDataSourcesAsync`, `queryAsync`) and answers each query, with its options, from the published extract: the one `.tdsx` in the run's `data/`, opened in a local Hyper. That costs no VDS quota and takes milliseconds. A refused query is a failed check.

Hyper answers plain queries on a single table: SUM, AVG, MEDIAN, COUNT, COUNTD, MIN, MAX, STDEV and VAR, `disaggregate`, `rowLimit`, sorting, and SET, QUANTITATIVE_NUMERICAL, QUANTITATIVE_DATE and TOP filters, context filters included. Anything else (a calculation, a date function such as YEAR, a MATCH or relative DATE filter, two TOP filters, a date-and-time column) is "can't check locally". With `--datasource` that query goes to Tableau, once however often it is asked; without it, it is a failed check. `--engine vds` sends every query to Tableau: use it for a run with no `.tdsx`, such as `iterate`. Either way the last line says how many queries Tableau got, and `vds-queries.jsonl` records them. It always runs the run's `interactions.json`, if there is one yet; `--filters` adds the Builder's own file, in the same format (a repeated name gets `-2`). Replaces `runs/<id>/tmp/local/` with `full.png` and one image per entry. It says nothing about speed or about problems that only happen inside Tableau, so it doesn't replace the screenshot run. Exit 0 ok; 1 error; 3 a check failed.

If the app has a `content/queries.json`, every query in it is dry-run first (Data Gate tier 3): its own `options`, then the rows against its `expect`. If one is wrong, the command prints one line per issue and exits 3 without loading the app.

## Tableau Public workbook

```
python3 tools/twbx.py all <Tableau Public URL> --out <dir>
python3 tools/twbx.py structure <file.twb> [--fields]
```

For the data step of a remake; no login or MCP server. `all` writes `<dir>/<workbook>.twbx` and `<dir>/unpacked/`, then prints one JSON object: `download` (title, author, URL, description), `unpack` (files, `main_twb_path`), `profile` (columns of every CSV, Excel, JSON and `.hyper` file) and `structure` (data sources, sheets, dashboards, actions, parameters, calculated fields with readable formulas). A data source with `"extract": false` and no file in `unpack` is a live connection. On failure it prints `{"success": false, "error": ...}` and exits 1, including when the author has turned downloads off. `python3 tools/twbx.py --help` lists the single steps.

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
npx tsx tools/public-image.ts --workbook <workbook> --view <view> --out <dir> [--states states.json]
```

`tools/tableau-public.ts --viz` does the same as a run without `--states`, which must come first. It writes `full.png`, `tile-NN.png` (canvas sections, top to bottom) and `manifest.json`. With `--states` it opens the live view and adds one `state-<name>.png` for each entry, each from a fresh load:

```json
[{"name": "tooltip", "steps": [{"hover": [500, 900]}]},
 {"name": "women", "steps": [{"click": [790, 565]}, {"click": "Female"}]}]
```

A step is a `hover` or a `click`. Its target is `[x, y]` in `full.png` pixels, or the exact text of something on the page, such as a filter option. Marks and their labels can't be found by text, so use pixels. `manifest.json` entries are `{file, method: "view-image|playwright", filters: <steps or null>, blank_check, changed}`; `changed` is only on states. Exit 1 if a state failed (the others are still written).

## Performance

`tools/perf.ts` CLI:

```
npx tsx tools/perf.ts --run <run-id> --view-url <url> [--loop NN|final] [--samples 5] [--click "<button, tab or text>"]
```

Opens the app the same way as the screenshot tool, in a new browser context for each sample (cold cache), and times it from inside the page. `--click` also times one click that changes the view; without it the two `interaction_*` metrics are left out. The build runs it every loop and compares `query_time` and the app's share of the load (`data_ready` minus `tableau_load` in each load), both p75, with `target_query_s` and `target_app_s` (`tools/loop-log.ts` does the sum); the ratings never change the exit code. Exit 0 if at least one load was measured, 1 on error. If port 8765 is busy it retries for 5 minutes.

Prints a table and writes `runs/<id>/performance.json`, and with `--loop` the same file as `performance-<loop>.json`. Times are in seconds; CLS has no unit. If the computer slept during the run, stderr and `warnings` say so: rerun before trusting the times.

```json
{
  "run_id": "...", "view": "<workbook>/<sheet>", "measured_at": "<ISO time>",
  "test_type": "lab", "note": "...",
  "environment": {"chromium": "...", "platform": "...", "cpu": "...", "viewport": {"width": 1600, "height": 1000}},
  "samples_requested": 5, "click": "Women", "warnings": [],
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

Writes `runs/<id>/loop-log.md` from `performance-NN.json`, `critique-NN.json` and `screenshots/loop-NN/manifest.json`: one table row per loop (score, query time, data drawn, the app's share of the load, failed checks), then each loop's domain scores, fixes, regressions, failed checks and load phases. It is rebuilt each time, so never edit it. Anything missing shows as "not measured", "no critique" or "not tested". The original's score is not in it. The Builder reads it; a Critic never does.
