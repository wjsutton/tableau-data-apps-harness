# Build log

## Loop 01

### What I built
A single-file Data App (`index.html`, Tableau library, CSS and JS inlined) remaking the 2012 US Olympic Marathon Trials mile-split viz. Top to bottom: title and a data-computed deck, controls row, selected-runner panel (stats, summary sentence, pace chart, table view), runner-by-mile grid with a colour legend, "About the race" disclosure, footer with source and credit. Sources are in `app/_src/` (`app.js`, `styles.css`, `template.html`, `build.mjs` inlines them into the package's `index.html`).

### Published
- URL: https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17971671272520/2012USOlympicMarathonTrialsmilebymile
- View LUID: `fcff0392-7f1b-49e7-9881-e1f4bb115e1c` (workbook `c122d33f-3bf3-4a1b-b285-e7a57287e210`)
- `.twbx`: `runs/2026-12-13-001-marathon-mile-splits-2/tmp/loop-01/marathon-mile-splits.twbx`; app copy `tmp/loop-01/app/`.
- Not checked: the app running inside Tableau Cloud (no screenshot taken by me). I tested the UI in local Chromium (Playwright) with the Extensions API mocked and the real query result (`tmp/q-out.txt`) as data: desktop, phone (390 px, touch), error state.

### Data and queries verified
- One query only, wide, one row per runner: dims `Number`, `Runner`, `Gender`, `Status`, `Place`, plus 27 calculated fields `SUM(IF [Mile]=n THEN [Split Seconds] END)` for n = 1..26 and 26.2 (aliases `m1`..`m26`, `m26_2`). Returns 297 rows (checked via `query-datasource`, 105 KB). Everything else (finish time, averages, fade, running place, field median) is computed in the browser from those splits.
- Checks: Meb Keflezighi splits sum to 7,748 s, place 1 (matches data profile). Men 85 finishers + 26 DNF, women 152 + 34.
- Query timing: the tool call took about 7 s wall clock but that includes `npx` start-up; I did not measure the query alone. In-app timing not measured.

### Design decisions
- **Own-average baseline is trimmed.** Baseline = mean of the runner's whole-mile splits, excluding any split over 1.5 x their median split (stops and walks: 9 runners, e.g. Christine Ramsey's 950 s mile 21). Without this a single 950 s mile pulls her average up by about 27 s and paints every other mile of her race navy. The stopped mile is drawn at full red on the grid, labelled "stopped" in the chart, and the panel summary says it was ignored. Departure from the style guide (plain mean).
- **Mile 26.2 scaled by 0.21875, not 0.2.** The last segment is 385 yards (0.21875 mile). Dividing by 0.2 makes every runner look about 9% slower there (all red). Footer and legend say "last 0.2 mile (385 yards)".
- Colour: diverging, clamp +-45 s, neutral within 3 s, stops as in the style guide with ramps at 10 s and 22 s. Same function for grid and chart.
- Sort "Biggest fade" = largest (miles 14-26 mean minus miles 1-13 mean) first; "Biggest surge" = most negative fade first (sped up most). Both apply to finishers; DNFs always sit below in their own collapsed group, ordered by last mile reached.
- Annotation chips on the grid row (style guide 2) are replaced by two small ringed dots on the selected row's biggest-surge and biggest-fade cells, plus the "Biggest surge" stat in the panel. Chips would cover the row above at 12 px row height.
- Phone: grid first, then the details card (stats, chart). The card's name and Previous/Next bar is sticky to the bottom of the screen while the card is partly in view. Left block (names) hidden under 640 px because 6 px rows cannot hold text. Mile labels 1, 5, 10, 15, 20, 25 only.
- Running place at a mile = rank by cumulative time within gender among runners who have that mile (computed client-side).
- Chart axis fixed at +-60 s; a bigger value is cut, a white break glyph is drawn and the true value is written ("mile 21 +575 s" style). A stopped mile is cut and labelled "stopped: m:ss".
- Single `index.html` with the library inlined (learnings). No external requests; `requestedOrigins` left empty. The footer link to Tableau Public is a plain anchor, not a fetch.
- Colour is never the only channel: tooltips, panel stats, row `aria-label`s and a per-runner table ("Show this runner as a table").

