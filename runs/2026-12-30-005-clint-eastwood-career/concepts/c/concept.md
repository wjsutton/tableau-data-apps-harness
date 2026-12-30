# Concept C: One square a year

**Pitch.** His whole life as 96 boxes, one per year of age, with a small square for each title; watch the cowboy and the cop sit high up and the Oscars sit below a line at 62, then put your own age on the same grid.

**Lens.** One life through the data, then the reader's own.

## The seven decisions

1. **Mark.** One small square = one title (77), sitting in the box for the age he turned that year. One box = one year of his life (96). Empty boxes are real: nothing before 25.
2. **One picture.** The grid never moves or changes shape. It recolours, gains Oscar dots, gains a line at 62, takes photos, then splits at the reader's age. Ten boxes to a row, so a row is a decade. Same on phone and desktop.
3. **Hook.** Four photos of one face, about 30, 46, 79 and 89: "You know the poncho and the .44 Magnum. Guess how old he was when the prizes came."
4. **Turn.** "He got better with age" is the obvious reading of the Oscars. Critic scores do not support it: 12 of his 18 titles scoring 90% or more came before 62.
5. **Return.** The four faces come back, each tied to its box on the grid. Then the reader's age goes on it.
6. **Components.** Below.
7. **Loud voice.** Zilla Slab headline; one huge Oswald number in the empty childhood rows on each beat (25, 19 of 21, 41, 11, 12, your own). Paper page, grey-ink data, one colour group per beat: rust, blue, teal, gold, red.

## Title screen

- **Name:** Clint Eastwood, one square a year
- **Hook:** as above
- **Picture:** four licensed photos in a row (2 x 2 on phone), greyscale, ages beneath
- **Way down:** See all his years

## Beats

Counted with `tools/csv_sql.py` on `data`; the F numbers are from `facts.json`. Age is release year minus 1930.

| # | Step | Heading | Picture | Numbers and how counted |
|---|---|---|---|---|
| 1 | all | 96 years. 77 titles. | All squares in ink, Rawhide bar over 30 to 35, "He died at 96" in the unused boxes. Big 25 | 77 rows (Q1); first at 25 (Q27) |
| 2 | known | The cowboy and the cop were mostly a younger man | Westerns rust, Dirty Harry blue, rest pale. Big 19 of 21. Two film lines (V5, V6) | 16 western (F48) + 5 DH (F33) = 21; 19 under 62 (`genre='Western' OR dirty_harry_series`, age < 62) |
| 3 | direct | At 41 he started a second job | Teal solid = directed and acted, teal outline = directed only. V2 | 40 directed (F52); first at 41 (F15) |
| 4 | prizes | No Oscar nomination until 62. Then 11. | Gold boxes with 11 dots, 4 filled; stepped line between 61 and 62 | F3, F4, F5 |
| 5 | critics | Critics had loved earlier work just as much | 90%+ titles black, line stays. Big 12 | 18 titles at 90+, 12 under age 62 (`critic_score_pct>=90`) |
| 6 | back | One man, four of his years | Photos in the childhood rows; their ages outlined and numbered in the grid. V4 | last title at 94 (Q28) |
| 7 | yours | Now put your age on his life | Box marked "you"; later titles red; nomination boxes still ahead turn gold | At 45: 46 titles after (`age>45`), all 11 nominations |

## What the reader can do at the end

Type an age (16 to 96) or step with minus and plus. The grid splits there and one sentence says what was still ahead of him. Two closing questions: which of your own boxes are you glad you filled, and what goes in the next one. Default 45 is applied on screen.

## Components

| Component | Beat | Why | 
|---|---|---|
| viz-annotation | all | Big number, line at 62, "you" box |
| viz-scroll-story | 1 to 7 | One grid through seven states |
| viz-transition | 1 to 7 | Same squares recolour in place |
| viz-imagery | title, 6 | The one showpiece: the same face at four ages |
| viz-quote | 2, 3, 6 | Film lines and interviews, both asked for |
| viz-explore | 7 | "What about me?", one control |

Turned down: small multiples (one grid already compares), stepper (paragraphs, not lines), bar or line charts of critic scores (a second picture to learn), film or sound, maps.

**Budget note.** Four quotes, one more than `viz-quote` allows: the user asked for both film quotes and interviews. The two film lines are set small. If one must go, drop V4.

## Chart row

| Question | Measure | Form | Comparison given up | Phone |
|---|---|---|---|---|
| What came at each age of his life? | Titles per year of age | Calendar grid of 96 boxes, unit squares | Exact totals per decade, and critic scores as values (only the 90%+ group shows) | **Same**: 33px boxes, 14px squares, all 10 rows above the words. Short labels |

## User asks

| Ask | Met by |
|---|---|
| A1 career, early days to 90s | The grid itself, 25 to 94 |
| A2 lessons learned | Beats 5 to 7: what the record shows and does not, V4, the closing questions. Not phrased as rules; one life is not a rule |
| A3 westerns | Beat 2 |
| A4 Dirty Harry | Beat 2 |
| A5 film quotes | V5, V6 |
| A6 interviews | V2, V4 (V1, V3 unused) |
| A7 reflect on own career | Beat 7 |
| A8 free photos | Five downloaded, four used; credits and CC BY 2.0 link in the footer |

Unused: the 1976 group shot (`josey-wales-publicity-1976.jpg`); the solo 1976 picture is used instead.

## Caveats the app must keep

Critic score source and date unknown. 11 titles unscored, mostly early, so the 12 of 18 split leans on later-assigned scores for old films; as a rate it is 12 of 39 scored before 62 against 6 of 27 after. The line at 62 is chosen from the result (it is where the first nomination falls). Release year, not filming year.

## Biggest risk

The grid is a calendar, not a chart: the squares are small and sparse, so a quick reader may see a pleasant pattern and miss each beat's point without the big number and colour. Critic scores show only as a 90%+ group, and the Dirty Harry scores (89% first, none later above 69%) are not told at all.

## For the Builder

- Handle ages under 25 (nothing yet), under 20 (the big number would sit on the "you" box, so hide it or move it) and 94 to 96 (0 titles to come: needs a kind sentence).
- Sketch has no tooltips. Each square should name its title, age and role on tap, with a box-level tap target on phone.
