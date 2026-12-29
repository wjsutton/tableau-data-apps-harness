# First read, loop 03

## What I came for
1. How many people used to catch measles?
2. When did it drop, how fast, and was it already falling before the vaccine?
3. What happened in my state (and California, New York, Texas)?
4. Was it ever completely gone, and has it come back before?
5. Where is it showing up lately, and how does that compare with the old days?
6. What happened after the data stops (this year's news)?
7. 1963 (the vaccine), 1990 (the comeback), 2019, deaths or hospital numbers.

Found: 1 in beat 1 (not on the title screen, which is fine). 2 in beat 1, except "already falling", which is only in the footer. 3 in the last beat (desktop can also pick a row in beat 2). 4 in beats 3 and 4. 5 in beats 4 and 6 (the data names no 2026 places). 6 in beat 5. 7 in beats 1, 3, 4.

## Beats
| Beat | What it tells me, in my words | Number, heading and lit marks agree? | Every colour and mark named? | Wrong-thing or sitting labels? | Had to work out | Phone same? |
|---|---|---|---|---|---|---|
| Title | Measles is back; this wall is every state and year, dark to pale | Yes: wall fades and the line asks "Back from what?" | Yes: "Darker means more", "Hatched: no figure" | No | Nothing that matters | Yes, turned, and says "top to bottom" |
| 1 cliff | About half a million cases a year, then almost none | Yes: 520,154 on a 1953 to 1962 bracket; 308 a year on 2013 to 2022 | Yes: rate key, DC grey, two vaccine lines | "1928" starts inside the first column (thin, harmless here) | "from 1953–62 to 1968–77" reads as a range | Yes |
| 2 wall | Every state fell hard | Yes: "1953 to 1962" and "1968 to 1977" brackets, "first vaccine, 1963" | Yes: seven swatches, hatched, blue outline | No | Phone "53-62", "68-77" | Same finding; only CA, NY, TX, WY named, and it says choose at the end |
| 3 back | 1990 was a comeback | Yes: "27,808 nationally" on the dashed tower | Yes: "from outside the data" | "1981" sits between the first two columns | "scale stretched over 30 times" (understood) | Yes (1989 and 1991 totals dropped) |
| 4 clumps | 2019 was mostly New York | Yes: black "911 in New York" of "1,275 in 2019" | Yes: black and grey keyed | "1993" sits under the second, tallest column, which is 1994 | Nothing else | Same, but "1993" is under columns 2 and 3, and the axis labels stop at 2019 with three columns beyond |
| 5 now | 2026 is the worst since 1991 | Yes: crimson line from "9,210" to "1991: 9,643" | Yes: dashed keyed and noted at "data ends 2022" | "1981" as beat 3 | Nothing | Yes |
| 6 answer | Back, but tiny next to the old days | Yes: 520,154 line against ringed 9,210 | No: key shows a dashed swatch, but no dashed mark can be seen | No | Nothing | Yes |
| 7 yours | My state fell from 1 in N to 1 in M | Yes: brackets carry both heading numbers | Yes: blue, and "no figure" where present | "1981" and "1928" as above | Lower chart: how far stretched, what "4" or "1" is, which columns are the undercounted 1989 to 1991 | Yes |

## Controls tried
Your state: Alabama, Alaska, Mississippi, New Mexico, New York, South Dakota, Wyoming; Alaska and South Dakota on the phone. Heading, sentences, key, hatching and highest-year label followed each. Reset run (Hawaii, then Back to California). Nonsense cannot be chosen from the list. Wall row pick and square tooltips, column tooltips (1990), phone taps on a square and a column: all matched. Screenshots are in `tmp/local/`.

## Stumbles
1. **Beat 1 (and 2), both sizes: "already falling" is hidden.** I took it that the vaccine alone did all of the fall. "Measles rates were already falling before the first vaccine in 1963" changes that, answers public question 3, and sits only in "About these figures". Same place: beat 1 "After the vaccines, the measles rate fell by more than 9 in 10". Smallest change: move that footer sentence next to it.
2. **Beat 4, both sizes: the first year label sits under the wrong column.** "1993" reads as naming the tall second column (1994). The first-year label is left-aligned from the middle of its column. Same fault: "1981" (beats 3, 5, lower chart of 7), "1928" (beats 1, 6, upper chart of 7). Smallest change: start the label at the column's left edge, or centre it on the column.
3. **Beat 7, lower chart: a few cases look like towers.** Wyoming's 1985 column and South Dakota's 1990 column fill the strip, on an axis of 1 or 2 per 100,000. "On its own scale" does not say how far it is stretched, as beats 3 and 4 do, and "1989 to 1991 undercounted" marks no column (only 1990 is sometimes labelled). This is the audience's "late rise drawn so large that it looks like the old days". Same fault: every state, worst in quiet ones; phone too. Smallest change: put the stretch in the strip's heading ("scale stretched N times").
4. **Beat 6, both sizes: the key names a mark I cannot find.** "from outside the data" has a dashed swatch, but at a million-case scale the dashed columns are a speck inside the ring. Smallest change: cut that key entry on this beat (the label already says "in 2026, to 17 December").
5. **Beat 1 words: "fell by more than 9 in 10, from 1953–62 to 1968–77".** "from X to Y" after a fall reads like two values. Smallest change: "between 1953–62 and 1968–77".
6. **Beat 4, phone: the axis labels stop at 2019** while three more columns follow, so I cannot tell that they are 2020 to 2022. Same place: nowhere else. Smallest change: label 2022 as desktop does (drop 2019's label if tight; the "1,275 in 2019" note already names it).
7. **Beat 2, phone: "53-62" and "68-77"** read as ages or a score until the words below are read. Smallest change: "1953-62", "1968-77" on two lines, as "vaccine / 1963" is set.
8. **Screen reader, end of page (`full.aria.yml`):** the beat 1 chart description is read three times in the chart group, and an image named "Squares, one for each state and year" carries the columns description. Smallest change: describe the canvas once and name it for what it shows on that beat.

## Works
- Title screen: the question under the name, the wall, the one-line reading rule.
- The beat headings tell the story on their own.
- Dashed for outside figures, with "data ends 2022" on beat 5, and the level line back to 1991.
- Beat 6's return to the first scale, with "the year isn't over".
- "Eliminated meant..." and "This data can't say why".
- Beat 7: heading rewrites per state, including "none reported", missing years (Alaska) and the middle-state comparison; Back to California.
- Hatched versus "none reported" on the wall.
