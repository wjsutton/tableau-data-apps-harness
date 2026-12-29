# Concept A: one square, one state, one year

**Pitch:** One wall of squares holds every state's every year; it stands up into a cliff, stretches to show the comeback, then lies back down with today's count beside it.

## Seven decisions
1. **Mark:** one square = one state in one year, the same element all story (50 states and DC, 1928 to 2022). DC has no rate, so it joins only when squares stand as counts.
2. **One picture:** wall (rate) -> stacked columns (count) -> stretched columns -> two years side by side -> two 100% bars -> wall plus 2026 -> one state's row standing up.
3. **Hook:** "You've heard it's back. Back from what?"
4. **Turn:** the cliff looks like the end. Stretched 50 times, the flat line climbs (1990, 2014, 2019).
5. **Return:** the opening wall, with a dashed empty strip for what it cannot hold: 9,210.
6. **Components:** below.
7. **Loud voice:** Zilla Slab; the wall itself is the oversized thing. Off-white, oxblood rate ramp, one blue for the reader's state (California by default).

## Title screen
Name: Measles came back. Hook: as above. Picture: the wall, full width (phone: turned, years down). Cue: "One square, one state, one year".

## Beats
| Step | Heading | Picture | Numbers, how counted |
|---|---|---|---|
| wall | Every state had measles. Then the colour drained out. | Wall, rate ramp, 1963 line, California in blue | `case_rate` per state-year |
| stand | Half a million cases a year. Then almost none. | Squares stack, height = cases | Sum `case_count`, 50 states + DC, mean 1953-62 = 520,154; 2013-22 = 308 |
| zoom | That flat line isn't flat | 1981 on, scale 1m to 20k | 1983 1,013; 1990 17,619 (national 27,808, OWID); 2014 667; 2019 1,275 |
| sliver | Even 1990 was small beside a quiet year before the vaccine | 1945 beside 1990 | Lowest total 1928-62: 1945, 158,813; 9.0x 17,619; 5.7x 27,808 |
| clumps | Now it can strike in one place | 1958 and 2019 as 100% bars | Texas 81,933 / 702,030 = 12%; New York 911 / 1,275 = 71% |
| back | Back, but not to that | Wall plus dashed 2023-26, 9,210 | CDC to 17 Dec 2026 (data profile); /520,154 = 1.8%; /1,275 = 7.2 |
| yours | Now your state | Row lifts out and stands up as its rates | California 1953-62 303 (F15), 1990 22 (F14), 2021-22 zero (F19) |

## At the end
One state picker: the blue square-row changes on the wall, stands up, and the sentence updates. (In the sketch this is the last step, control drawn only; the app puts it after the story.)

## Asks
- A1 makeover of the heatmap: beat 1 is the heatmap, improved (late years still visible, gaps blank, zero distinct), then it moves.
- A2 article: background only; OWID credited.

## Components
| Component | Beat | Why |
|---|---|---|
| viz-chart-form | all | amounts and shares |
| viz-scroll-story | all | paragraph per state of the picture |
| viz-transition | all | same squares travel |
| viz-annotation | all | labels, key |
| viz-explore | yours | "my state" |

Turned down: maps (place is not the story), imagery and sound (the wall is the picture), quotes (no subject who spoke), small multiples, stepper (paragraphs needed).

## Charts
| Beat | Question | Measure | Form | Given up | Phone |
|---|---|---|---|---|---|
| wall, back | When and where? | rate | heat map | exact values | Same, turned: years down. Only CA, NY, TX, WY named; tap reads others |
| stand, zoom | How many? | count | stacked columns | states other than the picked one | Same, turned into bars |
| sliver | How big was the comeback? | count | two columns | trend | Same |
| clumps | Concentrated? | share | 100% bars | totals by size | Same, upright |
| yours | My state? | rate | columns | comparison with others | Same |

Three forms: heat map, columns, 100% bar.

## Biggest risk
About 4,800 moving rectangles: SVG may stutter on a phone or inside Tableau, so the Builder will likely need canvas, and the kit's marks, keyboard reading and stills then have to be rebuilt around it. Second: the file is short in 1983 and 1989-90, so the stretched beat rests on a printed caveat.
