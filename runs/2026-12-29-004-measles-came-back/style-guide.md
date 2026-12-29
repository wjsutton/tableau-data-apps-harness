App title: Measles came back

# Style guide

## Summary
A scroll story about reported measles cases in the United States, 1928 to 2026, for a general reader who has heard it is back.
One mark, a square for one state in one year, lies as a wall (colour = rate), stands up as yearly columns (height = cases, each state keeping its rate colour), stretches to show the return, and pulls back out.
It is a makeover of the Our World in Data heatmap "Vaccines reduced measles cases across US states", ending on the reader's own state.

## Layout
Scroll story (`Kit.story`, `data-form="scroll"`): title screen, seven beats, method and sources.
- **Desktop:** words in a column about 340px wide on the left, pinned chart filling the rest to the full screen height. Chart is never boxed or shrunk.
- **Phone (390px):** chart pinned on top (about 62% of the screen), words pass under it. Never sideways scroll.
- **Title screen:** name, hook, the wall (no axis, no key), cue. Desktop: name and hook top left, wall full width in the lower 60%. Phone: wall turned (states across, years down).
  - Name: Measles came back
  - Hook: You've heard it's back. Back from what?
  - Cue: One square, one state, one year. Darker means more measles.
- **After the last beat:** method and sources, one column, at most 640px.

## Beats
Words here are summaries; the app holds the final text.

| Step | Heading | Picture | Words and labels |
|---|---|---|---|
| cliff | Before the vaccine, America reported half a million measles cases a year | Squares fall into one column a year, 1928 to 2022, height = cases (50 states and DC), y 0 to 1m, each slice in its state's rate colour. Bracket over 1953 to 1962 with "520,154 a year" set large [F1]. Lines "first vaccine, 1963" and "better vaccine, 1968". Floor label "308 a year, 2013 to 2022" [F2]. | Rate down about 4 in 10 between 1933-42 and 1953-62, then by more than 9 in 10 to 1968-77 [F3 to F5]. |
| wall | All 50 states fell to under a fifth of their old rate | 50 state rows, 1928 to 2022, colour = rate. Picked state outlined in blue. | Where rows are named, selecting a row makes it yours; turned wall says the choice comes at the end. [F7] |
| back | Measles has come back before: 27,808 US cases in 1990 | 1981 to 2022, y 0 to 30,000, "Stretched over 30 times". "27,808 nationally" on the 1990 dashed top, "17,619 in this data" smaller on the solid column. Dashed, hatched caps to the national counts for 1989 to 1991. | The data undercounts 1989 to 1991. [F37 to F39] |
| clumps | Rare isn't gone: in 2019, 71% of US cases were in New York | 1993 to 2022, y 0 to 1,400, New York's part of each column in ink, the rest crimson. "New York 911 of 1,275"; "declared eliminated, still 65". | What eliminated meant; this data can't say why. |
| now | In 2026 measles hit its highest count since 1991 | 1981 to 2026, y 0 to 30,000. "data ends 2022"; 2023 to 2026 as dashed, hatched columns; the 2026 column is wider, with a crimson outline, and a crimson level line runs from its top back to 1991; 9,210 set large over it. "Scale: back up to 30,000". | Elimination status lost, 17 November 2026; CDC kindergarten MMR coverage 95.2% to 92.4%, 95% generally considered needed. |
| answer | It's back, but at under 2% of an average year before the vaccine | 0 to 1m, 1928 to 2026, average line at 520,154, 2026 ringed. | 1.8% [F44]. |
| yours | State: measles fell from 1 in N people a year to 1 in N by 2013-22 (or to none reported) | Picker. The state's rate columns, 1928 to 2022, blue, "first vaccine, 1963"; 1981 to 2022 magnified on its own scale, 1990 and the highest year since 1981 labelled. | Rates as "1 in N" people for 1953-62, 1990 and 2013-22, then how the state compares with the middle state before the vaccine. |

Method and sources: reported cases only; "none reported" may mean no report was sent; hatched means no figure; DC has no rate, so it is grey in the columns and not in the wall; territories are left out; 2023 to 2026 and the 1989 to 1991 totals are national counts from Our World in Data and the CDC; coverage from the CDC; 95% level and lost status as reported by CNBC. Credit: Our World in Data (Saloni Dattani and Fiona Spooner, CC BY 4.0), with data from Project Tycho, CDC and the US Census Bureau. A makeover of "Vaccines reduced measles cases across US states".

Style exception: loose-number @ cliff: the chart label directly under 520,154 says it is cases a year, on average, 1953 to 1962.

Style exception: beat-words @ yours: the reader's own answer needs three periods and a yardstick, each in plain counts.

## Components
| Component | Beat | Why needed |
|---|---|---|
| `viz-scroll-story` | all | one picture in seven states, a paragraph each |
| `viz-transition` | cliff to answer, yours | the reader must watch the same squares travel to believe the small columns are small |
| `viz-annotation` | all | labels, brackets, key |
| `viz-chart-form` | all | amounts and rates |
| `viz-explore` | yours | "what happened in my state?" |

Turned down: maps (place is not the story), imagery and sound (the wall is the picture), quotes (no checked quote), small multiples (state shapes are not the question), stepper (needs paragraphs), dashboard (read once).