### Controls and interactions
Controls (accessible name, type, options):
1. **Gender** (group of two buttons, `aria-pressed`): buttons **Men** (default, pressed) and **Women**. Switching resets the selection to that gender's winner (Meb Keflezighi / Shalane Flanagan), clears the search box, collapses the DNF group, refreshes the deck, grid and panel. Sort is kept.
2. **Sort by** (select): `Finish place` (default), `Biggest fade`, `Biggest surge`. Reorders the finishers in the grid (200 ms row slide, none under `prefers-reduced-motion`). The selected runner is kept and scrolled into view. DNF group stays last.
3. **Find a runner** (search input, placeholder "Name or bib, e.g. 7F"): filters the grid rows as you type by name substring (case-insensitive) or bib prefix (`7f` matches `7F`, `73F`). Selects the first match and updates the panel. DNF matches show only when the DNF group is open, or are opened automatically when no finisher matches. No match: the grid shows "No runner matches '<text>'. Try a surname or a bib like 7F." with a **Clear** button (clears the box, restores rows, focuses the box). Escape in the box clears it. Search is by gender: a woman's name under Men gives no match.
4. **Previous runner** (button, visible text "Previous") and **Next runner** (button, text "Next"): step the selection one row up or down the visible list (finishers in current sort/filter, then DNFs when the group is open). Next past the last finisher opens the DNF group if it has rows. Disabled at the ends. Focus stays on the pressed button.
5. **Did not finish (26 men)** / **Did not finish (34 women)** (button inside the grid, `aria-expanded`, label ends ", collapsed" or ", expanded"): toggles the DNF rows. Collapsed by default. Selecting a DNF runner (search, Next) opens it.
6. **Clear** (only in the empty state), **Retry** (only in the error state: re-runs the query).
7. **Show this runner as a table** (details summary, in the panel): opens a table of mile, pace, seconds vs average, place at mile.
8. **About the race** (details summary): context text, closed by default.

Grid (role grid, name begins "Runner by mile grid"; rows role row with a name like "Meb Keflezighi, place 1, finish 2:09:08, average pace 4:55 per mile"):
- Hover a cell (mouse): tooltip near the pointer: name, then "Mile 14: 4:55, on pace with his average. Place 1 at this mile." (or "N s faster/slower than his/her average"; mile 26.2 reads "Final 0.2 mile: m:ss (m:ss per mile scaled)..."; a stopped mile says "a stopped mile, left out of the average"). Hides on pointer leave.
- Click a cell or row: selects that runner (panel and row outline update; row gets `aria-selected=true`). The tooltip stays for the clicked cell for touch or pen, and is refreshed (not just hidden) when the selection, sort, filter or gender changes.
- Tap (touch) a cell: same as click, and the tooltip is pinned until you tap outside the grid and chart or press Escape. Tapping selects the nearest 6 px row, so use Previous/Next to fix a miss.
- Keyboard: Tab reaches the selected row (roving tabindex, one tab stop). Arrow Up / Arrow Down move focus one row, Home / End to first / last, Enter or Space selects the focused row (focus stays on it), Escape hides the tooltip. Focus ring is 2 px dark.
- Selected row: 2 px dark outline; ringed dots on its biggest-surge and biggest-fade cells.
- Mile 26.2 column has a dashed outline and a gap before it. DNF runners show a small x one cell after their last mile.

Pace chart (selected runner; one grey bar per mile, zero line at centre, faster below, slower above; thin grey line = field median for the chosen gender; mile 26.2 last with a gap):
- Hover a mile column (mouse): tooltip as for grid cells.
- Click a column: shows the tooltip; tap on touch pins it (dismiss with a tap outside or Escape).
- Keyboard: the chart area (name "Pace chart for <runner>. Use left and right arrow keys to read each mile.") is a tab stop. Arrow Left / Right step the highlighted mile and show its tooltip, Home / End first / last mile, Escape or leaving the chart clears it.
- The chart redraws on window resize.

Text on the page that changes with state (for tests): `#deck` (deck, per gender), `#pname` (selected runner name), `#summary` (runner sentence), the grid summary line under the grid (biggest fade and surge, DNF count).

States: `data-app-state` on `<html>` = `loading` at start, `ready` after first paint of grid and panel, `error` on failure (message and Retry button, role alert). Skeleton shows "Loading the race data" with a progress bar.

### Failures and work-arounds
- `scaffold-data-app` rejected `name`: the argument is `datappName`. Then it rejected a colon in the name ("letters, digits, spaces, dot, underscore, hyphen"). Used `2012 US Olympic Marathon Trials mile by mile`. The visible page title still has the colon.
- A Bash heredoc with the whole app.js was refused as too long for the shell on Windows; wrote the file with the Write tool instead.
- One stray `cat > /dev/null` of mine hung in the background (my typo, harmless).
- Applied `postUnzip` with a small script (`tmp/postunzip.mjs`) because the plan has dozens of literal replacements; same result.
- Scaffold said the library "is injected by the builder"; it was actually in the zip (`content/src/tableau.extensions.1.latest.min.js`). I inlined it and removed `content/src/` from the package.

