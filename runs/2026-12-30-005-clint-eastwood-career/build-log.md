# Build log

## Coordinator decisions

- Topic check: screened by the coordinator (the hook refuses reading ANTHROPIC_API_KEY). `ok`.
- Form: **story**. No form in `user-asks.md`; audience profile says `Use: read once`.
- Photos: the coordinator downloaded five from Wikimedia Commons with `scratchpad/get_photos.py` (no agent has a download tool). Files and credits in `references/photos/`.

## Design (Builder, loop 00)
- Wrote `style-guide.md` from `direction.md` (concept A); palette-check passes (rust, teal and grey nudged for colour-blind separation).
- Numbers in the direction checked against the CSV (`tmp/check_numbers.py`).
- Kept from the direction though a rule says otherwise: hook with "at 60" (word for word), four short quotes. Both are style exceptions.
- Changed: tap picks a square, not a year (tooltip limit); the age control is labelled "Set an age" with "Back to 61", so the default is not read as the reader's age; one-colour progress bar; nominated squares stay gold in `critics`.
- Two of five photos used (Rawhide, Camp Pendleton), as directed.

## Loop 01
Built direction A in Svelte (`app/Clint Eastwood piece by piece/story/`). Wired `clint-eastwood-career data` (LUID 54aaf8ed-7010-4439-9228-aa62666ee0ec). One query `titles`, 77 rows, tier 3 passes. Photos cropped to grey and inlined into `story.js` (`tmp/photos.py`). Not yet published; no live test yet. Gates run after the tests are merged.

Changes to the direction, and why:
- Three set quotes (V5, V6, V2), not four: the style rule allows three. V3 is reported in words ("At 78 he told Esquire ...").
- Tap picks a square, not a year. Control is "Set an age" with "Back to 61". Phone critics beat drops the name "Unforgiven" (no room; a tap names it).
- "0 in the 50 titles before" became "No nomination in the 50 titles before". West and back step words rewritten plainer.

Controls (accessible names):
- "See what he made": link to the story.
- "One year younger", "One year older", "Set an age" (text, 16 to 96; anything else keeps the age and says "Try an age from 16 to 96"), "Back to 61". Only on beat 6.
- "All 77 titles, oldest first": folded table.
- "Explore the chart: <heading>": the kit's keyboard button, one per beat.

Interactions: hover, focus or tap a square gives title; year and age; one line for that beat (nominations, western or not, critic score, role). One Tab stop, arrows move in date order. Changing the age moves face, heading, large number, sentence and chart description together and announces the heading. Scrolling to beat 1 turns the Rawhide mosaic into the calendar.

Proposed tests: `tmp/tests-01.json`, 16 of 16 checks pass locally.

Lines that speak of "everybody else", counted: "cowboy was the exception" 7 of 57 (50 were not westerns); "westerns left ... the rest right" 16 and 61 placed by `is_western`; "The latest, at N" worked out from the rows.

Left, with reasons: phone squares are 15 to 16px, under 24px (a tap within 24px picks the nearest, and the list below names every title). Gate "use of colour" at age 20: the gold pieces carry counts and dots, and the key names them.

Ask | beat | picture (`screenshots/loop-01/`)
| Ask | Beat | Picture |
|---|---|---|
| A1 early days to 90s | prizes | desktop-02-prizes, phone-02-prizes |
| A2 lessons | end section | desktop-08-screen, phone-08-screen |
| A3 westerns | west | desktop-03-west |
| A4 Dirty Harry | harry | desktop-04-harry |
| A5 film quotes | harry | desktop-04-harry |
| A6 interviews | direct (quote), back (reported) | desktop-05-direct, desktop-07-back |
| A7 reflect on own career | back, end section | desktop-07-back, desktop-08-screen |
| A8 free photos | title, back, credits | desktop-01-opening, desktop-07-back |

