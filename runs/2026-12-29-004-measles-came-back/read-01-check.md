# Second read, loop 01

`style/` = `tmp/style/`, `local/` = `tmp/local/`. `screenshots/loop-01/` (and its `.aria.yml`) predates the fixes, so it was not used as proof.

## Stumbles

| # | Stumble | Verdict | Picture | Why |
|---|---|---|---|---|
| 1 | cliff: "case numbers did not fall until the vaccines" | fixed | style/desktop-02-cliff, style/phone-02-cliff | Sentence gone. "The steep fall came after the vaccines" agrees with the two lines and the columns. No match for the old sentence in the app's story code. The new spoken order was not checked in an aria file. |
| 2 | yours: "in 1990" label on the 1991 column | fixed | local/filter-r-wyoming, filter-c-phone-wyoming, filter-r-phone-ny, filter-r-alabama, filter-c-hawaii | Label sits above the tallest nearby column with a leader down to 1990. Clear in every picture. New York on desktop not seen. |
| 3 | wall: picked row turned into unkeyed blues | fixed | style/desktop-03-wall, style/phone-03-wall, local/filter-r-pick-wall-then, filter-r-phone-wall-pick, filter-r-phone-tap-wall | Row keeps the keyed rate colours, with a blue outline and blue name. Key and sentence name the outline. |
| 4 | yours: years with no figure looked like zero | fixed | local/filter-r-mississippi, filter-r-two-alaska, filter-r-phone-alaska, filter-c-hawaii, filter-c-kansas, filter-c-phone-nevada | Hatched in both small and big charts and keyed "no figure". Kansas's four missing years of 1953 to 1962 sit inside its hatched band. No key where a state has no gaps (Wyoming, Alabama). |
| 5 | back: which 1989 and 1990 number is real | fixed | style/desktop-04-back, style/phone-04-back | Desktop labels say "nationally" with their years; large figure says "in 1990, this data". Text says "This data undercounts 1989 to 1991", which matches the dashed tops. |
| 6 | wall, phone: line had no words | fixed | style/phone-03-wall | "vaccine 1963" at the line. |
| 7 | answer: axis stopped before 2026 | fixed | style/desktop-07-answer, style/phone-07-answer | "2026" printed at the axis end on both. The ring still spans a few slivers, but its label names 2026. |
| 8 | cliff: unkeyed dashed caps | fixed | style/desktop-02-cliff, style/phone-02-cliff | Gone. |
| 9 | clumps, phone: note ran onto the 1993 column | fixed | style/phone-05-clumps | Note is clear of all columns; leader still on 2000. |
| 10 | now, phone: "data ends" line through "2,289"; "2026" tick misplaced | fixed | style/phone-06-now | "2,289 in 2025" sits left of the line, leader to the 2025 column. "2026" is under the last column. |
| 11 | opening: no country, no years | fixed | style/desktop-01-opening, style/phone-01-opening | "One square, one US state, one year, 1928 to 2022." |

## New words and marks

Read as new: the cliff sentence, "This data undercounts 1989 to 1991", the opening line, "2,289 in 2025", "vaccine 1963", the hatched bands and their key. All hold, and no label or leader points at the wrong thing.

## Asks

| Ask | Verdict | Picture |
|---|---|---|
| A1, makeover of the Our World in Data heatmap | met | style/desktop-01-opening and desktop-03-wall (the heatmap remade), style/desktop-09-screen (credits their chart by name) |
| A2, read the source article for background | met | style/desktop-02-cliff (1963 and 1968 vaccines, as the article gives them) |

No fix removed an ask.

## Send back

Nothing.

Note: `tmp/read-01.json` now holds only the four states added here (Hawaii, Kansas, Nevada and Wyoming on phone); the first read's steps were overwritten after they had been re-run.
