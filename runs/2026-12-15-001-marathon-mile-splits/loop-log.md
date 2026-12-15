# Loop log

Written by `tools/loop-log.ts`; don't edit it. Targets: score 95, query 1 s, data drawn 5 s. Times are p75 of cold loads. "App's share" is data drawn minus Tableau's own load, the part the app can change. * = a timing warning below says how far to trust the times.

| Loop | Score | Query | Data drawn | App's share | Failed checks |
|---|---|---|---|---|---|
| 01 | 79 | 1.95 s (missed) | 9.29 s (missed) | 3.88 s | 5 of 31 |
| 02 | 89 | 1.90 s (missed) | 10.04 s (missed) | 3.71 s | 0 of 30 |
| 03 | 90 | 1.46 s (missed) | 9.73 s (missed) | 3.50 s | 0 of 30 |
| final | no critique | 1.30 s (missed) | 9.74 s (missed) | 3.42 s | 0 of 30 |

## Loop 01

**Domains (out of 10):** Audience Adaptation 8.5, Message Alignment 8, Chart Usage 9, Layout and Hierarchy 9, Color and Typography 9, Accessibility 6, Interactive-Design Signals 5.5

- Fix F1 (high, Interactive-Design Signals): Clicking a runner's name directly in the always-open Leaders table does not reliably register. The interaction test clicked "Ryan Hall" (the second row of the Men Leaders table) and timed out after 10 seconds on `locator.click`, even though the row is clearly visible in the captured screenshot and not covered by anything shown. The same `selectRunner()` state change works via the search combobox in two other tests (filter-search-select-runner.png, filter-keyboard-search-select.png), so the defect is specific to the row-click path wired in `wireHeatmapDelegation` (and the `.runner-name` button built in `buildRunnerRow`, lines ~382-396), not the feature as a whole. This is the single interaction the sticky-bar caption promotes above every other control ("Click any runner's name to see their full pace breakdown above"), so a reader following that exact instruction on the Leaders table can be left with nothing happening.
- Fix F2 (medium, Accessibility): On the phone layout, every heatmap `.cell-btn` renders at 22x32 CSS px (confirmed by the screenshot tool's layout warning on filter-phone.png, filter-phone-info-popover.png and filter-phone-cell-tooltip.png: '510 more controls smaller than 24 x 24 CSS px'), 2px under the WCAG 2.2 (2.5.8) 24x24 minimum target size on width. This affects every mile cell across Leaders, All finishers and DNF sections once opened on a phone screen.
- Fix F3 (medium, Message Alignment): The five stat tiles (Starters, Finished/DNF, Fastest, Average finish, Faded) render at identical size, weight and background (full.png), so the one stat that ties the trend chart, Spotlight axis note and DNF truncation into a single story — "97.5% faded / only 6 of 237 ran a negative split" — isn't visually distinguished from the other four. A first-time reader has to compare all five tiles rather than land on the headline immediately.
- Failed check in filter-pin-persists-across-filter.png: {"click":"Ryan Hall"}, found could not do {"click":"Ryan Hall"}: locator.click: Timeout 10000ms exceeded. (is the control labelled with that name?)
- Failed check in filter-pin-persists-across-filter.png: {"text":"Ryan Hall"}, found not run: an earlier step failed
- Failed check in filter-pin-persists-across-filter.png: {"text":"2:09:30"}, found not run: an earlier step failed
- Failed check in filter-pin-persists-across-filter.png: {"text":"Ryan Hall"}, found not run: an earlier step failed
- Failed check in filter-pin-persists-across-filter.png: {"text":"2:09:30"}, found not run: an earlier step failed
- Load phases (p75): tableau_load 5.64 s, app_files 1.05 s, api_setup 0.73 s, query 1.95 s, render 0.03 s

## Loop 02

**Domains (out of 10):** Audience Adaptation 8.5, Message Alignment 9, Chart Usage 9, Layout and Hierarchy 9, Color and Typography 9, Accessibility 9, Interactive-Design Signals 9

- Fix F4 (medium, Audience Adaptation): First paint still depends on two sequential Tableau query round-trips: `boot()` awaits `Promise.all([q_trend(), q_leadersSummary()])`, then only after that resolves does it call `q_detailForBibs(leaderBibs)` (line 837) — which needs the bibs from `q_leadersSummary`'s result — before `data-app-state` flips to `"ready"`. `performance-02.json` confirms `query_time` p75 is still 1.90s against the 1s target, essentially unchanged from loop 1's 1.95s, so this chain has not been shortened between loops despite being the one query-time lever inside the app's control (`data_ready`'s 10s miss is mostly Tableau's own ~5.6-5.8s load time, which the app can't change).
- Fix F5 (low, Accessibility): `--gray-mid: #787878` (styles.css line 6) is used for stat-tile captions (12px, line 52), chart/axis labels (11-12px, lines 118, 227, 280, 306, 327), the swipe caption (line 312) and the footer (line 392) against white/off-white backgrounds. A manual sRGB-luminance estimate puts this at roughly 4.4:1, just under the WCAG AA 4.5:1 minimum for normal-size text — a near-miss rather than a clear fail, so flagged at Medium confidence, but at that many usages a reader with low vision would notice the secondary text is harder to read than the high-contrast navy/charcoal primary text.
- Earlier fix F1: fixed
- Earlier fix F2: fixed
- Earlier fix F3: fixed
- Load phases (p75): tableau_load 5.82 s, app_files 1.13 s, api_setup 0.75 s, query 1.90 s, render 0.05 s

