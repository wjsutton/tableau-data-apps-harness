App title: Old Meets Young

# Style guide

## Summary

- A calm, editorial explainer: one finding, told with two crossing lines, then handed to the reader so they can find their own country.
- Finding: the world has had more people aged 65 and over than under-5s since 2019 in this data (808 million against 654 million in 2023), and 130 of 237 countries have crossed too. Country picker, defaulting to Ecuador (the typical country), shows the same two lines for anywhere.
- Warm cream page, teal for the over-65s, orange for under-5s, one blue for the reader's own pick. Serif headings, plain sans body. Direct labels, no legends where a label will do.

## Story choice (logged also in build-log.md)

Candidate 1 (the crossover) leads: it fits the audience's top question ("when did old people outnumber small children, in the world and in my country?") and the picker answers questions 1, 2, 3 and 7 together. Candidate 3 (Japan against the Central African Republic) becomes the age-mix strip under the picker. Candidate 2 (children's shift to Africa) is the last section. Candidates 4 and 5 are dropped: the first is less new, the second is one country.

## Words and caveats that travel with the claims

- Headline: "Since 2019 the world has had more people aged 65 and over than children under 5". Beside it, always: "In this data. The web source dates it 2018, a different set of estimates." Never "retired", "workers", "census", "forecast", "children" for under-5s (card.json `avoid`).
- Every figure is an estimate. Footer credit: "UN, World Population Prospects (2024), processed by Our World in Data. The source is identified, not confirmed; the UN's own re-use terms were not found." Plain wording for the reader: "Source not fully confirmed."
- "Countries" means the 237 countries and territories with an ordinary country code. Rankings and "typical country" use the 161 with at least 1 million people. Regions and groups are never added to countries.
- No forecast: the data ends in 2023. Say "estimates up to 2023" under the title.
- Under 15 = Under-5s plus Ages 5-14. Share = band over the sum of the five bands. Say so in a short note under the age-mix strip.
- UK-style "by 1950" caveat: where a country is already crossed in 1950, show "already in 1950, the first year in the data", never a crossing year.
- Small places (under 1 million): the picker lists them, but a note appears on selection: "A small place, so shares move on a few people."
- Do not claim "oldest" without "by share"; Japan is 29.5% aged 65 and over, highest of 161 countries with at least 1 million people (F20).

## Layout

Max width 1080 px, centred, 24 px side padding. Fixed heights set in CSS before data arrives.

Desktop (>= 900 px), top to bottom:

1. Header band: title "Old Meets Young" (serif 40 px), one-line deck "Estimated people by age group, 262 places, 1950 to 2023", then the finding as the page's h1-level sentence (serif 28 px) with the two big numbers beside it in a pair of stat blocks: 808 million aged 65 and over, 654 million under 5, both labelled "2023, estimate".
2. Section A, "The world": line chart, 1080 x 380. Over-65s (teal) and under-5s (orange), millions of people, 1950 to 2023. Dashed vertical at 2019 with label "Lines cross, 2019". Direct end labels. Peak marker on under-5s: "Peak 698 million, 2017". Note: the 2018 vintage caveat.
3. Section B, "Your country", two columns:
   - Left (control panel, 300 px): `Choose a country` select (237 countries, A to Z, default Ecuador); five quick buttons (World, Japan, Ecuador, Central African Republic, Italy); radio pair "People" / "Share of population". Underneath, a generated sentence for the pick (crossover year or "not yet", 65+ share and under-15 share in 1950 and 2023).
   - Right: same line chart for the pick, 760 x 340, teal and orange for the two age groups, so meaning stays constant. The pick is named in the chart title. World shares appear as dotted grey reference lines in Share mode only.
   - Below, full width: age-mix strip, 1080 x 150. Three horizontal 100% bars for 2023: your pick, the world, the median country (Ecuador is that country, so when Ecuador is picked the third row reads "Median country" and is the same bar; say so in the label). Segments: Under 15, 15 to 24, 25 to 64, 65+. Segment labels inside when wide enough, else above.
4. Section C, "More countries every decade": step-free line, 1080 x 280. Number of the 237 countries where 65+ exceeds under-5s, 18 in 1950 to 130 in 2023, labelled at both ends, with a 237 ceiling line. The picked country's crossover year drops a blue tick on the x axis.
5. Section D, "Where the world's young people live": two horizontal 100% bars (1950, 2023), the six UN continents, share of under-15s. Africa 10.9% to 28.8%, Europe 5.7% in 2023, Asia 54.2%. Labels inside segments, direct. Note that these are shares: Africa's share of the young rose, and the count of under-15s there is 583,925,019 in 2023.
6. Footer: credit, "Estimates, not counts", "Source not fully confirmed", note on regions (UN scheme, adds to world).

