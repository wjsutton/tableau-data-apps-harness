# Inbox index

One row per item. Queue **3 items each Monday**, one each for the Tue, Wed and Thu builds. The harness builds the first `queued` row at 06:00 UK on each of those days.
Statuses: `queued` → `building` → `published` → `posted` → `reviewed` (or `skipped`, with the reason in notes).

**Topic check:** no political or sensitive topics. Every time this file changes, a scan fills in the **Topic check** column. Only `ok` items are built. Flagged items include a reason and, where possible, a suggested neutral angle: rewrite the row to use it (which triggers a new scan), replace it, or delete it.

| ID | Week | Type | Source | Brief (one line, optional) | Topic check | Status | Run ID | Published URL | Posted | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 001 | pilot | remake | https://public.tableau.com/app/profile/wjsutton/viz/Book6_519/USA2012OlympicMarathon1MileSplits | Remake my first Tableau Public viz (USA 2012 Olympic Marathon, 1-mile splits) as a Data App | ok | building | 2026-12-14-001-marathon-mile-splits | | | My earliest Tableau Public viz. It was updated after first publishing, so use the current version. Workbook `Book6_519`, view `USA2012OlympicMarathon1MileSplits`. Purpose: `explore`: it has a takeaway, but shows the full data for the reader to explore. |
| 002 | YYYY-Www · Tue | fresh | `inbox/data/<file>.csv` | | | queued | | | | |
| 003 | YYYY-Www · Wed | | | | | queued | | | | |
| 004 | YYYY-Www · Thu | | | | | queued | | | | |

## Columns

- **Week**: `pilot`, or the ISO week and build day (e.g. `2026-W51 · Tue`). Every item in a week is built on the same frozen harness version.
- **Type**: `fresh` (dataset only), `remake` (Tableau Public URL, with data taken from the original .twbx), `style-transfer` (URL and a new dataset) or `iterate` (an earlier run ID)
- **Source**: a Tableau Public URL, a path under `inbox/data/`, or a run ID
- **Brief**: who it's for, what question it answers, and its purpose: `explore` (one takeaway, with the full data on show to explore) or `explain` (one point, with only the data that supports it). The harness works out anything you leave out
- **Topic check**: set by the scan, never by hand. `ok`, or `flagged: <reason>` with a suggested neutral angle or replacement dataset
- **Run ID / Published URL / Posted**: filled in by the harness and the social repo

## Weekly rhythm (UK)

| Mon | Tue | Wed | Thu | Fri | Sat | Sun |
|---|---|---|---|---|---|---|
| Weekly refresh → harness PR merged → queue 3 items | Build 06:00 · post 17:00 | Build 06:00 · post 17:00 | Build 06:00 · post 17:00 | Other projects · Tue post +72h | Wed post +72h | Thu post +72h |

## Adding items

1. Put any data files in `inbox/data/`.
2. Add 3 rows with status `queued`, this week's `Week` value and an empty Topic check.
3. Commit and push by Monday night. The scan fills in Topic check within a few minutes.
4. If anything is flagged, use the suggested angle or swap the item before Tuesday 06:00. A flagged item in the Tuesday slot is skipped, and the build moves to the next `ok` item.
