# Style guide: Olympic Marathon Trials mile splits (remake)

**Summary**
1. Same story as the original, better told: a runner-by-mile grid coloured against each runner's own average pace, now with a diverging scale so size of surge or fade shows, and a selected-runner detail chart with a zero baseline.
2. Navy for faster, flag red for slower, a pale neutral at "on pace"; one dark-ink-on-light page, one outline accent for the selected runner.
3. Phone first: tap a runner for a details card with step buttons, gender control with a default, DNFs grouped, designed loading and error states.

Cites: brief = `brief.md`; orig = `references/original.md`; R1 = `references/1-dynamic-heat-maps.md`; R2 = `references/2-tables-rules-and-tips.md`; R3 = `references/3-highlight-vs-heat-map.md`; L = `harness/learnings.md`.

## 1. Story and layout (brief: fans on social; key question "how did pace change mile by mile, who surged or faded")

Top to bottom, one column, max width 1100 px, 16 px side padding on phone:
1. **Header**: title "2012 US Olympic Marathon Trials: mile by mile" and a one-line deck stating the finding, computed from data (for example "Most runners faded after mile 19; the leaders held on longest"). Source line "USATF, 2012 Olympic Marathon Trials, Houston" lives in a footer with the author credit (orig: keep footer, drop logo and the three intro paragraphs; fix).
2. **Controls row**: Gender (Men / Women, segmented buttons, default Men: 85 finishers vs 152, data-profile), Sort (Finish place / Biggest fade / Biggest surge), Runner search (text box, matches name or bib). Visible labels on each (L: labelled controls from the first build).
3. **Selected-runner panel** (default: winner of the chosen gender, Meb Keflezighi for men): name, place, finish time, average pace as a tiny stat row, then the pace chart (section 3).
4. **Grid** (section 2) with a legend directly above it.
5. **Footer**: source, credit "Original viz by Will Sutton", note on mile 26.2.

Rationale: orig leads with three text blocks before data; fix = finding first, context in a collapsed "About the race" disclosure holding the original's marathon, conditions and course text.

## 2. Grid: runner by mile (keep from orig, fix colour)

- Rows = runners in the chosen gender, ordered by sort control; columns = miles 1 to 26 plus 26.2.
- Cell value = pace deviation from that runner's own average, in seconds per mile: `dev = pace_mile - runner_avg_pace`, where whole-mile pace is `Split Seconds` and runner average is the mean of that runner's whole-mile splits (miles 1 to 26 only; data-profile caveat on 26.2).
- Colour: diverging, centred on 0, clamped at plus or minus 45 s (so one bad mile does not flatten the rest). Not binary: orig fix; R3 (continuous scale for magnitude) and R1 (intensity ramp where low values recede).
  - Faster (negative): `#0B2A4A` strong, through `#3E6FA0`, to `#B9CFE6` mild.
  - On pace (within 3 s): `#EFEDE8`.
  - Slower (positive): `#F2B9B0` mild, through `#D9503F`, to `#9E1B2D` strong (keeps the USATF navy and red of the orig).
  - Light centre on a light page, so "on pace" cells show as quiet gaps. Navy and red differ in lightness so the scale survives colour-blindness; also print the value in the tooltip, never rely on colour alone.
- Mile 26.2: convert `Split Seconds / 0.2` to per-mile pace, draw with a dashed outline and a thin gap before it, footnote "last 0.2 mile, scaled to a mile pace" (data-profile caveat; orig fix).
- DNF runners: cells stop at their last recorded mile; after it draw a small "x" glyph in `#6B7280` on the next cell and nothing after. DNF group sits below finishers under a heading "Did not finish (26 men)" collapsed by default, count from data (orig fix: DNFs mixed in the scroll).
- Row left block: short name ("M. Keflezighi"), full name on tap/hover; place; finish time; average pace. Right-align numbers, left-align names, units in the column header once (R2).
- Gridlines: no white 1 px lines on every cell; use 1 px gaps of the page colour only, no row rules (R2: subtle dividers). Cell size: desktop 18 x 10 px minimum, rows scroll inside a 560 px tall frame with sticky column headers (miles) and sticky left block.
- Selection: click or tap a row to select it; selected row gets a 2 px outline `#111827` and the panel above updates. Outline is the only accent (R1).
- Annotations: label only the biggest surge and biggest fade of the selected runner on the grid row (a small chip "mile 14, 31 s faster"), nothing else (R2: highlight outliers only).

