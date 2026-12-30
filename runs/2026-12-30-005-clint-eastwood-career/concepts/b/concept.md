# Concept B: A working life, every age on the page

**Pitch:** One block for each of 77 titles, laid on a calendar of ages from 25 to 96 (a row per decade): recolour it beat by beat, and every gold one (an Oscar nomination) falls at 62 or later.

## The seven decisions

1. **Mark.** One block = one title (film, or Rawhide). 77, all worth naming. Placed at the age reached in its release year; every age is printed, empty ones too.
2. **One picture.** The age calendar. It never changes shape; only colour (and, within one age, which block is on top) changes.
3. **Hook.** Two faces about 60 years apart, the number 62, and the same life as a strip with gold only on the right.
4. **Turn.** "So he got better with age?" Critics' scores do not say so: middle score 79% before 62, 76% from 62.
5. **Return.** The first gold picture again, now with his last film at 94. Then the reader's own age on the same calendar.
6. **Components.** Scroll story: one pinned picture, six states, each with a short paragraph and a quote, so steps would be too cramped and one page could not hold six colourings of 77 marks. Table below.
7. **Loud voice.** Oswald headlines, one huge gold 62. Warm off-white paper, grey-beige blocks, one colour per beat.

## Title screen

- Name: **Clint Eastwood**
- Hook: "On screen at 25. No Oscar nomination for another 37 years. Then eleven."
- Picture: Rawhide still (about 30) and 2019 portrait (89), with a big 62 and a strip of all 77 titles by age between them.
- Cue: "See his whole working life".

## Beats (words are in `sketch.html`)

| Step | Heading | Picture | Numbers and how counted |
|---|---|---|---|
| prize | 50 titles, then the first Oscar nomination | Nominated titles gold; the area from age 62 shaded | 50 titles before 62, 0 nominations; 11 from 62, 4 won (F2 to F5: sum of `oscar_nominations`, `oscar_wins` split at age 62) |
| west | Early on, a cowboy | Westerns rust | 9 of 20 before 40, 7 of 57 after, 16 of 77 (`is_western`; F26 to F29, F48). Quote V1 |
| harry | Dirty Harry: five films, 41 to 58 | Five blue blocks with scores | 89, 67, 69, 51, 53% (`dirty_harry_series`, `critic_score_pct`). Quotes V5, V6, each with its film |
| chair | At 41 he began directing | Acted only grey, both teal, directed only outline | 40 directed (F52); acted for another director twice from 60 (F18). Quote V2 |
| critics | Did he simply get better? Critics' scores don't say so | Blocks shaded by score, scores printed (desktop) | Median 79% before 62 (39 scored), 76% from 62 (27 scored); 11 have none. Directed titles only: 75% and 76% (`GROUP BY age>=62, directed`) |
| return | At 61, all 11 nominations were still ahead | Gold again with counts; Juror #2 black at 94 | 3 Unforgiven, 2 Mystic River, 3 Million Dollar Baby, 2 Letters from Iwo Jima, 1 American Sniper. Quote V3 |

## At the end

One control: "Your age" (25 to 94). Blocks out by then are solid, the rest outlined, with "By 45 he had released 31 titles. Still ahead: 46 titles and 11 of his 11 Oscar nominations." Then quote V4 and two questions: what are you still learning; what would you move on to before others move on from you? Then method and sources.

## Chart form

| Chart | Question | Measure | Form | Comparison given up | Phone |
|---|---|---|---|---|---|
| Age calendar (all beats and explore) | What happened at which age, and what changed? | Titles by age, coloured by one attribute per beat | Unit blocks, rows = decade of age, columns = year within it | A continuous time line (rows break at each decade); exact totals by role or genre (said in words) | **Simplified:** same 77 blocks and ten columns, 2 to 3 names a beat, scores dropped from blocks in the Harry and critics beats, tap a block for the rest |

## Components

| Component | Beat | Why |
|---|---|---|
| viz-chart-form | all | One form, counts read from the blocks |
| viz-scroll-story | all | One picture, six states |
| viz-annotation | all | Big numbers sit in the empty ages (before 25, after 94) |
| viz-transition | harry, chair | Same blocks recolour; a named block moves to the top of its age |
| viz-imagery | title, west, return | A human face; four free photos |
| viz-quote | west, harry, chair, return, explore | His words and the film lines answer what the blocks cannot |
| viz-explore | after the story | "What about me?" |
| Turned down | dashboard, stepper, small multiples, film-sound, maps | Read once; no footage or place in the story |

## User asks

A1 career history, 25 to 94: the calendar. A2 lessons: critics turn, return, explore questions, offered as prompts and not as rules. A3 westerns: `west`. A4 Dirty Harry: `harry`. A5 film quotes: V5, V6. A6 interviews: V1 to V4. A7 reflect: return and the age control. A8 photos: four used (Rawhide, Josey Wales, New York festival, Camp Pendleton), credited, resized; the CC BY 2.0 one links its licence.

Not available: no free photo of him directing or as Dirty Harry.

## Honesty notes

- Age is release year minus 1930. 62 is where the first nomination falls, so the split is read from the result (said in the footer).
- Oscar counts are his own competitive ones.
- Critic score source and date are unknown.
- Rawhide is one block; ages 30 to 33 say so.

## Biggest risk

It is one picture six times. If a reader does not take in the calendar layout at the first beat (rows are decades, not years), or finds recoloured blocks repetitive (the thumbnails of the beats look alike), it reads as a tidy table rather than a life. On a phone the blocks are about 15px: the pattern reads, single titles need a tap.
