# Second read, loop 03

Pictures: `tmp/style/` and `tmp/local/` (`read-03.json` run again; only the nonsense step failed, as intended, because the list has no such value). `screenshots/loop-03/` shows the version before the fixes.

## Stumbles
| # | Verdict | Picture | Why |
|---|---|---|---|
| 1 "already falling" hidden | partly | style/desktop-02-cliff, phone-02-cliff | Now visible beside the 9 in 10 claim on both sizes. As a headline-level sentence it is bare and contradicts the source article: "the number of cases only began to decline after the vaccines arrived" (measles-article.md, line 41). The chart shows no steady fall before 1963 (1958 is as high as the 1930s). |
| 2 first year label under wrong column | fixed | style/desktop-04-back, desktop-05-clumps, desktop-06-now, desktop-08-yours; phone-04, 05, 08 | "1993", "1981" and "1928" sit on their first column. |
| 3 few cases look like towers | partly, number newly wrong | style/desktop-08-yours, phone-08-yours; local/filter-wyoming-last, filter-your-state, filter-phone-sd, filter-phone-alaska | The strip now says how far it is stretched, and a bracket marks 1989 to 1991. The figure is about double the truth: it divides the two axis tops and ignores that the strip is much shorter. Measured from the gridlines: California about 32 (says 67), Texas about 20 (says 42), Wyoming about 570 (says 1,200), South Dakota on phone about 210 (says 457). |
| 4 key names an unfindable mark | fixed | style/desktop-07-answer, phone-07-answer | Key entry removed; the ringed 9,210 is labelled. |
| 5 "from X to Y" | fixed | style/desktop-02-cliff, phone-02-cliff | "Between 1953-62 and 1968-77". |
| 6 phone axis stops at 2019 | fixed | style/phone-05-clumps | "2022" now ends the axis. |
| 7 "53-62", "68-77" | fixed | style/phone-03-wall | Full years on two lines beside their brackets. |
| 8 screen reader repeats | not seen | none (no new aria file) | The code now renames the canvas by beat (`Squares.svelte` line 42). Whether the description is still read three times was not checked. |

## New words and marks
- "stretched about N times": wrong number (row 3).
- "Measles rates were already falling before the first vaccine in 1963": see row 1.
- "Bracket: 1989 to 1991, undercounted": sits on the right three columns.

## Asks
| Ask | Verdict | Picture |
|---|---|---|
| A1 makeover of the OWID heatmap | met | style/desktop-01-opening, desktop-03-wall; footer names the chart (style/sheet-phone, last screen) |
| A2 read the source article | met | style/desktop-02-cliff (hospital stays and deaths from Our World in Data). The "already falling" line goes against that article (row 1). |

No fix removed an ask.

## Send back
1. **Stretch figure on the state strip is about double (every state, both sizes).** `pictures/Yours.svelte` line 26: compare pixels per unit, not axis tops, e.g. `const times = (s.tailY(0) - s.tailY(1)) / (s.y(0) - s.y(1));`. Keep "about" whenever rounded.
2. **"Already falling" (beat 1, both sizes, `App.svelte` line 40).** Keep it in place but say what the data supports: "Rates were lower in 1953-62 than in the 1930s, but the steep fall came after the first vaccine in 1963. Between 1953-62 and 1968-77 they fell by more than 9 in 10."
