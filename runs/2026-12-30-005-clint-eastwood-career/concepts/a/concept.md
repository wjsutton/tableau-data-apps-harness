# Concept A: 77 pieces of Clint Eastwood

**Pitch.** His face at about 30 is cut into 77 pieces, one for each title. The pieces come apart and rearrange along his life, then go back together as his face at 89.

## The seven decisions

1. **Mark.** One piece is one title (77 rows, each worth naming). It carries a fragment of a photo when it is part of a face, and a flat colour when it is data.
2. **One picture.** The same 77 elements all the way: face, age line, westerns swung left, five bars, three lanes, score spread, nomination blocks, face.
3. **Hook.** The face, coming apart at one corner. "At 61, after 50 titles, he had never had an Oscar nomination. Then came 11."
4. **Turn.** The easy reading is "he got better with age". Critics did not score the later work higher (median 79% before 62, 76% from 62).
5. **Return.** The face again, now 89, with the 27 pieces from age 62 inside a gold line. Then the reader's own age.
6. **Components.** Scroll story, transitions, photos (the showpiece), quotes, one control (age slider).
7. **Loud voice.** Zilla Slab headline and huge chart numbers (0 and 11, 9 of 20). Paper page, ink pieces, one colour per beat. Read: Inter. Labels: Oswald.

**Orientation.** Age runs down the page on both desktop and phone, so it is one design and the pieces stack sideways.

## Title screen

- Name: 77 pieces of Clint Eastwood
- Hook: At 61, after 50 titles, he had never had an Oscar nomination. Then came 11.
- Stand: Each piece is one film or TV series, 1955 to 2024. He died on 22 December 2026, aged 96. (Phone shows the last sentence only.)
- Picture: the Rawhide publicity still in 7 x 11 pieces, a few falling away.
- Cue: Take him apart.

## Beats

Words are as drawn in `sketch.html`. All counts come from the CSV (`tools/csv_sql.py`) or `facts.json`.

| Step | Heading | Picture | Numbers and how counted |
|---|---|---|---|
| face | One face, 77 pieces | 7 x 11 mosaic in date order, 1955 top left, 2024 bottom right (key) | 77 rows (Q1) |
| life | Laid along his life | Pieces fly to their age; Rawhide is one tall piece, 29 to 35. Asks: how long do you expect your own working life to be? | 25 and 94 (Q27, Q28); age = release year minus 1930 |
| west | Not mostly a cowboy | Westerns swing left of the spine; line at 40. Asks: what are you still known for? | 16 (F48); 9 of 20 before 40 (F26, F27); 7 of 57 after (F28, F29) |
| harry | Five times Harry | Five pieces stretch into score bars; other 72 park at the foot. Both film lines (V5, V6) | 89, 67, 69, 51, 53% from `dirty_harry_series` rows (F34, F35) |
| shots | He moved behind the camera | Three lanes by role, line at 60. Interview V2 | Acted only: 35 before 60, 2 from 60 (queried; F16, F18) |
| low | Some of it flopped with critics | Pieces move right by critic score; unscored parked. Interview V3 | 11 under 50% (F21), 20s to 80s; 11 have no score |
| prize | The big prizes waited until 62 | Five pieces stretch into nomination blocks, solid for wins; line at 62; giant 0 and 11 | 0 before, 11 from, 4 wins (F3 to F5); medians 79, 76 (F11, F12) |
| back | He was not finished at 61 | Pieces rebuild the face from December 2019; gold line round the last 27. Interview V4 | 27 from age 62 (F1) |
| you | Now put your age on his life | Age line again; pieces older than your age in gold; big count | At 45: 46 (queried `age > 45`) |

**Lessons learned** are offered as questions and his own sourced words, not rules. The return says: "One life is no rule for yours. It is a reason not to close the count early."

## What the reader can do at the end

Set their age (18 to 96) and see how many of his titles still lay ahead of him. In the build, tap a piece to read its title, year, age, role and score.

## Components

| Skill | Beat | Why |
|---|---|---|
| viz-scroll-story | all | One visual, nine states |
| viz-transition | all | Same 77 items regroup |
| viz-imagery | title, face, back | The pieces are his face |
| viz-quote | harry, shots, low, back | Film lines and interviews; the why |
| viz-annotation | all | Named cases, lines at 40, 60, 62 |
| viz-chart-form | west, harry, prize | Splits and amounts |
| viz-explore | you | "What about me?" |

Turned down: film-sound (no licensed footage), maps (nothing spatial), dashboard (read once), small multiples (one picture is the point).

**Budget broken:** nine steps against five to seven, and more than three chart forms. The asks (westerns, Dirty Harry, quotes, interviews, reflection) each need a beat. If one must go, merge `face` into the title screen; then `low`.

## Chart rows

| Beat | Question | Measure | Form | Given up | Phone |
|---|---|---|---|---|---|
| life | When did he work? | titles by age | stacked pieces on a spine | totals by decade | same, narrower |
| west | How much was western, and when? | counts before and after 40 | mirrored spine | share over time | same, short names |
| harry | How were the five received? | critic score | horizontal bars | age spacing | same |
| shots | When did he start directing? | title role by age | three lanes | totals | same; "35 before 60" left to the words |
| low | Did flops stop him? | critic score by age | dot spread | names of all 11 | same |
| prize | When did prizes come? | nominations and wins | unit-width bars by age | exact age ticks (blocks nudged apart) | same, "Iwo Jima" short |
| you | How much was ahead at my age? | titles after age | recoloured spine plus number | which titles | same |

No beat needs a different chart on phone.

## Photos and credit

Rawhide publicity still (CBS Television, public domain) and Camp Pendleton, December 2019 (U.S. Marine Corps, Lance Cpl. Melissa I. Ugalde, public domain). Both cropped, greyed and cut into pieces; say so beside the credit. No CC BY photo is used.

## Asks

A1 life and face beats. A2 questions plus V3, V4. A3 west. A4, A5 harry. A6 V2 to V4. A7 questions, return, age slider. A8 met with the photos already in `references/photos/`.

## Biggest risk

The face could read as a gimmick. A piece is a title, but which bit of face it holds means nothing, and between the two faces the pieces are plain bars, so the link relies on seeing them move (the still, motion-off version loses that). Cutting up the face of a man who died last week could also feel wrong to some readers; the falling pieces on the title screen are the first thing to drop if so.

## Not done

Tooltips, controls beyond the slider, error states, accessibility and a motion-off check. The motion between states was not watched, only the resting pictures.
