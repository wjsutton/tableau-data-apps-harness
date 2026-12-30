# Inbox index

One row per item. The table is empty by default. Run `/data-app <Tableau Public URL or data file>` and the harness adds the row for you, then builds it. To run on a schedule instead, queue items yourself (see "Adding items"): the harness builds the first `queued` row at 06:00 UK on each scheduled day.
Statuses: `queued` → `building` → `published` → `posted` → `reviewed` (or `skipped`, with the reason in notes).

**Topic check:** no political or sensitive topics. `/data-app` fills in the **Topic check** column before it builds. Only `ok` items are built. Flagged items include a reason and, where possible, a suggested neutral angle: rewrite the row to use it and blank its Topic check (so it is checked again), replace it, or delete it.

| ID | Week | Type | Source | Brief (one line, optional) | Topic check | Status | Run ID | Published URL | Posted | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 001 | 2026-W51 · adhoc | remake | https://public.tableau.com/app/profile/wjsutton/viz/Book6_519/USA2012OlympicMarathon1MileSplits | | ok | published | 2026-12-15-001-marathon-mile-splits | https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17973254125040/USATrackandField2012OlympicMarathonTrialMileSplits | | |
| 002 | 2026-W52 · adhoc | fresh | inbox/data/population-by-age-group.csv | | ok | published | 2026-12-21-002-population-age-groups | https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17973254125040/OldMeetsYoung | | source: Our |
| 003 | 2026-W52 · adhoc | fresh | inbox/data/twelve-days-of-christmas.csv | | ok | published | 2026-12-22-003-twelve-days-christmas | https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17973254125040/TheTwelveDaysBill | | source: https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html |
| 004 | 2026-W53 · adhoc | fresh | inbox/data/measles.csv | Makeover Monday 2026/W52, Measles Came Back: a makeover of the Our World in Data heatmap 'Vaccines reduced measles cases across US states'. Read the source article for background: inbox/data/measles-article.md | ok | published | 2026-12-29-004-measles-came-back | https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17985270729660/Measlescameback | | source: Our World in Data, https://ourworldindata.org/measles-vaccines-save-lives |
| 005 | 2026-W53 · adhoc | fresh | inbox/data/clint-eastwood-career.csv | Clint Eastwood's career history, early days to his 90s: lessons learned, westerns, Dirty Harry, film quotes, interviews. Make readers reflect on their own careers. Find and download freely licensed photos. | ok | published | 2026-12-30-005-clint-eastwood-career | https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17985270729660/ClintEastwoodpiecebypiece | | source: Wikidata (CC0); DLu/oscar_data (BSD-2-Clause) |

## Columns

- **Week**: `pilot`, or the ISO week and build day (e.g. `2026-W51 · Tue`). Every item in a week is built on the same frozen harness version.
- **Type**: `fresh` (dataset only), `remake` (Tableau Public URL, with data taken from the original .twbx), `style-transfer` (URL and a new dataset) or `iterate` (an earlier run ID)
- **Source**: a Tableau Public URL, a path under `inbox/data/`, or a run ID
- **Brief**: optional. Anything you want the app to do. Left blank, the goal is to improve the given viz, or to visualise the given dataset in the best possible way
- **Topic check**: set by `/data-app`, never by hand. `ok`, or `flagged: <reason>` with a suggested neutral angle or replacement dataset
- **Run ID / Published URL / Posted**: filled in by the harness and the social repo

## Weekly rhythm (UK)

| Mon | Tue | Wed | Thu | Fri | Sat | Sun |
|---|---|---|---|---|---|---|
| Weekly refresh → harness PR merged → queue 3 items | Build 06:00 · post 17:00 | Build 06:00 · post 17:00 | Build 06:00 · post 17:00 | Other projects · Tue post +72h | Wed post +72h | Thu post +72h |

## Adding items

The easy way: enter `/data-app <Tableau Public URL>`, `/data-app <data file>`, or `/data-app <URL> --data <file> --brief "<text>"`. The harness adds the row, checks the topic and builds it. If the inbox then holds several queued items, it asks which to build and builds them one after another.

To queue items for a scheduled run:

1. Put any data files in `inbox/data/`.
2. Add rows with status `queued`, the week in `Week` and an empty Topic check. `npx tsx tools/inbox-add.ts <URL or file>` adds a row for you.
3. Commit and push. `/data-app` fills in Topic check when it runs.
4. If anything is flagged, use the suggested angle or swap the item, then run `/data-app` again. A flagged item is skipped, and the build moves to the next `ok` item.
