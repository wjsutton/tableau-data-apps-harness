# Style guide: USA Track & Field 2012 Olympic Marathon Trial Mile Splits (remake)

**Summary (3 lines).** A single-runner hero chart you can switch with search, above a 297-runner x 27-split grid sorted by finishing time, so the late-race fade the original data shows (227 of 237 finishers slowed down) is both told in words and visible as a colour wash. The grid keeps a sticky header, sticky legend and sticky name column so neither is lost after one scroll, and every faster/slower cell carries a shape as well as a colour so the story doesn't depend on colour vision. Men's and women's trials are disclosed as separate races everywhere a combined "All" view could be misread as one ranking.

## What's being fixed

This is a `remake` of Will Sutton's original Tableau Public viz (critique score 72, "On the Right Track", ethics-capped from an uncapped 72 — i.e. the cap didn't bite further, but two Warning-tier ethics notes were raised). Full weakness-by-weakness mapping is in `references/original.md`. The short version: keep the two charts, the navy/red system, the Name + Gender controls, and the hover/click detail popup (all praised); fix the table's missing sticky header/legend, the color-only status encoding, the small row text, the never-stated headline finding, the missing search affordance for 297 rows, and the two ethics disclosures (non-zero axis, separate-race ranking).

## Layout

### Desktop (primary, ~1100-1400px content width)

