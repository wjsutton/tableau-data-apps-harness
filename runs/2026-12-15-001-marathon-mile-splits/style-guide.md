# Style guide: USA 2012 Olympic Marathon Mile Splits (remake)

**Summary (3 lines).** A sticky control bar (runner search, gender filter, always-visible legend, jump links, click-to-pin caption) sits above everything so the two filters, the colour legend and the hidden interaction are never more than one screen-height away from whatever the reader is looking at. A field-wide stat strip and mini pace-by-mile trend answer "what happened, overall" in one glance; a Runner Spotlight panel and a progressively-disclosed, gender-grouped heatmap (Leaders always open, "All finishers" and "DNF" collapsed behind native `<details>`) answer "what happened to this one runner" and "show me everyone" without forcing a 6,600px scroll on every visit. Same navy-on-white/red two-colour palette and chart choices the critique praised (heatmap + bar), with a non-colour (hatch) cue added to the heatmap and every number traceable to `data-profile.md`.

All fix-by-fix reasoning lives in `references/original.md` — this file is the resulting spec.

## Data grounding (what's true, what's dropped)

Every number in the app must come from `data-profile.md`'s checked findings or a live `query-datasource` call at build time against `ea762c9f-7904-435e-9e77-4650e3fa745f` (`marathon mile splits data`). Specifically:

