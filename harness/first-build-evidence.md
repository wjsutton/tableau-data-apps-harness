# Evidence for first-build.md

For people and `/refresh`. Builds never read it.

The guide is a hand edit of the winner of a 100-agent arena (December 2026), with ideas from the runners-up, shortened where `builder.md` now has the rule. No build has used it yet.

Severity: H high, M medium, L low. All IDs come from each run's `critique-01.json`; for 101 and 102 that is the merged file, not `-a`, `-b` or `-c`.

- **001** = `2026-12-15-001-marathon-mile-splits`
- **004** = a film biography, built 24 December 2026
- **101** = the same film biography, rebuilt on the story kit, 25 December 2026
- **102** = the same again, with the component skills, 25 December 2026

| Line | Faults behind it | What went wrong |
|---|---|---|
| Opening | 101 F12 M, F15 M, F16 M, F17 M | Weak headings and unexplained numbers in `direction.md` were built as given |
| Prove it | None directly | Several faults broke rules the Builder already had, so the table makes each line leave proof. The lines to do first are the main ones behind the 10 high faults (line 7 also touches 101 F1, which line 4 covers) |
| 1 | 102 F9 M, F14 M | The headline said "He" |
| 2 | 004 F1 H; 101 F2 H, F20 M; 102 F10 M, F17 M | Release year told as the age at the work; wrong at the boundary; report date given as event date; an undated score called "later" |
| 3 | 101 F3 H | A person's nominations read as the films' |
| 4 | 101 F1 H; 102 F8 M | "After" used for things that overlapped; a range ran past its last item |
| 5 | 004 F4 M; 101 F12 M, F15 M, F17 M; 102 F8 M, F10 M, F17 M | Headings that named one item, leaned on another beat, were untrue of some marks, or claimed a "hit" with no figure |
| 6 | 101 F16 M, F22 M | A huge number nothing on the beat explained |
| 7 | 102 F6 M; 101 F1 H | "One square for each year" was untrue; places disagreed on the same dates |
| 8 | 102 F13 M | A source link gave away news the app withheld |
| 9 | 102 F1 H; 101 F10 M; 004 F3 M | Asks for size and years not met; walls of cards pushed the first chart down |
| 10 | 102 F1 H; 101 F4 M | "Who most often?" not sorted, or drawn as unnamed circles |
| `viz-annotation` | 102 F2 H; 101 F4 M, F21 M | Known items found only by tapping; one name dropped while smaller ones were labelled |
| 11 | 102 F2 H; 101 F4 M | Most items had no name anywhere without tapping |
| 12 | 004 F2 H; 001 F5 M | Comparison hidden until a press, then faded; the default example barely showed the pattern |
| 13 | 101 F6 M, F21 M; 102 F16 M | Labels over marks; a dropped name; a key's arrow pointed at empty squares |
| 14 | 001 F1 H | Bars drawn from just below the smallest value |
| 15 | 001 F2 H | One extreme left nearly every cell uncoloured |
| 16 | None directly | Prevents a fault that line 15 could cause |
| 17 | 004 F6 M | "50%" was one title of two |
| 18 | 004 F5 M; 102 F19 M | Unscored marks piled up; empty squares took the fill of full ones |
| `builder.md` | 004 F9 M; 101 F7 M, F10 M, F11 M, F14 M; 102 F19 M | A look changed meaning between beats; position unexplained; an age axis hid the calendar years |
| 19 | 004 F11 M; 101 F9 M, F25 M; 102 F3 M, F11 M, F15 M, F18 M | Groups told apart by hue, close greys or half opacity alone |
| `builder.md` | 001 F3 H; 101 F8 M; 102 F12 M | No cue that marks respond; a row's name did nothing |
| `builder.md` | 101 F18 M, F23 M | A nine-line tip covered the chart |
| kit | 102 F5 M | A tip at the foot could hide the tapped mark. Was line 20 until 28 December 2026; its fix hid the heading instead, so `Kit.readable` now places the tip |
| 20 | 004 F7 M; 101 F19 M | No way to clear a pick, or a clear button that pushed links off the bar |
| 21, 22 | 101 F24 M | 15px marks with 1 to 2px gaps |
| 23 | 001 F6 M; 101 F13 M; 102 F4 M | The ring went round the whole grid; arrows jumped about; grid roles missing |
| 24 | 001 F4 M | The filter didn't change the chart above it |
| 25 | 004 F10 M; 102 F7 M | Descriptions left out the finding and didn't follow the highlight |
| 26 | 101 F5 M; 102 F21 L | 77 marks read aloud before the headline |
| 27 | 101 F9 M, F10 M, F25 M; 004 F8 M | The phone lost group names and a decade its desktop had; the details panel was hidden between 700 and 899px |
| 28 | 001 F7 M | 34px cells where the style guide promised 40px |
| 29 | 102 F4 M, F5 M; 001 F4 M; 004 F8 M | Faults that show only after a key press, a low tap, a filter or a narrower window |

Three rows are marked `builder.md`: one meaning per mark, tap cues and three-line tooltips are rules there, so the guide leaves them out. One is marked `viz-annotation`: every build reads that skill, which says to name on the marks what the reader already knows. It also covers most of lines 6 and 19, which keep only what it doesn't say. Lines 21, 22 and 25 repeat `viz-explore` on purpose: a build that doesn't choose that skill never reads it.

## How far to trust it

- This is a match on paper. The proof table has a real cost: 29 rows out of the Builder's 150 turns. Compare turns used as well as faults when testing it.
- The faults come from two subjects: one marathon run and three on the same film career. Lines 14, 15, 24 and 28 rest on the marathon run alone.
- The limits (300 in line 11, 20 in lines 17 and 26, a third of full colour in line 15, six items in line 22) are judgement.
- The recipes in lines 13, 15, 16, 20, 21, 22 and 23 were tried on small test pages by the agent that wrote them, not in a build. Their Svelte wording comes from reading `tools/app/svelte/`: no Svelte app was built with it.
- Line 29's `focused` check should find a mark by its `aria-label` (`tools/lib/embed-session.ts`). It was not run.

## Turning it off

Delete the `first-build.md` line in `tools/brief.ts`. That is the only place that sends the Builder to it.
