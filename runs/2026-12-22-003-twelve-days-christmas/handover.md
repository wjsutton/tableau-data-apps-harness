# Handover: 2026-12-22-003-twelve-days-christmas
- App title / URL / harness version: The Twelve Days Bill / https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17973254125040/TheTwelveDaysBill / b498364 (tag v1.1.0)
- Route (fresh / remake / style-transfer) and source credit: fresh. Source: PNC Christmas Price Index 2026, https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html. The page says it is not made or endorsed by PNC.
- Audience and the question the app answers: people who know the song and are curious, in a festive mood. What would the gifts cost today, which cost most, and how much does it all add up to?
- The one insight (one sentence: the vital clue of the story the app tells, with its Fact IDs) + 3 supporting findings with numbers and Fact IDs:
  Receiving every gift each time the song gives it costs $223,602.76 [F1], 4.22 times one set of each [F3].
  1. That is 364 gifts [F2].
  2. Over the whole song the swans are dearest at $80,325 [F4, F37], 35.92% of the bill [F5]; with one set of each it is the lords at $17,000 [F7, F38].
  3. Day 7 alone costs $18,107.54 [F14], more than days 1 to 6 together at $13,800.76 [F15].
- Story arc: hook → tension → reveal: the total for singing it right through; the day-by-day tree, where day 7 jumps; the ranking, where the dearest gift changes with the way you count.
- Design choices worth showing (from style-guide.md): a "bill tree" of 12 centred stacked bars on one dollar scale; a ranking with three ways of counting (whole song, one set, each item); gold marks only the gift you are following, on a dark pine page.
- What's improving the score (strengths the critic found, with evidence): a plain, true headline with the total; both sides of the day 7 claim written on the chart; a tree that adds up under it as the song plays; a ranking that shows why the dearest gift changes. Score 83, 87, 88 over the three loops.
- What's holding the score back (open issues, by severity): 88 against a target of 95, short by 7. No high or medium issues. Low (critique-03):
  - F17: clicking a tree block shows the verse, it does not follow the gift.
  - F18: stopped at day 6 with day 9 picked, two running totals show.
  - F19: after picking a day, the reason for the day 7 jump is replaced.
  - F20: about 140px of empty space under the desktop ranking.
  - F21: on a phone the ranking is far down with no link to it.
  - F22: unsung blocks of the followed gift are hard to see.
  - F23: the followed gift's total does not stand out in the readout.
  - F24 (judged, not tested): the tree's text alternative does not say when the song is stopped early.
  - Speed targets were met: query p75 0.59 s (target 1 s), the app's share of the load 2.80 s (target 4 s).
- What the Gates caught (from `gates/log.md`: each failure before a publish, what was wrong, and how it was fixed): one failure, Accessibility Gate, loop 01 (07:26). The text added inside the day 12 row button was not part of its accessible name (label-content-name-mismatch, 2.5.3). The "lords", "ladies" and "swans" labels were moved below the blocks and it passed. The contrast of some text could not be decided by the checker.
- Loops that got worse, and why they weren't published (from `loop-log.md`; "none" if so): none.
- For a remake: the original's score and shortcomings, and what the app did about each: not a remake.
- What we'd do with more time: close F17 to F24; add price history (not in the data) if a licence allowed it.
- Screenshots: screenshots/final/*.png
- Data source and caveats (with a Data card: the credit, whether the source was supplied, identified by the Researcher or unknown, and what cleaning changed): `twelve-days-christmas data` (LUID 01dedd62-2b36-4ac5-9ef2-5ef6e962f79a), 12 rows. Source supplied: PNC's page above. The dataset is also public as #MakeoverMonday 2026 week 51, https://makeovermonday.vercel.app/dataset/twelve-days-of-christmas, which states no licence. Cleaning changed nothing. The file states no currency (US dollars is from PNC's page). No reuse licence was found for PNC's figures. PNC changed the maids' wage basis in 2026. Price per item is our division of the set price by the day number. The every-repeat total is our calculation and matches PNC's published figure.
- Inspiration credits (reference vizzes and authors): Lisa Trescott, "12 Days of Christmas"; Alison Pitt, "The 12 Days of Christmas"; Mark Bradbourne, "12 Days of Christmas #SWDChallenge". Looked at; nothing copied.
- Open questions for Will (from `story/06_story_brief.md`):
  - May the app show PNC's figures, given no reuse licence was found and the index name is a trade mark?
  - Should the app show pounds as well? It would need an exchange rate from outside the data.
  - Are "birds" and "people" acceptable groups? (The app does not use them.)