### Fixes applied / skipped
First build, none yet.

## Loop 02

Published: https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17971671272520/2012USOlympicMarathonTrialsmilebymile (view LUID `fcff0392-7f1b-49e7-9881-e1f4bb115e1c`, republished over loop 01). `.twbx`: `tmp/loop-02/marathon-mile-splits.twbx`; app copy `tmp/loop-02/app/`. Checked locally only (Chromium + mocked Extensions API with the real data); not re-run inside Tableau Cloud.

### Failed checks
- **filter-dnf-group**: opening the group now scrolls the grid so the group heading sits under the sticky header (`dnfBtn` click handler), and the grid rows show the full runner name instead of "N. Stanko", so "Nick Stanko" and "Giliat Ghebray" (first two DNF rows) are visible text. Verified in Chromium: both inside the frame viewport. The grid summary now says "26 did not finish (listed below the finishers)".
- **filter-phone-pin-and-escape**: a tap on the sticky mile header (where the old [0.6, 0.02] landed on a 240 px phone frame) is treated as a tap on the first visible row at that column; [0.07] lands on a row. A touch/pen/coarse-pointer tap selects the row and pins a tooltip ending "Place N at this mile." The pinned tooltip survives a sort change (re-sorting repaints it) and is removed by Escape, by tapping another cell, or by tapping the page outside the grid, chart, controls and runner bar (controls and the runner bar no longer dismiss it). Verified at 390 px with touch for taps at 0.02, 0.07, 0.3.

### Performance
- **Query**: first query is now men only (default view): fields Number, Runner, Place + 27 calculated splits, filtered to Gender, no Status/Gender columns. 111 rows, 35 KB instead of 297 rows, 105 KB (checked with `query-datasource`: 85 finishers, 85 non-null places, 85 non-null 26.2 splits). The women's query (186 rows, about 58 KB) starts after the first paint (when `data-app-state` becomes `ready`). If Women is clicked before it arrives, the grid shows a "Loading the women's results" overlay, `data-app-state` goes back to `loading`, then `ready` when drawn. A failed query shows the error box with Retry. Finisher = place and 26.2 split both present (identical to Status = Finished).
- **CLS**: the skeleton now reserves the final layout: legend drawn at start, grid frame has a fixed height (560 px, 240 px on phone), the runner card has placeholder blocks and a minimum height, deck and grid note have minimum heights. Local layout-shift total 0.005 desktop, 0.000 phone (was 0.305 measured by the harness).
- Not changed: Tableau's own load (about 5 s) and API setup (1.1 s).

### Other fixes
- F1 DNF open visible (above). F2 phone: the selected runner's name, place line and Previous/Next now sit in a sticky bar directly above the grid (the panel's header is moved by CSS `display: contents` on phone; the stats and chart follow below the grid). F3 the off-scale labels are one line per direction ("Off scale: mile 22 +84 s, mile 23 +116 s", or "Off scale: miles 12, 14, 15 (up to +575 s)" when long), above the plot for slower, below it for faster, so they cannot overlap. F4 chart height 190 px desktop and 168 px phone (was 236); grid starts about 50 px higher. F5 bib text 11 px, name column widened to 158 px.
- Also from the critique: 26.2 column muted to 80 % opacity.
- Skipped: moving sort and search behind a compact row on phone (domain 1 note, not a numbered fix).

### Controls and interactions (changes since loop 01; everything else in the loop 01 list still holds)
- Runner names in grid rows are now full names (hover title unchanged). Bib in 11 px beside it.
- **Gender** buttons: Women (or Men) clicked while that gender is still loading shows an overlay "Loading the women's results" / "Loading the men's results" and sets `data-app-state=loading` until drawn.
- **Did not finish (N men|women)** button: when it opens the group, the grid scrolls to put the group heading at the top.
- Grid tap/click on the sticky mile header row counts as the first visible row at that x; hover there shows that row's tooltip.
- Tap (touch, pen or coarse pointer) on a grid cell: selects the row, pins a tooltip with "Place N at this mile". A mouse click shows the tooltip only while hovering. Pinned tooltip: stays through Sort by / Find a runner / Previous / Next / Gender changes (repainted if the runner is still listed, otherwise removed), cleared by Escape or a tap on the page outside grid, chart, controls and runner bar.
- Phone (under 640 px) layout order: header, controls, sticky runner bar (name, gender and bib, Previous runner, Next runner), grid, stats and chart card. Desktop order unchanged (runner card then grid).
- Chart: off-scale bars are listed in one "Off scale: ..." line, not one label per bar.