Phone (under 640 px): rows under about 10 px cannot be hit by a finger (L). Keep the grid as an overview with 6 px rows, ignore tap-per-row, and instead show a "Runner details" card pinned under the grid with Previous and Next buttons (L: step up and down; pin from a button not the tap). Pagination or the search box finds a runner; the card holds the pace chart. Mile column headers show every 5th mile.

## 3. Selected-runner pace chart (keep from orig, fix axis)

- Chart: diverging bars per mile showing pace deviation from the runner's average, zero baseline always shown, same colour scale as the grid (orig fix: truncated axis 4:45 to 5:02 exaggerates; zero-based deviation is honest and answers "surge or fade" directly).
- Under the chart, a second thin line: actual pace in m:ss as small text labels at miles 5, 10, 15, 20, 26 only.
- Add a faint median line for the chosen gender's field at each mile, labelled "Field median" in the legend, not on the line (L: names in legend, not on lines).
- Y axis in seconds per mile, label "s/mile vs own average (faster below, slower above)" with clear up/down words. Axis range fixed at plus or minus 60 s unless the data goes past it; if it does, cut the bar, mark a break glyph and write the true value (L: outliers must not stretch a shared axis).
- Stats row above: Place, Finish time, Average pace (m:ss per mile), Fade (second-half average minus first-half average, in s/mile), Biggest surge. "Fade" is computed from miles 1 to 13 versus 14 to 26.
- Text summary of the chart for screen readers and the page: "Meb Keflezighi ran 4:57 per mile on average and slowed by 12 s per mile in the second half" generated from data (L: text summary of each canvas chart).

## 4. Typography

System-safe stack: `"Inter", "Segoe UI", system-ui, sans-serif`; tabular numerals on all times.
- Title 28 px / 700 (22 px on phone), tracking -0.01em, colour `#0B1F33`.
- Deck 16 px / 400, `#374151`.
- Section heading 13 px / 700, uppercase, 0.06em tracking, `#0B1F33` (echoes the original's small caps headings).
- Body and table text 13 px, minimum 12 px on phone; axis and tick labels 11 px minimum.
- Annotation chips 11 px / 600.
Contrast: all text at least 4.5:1 on its background.

## 5. Page colours and roles

| Role | Hex |
|---|---|
| Page background | `#F7F6F2` |
| Card background | `#FFFFFF` |
| Primary ink | `#0B1F33` |
| Secondary ink | `#4B5563` |
| Hairline / divider | `#E3E1DA` |
| Selection outline (single accent) | `#111827` |
| Control active fill | `#0B2A4A` with white text |
| Control hover | `#E6ECF3` |
| DNF marker | `#6B7280` |
| Error | `#9E1B2D` text on `#FBEAEA` |

Data colours are in section 2 only; do not reuse navy or red for UI chrome other than the active control.

## 6. Interaction

- Tap or click a row or cell: select that runner, update panel, tooltip on desktop hover: "Mile 14: 5:12, 18 s faster than his average. Place 3 at this mile" (running place at a mile = rank by cumulative `Time Seconds` within gender; include only if cheap to compute).
- Refresh the tooltip when state changes (selection, filter), not only on mouse move (L).
- Keyboard: grid rows focusable, arrow keys step runners, Enter selects; visible focus ring 2 px `#111827`.
- Sort changes animate row order over 200 ms and respect `prefers-reduced-motion`.
- Filters apply to grid and panel together; selected runner resets to the gender winner when gender changes.
- Always key by `Number` (bib), never by place, because place repeats across men and women (data-profile caveat).

## 7. Loading, empty and error states (L)

- Load order: first view only (wide query, one row per runner with per-mile columns via `SUM(IF [Mile]=n THEN [Split Seconds] END)`), then set `data-app-state` to `ready` after first paint; everything else loads after, with a retry (L: speed).
- Loading: skeleton grid (grey bars at row height) with the text "Loading the race data" and a thin progress bar; panel shows title and a placeholder.
- Waiting on secondary data: a small "Loading finish details" spinner inside the panel, not full-page.
- Empty: "No runner matches 'xyz'. Try a surname or a bib like 7F." with a Clear button.
- Error: message in the error style with "Retry" button and a short plain reason; never a blank page.
- Single-file `index.html` with the Tableau library inlined (L).

## 8. Accessibility

- Visible labels on every control, ARIA names for the grid (role grid with row/column headers), a text summary beneath the grid ("In the men's race, 79 of 85 finishers slowed in the last six miles", computed from data).
- Colour never the only channel: tooltip and details card give seconds and direction in words.

## 9. What not to carry over

USATF logo, the three paragraph header, binary colouring, truncated pace axis, hover-only detail, 297-row single scroll with unnamed DNF mix (orig table, drop/fix).
