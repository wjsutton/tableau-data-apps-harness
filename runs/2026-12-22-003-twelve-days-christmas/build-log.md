# Build log

## Coordinator

- Topic check: screened by hand (no ANTHROPIC_API_KEY). Row 003 ok: a carol's gift list priced as an economics index; not about religious belief or observance.
- Push skipped: origin/v1.1.0-prd is gone (branch deleted on the remote), so pushing would recreate it. Inbox commits are local only. The data file is on this computer only, so no other machine can pick this row.

- check-run.ts after the run: "phases.log: brief took 3 s, so START was not written before the work". START and END bracket only the write of brief.md; the route had been decided before. Not fixed: phase times are not edited by hand.

## Design (loop 01)

- App title: The Twelve Days Bill. Design in `style-guide.md`; no code written.
- Story: brief stories 1 and 2 together. Headline is the whole-song total (F1), because this audience wants one big total and asks "do you really only get each gift once?". The lords-to-swans flip (F37, F38) is the second act, for "which gift costs most?" and the gold rings belief. Story 3's day 7 (F14, F15) heads the day-by-day chart. Stories 4 (per item) survives only as a third ranking choice; 5 (birds against people) dropped: our grouping, thin margin.
- Added Fact F60 (42 swans), script `story/analysis/swans.py`. check-facts: 45 match.
- palette-check: PASS.
- PNC: no reuse licence found and the index name is a trade mark, so the app credits PNC as the source and says it is not made or endorsed by PNC.
- Not done: no scaffold, queries, app, Gates or publish.

## Loop 01

- Built: scaffold, wired to `twelve-days-christmas data`, one query `gifts` (12 rows, `Day` dimension, uniqueKey Day, control total on value). Data Gate tier 3 PASS. App: headline, "Follow a gift" readout, bill tree, gift ranking, notes.
- `local-app.ts` with `tmp/tests-01.json`: 22 of 22 checks, CLS 0, PASS accessibility. humanizer pass recorded.
- Claims counted: "Day 7 alone costs more than the first six days together" (F14 18,107.54 > F15 13,800.76); "swans cost most" (F37, rank 1 of 12); "lords cost most" (F38); "well ahead" (F4 80,325 vs F6 51,000); "about 98 times" (F45).
- Changed from the style guide: rank note reordered (swans first, rings second); a touch tap anywhere on a day row picks the day and shows its gift list (segments are too thin for a finger), a mouse click on a segment follows that gift.
- Controls: select "Follow a gift" (12 gift names, default "Seven swans a-swimming"); radios "Whole song" (default), "One set", "Each item"; button "Play the song"/"Pause"; range "Stop at day" 1-12 (default 12); 12 day rows, buttons "Day N, $X that day"; 12 ranking rows, buttons "<name>, $X" with aria-pressed.
- Interactions: following a gift turns it gold in tree and ranking and rewrites readout and legend. Radios re-sort bars and change the heading and note. Play steps days 1 to 12 at 0.7 s; slider or day row click (Enter) sets the stop day; later days become outlines and the running line updates. Hover or keyboard focus on a day row shows its gifts, cost and total so far; hover on a segment shows gift and set price; click follows it. Escape hides the tooltip.
- Perf click: `One set`.
- Not done yet: Gates, save-loop, package, publish, live test (waiting for tests to be merged). No `.twbx` yet.

### Loop 01, after the tests were merged

- Published twice to project Will as `Data App`. URL https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17973254125040/TheTwelveDaysBill , view LUID d3a015ef-f5ba-473e-896e-09c8990edc25. `.twbx`: `tmp/loop-01/the-twelve-days-bill.twbx`.
- After the first live test (16 of 16): added "lords", "ladies", "swans" under the day 12 blocks (inside the buttons they failed label-content-name-mismatch, so they sit below), and took the empty space out of the tree panel on desktop.
- Second live test: 16 of 16, no layout or accessibility warnings. Query p75 0.53 s; app's share about 2.8 s (7.74 s drawn minus 4.96 s Tableau); CLS 0. Perf click: `One set`.
- Gate `not_checked`: axe could not decide contrast on some text. Palette is checked by palette-check (PASS) and the colours are solid; left as is.