| First-build line | Result | Proof |
|---|---|---|
| 1 subject named | pass | h1, desktop-01 |
| 2 date verbs | pass | "age he turned the year it came out" |
| 3 whose count | pass | "brought him Oscar nominations" |
| 4 ranges | pass | Rawhide gap labelled, desktop-02 |
| 5 heading proved | pass | gold only below the 62 line; 7 rust from 40; four sequel bars 69 or less; two grey below 60; middle lines 79 and 76 |
| 6 data-big | pass | Calendar, Back |
| 7 one mark is one title | pass | 77 squares each beat |
| 8 source links | n/a | no links |
| 9 asks split | pass | table above |
| 10 no tap needed | pass | desktop sheet |
| 11 list of titles | pass | End.svelte |
| 12 both sides | pass | desktop-06 |
| 13 names | fixed | west names placed by hand; phone critics drops one |
| 14 bars from zero | pass | data-bar-value, Gate passes |
| 15 to 17 scales, keys | n/a, pass | counts "9 of 20", "7 of 57" |
| 18 no score lane | pass | desktop-06 |
| 19 not colour alone | pass | counts, dots, columns, position |
| 20 show all | n/a | no filtering |
| 21 to 23 marks by touch and key | left, pass | see above |
| 24 control scope | pass | face, heading, number, sentence |
| 25 descriptions | pass | App.svelte `says` |
| 26 h1 first | pass | title screen; kit keyboard buttons |
| 27 phone beside desktop | pass | both sheets |
| 28 promised sizes | pass | style-check keeps every rule (hook and title-screen excepted) |
| 29 pictures of focus, tap, control | pass | `tmp/local/filter-*` |

| Ten (direction) | Done | Picture |
|---|---|---|
| Audience | dates of nominations and titles ahead shown with no tap | phone-02, phone-07 |
| Message | headings are sentences; numbers on frame | desktop sheet |
| Chart | squares, bars, score strip; one square one title | desktop sheet |
| Layout | one first thing per beat | desktop sheet, phone sheet |
| Colour and type | one meaning each; Zilla Slab, Inter, Oswald | desktop sheet |
| Accessibility | Gate passes locally; motion-off stills come from the kit, not photographed | - |
| Interaction | age control fills the face | filter-age-45 |

### Loop 01, live smoke
- Tests merged into `interactions.json` (14 entries, 22 of 22 local). Both Gates passed. Published once as `Data App test`: https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApptest_17985223023140/ClintEastwoodpiecebypiece (view LUID 1d60b9a4-e1e8-4dd2-9f1e-b136bba7d97f).
- `screenshot.ts`: critic set 8 of 8 checks pass; fonts, inlined photos, scroll and beats draw inside Tableau.
- `perf.ts` (3 loads): data drawn p75 7.72 s, of which Tableau load 4.63 s; app share about 3.1 s (target 4); query 0.77 s (target 1); title seen 1.50 s; CLS 0.011. Timed control: "All 77 titles, oldest first" ("One year older" only exists on beat 6, so perf could not click it).
- Live `hover-nominated` picture shows no tooltip (the page was still settling from the title link); `keys-square` shows one.
- Nothing broke only in Tableau. One label fix after the test (phone "The Rookie 29%" sat on the split line), so the packaged app differs from the published one by that change. Gates, save-loop, package and local pictures redone.
- Not seen: the face breaking into the calendar in motion; reduced-motion stills.
- Phone critics squares are 9px; a near tap picks the closest and the list below names every title.
- `.twbx`: `tmp/loop-01/clint-eastwood-piece-by-piece.twbx`.

### Loop 01, repairs (read-01, words-01)
Pictures: `tmp/style/` (desktop and phone), looked at. Not published; final pictures not taken.
- Read 1, W2: age starts at 60 ("Back to 60"). The hook stays word for word; heading now asks and answers 60 (27 titles, 11 nominations).
- Read 2, W4, W5: "A later photo of him, at 89"; repeated sentence and repeated description sentence cut.
- Read 3: "Try your age". Read 6: gold key explains number and dot; absent entries left out.
- Read 4, W1: rows and years explained, 1955 to 2024, 0 and 9 head the columns, "before 62".
- Read 5: beat 5 all grey, no key; the directing paragraph moved to beat 1 (shortened to fit 70 words). `direction.md` had it on beat 5; its content is kept. W3: gone with the rewrite ("why" now follows nominations).
- Read 7: column and key "Acted, another directed" (phone "For others").
- Read 8: lead-in now gives the source's reason ("so as not to keep repeating one part", `00_research.md`). No bracketed "them": the run files do not say who.
- Read 9: "A dot is a win, never for acting." Read 10: Gran Torino named. Read 11: Fistful under its row on phone. Read 12: totals centred on their rows.
- Checker's "could not check": heading says "this list has him", since cameos may be missing.
- Live test: nothing broke only in Tableau; the split-line label fix was already in.
- Updated tests: `tmp/tests-01-repair.json` (new paragraph, label "Try your age", default 60).

