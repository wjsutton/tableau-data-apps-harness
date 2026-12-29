# Performance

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
- `app_title` is app start to the first visible `h1`: what a reader waits for before there is anything to read. No `h1`, no metric.
- `query_time` covers the queries answered before the first view was drawn, not any the app sends or finishes after that. It runs from the first of those calls reaching Tableau to their last result arriving in the app, so it covers Tableau's query service and the network, not just the database. If no query had come back when the app signalled ready, it is the first query's time, measured after drawing (with a warning); it is left out only if none comes back within 15 s.
- A metric that couldn't be measured is missing, never 0. Tableau's server caches can't be cleared, so the query may be served warm.
