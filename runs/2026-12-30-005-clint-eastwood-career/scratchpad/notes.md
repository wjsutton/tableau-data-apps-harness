## State
- Loop 03 (last) finished: published and tested, 33 of 33 live checks. No live test left; publish nothing more in it.
- `tmp/loop-03/clint-eastwood-piece-by-piece.twbx`, https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17985270729660/ClintEastwoodpiecebypiece, view LUID e7419e24-e47d-4e01-b14e-dfd0f7fa6c4a.
- Live timings: title 1.67 s, data drawn 8.75 s (Tableau load 4.8 s), query 0.82 s, CLS 0.011.
- Loop 01 test app: view LUID 1d60b9a4-e1e8-4dd2-9f1e-b136bba7d97f.
- Data: `clint-eastwood-career data`, LUID 54aaf8ed-7010-4439-9228-aa62666ee0ec, 77 rows, one query `titles`.
- Source in `app/Clint Eastwood piece by piece/story/`. Seven beats: prizes, west, harry, direct, critics, back (fixed at 60), whole (full face, line at 60, reader's age).

## Learnt
- `direction.md` concept A decides the story.
- getData names summed fields `SUM(oscar_nominations)`; `data.js` reads both.
- Photos inlined via Svelte import; they and fonts load inside Tableau.
- At most 3 set quotes (rule takes no exception). Quote words must match `quotes.json`; show a cut with CSS `::after`. Phone headings line-height 1.35+. Phone key must fit one line or it is clipped.
- Tests reach beat `whole` by hovering the Esquire paragraph (exact full text). Desktop tests on face squares use `focus`: `hover` can scroll to another beat on live.
- A same-name test in `--filters` runs beside the old one (shown with -2).
- perf.ts can't click the face controls; use "All 77 titles, oldest first".
- Slice a photo with SVG patterns: a clipped nested svg measures as the whole photo and moves tooltips and focus rings.
- Style-check key swatches must hold no text.
- Photo crop script: `tmp/face.py`. Pictures side by side: `tmp/sheet.py`.
- `tools/run.ts save-loop NN` takes no `--run`.
- Face fill: index i (year, then title) to col i%7, row from bottom floor(i/7). Age 60: 27 ahead, 11 nominations, 4 wins; 59: 29; 62: 26, 8; 45: 46.
- Phone film names on beat 1 and critics, and the west chart's 30s row, are placed by hand.
- Avoid "flop", "every film", "every credit", "audience score".

## Rejected + why
- Year-cell tap listing titles: tooltip is three lines.
- Fourth set quote: style rule.
- Naming "them" in V2: run files do not say who.
- The "punk" end of V5: not in `quotes.json`, and over 14 words.
- "27 titles and all 11 nominations came after 60" as last heading: repeats the beat before.

## Open fixes + why
- Phone squares under 24px: near tap picks nearest; title table lists all.
- Fade timing and reduced-motion stills never seen.
- craft-check mark-overlap: colour rect under photo rect in one square, not a fault.
- F45, F53 parked by triage.

## Next
- Nothing to build. Coordinator does the final checks and timings.