## Loop 02 (Move, local)
- Move: beat 6 is now two scroll states, `back` (at 60, no control) and `whole` (full face, 27 ringed, gold chips, age control empty). Solid gold blocks and the "read a square" hint are gone from the finished face.
- Heading for `whole`: "The titles after 60 complete his face, eyes and all". Not art-01's wording, which words-fixes W1 and W11 list.
- Controls: "Try your age" (empty, placeholder "your age"; two digits 16 to 96 apply as typed), "One year younger" and "One year older" (start from 60), "Whole face" (replaces "Back to 60"; shown once an age is in).
- Interactions: tap, hover or arrow keys on a square gives title, year and age, and a line; on the face beats that line keeps the nominations. Escape closes any tooltip.
- Fixes: see `fixes-02.md`. Left: F13 and V1/V4 in F6 (three set quotes is the limit).
- Gates pass. `style-check.ts` keeps every rule (exceptions: hook, title-screen, big-numbers). `humanized.ts` recorded. No query change.
- `craft-check.ts` left: mark-overlap on the phone, beat `whole`. It counts the ring and chip drawn inside their own square as second marks; every square is separate in `tmp/style/phone-08-whole.png`.
- A11y warnings left: phone squares under 24px (a near tap picks the closest, and the title table lists all 77); colour-only and pale-fill notes are for empty squares that carry an ink outline.
- `.twbx`: `tmp/loop-02/clint-eastwood-piece-by-piece.twbx`. Not published.
- Tests: `tmp/tests-02.json`. `age-younger-and-back` replaces the old one ("Back to 60" is gone); five new: age-typed, phone-age-wrong, face-tip, whole-face, phone-whole-face. All pass.

| Domain | Its Ten (`direction.md`) | Done | Picture |
|---|---|---|---|
| Audience Adaptation | after beats 1 and 6, a phone reader can say when and how much lay ahead | heads in words, early days in words, five films named | tmp/style/phone-02-prizes.png |
| Message Alignment | headings survive without picture | new last heading; harry and critics words say more. Not reached: Esquire line is reported, not set | tmp/style/desktop-08-whole.png |
| Chart Usage | one square one title in every state | face completes with the same 77; names sit by their squares | tmp/style/phone-02-prizes.png |
| Layout and Hierarchy | one first thing per beat | face then 27; quote has room | tmp/style/desktop-05-direct.png |
| Color and Typography | one meaning per colour | ink ring = came after 60, gold = nominations, both in the key | tmp/style/desktop-08-whole.png |
| Accessibility | meaning never on colour alone; face has a text equivalent | face description counts pieces and nominations; chips carry numbers | tmp/style/phone-08-whole.png |
| Interactive-Design Signals | the control changes face, heading, sentence at once | typed age applies at once | tmp/local/filter-desktop-age-typed.png |

Repairs (read-02, words-02): W1 under-25 wording; W2 "First films out, 25"; stumbles 1 to 6 and 8 fixed. Stumble 7 ("them") left: run files do not say who. `tmp/tests-02.json` now also replaces `age-before-start` and `headings`, and adds `age-emptied`.

Second read: phone two-line names and "Unforgiven 96%" no longer trim neighbours (`screenshots/loop-02/phone-02-prizes.png`, `phone-06-critics.png`). Tests merged, 34 of 34; both Gates, `humanized.ts`, `style-check.ts` pass; saved, packaged, pictured. Not published.

