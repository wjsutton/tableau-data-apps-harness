# Original: USA 2012 Olympic Marathon 1 Mile Splits

- Author: Will Sutton (wjsutton). URL: https://public.tableau.com/app/profile/wjsutton/viz/Book6_519/USA2012OlympicMarathon1MileSplits
- Images: `references/original/full.png`, `tile-01.png` ... `tile-07.png` (899 x 6626 px; tall scroll).
- Seen: USATF logo and title; three text blocks (what's a marathon, conditions, course profile); a bar chart of one selected runner's pace per mile (Meb Keflezighi) with an average-pace line and navy/red bars; runner details (name, gender, place, time); a 26-column grid with one row per runner (finish time, average pace, mile cells coloured navy = faster than own average, red = slower), men then women then DNF; gender filter; footer credit and source.
- Critique lens: vizcritique-pro rubric read as a checklist by eye only. No JSON critique was written (the skill's output contract is for published-app screenshots).

| Item | Verdict | Why |
|---|---|---|
| Question framing "pace mile by mile, who surged or faded" | Keep | The grid answers it at a glance: red moves right for nearly everyone, which is the fade story. |
| Runner x mile grid, rows ordered by finish | Keep | One row per runner, one cell per mile, strong overview of 297 runners. Reading across is a runner's race, reading down is the field at a mile. |
| Colour logic: faster than own average vs slower | Keep (idea) | Comparing each runner to their own average removes ability from the picture and isolates pacing. |
| Navy and red with USATF feel | Keep (hues), fix usage | Dark navy and a flag red suit the subject and differ in luminance. |
| Selected-runner bar chart with average line | Keep (idea), fix | The detail view is right. The y-axis starts at 4:45, not zero, so a 10 s change looks like a collapse. Bars rise for "slower" while the axis label reads "Mile Pace", which is easy to misread. |
| Binary colour (two states only) | Fix | A 2 s and a 60 s slowdown look identical. A diverging scale shows size, so surges and collapses stand out. |
| Per-row finish time and average pace columns | Keep | Gives the order and the benchmark. Fix: right-align, shorter names, make sortable. |
| Truncated runner names ("Magdalena Lewy..") | Fix | Use short name plus bib, full name on tap or hover. |
| Hover for detail ("Hover over a block") | Fix | Hover fails on phones. Add tap-to-open details card, keyboard focus and a text summary. |
| 297-row single scroll, men, women and DNF mixed | Fix | Gender should be a control with a clear default. DNFs go in their own group, with the exit mile marked. |
| Mile 26 column | Fix | The last segment is 0.2 mile. Show it as "26.2", converted to a per-mile pace and flagged as partial. |
| Three paragraphs of intro text before any data | Fix | Reduce to a one-line deck and a short context note, put the finding first. |
| Large USATF logo | Drop | Brand asset, not needed for the question and not in the data. Credit USATF in the source line instead. |
| Footer source and author credit | Keep | Keep source (USATF 2012 Olympic Marathon Trials) and author credit. |