- Stat strip numbers = checked findings 1, 2, 3, 5, 6 verbatim (297 starters, 111 men/186 women; 237 finished/60 DNF, 23.4% men / 18.3% women DNF; Meb Keflezighi 2:09:08 / Shalane Flanagan 2:25:38; average finish 2:19:04 men / 2:44:53 women; 97.5% faded / only 6 of 237 negative-split).
- The "field average pace by mile" trend chart is **new** — at build time, confirm with `query-datasource` (`AVG(pace_seconds_per_mile)` grouped by `mile`, filtered `dnf = "False"`, split by `gender`) before shipping any number from it.
- The Craig Curley mile-26 callout (caveat 4: 16:15 split, bib `94M`, 2.5x the field's average pace) only appears in his own Runner Spotlight card, as a note next to that specific bar, not as a general "slowest mile" ranking claim.
- **Dropped entirely**: the original's "Conditions on the day" (temperature, wind) and "Course profile" (loop geometry, u-turn) blocks. Neither is backed by `data-profile.md` or the data source — the critique itself flagged them as unverifiable. Replaced with a one-line, dataset-only "About this data" statement (see Header).
- `place` is a within-gender rank (caveat 1) — every surface that shows it says "(within gender)" or groups by gender structurally.

## Layout — desktop (~1280px+ canvas)

Top to bottom, single column, max content width ~1100px centered:

1. **Header.** USATF-style wordmark/title "USA 2012 Olympic Marathon Trials: Mile-by-Mile Splits". One-line dataset description taken directly from `data-profile.md`'s subject line ("Mile-by-mile split times for every runner in the USA Track & Field 2012 Olympic Marathon Trials — men's and women's races both included, distinguished by gender"). Small "rebuilt from an original by Will Sutton" credit, not a full prose paragraph.
2. **Stat strip.** 5 stat tiles in a row (wraps to 2+3 under ~900px): Starters (297 · 111♂/186♀) · Finished vs DNF (237 finished · 60 DNF — 23.4% ♂ / 18.3% ♀) · Fastest (Meb Keflezighi 2:09:08 ♂ · Shalane Flanagan 2:25:38 ♀) · Average finish (2:19:04 ♂ · 2:44:53 ♀) · Pacing (97.5% of finishers faded in the back half; only 6 ran a negative split). Each tile: big navy number, small gray caption underneath.
3. **Field pace-by-mile trend.** One compact (~140px tall) line/area chart, x = mile 1–26.2, two lines (navy = men, red = women) of average pace per mile across all finishers. Caption: "The field's average pace, mile by mile — both groups slow through the back half." This is the macro view; the heatmap below is the micro view, same story at the individual level.
4. **Sticky control bar** (CSS `position: sticky; top: 0`, own background, subtle drop shadow once scrolled past its natural position). Single row on desktop, in this order:
   - **Find a runner** — searchable combobox (`<input role="combobox">` + listbox of 297 names), `aria-label="Find a runner by name"`, placeholder "Search 297 runners…". Selecting a name sets the one shared "selected runner" state (same state the grid's click sets).
   - **Gender** — 3-button segmented control, `aria-label="Filter by gender"`: "All" (default) / "Men" / "Women". Filters the heatmap sections and narrows the combobox's candidate list; does not change the stat strip or trend chart, which are always field-wide and labelled as such.
   - **Legend** — two swatches, always visible: solid navy square "Faster than that runner's own average pace", solid red square with a diagonal hatch overlay "Slower than that runner's own average pace". The hatch is drawn on the swatch too, so the swatch itself teaches the non-colour cue.
   - **Jump links** — "Leaders · All finishers · All 60 DNF" as a row of small pill buttons/anchors, each `aria-label="Jump to ⟨section⟩"`. Clicking "All finishers" or "All 60 DNF" opens that `<details>` section (see below) if closed, then scrolls to it.
   - **Caption** — one line, always visible: "Click any runner's name to see their full pace breakdown above." (states the click-to-pin behaviour explicitly, not just hover).
5. **Runner Spotlight panel.** Bar chart (one bar per mile 1–26.2, sorted left to right by mile number) for the selected runner (default: Meb Keflezighi), coloured navy/red against *that runner's own* average pace, with a dashed reference line at their average pace labelled "Average pace per mile: M:SS". Axis note directly under the chart (fix F5): "Axis starts above 0:00 — bars show variation around this runner's own average pace, not from a zero baseline." Beside the chart, an info card: Name · Gender · **Finishing Place (within gender)** · Finishing Time. If the selected runner is a DNF, the card instead reads "Did not finish — last recorded at mile N" and the bar chart stops at their last mile, unpadded. If the selected runner is Craig Curley, an extra note line appears under the chart: "Mile 26 (16:15) is the slowest single split in the dataset — more than 2.5x the field's average pace. He finished, so this almost certainly reflects a stop, not his running pace."
6. **Leaders (always open).** Same heatmap component as below, pre-filtered to the top 10 men + top 10 women by finishing place (20 rows), grouped under "Men" / "Women" sub-headers (anchor targets for the "Leaders" jump link). This is what a 30–90s visitor sees without opening anything: the race-wide fading pattern plus the actual winners.
7. **`<details id="all-finishers">` "Show all 237 finishers"** (closed by default). Opening reveals two blocks, "Men — 85 finishers" and "Women — 152 finishers" (anchor targets), each the full heatmap grid for that gender sorted by place ascending. Columns: Name (click target) · Time · Pace · mile columns 1–26 + 26.2.
8. **`<details id="dnf">` "Show 60 runners who did not finish"** (closed by default). Opening reveals "Men — 26 DNF" / "Women — 34 DNF" blocks, each runner's row truncated at their last completed mile (grayed-out/empty past that point — the original's praised "honest truncation", kept as-is), sorted by last-mile-reached descending.
9. **Footer.** "Data: USA Track & Field 2012 Olympic Marathon Trials results, via Will Sutton's original Tableau Public viz" with the source URL from `data-profile.md`, plus a small credit line for this rebuild.

Heatmap cell contents (desktop): no in-cell text, just colour + hatch. Row hover/focus: full row background tints light gray, a small chevron (›) fades in to the left of the name as a clickability affordance, cursor becomes a pointer.

## Layout — phone (~390px canvas)

- Header: title wraps to two lines, description shortened to the same sentence at smaller size.
- Stat strip: 2-column grid (3rd row has 1 tile centered).
- Trend chart: full width, same height, x-axis labels thinned to every 4th mile.
- Sticky bar: stacks to two rows — row 1 is the Find-a-runner combobox (full width); row 2 is Gender segmented control + a single "ⓘ" icon button (`aria-label="Show legend and help"`) that expands the legend + caption + jump links as a small popover beneath the bar on tap, so the sticky bar itself stays under ~110px tall. The popover, once opened, stays open until tapped again or a selection is made — it's not a one-off tooltip.
- Spotlight panel: chart and info card stack vertically (chart first, full width; card below as a 2-column key/value list).
- Heatmap (Leaders / All finishers / DNF): the name+time+pace columns stay fixed (`position: sticky; left: 0`) while the 27 mile columns scroll horizontally inside their own scroll container; a soft right-edge gradient plus the caption "Swipe for all 26 miles →" indicates there's more. Cell width shrinks to ~22px, row height stays ≥32px for a comfortable tap target. Tapping a cell (not the name) opens a small inline tooltip bubble anchored to that cell (mile, time, pace, faster/slower) since there's no hover on touch; tapping elsewhere dismisses it. Tapping the runner's name does the "select this runner" action (same as desktop click), not the cell tooltip.
- `<details>` sections: `<summary>` rows are full-width tap targets with a trailing chevron that rotates open/closed.

## Charts

| Chart | Type | Why |
|---|---|---|
| Field pace-by-mile trend | 2-line chart (men navy, women red), light dashed gridlines every 5 miles | Small, fast-reading macro view of the same "everyone fades" finding the heatmap shows at the individual level — answers Domain 1's "compact field-level summary" recommendation directly. |
| Runner Spotlight | Vertical bar, one bar per mile, navy/red vs that runner's own average, dashed average-pace reference line | Kept from the original (not criticised) — correct chart for a 26-value per-mile breakdown; axis-note added per F5. |
| Heatmap ("Leaders" / "All finishers" / "DNF") | Row-per-runner x column-per-mile matrix, binary navy/red + hatch fill, no in-cell text | The critique scored this 8/10 as the right fit for 297 runners x 26 miles (Domain 3) — kept unchanged in chart type, only the surrounding structure (sections, legend placement, sort/grouping) changes. |

No new chart type is introduced beyond the trend line, which is a standard, uncontroversial choice (no pie/3D/radar/gauge anywhere, matching the original's clean record on this).

## Colours

Pulled from `scratchpad/tableau-public/original/viz.json` (the dominant colours actually used in the original, by frequency), kept as the only two "data" colours:

- **Navy `#0C2338`** — faster-than-own-average cells/bars, primary headings, nav/sticky bar background.
- **Red `#B5252D`** — slower-than-own-average cells/bars (+ hatch overlay), used sparingly as the only accent.
- **Charcoal `#1B1B1B`** / **dark gray `#333333`** — body text.
- **Mid gray `#787878`** — secondary text, axis labels, captions.
- **Light gray `#E4E4E4`** — gridlines, card borders, table row dividers.
- **White `#FFFFFF`** / off-white `#F7F7F8`** — page and card backgrounds.

Hatch pattern on "slower" cells: `repeating-linear-gradient(45deg, rgba(255,255,255,0.35) 0 2px, transparent 2px 5px)` layered over the red fill — visible as a subtle texture, not a colour change, so it survives grayscale/colour-blind simulation.

No other hues anywhere (men/women in the trend chart reuse navy/red, not a 3rd/4th colour) — keeps the original's disciplined 2-colour palette the critique scored 8/10.

## Type

Original used Tableau's own "Tableau Book"/"Tableau Bold" (not available in a browser) — nearest available system equivalent: `font-family: "Segoe UI", -apple-system, "Helvetica Neue", Arial, sans-serif`, regular weight standing in for Book, 600–700 weight standing in for Bold.

- Title: 26px/700, navy.
- Section headings ("Leaders", "Men", "Women", "All finishers", "DNF"): 16px/700, navy.
- Stat tile number: 28px/700, navy; stat tile caption: 12px/400, mid gray.
- Body/captions/axis labels: 13–14px/400, charcoal or mid gray.
- Table/grid row text (name, time, pace): 13px/400 (600 for the selected/pinned row).

## Interactions

| Control | Accessible name | Behaviour |
|---|---|---|
| Find-a-runner combobox | "Find a runner by name" | Typing filters a 297-name listbox; selecting (click/Enter) sets the shared selected-runner state → updates Runner Spotlight, scrolls/opens the section containing that runner, highlights their row. |
| Gender segmented control | "Filter by gender" (buttons: "Show all runners", "Show male runners", "Show female runners") | Filters which gender block(s) render inside Leaders/All finishers/DNF; narrows combobox candidates; stat strip and trend chart stay field-wide (labelled as such) so filtering never looks like it changed a global number. |
| Jump links (Leaders / All finishers / DNF) | "Jump to leaders", "Jump to all finishers", "Jump to DNF runners" | Opens the target `<details>` if closed, scrolls it into view under the sticky bar. |
| Heatmap row (name) | `"⟨Name⟩, ⟨finishing place⟩ within gender, ⟨time⟩ — click for full breakdown"` | Click/Enter/Space sets selected-runner state (same as combobox); row gets a persistent highlighted outline until another runner is selected. |
| Heatmap cell | `"⟨Name⟩, mile ⟨n⟩: ⟨split time⟩, pace ⟨pace⟩, ⟨faster/slower⟩ than their own average"` | Hover (desktop) or tap (phone) shows exact mile/time/pace/delta — the detail the binary colour alone can't carry. |
| `<details>` summaries | "Show all 237 finishers", "Show 60 runners who did not finish" | Native disclosure widget — open/close via click or Enter/Space, no custom JS needed for keyboard support. |
| Info popover (phone only) | "Show legend and help" | Toggles the legend/caption/jump-links popover under the sticky bar. |

## Loading / empty / error states

- `<html data-app-state="loading">` while the first query runs: stat strip shows gray skeleton blocks, Spotlight shows a skeleton bar chart, Leaders shows 20 skeleton rows with a shimmer animation. Caption: "Loading 297 runners…"
- `data-app-state="ready"` once the first paint's data (stats + default Spotlight + Leaders) has drawn; the full "All finishers"/"DNF" data continues loading in the background behind a small "finishing up…" tag near those `<details>` summaries until it resolves, per the skill's fast/async guidance.
- Empty: if a search matches no runner, the listbox shows "No runner matches '⟨query⟩' — try a different spelling" plus a "Clear search" button; this is the only state that can realistically be empty, since Gender always has both options non-empty.
- Error: `data-app-state="error"` if `ds.queryAsync` rejects — full-width banner "Couldn't load race data from Tableau. [Retry]" in place of the stat strip, nothing else renders broken/half-drawn underneath it.

## Performance plan

- First paint needs only: the 8 field-wide stat numbers (already known constants from `data-profile.md`, no query needed), one query for the selected runner's 27 rows (default Meb Keflezighi), and one aggregated query for the 20 Leaders rows (`TOP 10 BY place` per gender) — all well under `target_query_s`/`target_load_s` from `harness/config.yaml`.
- The full 7,315-row dataset (for "All finishers" and "DNF" `<details>`) is fetched in one background query right after first paint, not blocking `data-app-state="ready"`.
- The field pace-by-mile trend chart's aggregated query (26 points x 2 genders = 52 rows) is small and can run alongside the Leaders query.