## Loop 02 (before tests)

- Critique fixes done: F1 (bracket and label on the tree, total line under the cost column), F2 (followed gift taller, gold pointer and name, sentence in the description), F3 (hint lines, rows only show a verse, segment click removed), F4 (day tooltip removed; verse card under the tree, hint line above it updates), F5 (follow bar, shorter header, whole tree on the first phone screen), F6 (PNC described as "a US financial group", per research; not "a bank"), F7 (one money format), F8 (one status line; day button names say what they do), F9 (verse card with chips, Start again).
- Differs from critic suggestions: F4 strip sits under the tree (12 gifts would push the tree off the phone screen above it). Footer says the index "began in 1984", not that PNC has published it since then.
- Claims counted: swans rank 1 over the song (F37), lords rank 1 per set (F38), day 7 over days 1 to 6 (F14, F15). New Facts F61 (84 gifts by day 7), F62 ($31,908.30).
- Controls: select "Follow a gift"; button "Start again" (appears after any change); radios "Whole song", "One set", "Each item"; day buttons "Day N, $X that day, show its verse" (click, Enter: show that verse); button "Play the song"/"Pause"; slider "Stop at day"; verse chips, e.g. "6 geese $930" (press to follow); ranking rows "<name>, $X, follow it"; mouse hover on a segment shows a two-line tip.
- Tests to merge: `tmp/tests-02.json` (replaces full-check, day-row, segment-click, phone-row; drops tree-tooltip, whose tooltip is gone; adds follow-maids, start-again, verse-chip).

## Loop 02 (published)

- Gates passed; `.twbx`: `tmp/loop-02/the-twelve-days-bill.twbx`. URL: https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17973254125040/TheTwelveDaysBill . View LUID d3a015ef-f5ba-473e-896e-09c8990edc25.
- First live test: 19 of 19. Phone picker cut off "Seven swans a-swimming", so "Start again" moved beside the page name on phones. Verse chips now named "..., follow it".
- Second live test: 19 of 19, no layout or accessibility warnings. Query p75 0.61 s; app's share about 2.75 s (7.71 s drawn minus 4.96 s Tableau); CLS 0. Perf click: `One set`.
- Left as is: the segment tip can cover the total line while a mouse rests on day 12 (it goes when the mouse leaves). Gate `not_checked` contrast: solid colours, palette-check PASS.

## Loop 03 (build, before tests)
- F10: total under the tree follows the stop day. F11: verse card ruled off, labelled "The verse you're reading", chips have a visible instruction. F13/F14: hint says the swans are why day 7 jumps and what a block is; readout says the rank. F12: whole-number share, "each time it's sung". F15: unsung days named, slider output silent. F16: `text-wrap: balance`.
- Not done: phone order keeps the verse card above the ranking, because a tapped day row has to answer next to the tree.
- "Most / least of any gift" counted: song cost of swans 80,325 is exceeded by 0 of 11; maids 780.80 is below all 11 (the ranking shows all twelve).
- New and changed tests in `tmp/tests-03.json` (full-check and segment-tooltip replace entries; stopped-early and maids-place are new). `local-app.ts`: they pass; only the two old strings fail.

## Loop 03 (published and tested)
- Gates: accessibility PASS, data PASS tier 4. `.twbx`: `tmp/loop-03/the-twelve-days-bill.twbx`.
- URL https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17973254125040/TheTwelveDaysBill, view LUID d3a015ef-f5ba-473e-896e-09c8990edc25.
- Perf (click `One set`): query p75 0.59 s, data drawn 7.99 s of which Tableau 5.04 s, CLS 0.
- Live test with `--all`: 50 of 50, no layout warnings. One live test unused; nothing worth another publish.
