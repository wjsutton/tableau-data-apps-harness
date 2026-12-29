# Concept C: Born into measles

**Pitch:** Follow one birth year (California, 1953) through a life drawn in measles spots, watch them vanish, return and linger until she is 68, then draw your own.

**Lens:** one life among many. She is a birth year, not a real person, and the words say so.

## Seven decisions
1. **Mark:** a spot is reported measles in one year of her life: 1 per 10,000 people, then 1 per 100,000, then 1 case (beat 4).
2. **One picture:** a column of spots per year of age (phone: a row per year). It stretches, zooms twice, and returns whole.
3. **Hook:** ten columns of red spots, full screen. "You've heard measles is back. Did it ever really leave?"
4. **Turn:** the fall looks like the end. California reported cases every year from 1953 to 2020, including 20 years after elimination.
5. **Return:** her whole life, now with 2023 to 2026 blank and the national 2026 figure beside it. Then "What did you grow up with?"
6. **Components:** see table.
7. **Loud voice:** Zilla Slab, a huge "68", one red on warm off-white.

## Title screen
Name: Born into measles. Hook as above. Picture: her childhood's spots, no axis. Cue: "Follow one birth year: California, 1953".

## Beats (words are in sketch.html)
| Step | Heading | Picture | Numbers, and how counted |
|---|---|---|---|
| child | Born in 1953, she grew up with it | ages 0-9 | 70,179 cases and 572 per 100,000 (1953); 34,913 (1958). CSV rows, California |
| youth | At 10, a vaccine. By 15, it has collapsed | ages 0-24, same spots shrink | 1,636 (1968). 1963 and 1968 from CDC |
| back | At 37, it comes back | ages 25-46, spots ten times finer | 156 (1983), 6,664 (1990). CDC MMWR: 12,479 |
| gone | She was 68 before a year with none | 2000-2022, one spot a case | 1 (2000), 92 (2014), 0 in 2021 and 2022. First year >= 1953 with case_count 0 is 2021 |
| all | Every state fell. Hers took longest to hit zero | 50 small multiples, sorted by first year with none | F7 (50 of 50). First year >= 1953 with rate 0, per state: California 2021 is latest, New York 2020 next |
| now | Now she is 73, and it is back | whole life, 2023-26 shaded | 9,210 US cases to 17 Dec 2026 (CDC); status lost 17 Nov 2026 (CNBC). Not in the data |

## At the end
Pick a state and birth year: your columns, your worst rate before age 10, and your age at your state's first year with none.

## Components
| Component | Beat | Why | Question, measure, form | Given up | Phone |
|---|---|---|---|---|---|
| viz-scroll-story | all | one visual, six states | | | chart on top |
| viz-chart-form: spot columns | 1-4, 6 | counts that are felt | change over a life; rate or count; unit columns | reading exact values | simplified: turned, age down the page |
| viz-chart-form: small multiples | 5 | every state | did all fall; rate, own scale; 50 columns charts | comparing states' size | same, 5 across |
| viz-transition | 1-4 | same spots travel | | | same |
| viz-annotation | all | names the years | | | fewer flags |
| viz-explore | end | "what about me?" | one life, your state | | same |

Turned down: maps (place is not the story), quotes (none), imagery (would compete with the spots).

**User asks:** A1 makeover: all states by year remain (beat 5 and explore). The original's state-by-year grid is not reproduced. A2 source article: not read here; the research log says it was blocked, so nothing rests on it.

## Caveats to keep on screen
Reported cases only. This file is about a third short of national figures in 1989 and 1990. A zero means none reported.

## Biggest risk
The spot changes value twice (per 10,000, per 100,000, one case). A skimmer may read beat 4's tall columns as measles being as big as in her childhood. The key and the words carry that, and the last beat puts everything back on one scale. Second: California is the extreme state for "years with none", so her 68 is not typical.