## Loop 03

**Domains (out of 10):** Audience Adaptation 8.5, Message Alignment 9, Chart Usage 9, Layout and Hierarchy 9, Color and Typography 9, Accessibility 9.5, Interactive-Design Signals 9

- Fix F6 (medium, Interactive-Design Signals): `state.rowIndex` (app.js line 182) is keyed only by `bib`, with no record of which render pass wrote the entry. Every runner who appears in the always-open Leaders table also appears again in the "All finishers" table once `loadBackgroundDataset()` resolves (it calls `renderHeatmapTable` for all-men/all-women, which runs the same `state.rowIndex[g.bib] = { tr: tr, section: sectionName }` assignment at line 452 and silently overwrites the Leaders-table entry with the All-finishers one). If a reader clicks a Leaders-table name in the moment `loadBackgroundDataset()`'s background query happens to resolve, `wireHeatmapDelegation`'s click handler calls `openAndScrollToRow(bib)` (line 669) after the overwrite has already happened, so it reads `section: 'all-finishers'` instead of `'leaders'`, opens the wrong `<details>`, and scrolls the reader to the `<details>` row instead of back toward the Leaders table/Spotlight. This loop's `filter-pin-persists-across-filter.png` shows exactly this: after clicking "Ryan Hall" then "Show female runners", the page is scrolled into "Show all 237 finishers" / "Women -- 152 finishers" rather than the Leaders/Spotlight view the sticky-bar caption promotes ("Click any runner's name to see their full pace breakdown above"). The scripted check for this screenshot still passed because it only asserts the text "Ryan Hall"/"2:09:30" appears somewhere on the page, not that the viewport is scrolled to the expected section, and the coordinator could not reliably reproduce this across several follow-up attempts -- it is a timing-dependent race, not a deterministic failure, which is why Domain 7's score was not marked down for it this loop.
- Fix F4 (low, Audience Adaptation): Partially fixed, downgraded from medium to low this loop given confirmed real progress. The old serial `Promise.all([q_trend(), q_leadersSummary()])` -> dependent `q_detailForBibs(leaderBibs)` chain was replaced with a single `place`-filtered `q_leadersDetail()` query (boot(), line ~832 comment confirms the old chain is gone), and performance-03.json confirms this is a genuine improvement: queries per load dropped from 4 to 3, query_time p75 fell from 1.90s (loop 2) to 1.46s (median 1.07s), verified live against the published datasource to return the same 20 leaders. It is downgraded rather than closed because query_time (1.46s p75) is still above the 1s `target_query_s` in harness/config.yaml, and data_ready (9.73s p75) still misses the 5s target -- though performance-03.json's phase breakdown shows this residual gap is now almost entirely `tableau_load` (p75 5.54s, Tableau's own page/session load before the app's first Extensions API call), which is outside the app's control, not a second app-side query chain.
- Fix F7 (low, Audience Adaptation): Carried over from loop 2's Domain 1 recommendation (not previously a tracked fix). The gender segmented control and the three jump links render at the same visual weight as the Find-a-runner search box in the sticky bar (full.png), even though the style guide's own interaction table and the External 0-1 filter budget both suggest the search box is the one control a 30-90s first-time visitor is likely to use; the other two are optional navigation aids.
- Earlier fix F4: partial
- Earlier fix F5: fixed
- Load phases (p75): tableau_load 5.54 s, app_files 1.33 s, api_setup 0.70 s, query 1.46 s, render 0.04 s

## Loop final

- Load phases (p75): tableau_load 5.81 s, app_files 1.33 s, api_setup 0.74 s, query 1.30 s, render 0.04 s
