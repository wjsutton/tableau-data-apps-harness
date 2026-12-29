# Concept B: one skyline, one magnifying glass

**Pitch:** One column a year: watch a skyline of half a million cases collapse to a floor, then magnify the floor and find measles standing up again.

## The seven decisions
1. **Mark:** one column is one year of reported cases (50 states and DC). In the state beat, one square is one state's years.
2. **One picture:** the national columns, learned once, then recoloured and rescaled (1m, then 20k, then 1.4k, back to 1m). One break: the state squares, because national columns cannot show "every state".
3. **Hook:** the skyline with a lens on its flat tail. What is in the almost-nothing?
4. **Turn:** "the vaccine ended it" is the obvious answer. Magnified, it came back in 1989 to 1991, 2019 and 2026.
5. **Return:** the opening skyline again, now with the 2026 sliver ringed: back, and under 2% of an average pre-vaccine year. Then "your state", drawn as the opening picture (skyline plus lens).
6. **Components:** below.
7. **Loud voice:** Zilla Slab headline with one red word; a giant lens. Off-white page, ink and grey data, one crimson used for what the words are about.

**Scroll, not steps or one page:** the point is a change of scale on the same columns. Scrolling lets the reader trigger it and see the old skyline stretch. A single page would have to show two scales side by side, which reads as two charts.

**What the original is used for:** "what happened in my state, and when did it drop". The state squares answer the second for all 50 at once; the state picker answers the first.

## Title screen
- Name: Measles came back
- Hook: America once reported half a million cases a year. Then almost none. Look closely at the almost.
- Picture: columns 1928 to 2026, lens magnifying 1981 to 2026.

## Beats
| Step | Heading | Words say | Picture | Numbers, how counted |
|---|---|---|---|---|
| half | Half a million cases, every year | What a column is; average before the vaccine | All columns, 1953-62 in ink | 520,154: mean of yearly sums 1953-62, territories excluded (F1) |
| drop | Then came the vaccine | 1963, 1968; 2013-22 average | 1963 onwards in ink, vaccine lines, bracket on the floor | 308 (F2) |
| states | Every state fell off the same cliff | All 50 under a fifth | Tile map of 50 rate skylines | F7; cap 1,500 per 100,000, stated on chart |
| back | But it has come back before | 1983 to 1990; file is short | y to 20k, 1981-2022, 1989-91 red | 1,013 (F11), 17,619 (F12); 27,808 from OWID (web) |
| again | Quiet is not the same as gone | Eliminated 2000; 2019 | y to 1.4k, 1993-2022 | 65 (F29), 1,275 (F20), 71% New York (F32) |
| stop | And this data stops too soon | CDC 2025 and 2026 | Hollow dashed columns past a "data ends" line | 2,289 and 9,210 (CDC, web); "most since 1991" rests on OWID 1991 = 9,643 |
| answer | Back, but not to the old days | Answer to the question | Full 1928-2026 skyline, average line, 2026 ringed | 9,210 / 520,154 = 1.8% |

## What the reader can do at the end
One control: pick a state. Its yearly counts appear as skyline plus lens since 1981, with a sentence: average 1953-62, average 2013-22, worst year since 1981. Means over years with a figure. The data has no 2023 onwards by state, and the builder should say so on this screen.

Method note: reported cases, not infections; some states missing in some years; 1989 and 1990 short; vaccine timing fits but this file does not prove cause; CDC figures are a separate source.

## Chart rows (viz-chart-form)
| Chart | Question | Measure | Form | Comparison given up | Phone |
|---|---|---|---|---|---|
| Skyline (5 beats) | How bad, what changed, is it back | Cases a year | Columns, rescaled | Rates (population growth); late years invisible until magnified | Same, fewer year ticks |
| State squares | Did every state drop | Cases per 100,000 | Small multiples on a tile map | Exact values; peaks over 1,500; states side by side by rank | Same layout, taller tiles, short key; read as shapes |
| State skyline | How did mine fare | Cases | Columns plus magnified inset | Comparison between states | Same, lens smaller |

Forms: columns and small multiples.

## Components
| Component | Beat | Why |
|---|---|---|
| viz-scroll-story | all | rescaling the same columns |
| viz-transition | half to answer | columns keep their identity (keyed by year) |
| viz-chart-form | all | amounts over time |
| viz-small-multiples | states | every state's shape |
| viz-annotation | all | numbers on the marks |
| viz-explore | end | "my state" |

Turned down: heatmap (the original: pale colours hide the return); interactive map (no place question beyond "mine"); imagery, film, quotes (no checked source, and they would compete); dashboard (read once).

## Biggest risk
The rescale. A reader who misses that the axis changed from 1m to 20k could think 1990 or 2026 rivals the old days. Guards: "Zoom in 50 times" in the words, the axis labels, and the last beat returning to full scale. Second: the 2026 figures are not in the dataset and are drawn hollow for that reason; if Will rejects web figures, the story ends at 2019 and loses its news hook.

## Not checked
The sketch's state sentences (for example California 44,190 average) are computed in the sketch and are not in facts.json. No motion was viewed, only still shots. The full-screen explore section was shot only as page screens.