1. **Header bar** — navy (`#0C2338`) full-width bar, white USATF-style wordmark/title left-aligned: "USA TRACK & FIELD · 2012 OLYMPIC MARATHON TRIALS — MILE SPLITS". No Tableau Public logo (not applicable to a data app); credit moves to the footer.
2. **Headline strip** — a single pale-navy banner directly under the header, full width, one sentence in large type stating the dataset's real finding (fixes Domain 2): *"Almost every finisher faded in the second half. Of the 237 runners who completed all 26.2 miles, only 10 ran miles 14–26 faster than miles 1–13 — 227 slowed down."* This is the first thing read, before any chart.
3. **Context strip** — the original's three short panels (What's a marathon? / Conditions on the day / Course profile), kept nearly verbatim (they were praised), as three equal columns under the headline strip. Collapsed by default into a single "About this race" expandable row on repeat/short visits is not needed at this width; they stay visible but are visually quieter (grey panel, smaller type) than the headline strip so they read as scene-setting, not the message.
4. **Hero module** — two-column: left ~70% is the per-mile pace bar chart for one runner; right ~30% is a stats card (Name search, Gender segmented control, Finishing Place — shown as both "N of 111 men" / "N of 186 women" *and* a disclosed note that it's not a combined rank, Finishing Time, DNF badge when relevant).
   - Above the bar chart, a one-line caption discloses the non-zero axis (fixes the E-DECEPTIVE-SCALE ethics note): *"Axis starts near the average pace, not zero, so mile-to-mile differences are visible — exact pace is labelled on every bar."*
5. **Grid module** — full width. Header row: "Each runner's marathon by mile split", a one-line instruction ("Hover or tap a block for detail; use arrow keys and Enter on a focused block"), a **search box** ("Find a runner…", fixes Domain 1), the Gender segmented control (synced with the hero module), and a disclosure line that only appears when Gender = All (fixes E-HIDDEN-ASSUMPTION): *"Men's and women's trials were separate races with separate rankings — shown together here, sorted by finishing time only."*
   - Below that: the grid itself. First column (name, time, pace) and the header row (mile numbers 1-26 + "26.2") are **sticky** (`position: sticky`) so they stay on screen through the full ~297-row scroll (fixes Domain 4's "no frozen header"). A compact legend chip (two colour swatches + the two in-cell shapes, see Charts below) is pinned to the top-right of the sticky header band, so it's visible at every scroll position, not just once at the top (fixes the other half of Domain 4, and the "legend doesn't repeat" half of Domain 6).
   - DNF runners sit in their own clearly labelled sub-section per gender ("Did not finish"), not interleaved by a fabricated finishing time, with a hatched-grey "no further data" fill from their last recorded mile onward rather than leaving cells blank or implying a slow mile that was never run.
6. **Footer** — credit line ("Original analysis and design: Will Sutton. Data: USATF 2012 Olympic Marathon Trials. Remade as a Tableau Data App.") plus the same caveats the data profile carries (place is per gender; final split is 0.2 mile).

### Phone (~375-430px)

- Header bar shrinks to a two-line title, no subtitle.
- Headline strip keeps the full sentence but at a smaller, still-prominent size (never truncated — this is the one sentence the design cannot afford to clip).
- Context strip becomes a single swipeable/stacked set of three short cards (one per topic), collapsed to a one-line summary with a "Read more" toggle each, so they don't push the hero chart below the fold entirely.
- Hero module stacks: bar chart full width first (horizontally scrollable if needed, but all 27 bars fit at a reduced width), stats card below as a two-column grid of label/value pairs.
- Grid module: the sticky first column (name) and sticky header row both still apply; the grid itself scrolls horizontally inside its own container so the page doesn't scroll sideways. Row height increases slightly on touch (see Type) for tap targets. Search box and Gender control stack above the grid, full width, before the disclosure line.
- Minimum tap target 40x40px for every control and every grid cell.

## Charts

1. **Hero bar chart** — vertical bars, one per mile (1-26 plus "26.2" labelled distinctly, since it is a 0.2-mile segment, not a full mile — its bar is narrower to show this visually, and its pace value is the harness-corrected pace (`split_time_seconds / 0.2`), never the raw 0.2-mile split time treated as a full mile). Colour: navy if that mile's pace is faster than the runner's own average pace, red if slower (kept exactly as the original — this pairing was explicitly praised and reused identically in the grid). Dashed reference line at the runner's average pace, labelled. Every bar keeps its exact pace value as a label (kept from the original; this is what let the critique step the axis-truncation ethics flag down to a Warning, and removing it would make things worse, not better).
2. **Runner detail popup** (hover = preview, click/tap/Enter = pin) — the same bar-chart shape as the hero chart, scoped to whichever runner's grid row was hovered/activated, shown as an inset card anchored near the cell and kept inside the viewport. Pinning one runner visually desaturates the rest of the grid to grey (kept from the original — a genuinely effective "find this runner" affordance) and highlights their row. Escape, a click elsewhere, or re-pressing the same cell clears it.
3. **Grid ("Each runner's marathon by mile split")** — 297 rows (sorted within two blocks: finishers by finishing time, then a separate "Did not finish" block per gender) x 27 mile columns. Each cell encodes two things, not one (fixes Domain 3's "binary encoding loses magnitude" and Domain 6's "color-only status"):
   - **Colour**: a continuous diverging scale from navy (faster than that runner's own average pace) through a neutral cream/grey midpoint (at their own average) to red (slower), so the *size* of the deviation is visible, not just its direction.
   - **Shape**: a small in-cell mark — a short upward tick for faster-than-average, a short downward tick for slower-than-average — so direction reads without colour at all. DNF "no data" cells get a diagonal hatch fill and no tick.
   - This keeps the navy/red hue pair (not red/green, so it was never the worst colourblind confusion) while fixing the two things the critique actually flagged: no magnitude, and no non-colour signal.

## Colours (hex, from the original workbook's own palette)

- Navy (faster / primary brand): `#0C2338`
- Red (slower): `#B5252D`
- Near-black text: `#1B1B1B`
- Secondary/meta text: `#787878`
- Tertiary grey (panel borders, DNF hatch): `#D9D9D9`
- Page background: `#FFFFFF`
- Panel/context background: `#F4F4F2`
- Headline-strip background: `#0C2338` at ~6% opacity over white, i.e. a pale navy tint `#E9EDF1`, with `#0C2338` text
- Continuous grid scale (diverging, 5 stops, navy → cream → red): `#0C2338` → `#5A7A93` → `#F4F1EC` (own-average midpoint) → `#C97B7E` → `#B5252D`
- Focus ring (keyboard navigation, all controls and grid cells): `#F2A71B` (gold, 2px solid) — chosen for contrast against both navy and white, distinct from the data palette so it never looks like a data colour

No red/green pairing is used anywhere; the only hue pair carrying meaning is navy/red, backed by the tick-mark shape and (on the grid) a continuous lightness ramp, so status does not depend on colour perception alone.

## Type

- Typeface: `Inter` (open-licence, close to the original's "Tableau Book/Bold" grotesque), with `system-ui, -apple-system, "Segoe UI", sans-serif` fallback. No webfont dependency that could fail to load silently — fallback stack matches `Inter`'s metrics closely enough that layout doesn't shift.
- Title (header bar): 22px / bold / white, uppercase, letter-spacing 0.5px.
- Headline strip sentence: 17px / semi-bold / `#0C2338`, line-height 1.4.
- Section headers ("Each runner's marathon by mile split", etc.): 15px / bold / `#1B1B1B`, uppercase, letter-spacing 0.3px.
- Context panel body: 13px / regular / `#333333`.
- Stats card labels: 12px uppercase `#787878`; values: 18px semi-bold `#1B1B1B` (Finishing Time slightly larger, 22px, as the single most-scanned number).
- Grid row text (name, time, pace): **14px** / regular, row height **28px** minimum (up from the original's estimated 10-11px text in an ~22px row — fixes Domain 5 directly) — tested to stay legible at typical embed/zoom levels for a general-public audience.
- Grid mile-number header: 12px / semi-bold, sticky.
- Minimum body copy size anywhere in the app: 12px; minimum interactive-control label size: 13px.

## Interactions

- **Find a runner** (search box, grid module): type-ahead text input, accessible name "Find a runner"; filters/highlights matching rows live, announces match count via an `aria-live` region; Enter scrolls to and pins the first match. Empty state: "No runner matches '<query>'. Try a different name or clear the search." — grid stays visible underneath, dimmed, rather than disappearing.
- **Name search (hero module)**: a combobox, accessible name "Name", same type-ahead pattern as the grid search but drives the hero chart + stats card; selecting a name also scrolls the grid to and pins that runner's row, so the two modules stay in sync (closer coupling than the original's separate parameter).
- **Gender control** (segmented buttons "All / Men / Women", accessible name "Gender", used by both hero and grid, kept in sync): instant filter, no page reload; shows/hides the per-gender-ranking disclosure line.
- **Grid hover**: previews that runner's detail popup near the cell; desaturates the rest of the grid; pointer-only, non-destructive (clears on mouse-out).
- **Grid click / tap / keyboard Enter or Space on a focused cell**: pins the same detail popup (stays until Escape, a click elsewhere, or re-activating the same cell); this is the touch- and keyboard-equivalent the original lacked (fixes the "pointer-dependent only" half of Domain 6).
- **Keyboard navigation**: grid cells are a roving-tabindex grid — Tab enters/exits the grid once; inside it, Arrow keys move focus cell-to-cell, Home/End jump to row start/end, Enter/Space activates (same as click). Every control (search boxes, segmented buttons, grid cells) has a visible focus ring (`#F2A71B`) and an accessible name a screen reader announces.
- **Sticky header + legend**: no click needed — scrolling the grid keeps the mile-number header, the sticky name column, and the legend chip on screen at all times.

## Loading, empty and error states

- `data-app-state="loading"` on `<html>` while the query runs: skeleton bars in the hero chart's place and skeleton grid rows (grey pulsing blocks, no real numbers), header/footer/context strip render immediately since they don't depend on the query.
- `data-app-state="ready"` once the first paint has real data in the hero chart and the grid's first screenful of rows.
- `data-app-state="error"`: if the query fails, the hero module and grid are replaced with a single centred message ("Couldn't load the race data. [Retry]") and a retry button that re-runs the query; header/footer/context strip stay visible so the page isn't blank.
- Grid search with no match: inline message as above, not a blank grid.
- A runner with no `mile_number = 26.2` row (DNF) never shows a fabricated finishing time; their stats card and grid row both show "DNF" plus the last mile they reached, never a blank or a zero.