## Charts
| Beat | Question | Measure | Form | Comparison given up | Phone choice |
|---|---|---|---|---|---|
| title | What is this? | rate | wall | every value | Simplified: turned, states across, years down, no names. Too wide otherwise. |
| cliff | How many, and when did it drop? | cases a year | columns | which state | Same: upright columns read at 390px. Fewer year ticks. |
| wall | Did every state fall? | rate per 100,000 | heat map | exact values | Simplified: turned, years down. CA, NY, TX, WY named across the top; tap for any state's name and rate. 50 names don't fit. |
| back | Has it come back? | cases a year | columns | long history | Same. 1983 and 1990 labelled; 1989 and 1991 caps on tap. |
| clumps | Where was it? | cases a year, New York's part | stacked columns | other states | Same, same labels. |
| now | How high is it now? | cases a year | columns | state detail | Same. 9,210, 2,289 and 9,643 labelled; 2023 and 2024 on tap. |
| answer | How does that compare? | cases a year | columns | reading the small years | Same: ring and both numbers. |
| yours | What about my state? | rate per 100,000 | columns + magnified tail | other states | Same: picker above, tail strip below the columns, not over them. |

Two forms in all (heat map, columns). No beat takes a different chart on phone.

## Colours
One meaning each, the whole way through.
- Page background: #f7f3ec.
- Text and headings (ink): #211a1d.
- Soft text for notes and axis labels: #5d5358.
- Gridlines and hairline rules: #ddd5cb.
- Decoration: #e2ded6 = none reported (wall only), #efb49a = under 1 per 100,000, #e07a64 = 1 to 10 per 100,000. The pale end of the rate scale, which may sit below 3:1; order, key and tooltip carry them.
- Data: #c4414b = 10 to 100 per 100,000.
- Data: #99213f = 100 to 500 per 100,000. Also the hook and progress bar.
- Data: #5e1b39 = over 500 per 100,000.
- Data: #858a8f grey = cases not coloured by a rate: the District of Columbia in the rate columns, and on clumps every place but New York.
- Data: #1f5fa8 blue = your state (wall and state view only). In the wall its row keeps the rate colours, with a blue outline and its name in blue.
- Data: #211a1d ink fill = New York, in the clumps beat only.
- Decoration: #8f858a diagonal hatch = no figure for that state and year.

The five rate colours mean the same in the wall and in the columns. On cliff, back, now and answer each column stacks its states by rate, darkest at the foot, DC on top; a 1px page-colour line parts two rate bands where both are thick enough, and states within a band merge.

Other marks:
- **Dashed outline with crimson (#99213f) hatch** = a national figure from outside this file (1989 to 1991 tops, 2023 to 2026). Nothing else is dashed. On the answer beat, where the columns are a sliver, the outline has no hatch. The 2026 column's thicker crimson outline marks the news; on that beat the 1989 and 1990 tops have a grey outline.
- **Solid crimson level line with a dot** = the 2026 count carried back to 1991 (now beat only).
- **Ring (solid ink circle)** = look here: 2026 in the answer beat only.
- **Solid ink line** = a marker in time or an average, always labelled.
- **Bracket** = the years an average covers.
- No fades.

**Position and size.** Wall: across = year, down = state in alphabetical order; square size means nothing. Columns: across = year, height = cases from zero; slices are sorted by rate (on clumps: New York at the foot, the rest alphabetically). State view: height = rate per 100,000 from zero.

## Type
- Headlines: Zilla Slab 700. Name clamp(46px, 8.4vw, 124px); hook clamp(28px, 3.4vw, 50px) crimson; beat headings 32px desktop, 24px phone.
- Reading and labels: Inter. Paragraphs 18px/1.5 desktop, 17px phone. Chart labels 13px (12px minimum, state names). Big numbers (cliff and now only): Zilla Slab 700, 46px desktop, 28px phone.
- Figures: thousands commas; rates to one decimal (two below 0.1).

## Motion
Squares are drawn on a canvas (about 4,800) with labels, axes and notes in SVG over it. A move takes 700 to 900ms, position first, colour with it, labels fading in when the squares land. Moves play when the words reach their line; scrolling back gives the same picture. Reduced motion: each beat has its own still chart. Nothing loops.

## Interactions
- Hover or tap a wall square: state and year, cases, rate (three lines). "No figure" and "none reported" said in words. A tap picks the nearest square; tapping a row makes it "your state".
- Hover or tap a column: year, cases, and where a national count differs, that count.
- On a turned wall a tap reads a square and picks nothing. Each chart that responds says so: "Tap or hover a square for its state and year", "Tap or hover a column for its year".
- Keyboard: Kit reading order, arrows move by year in the wall.
- State picker labelled "Your state" on the last beat: the 50 states, California at first; "Back to California" shows once another is picked. It redraws the state view, the blue row on the wall, the sentence and the chart description together, and says the sentence aloud.
- No other controls.

## Accessibility
Each chart has a name and a sentence of what it shows at that beat, true for the pick. "None reported", "no figure" and outside figures differ by pattern or outline as well as colour. Keys name every colour on the beat.

## Loading, empty and error
- Loading: the title and hook show at once; the wall's space is held at its final size with "Loading the measles figures".
- Empty (a state-year with no figure): hatched square, tooltip "No figure for this year".
- Error: "The measles figures didn't load. Reload the page to try again." in the chart's place; words stay.