Phone (< 600 px), one column, 16 px padding:

- Header shrinks (title 30 px, finding 22 px); the stat blocks stack side by side as two small cards.
- Charts go full width with fixed heights: A 300, B 300, strip 220 (bars stack vertically with labels above), C 240, D 200. Axes: fewer ticks (1950, 1990, 2023). End labels sit above the line ends, not beside.
- The picker is sticky at the top of Section B only (not the page). Quick buttons wrap to two rows, each 44 px high.
- Tap a chart to place the readout; a visible "Year" slider under each line chart does the same with a thumb of 44 px.
- No horizontal scroll at 320 px. Any data table is in a region with `tabindex=0`.

## Charts

All hand-built SVG. Each has `role="img"`, `aria-label` and `aria-describedby` pointing at a one or two sentence description; a visually hidden data table in the same section. Description text updates with the selection.

- A, B: two-series line, y from 0. Lines 3 px. Readout on hover, tap, or arrow keys when the chart has focus: vertical rule plus a small card "2005: 65+ 480 million, under-5s 640 million". Esc clears.
- Strip: stacked 100% bars, each segment carries `data-bar-value` (share in per cent), baseline zero.
- C: line plus area-free, y from 0 to 237.
- D: stacked 100% bars with `data-bar-value`.

## Colours

- Page background: #FAF8F4
- Panel: #FFFFFF
- Text: #1F2328
- Text: #565B63
- Rules and gridlines: #D9D4CB
- Data: #0B6E69 (aged 65 and over, teal)
- Data: #B84A00 (under-5s, orange)
- UI: #1D4ED8 (the picked country's tick on chart C)
- Data: #6A4C93 (15 to 24, purple)
- Data: #7D7D7D (25 to 64, and world reference lines; labels on it are black)
- UI: #1F2328 (buttons and selected state fill, white text on it)
- Focus: #1D4ED8
- Decoration: #EFEAE0 (alternate section band)

Strip segment fills: Under 15 #B84A00, 15 to 24 #6A4C93, 25 to 64 #7D7D7D, 65+ #0B6E69. Region bars use one accent: Africa #B84A00, the other five continents #7D7D7D, separated by white gaps and direct labels, not colour alone. Text on segments is white or black, whichever contrasts more.

## Type

- Headings: Georgia, "Times New Roman", serif. 40 / 28 / 20 px.
- Body and labels: system sans (`-apple-system, "Segoe UI", Roboto, Arial, sans-serif`), 16 px body, 14 px notes (never below 14), 13 px axis ticks only inside SVG.
- Numbers in stat blocks: 44 px serif, tabular figures.
- Line height 1.45. Notes colour #565B63.

## Interactions

- Country select: native, labelled "Choose a country". Changing it redraws B, the strip and the sentence, and moves the tick on C. Quick buttons set it too (they are toggle buttons, `aria-pressed`).
- Radios "People" and "Share of population": switch B between counts and shares. Share mode shows the world's shares as dotted references.
- Chart hover, tap, arrow keys (Left, Right, Home, End), Esc: year readout on A and B.
- Section D: radio "Under 15" / "65 and over" to change which band's regional share is shown (1950 against 2023 each time).
- No auto-play, no animation beyond a 150 ms redraw; honours `prefers-reduced-motion`.

## States

- Loading: the finding sentence, stat blocks and chart frames are in the HTML at their final size; chart areas show a pale #EFEAE0 block with "Loading estimates". `data-app-state=loading`.
- Empty: a country with no rows can't occur, but the sentence area says "No figures for this place." and charts show "Nothing to draw."
- Error: a boxed message in the chart area: "The figures did not load. Reload the page, or open the workbook again." with a Reload button; `data-app-state=error`.
- Small place: note as listed under caveats.

## Data notes for the Builder

- First paint needs only: World rows (74), the 2023 list of countries for the picker (237 rows, Entity and Ages columns), and the picked country's rows (74). Section C (all countries by year, about 17,500 rows) and Section D (six continents, 1950 and 2023) load after first draw.
- A country is an Entity with a Code that is not `OWID_*` or `UN_*` and not blank: 237. Continent bars use the six UN continents only.
- Totals are the sum of the five bands. Never add across Entity.
- Any new number in words needs a Fact; the Ecuador sentence is covered by F43 to F49, the world by F3 to F14.
