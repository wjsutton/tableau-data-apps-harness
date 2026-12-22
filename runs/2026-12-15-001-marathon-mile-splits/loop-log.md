# Loop log

Written by `tools/loop-log.ts`; don't edit it. Targets: score 95, query 1 s, app's share 3 s. Times are p75 of cold loads. "App's share" is data drawn minus Tableau's own load, the part the app can change. * = a timing warning below says how far to trust the times.

| Loop | Score | Query | Data drawn | App's share | Failed checks |
|---|---|---|---|---|---|
| 01* | 72 (ethics cap) | 6.80 s (missed) | 14.35 s | 8.96 s (missed) | 5 of 22 |
| 02* | 86 | 4.03 s (missed) | 13.47 s | 6.13 s (missed) | 1 of 22 |
| 03* | 32 | 5.05 s (missed) | 16.71 s | 9.26 s (missed) | 1 of 22 |
| final* | no critique | 4.51 s (missed) | 15.19 s | 6.49 s (missed) | 1 of 22 |

## Loop 01

**Domains (out of 10):** Audience Adaptation 8, Message Alignment 8, Chart Usage 6, Layout and Hierarchy 8, Color and Typography 8, Accessibility 7, Interactive-Design Signals 6

- Fix F1 (high, Ethics and Privacy): yMin = Math.max(0, Math.min(dataMin, avgPace) - pad) truncates the pace chart's y-axis well above zero, visually exaggerating mile-to-mile differences (E-DECEPTIVE-SCALE, Warning-tier - mitigated but still present). Current mitigation (caption disclosure + exact value label on every bar) is good and keeps the ethics cap (79) above the computed score (72), so it does not currently bite, but the underlying signal is still there.
- Fix F2 (high, Chart Usage): maxAbsDeviation is computed once globally across every runner's every mile (processDetail), then used unchanged for every row's colorForDeviation() call in buildRowHtml. A handful of struggling/DNF runners have split_time_seconds of 700-975s/mile in the CSV (e.g. Christine Ramsey mile 21 = 950s, Craig Curley mile 26 = 975s) against typical elite deviations of 10-40s, so this single outlier sets a global max that renders the vast majority of grid cells almost uncoloured (near the cream midpoint), confirmed visually in full.png and filter-phone-screen-3.png. This defeats the grid's stated redesign purpose of showing magnitude, not just direction.
- Fix F3 (high, Interactive-Design Signals): The delegated mouseover/click/focusin/keydown listeners all gate on e.target.closest('td.cell:not(.nodata)'), matching only the 28px mile-split cells; td.rowhead (the runner's name/time/pace cell) has no listener and no cursor:pointer in styles.css. Confirmed by the manifest: hovering 'Daniel Browne' (filter-tooltip.png), clicking 'Meb Keflezighi' (filter-pin.png), and tapping 'Meb Keflezighi' on phone (filter-phone-row.png) never opened the popup - the row's most prominent, most-obvious-to-try element gives no feedback at all.
- Fix F4 (medium, Interactive-Design Signals): The style guide states the Gender control is 'used by both hero and grid, kept in sync', but the genderSelectEl 'change' handler only sets state.gender, calls updateGenderDisclosure(), clearPinned() and renderGrid() - it never calls renderHero(). Confirmed in filter-gender-women.png: after selecting Women, 'Meb Keflezighi' (the male default) is still shown in the hero module.
- Fix F5 (medium, Message Alignment): defaultHeroRunner() always returns the men's winner, Meb Keflezighi, whose pace chart shows only a mild late fade (red bars from roughly mile 19 on, per filter-phone.png) - the least dramatic available example of the headline claim directly above it ('227 of 237 slowed down'), risking a first impression that the claim and the example don't agree.
- Fix F6 (medium, Accessibility): The custom roving-tabindex 2D keyboard grid (app.js moveFocus/wireGridInteractions) is built on a plain <table>/<td> structure with no role="grid", role="row" or role="gridcell". Without these ARIA roles, assistive-technology arrow-key handling is not guaranteed to match the documented 'use arrow keys to move' behaviour that sighted keyboard users get.
- Fix F7 (medium, Accessibility): The style guide requires a minimum 40x40px tap target for every control and grid cell on phone, but the phone media query sets table.grid td.cell to width/height 34px - 6px short on each axis, on what (per F3) are already the only reliably interactive targets in the grid for touch users.
- Fix F8 (low, Audience Adaptation): Two separately-labelled 'Find a runner' inputs (#runner-search in the hero stats column, #grid-search in the grid controls row) both call the same selectRunner() action, which reads as redundant rather than two distinct features for a public reader.
- Fix F9 (low, Accessibility): The popup close button's only visible content is the '&times;' icon; its 'Close runner detail' name exists solely as an aria-label, so any check or reader relying on visible/extracted page text (rather than the accessibility tree) will never find it.
- Failed check in filter-gender-women.png: {"no_text":"Meb Keflezighi"}, found "Meb Keflezighi’s pace per mile Axis starts near the average pace, not zero, so mile-to-mile differences are visible — ex"
- Failed check in filter-tooltip.png: {"text":"Close runner detail"}, found nothing like it; the visible text starts: "USATF USA Track & Field 2012 Olympic Marathon Trials — Mile Splits Almost every finisher faded in the second half: of th"
- Failed check in filter-pin.png: {"text":"Close runner detail"}, found nothing like it; the visible text starts: "USATF USA Track & Field 2012 Olympic Marathon Trials — Mile Splits Almost every finisher faded in the second half: of th"
- Failed check in filter-keyboard-grid.png: {"text":"Close runner detail"}, found nothing like it; the visible text starts: "USATF USA Track & Field 2012 Olympic Marathon Trials — Mile Splits Almost every finisher faded in the second half: of th"
- Failed check in filter-phone-row.png: {"text":"Close runner detail"}, found nothing like it; the visible text starts: "USATF USA Track & Field 2012 Olympic Marathon Trials — Mile Splits Almost every finisher faded in the second half: of th"
- Load phases (p75): tableau_load 5.64 s, app_files 1.22 s, api_setup 0.73 s, query 6.80 s, render 0.25 s
- Timing warning: the click on "Men" changed nothing in the DOM, so its update time is left out

## Loop 02

**Domains (out of 10):** Audience Adaptation 9, Message Alignment 9, Chart Usage 9, Layout and Hierarchy 9, Color and Typography 9, Accessibility 8, Interactive-Design Signals 7

- Fix F10 (high, Interactive-Design Signals): Confirmed by the manifest's failed check: click 'Daniel Browne' (td.rowhead) → Escape → ArrowRight → Enter never reopens the popup. Clicking the rowhead now parks real DOM focus on it (td.rowhead has tabindex="-1", which Chromium focuses on click, and CELL_SELECTOR now wires click handling to it per the F3 fix). Escape's handler (`if (e.key === 'Escape') clearPinned();`) only hides the popup; it never moves focus elsewhere. The delegated keydown handler in wireGridInteractions then gates on `e.target.closest('td.cell')`, which never matches 'td.rowhead', so ArrowRight and Enter are silently ignored from that point on — a direct side effect of this loop's own rowhead-interactivity fix (F3) not being matched by an equivalent update to the roving-tabindex keydown handling.
- Fix F11 (medium, Accessibility): The new 'Show axis from 0:00' checkbox is explicitly sized `.axis-toggle input { width: 16px; height: 16px; margin: 0; }`, confirmed by the screenshot tool's own phone layout_warnings on both filter-phone.png and filter-phone-row.png ('control smaller than 24 x 24 CSS px: input#zero-axis-toggle is 127.7 x 16'), below the WCAG 2.2 (2.5.8) 24x24px minimum target size and below the style guide's own 'minimum tap target 40x40px for every control' rule on phone.
- Earlier fix F1: fixed
- Earlier fix F2: fixed
- Earlier fix F3: fixed
- Earlier fix F4: fixed
- Earlier fix F5: fixed
- Earlier fix F6: fixed
- Earlier fix F7: fixed
- Earlier fix F8: fixed
- Earlier fix F9: fixed
- Failed check in filter-keyboard-grid.png: {"text":"Close runner detail"}, found closest text: "closing miles: miles 14–26 took longer in total than miles 1–13 — the same pattern behind the headline above. Faster tha"
- Load phases (p75): tableau_load 6.30 s, app_files 1.14 s, api_setup 0.82 s, query 4.03 s, query_wait 0.55 s, query_download 3.54 s, render 0.27 s
- Timing warning: the click on "Men" changed nothing in the DOM, so its update time is left out

## Loop 03

**Domains (out of 10):** Audience Adaptation 4, Message Alignment 2, Chart Usage 3, Layout and Hierarchy 3, Color and Typography 5, Accessibility 3, Interactive-Design Signals 3

- Fix F12 (high, Chart Usage): `boot()` runs `ds.queryAsync(lookupQuery, { disaggregate: true })` where lookupQuery asks only for name/gender/place with no aggregation function, intending (per the function's own comment) 'one row per runner (~297 rows)'. Because `disaggregate: true` returns record-level rows at the data source's underlying grain (one row per runner-per-mile, 7,315 rows total), the query instead returns ~7,315 rows with name/gender/place repeated for every mile. Confirmed independently via query-datasource against the published data source: COUNTD(name) by gender = 111 Male / 186 Female (true runner counts, matching the app's own footer), but COUNT(name) by gender (non-distinct) = exactly 2708 Male / 4607 Female — identical to the headline's wrong figures, and 2708+4607=7315 matches the data source's total row count exactly. `processRows`'s `lookupRows.forEach` creates and `runners.push()`es a new runner object for every one of these ~7,315 rows with no de-duplication by name, so: (1) `totalMen`/`totalWomen` (incremented once per row) are inflated ~24x, producing the false '2708 men and 4607 women started; 413 men and 503 women did not finish' headline text and the false '1st of 2708 men' hero stat, both directly contradicting the correct, hardcoded footer text on the same page; (2) `buildSections()`/`renderGrid()` render the raw, undeduplicated `runners` array, so the grid shows ~24 duplicate 'ghost' rows per runner (all-zero stats, all-'.nodata' cells) ahead of the one real row, confirmed visually in full.png and textually in full.aria.yml (multiple 'Daniel Browne 0:00 · 0:00/mi avg' / 'no data recorded' blocks); (3) this is the dominant cause of the loop's performance regression — performance-02.json's render phase was 0.22-0.33s (median 0.25s) and App TBT 0.09-0.18s (median 0.14s), while performance-03.json's render phase is 1.78-2.01s (median 1.83s) and App TBT is 1.67-1.90s (median 1.72s) — consistent with per-runner processing and DOM construction now running over ~24x more records; (4) it is the root cause of F10's keyboard dead-end reappearing (see F10).
- Fix F10 (high, Interactive-Design Signals): Confirmed still failing: manifest.json's filter-keyboard-grid.png check for 'Close runner detail' after click 'Daniel Browne' → Escape → ArrowRight → Enter is false. This loop's own fix for the previous version of this bug (rowhead click now hands roving-tabindex focus to that row's first `td.cell` via `focusCell(firstCell)`) is logically sound when traced against a single, real, data-bearing row — but F12's duplicate-row regression means a click on the text 'Daniel Browne' most plausibly lands on one of ~20+ duplicate ghost rowhead elements with identical text (confirmed present repeatedly in full.aria.yml), whose cells are all `.nodata`. `focusCell` then parks focus on a `.nodata` cell, and the delegated keydown handler explicitly no-ops Enter/Space when `cell.classList.contains('nodata')` is true, re-creating the exact dead-end this fix was meant to close. This is not runner-specific — every runner's name is duplicated the same way (visible for Meb Keflezighi, Ryan Hall, Abdi Abdirahman, Daniel Browne and others in full.png) — so a prior manual test that happened to land on a real, non-duplicate row (e.g. via a different selection method, or before this loop's query change) would not have reproduced it, while this re-test and any Playwright text-locator click are likely to hit a ghost row first.
- Fix F13 (medium, Message Alignment): The headline's population figures (`totalMen`/`totalWomen`/`dnfMen`/`dnfWomen`) are computed independently from the footer's hardcoded '297 runners (111 men, 186 women)... 60 runners (26 men, 34 women)' text in index.html, with nothing to catch the two disagreeing. This loop shows exactly how silently that can go wrong: the computed figures were off by ~24x and shipped to screenshots without any visible warning, while the correct numbers sat two screens below in the footer.
- Regression (high): The headline strip and the hero stats card now state fabricated population figures ('2708 men and 4607 women started; 413 men and 503 women did not finish'; '1st of 2708 men') that directly contradict the app's own correct, hardcoded footer text ('297 runners (111 men, 186 women)... 60 runners (26 men, 34 women) did not finish') on the same page. Confirmed wrong against the published data source via query-datasource (true figures: 111/186 runners, 26/34 DNF). This did not exist in critique-02's evidence, where the headline and footer figures were consistent.
- Regression (high): The 297-row, 27-column grid — the app's second flagship visualization, specifically praised in critique-02 for its per-runner colour normalisation — now renders roughly 7,315 rows, dominated by duplicate 'ghost' rows (all-zero stats, all-nodata cells) for every runner, confirmed visually in full.png (repeated blocks of 20-27 identical rowhead entries per name) and textually in full.aria.yml. This is a new defect; critique-02's screenshots showed one row per runner.
- Regression (high): Performance regressed sharply in the client-side render phase and main-thread blocking time: performance-02.json's render phase (0.22-0.33s, median 0.25s) and App TBT (0.09-0.18s, median 0.14s, rated 'needs improvement') became performance-03.json's render phase (1.78-2.01s, median 1.83s) and App TBT (1.67-1.90s, median 1.72s, rated 'poor') — consistent with the duplicate-row regression (F12) forcing per-runner processing and DOM construction over ~24x more records than intended, not primarily the cost of the client-side split-time summation the loop's own commit message attributes it to.
- Regression (high): The keyboard dead-end flagged as F10 in critique-02 (click a rowhead → Escape → ArrowRight → Enter never reopens the popup) is confirmed still reproducible this loop, via a newly-introduced mechanism (duplicate ghost rows intercepting the click) rather than the original one (rowhead not wired into keydown), which this loop's own code change did fix in isolation.
- Earlier fix F1: fixed
- Earlier fix F2: partial
- Earlier fix F3: fixed
- Earlier fix F4: fixed
- Earlier fix F5: fixed
- Earlier fix F6: fixed
- Earlier fix F7: fixed
- Earlier fix F8: fixed
- Earlier fix F9: fixed
- Earlier fix F10: not fixed
- Earlier fix F11: fixed
- Failed check in filter-keyboard-grid.png: {"text":"Close runner detail"}, found closest text: "closing miles: miles 14–26 took longer in total than miles 1–13 — the same pattern behind the headline above. Faster tha"
- Load phases (p75): tableau_load 8.40 s, app_files 1.55 s, api_setup 0.83 s, query 5.05 s, render 1.84 s
- Timing warning: the click on "Men" changed nothing in the DOM, so its update time is left out

## Loop final

- Failed check in filter-keyboard-grid.png: {"text":"Close runner detail"}, found closest text: "closing miles: miles 14–26 took longer in total than miles 1–13 — the same pattern behind the headline above. Faster tha"
- Load phases (p75): tableau_load 6.37 s, app_files 1.13 s, api_setup 0.80 s, query 4.51 s, query_wait 0.55 s, query_download 3.95 s, render 0.26 s
- Timing warning: the click on "Men" changed nothing in the DOM, so its update time is left out