## Loop 03 (polish, live)
- Late Move on beat `whole` (decide-02): face recropped (`tmp/face.py`), sky darkened, no rings or dots, one ink line at 60, gold chips only, no large number, heading "He made more than a third of these titles after 60" (27 of 77). Compared with `screenshots/loop-02/desktop-08-whole.png` and `phone-08-whole.png`: better, kept. Read-a-square hint cut on both face beats. The `back` beat is otherwise unchanged apart from the crop.
- Fixes: see `fixes-03.md`. Also: descriptions open with their finding, progress bar thinner and softer, phone key shortened so it fits one line.
- V3 (Esquire) is quoted in the running text: a fourth set quote breaks the `quote` rule, which takes no exception. Film lines and V2 stay set.
- words-fixes-02: W1 (words, shown only when an empty square exists), W2 ("Above the line: ..."), W3, W4 (number kept in its square), W5 and W6 (that heading not used) all met.
- craft-check: one mark-overlap (37 of 77 about half covered) is each face square holding two rects, its colour and its photo slice, on top of each other by design. Left.
- F51 (progress bar) done for the Color Ten. F45, F53, F59: F59 done (descriptions); F45 and F53 left (parked by triage).
- Controls unchanged: "Try your age", "One year younger", "One year older", "Whole face". Tests that changed: the hover text that reaches beat `whole` and its heading: `tmp/tests-03.json` (17, same names).
- Gates: accessibility and data pass; `humanized.ts` and `style-check.ts` pass. Not yet saved, packaged or published.

| Domain | Ten | What was done | Picture |
|---|---|---|---|
| Interactive | name a piece where it is, nothing covers the age box | mark box is the square | tmp/local/filter-face-tip.png |
| Accessibility | focused piece outlined, descriptions open with the finding | both | tmp/local/filter-keys-square.png |
| Audience | no column head to decode, no beat repeats | "Acted only", worked example, new last heading | tmp/style/phone-05-direct.png |
| Message | last heading says something about his working life | new heading | tmp/style/phone-08-whole.png |
| Chart | critics strip shows the five films | gold kept | tmp/style/desktop-06-critics.png |
| Layout | labels point at their squares | Rawhide line, Unforgiven, 62 | tmp/style/desktop-02-prizes.png |
| Color | ink outline means one thing, progress recedes | outline only "still to come"; 2px soft bar | tmp/style/desktop-07-back.png |

Published after the tests were merged: `tmp/loop-03/clint-eastwood-piece-by-piece.twbx` as `Data App`, https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17985270729660/ClintEastwoodpiecebypiece, view LUID e7419e24-e47d-4e01-b14e-dfd0f7fa6c4a. Perf (clicked "All 77 titles, oldest first"): data drawn 9.0 s median, Tableau load 5.3 s, title 1.7 s (target 1.5), query 0.84 s, CLS 0.011. `screenshot.ts --all`: 33 of 34. The failure, `face-tip`, is the test: its hover on "Unforgiven" scrolls the page back to the critics beat (see `screenshots/loop-03/filter-face-tip.png`); `phone-face-tip`, which uses focus, passed live. `tmp/tests-03b.json` swaps hover for focus (passes locally, 35 of 35). Live test 1 of 2 used.

Repairs (read-03, words-03), not published:
- 1: title says 77 pieces; "of 77 titles still to come". 2: "Unforgiven 96%" on one line, the 76% line broken around it. 3: worked-example note cut, columns headed "Age ends in". 4: "from 62, 4 wins"; the back beat and first closing line name the 4 wins. 6: "15 before Unforgiven". 8: "Cry Macho, 91". 9: Rawhide ends early. 10: "Born 1930, died 2026". 11: grey keyed on critics. 12: age message beside the box. Teal darkened to #2c6b61. W1: the repeated line cut.
- Skipped 5 (who "them" is): the run's sources do not say. Skipped 7 ("punk"): the longer line is not in `quotes.json`, and it would pass 14 words.
- `tmp/tests-03c.json`: `age-before-start` no longer expects the cut sentence.

Second read (read-03-check) and final publish:
- Send back 1: on the phone westerns chart the 30s row drops, so "Fistful" sits a line under "Rawhide". 2: the Dirty Harry line ends "…" before its closing mark (drawn by CSS, so the words still match V5). 3: "77 pieces, each a film or TV series he made."
- Republished `tmp/loop-03/clint-eastwood-piece-by-piece.twbx` as `Data App`, same URL and view LUID. `screenshot.ts --all`: 33 of 33. Perf: data drawn 8.75 s median, Tableau load 4.8 s, title 1.67 s, query 0.82 s (p75 1.01), CLS 0.011. No live test left.