### Failures
- None from tools this loop. My loop 01 reply was cut short by a stray background `cat` from a mistyped command; stopped it and nothing is running now.

## Loop 03

Published: https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17971671272520/2012USOlympicMarathonTrialsmilebymile (view LUID `fcff0392-7f1b-49e7-9881-e1f4bb115e1c`, republished). `.twbx`: `tmp/loop-03/marathon-mile-splits.twbx`; app copy `tmp/loop-03/app/`. Tested in local Chromium with a mocked Extensions API only; not re-run in Tableau Cloud. Re-ran my loop 02 local checks (DNF open and visible, phone pin/sort/Escape at three tap heights, Women clicked while loading, error state, search): all as before.

### Fixes
- **F4 (chart height):** H is now 150 px desktop and 132 px phone (was 190 and 168), T 32, B 42. Axis stays +-60 s with the "Axis cut at +-60 s" note. The off-scale line still clears the top gridline. Runner card is 304 px tall on desktop (was 344), so the grid starts about 40 px higher.
- **F6 (blank frame after search):** the frame is now `max-height: 560px` with no fixed height. It only has a fixed height while the skeleton shows (class `sk`, removed when the grid draws), so layout shift stays at 0. A one-runner search gives an 81 px frame. The empty and error boxes have a 120 px minimum.
- **F7 (26.2 column):** the 26.2 cells in grid rows are drawn at 60 % opacity (was 80 %), and the 26.2 bar in the chart at 60 %. Dashed outline and the "last 0.2 mile" legend key stay. I did not switch to a different baseline for that cell; the muting is enough and keeps one baseline for every cell.

### Critic recommendations: taken and left
- Taken: shrink frame on search (F6); trim chart height (F4); mute 26.2 (F7); lift axis and tick text (chart text, grid mile headers and grid header labels now 12 px in `#374151`, were 10 to 11 px in `#4B5563`); keep the winner pre-selected and the step buttons beside the grid on phone (unchanged).
- Left: controls over the External budget of 0-1 filters (Gender, Sort and Find a runner all answer the brief's question and the tests use them; the default view needs none). Title is a topic label (the style guide sets the title; the deck carries the finding). Phone stats and chart sit below the grid (the sticky bar above the grid names the runner and steps through; moving the card above would push the grid off the first screen). Phone grid rows are 6-7 px (the style guide's phone overview; Previous/Next are the finger-sized path). Pale cells near the page tone are the "on pace" band by design (colour is never the only channel: tooltips, table view, row labels).

### Performance
- The first query was already as small as the first view allows: men only, 3 dimensions plus 27 per-mile splits, 111 rows, 35 KB. I timed it through the MCP server with `tools/call` timing only (tmp/mcp-time.mjs), so this is VDS plus the server hop, not the browser:
  - men wide query (shipped): 2.5, 2.3 and 2.2 s, 35 KB.
  - both genders, same query: 2.3 and 2.2 s, 105 KB (same time, so bytes are not the cost on this path).
  - men, 3 plain columns only (no calculations): 1.9 s, 6 KB. Men, one calculation: 1.9 s.
  - men long format (Number, Mile, Split Seconds), 2,708 rows: 3.3 and 2.6 s, 127 KB.
  So about 1.9 s is fixed overhead of any query on this path and the 27 calculations add about 0.3 s. Dropping columns would save almost nothing and the grid needs all 27, so I kept the query. A smaller first query is not available without drawing an empty grid. The browser's own query_time is not measured by me.
- `ready` is still set after the first paint of the men's grid and does not wait for the women's query. App file weight and API setup are unchanged (single `index.html`, library inlined). The app's own cost is dominated by the library file and the one query.

### Controls and interactions (changes since loop 02; everything else holds)
- Grid frame height now follows its rows (up to 560 px desktop, 240 px phone), so a search with few matches shows a short frame. Controls, tap, hover, keyboard and DNF behaviour are unchanged.
- Chart: shorter; 26.2 bar and grid 26.2 cells drawn at 60 % opacity.

### Failures
- None from tools this loop.
