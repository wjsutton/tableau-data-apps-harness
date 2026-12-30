# Handover: 2026-12-30-005-clint-eastwood-career

## App title / URL / harness version
Clint Eastwood piece by piece / https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17985270729660/ClintEastwoodpiecebypiece / v1.2.0 (see `run.json`).

## Route and source credit
Fresh. Wikidata (CC0); DLu/oscar_data (BSD-2-Clause). Photos from Wikimedia Commons (`references/photos/credits.json`).

## Audience and question
Adults in the general public, many prompted by news of Eastwood's death: how did his long career unfold, what changed, and what might it say about their own working lives?

## The one insight
No Oscar nomination came for any title released before he was 62; titles from 62 on brought 11 nominations and 4 wins (F3, F4, F5).

Supporting findings:
1. Median critic score was 79% before 62 and 76% from 62, so scores do not show he got better (F11, F12).
2. He acted without directing in 35 titles before 60 and in 2 from 60 (F16, F18).
3. The first Dirty Harry film scored 89% with critics; none of the four later ones scored above 69% (F34, F35).

## Story arc
- Hook: "You know the squint. Guess what was still ahead of him at 60."
- Tension: the prizes, the westerns, Dirty Harry, the move to directing, and scores that did not rise.
- Reveal: at 60 the top of his face is empty; then the later titles complete it, and the reader tries their own age.

## Design choices worth showing
- One face cut into 77 square pieces, one per title, that become a calendar of his life and then a face again.
- Rows are decades of age; each square keeps its decade row across the calendar beats.
- Gold means Oscar nomination only, rust western, teal directing.
- One age control fills the face to the reader's own age.

## What's improving the score
Loop 03: 87, Vizzy Good, panel mean 87.2 (86, 88, 88), no ethics cap. It was not a pass: the threshold is 95.
- The same 77 squares carry the whole story, so the reader never relearns the unit.
- Headings state findings that hold against the CSV; the gold squares and the line at 62 make the main point quickly.
- The age control turns the finding back on the reader.

## What's holding the score back
No high issues. From loop 03, unresolved.

Medium:
- F60: the last two headings count the same 27 titles twice.
- F61: the two film lines are drawn only inside the chart, so screen readers may not get them (judged, not tested).
- F62: on a phone "Age 62" touches a square, and the "Unforgiven 96%" label breaks the 76% line.
- F63: the space for the big number is blank on the finished face until an age is entered.
- F64: the face squares answer hover and tap, but the hint saying so is hidden (also the one low regression).
- F65: "for another director in only two" is a narrow negative that takes decoding.
- F66: the early career is one sentence.

Low: F67 to F87 (lessons and reflection still light, the median explanation, label crowding, tooltip and keyboard details). See `critique-03.json`.

Also:
- Phone squares are under the 24px target size (9px on the critics beat). The title table lists all 77.
- "Them" in the 2003 quote is unexplained: no source says who he meant.
- The Esquire line is quoted in the running text, not set as a large quote (three set quotes is a fixed rule).
- Three build changes were not proved with fresh pictures in `fixes-03.md` (F43 and F36 pictures are dated outside the loop; `tested-check.ts` exits 2 on this).
- Speed targets missed: query 1.01 s (target 1 s), app's share 4.14 s (target 4 s), data drawn 9.03 s, of which Tableau's own load is the larger part.

## What the Gates caught
`gates/log.md`: the Accessibility Gate failed before publishing on a missing document title and low mark contrast (loop 01), and mark and chart-text contrast (loop 03). Each was fixed and passed before the publish.

## Loops that got worse
None.

## What we'd do with more time
- Say the 27 once on the last two screens and fill the blank number space.
- Tell the early career properly.
- Put the film lines into the text for screen readers.
- Find a licensed still of him as Dirty Harry or directing.

## Screenshots
`screenshots/final/*.png`

## Data source and caveats
- Credit supplied with the file: Wikidata (CC0); DLu/oscar_data (BSD-2-Clause). Cleaning changed nothing.
- The list holds main credits only; cameos and producing-only work may be missing.
- The file states no source or date for the critic scores (spot checks match Rotten Tomatoes); 11 titles have none.
- Ages are release year minus 1930.
- His death on 22 December 2026 comes from web research, not the data. Please check it before posting.
- Two of the five downloaded photos are used. The photos' licences were taken from their Commons pages by the Researcher and not re-checked.

## Inspiration credits
Tableau Public references fetched, not copied: "Leo DiCaprio - A Career Timeline" by Alex McManus; "Film Directors" by Adam E McCann.

## Open questions for Will
- Which critic score is in the file, and from when?
- Should the app say "cameo" for Breezy and American Sniper?
- Is a memorial tone wanted, given how recent his death is?

## Claims from the web that stayed `not_found`
None. Two were contradicted: the app now dates the first bit parts by release year (Q7), and does not call Rawhide his first leading role (Q10). Claims the Critics noted as unchecked were not all followed up.
