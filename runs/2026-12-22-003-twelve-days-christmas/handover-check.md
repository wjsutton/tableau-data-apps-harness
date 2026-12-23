# Handover check: 2026-12-22-003-twelve-days-christmas

No claim was found wrong. The claims that rest on PNC's pages or outside sources could not be checked (no web access).

How checked: "CSV" is `tools/csv_sql.py` on `data/twelve-days-christmas.csv`, weighting each row by 13 minus Day for the whole song. "VDS" is `query-datasource` on the published source. "Screens" are `screenshots/final/` (full, stopped-early, one-set, each-item, full.aria.yml).

## The one insight, worked out from the rows

Singing all 12 days gives 364 gifts costing $223,602.76, against $52,983.24 for one set of each (4.2203 times). The swans are the largest share at $80,325 (35.9231%). This agrees with the handover.

## Claims

| Claim | What the data says | How checked | Verdict |
|---|---|---|---|
| App title: The Twelve Days Bill | Same on the page | Screens, data-profile | right |
| Headline: "Sing it right through and the gifts come to $223,602.76" ("plain, true headline with the total") | Sum over the 12 rows of price x (13 - Day) = 223,602.76. It names no gift and makes no claim about the others | CSV, VDS, screens | right |
| Every gift each time the song gives it costs $223,602.76 [F1] | 223,602.76 | CSV, VDS | right |
| 4.22 times one set of each [F3] | 223,602.76 / 52,983.24 = 4.2203 | CSV | right |
| That is 364 gifts [F2] | Sum of Day x (13 - Day) = 364, counting the partridge and pear tree as one | CSV | right |
| Over the whole song the swans are dearest at $80,325 [F4, F37] | Swans 80,325; next is lords 51,000. No other gift is higher (11 checked) | CSV | right |
| 35.92% of the bill [F5] | 35.9231% | CSV | right |
| With one set of each it is the lords, $17,000 [F7, F38] | Lords 17,000; next is swans 13,387.50 | CSV | right |
| Day 7 alone costs $18,107.54 [F14] | 18,107.54 | CSV | right |
| More than days 1 to 6 together, $13,800.76 [F15] | Days 1 to 6 = 13,800.76 | CSV | right |
| "The day-by-day tree, where day 7 jumps" | Day 6 4,720.04 to day 7 18,107.54. The rise is the swans' 13,387.50. It is not the largest dollar rise (day 10 adds 17,000), and the handover does not say it is | CSV | right |
| "The dearest gift changes with the way you count" | Whole song: swans. One set: lords. Each item: swans (1,912.50, lords 1,700). So it changes, between two gifts | CSV, screens | right |
| What would the gifts cost, which cost most, how much in total (the app answers this) | All three are on the page | Screens | right |
| 12 centred stacked bars on one dollar scale | 12 bars; widths of days 1, 7 and 12 are in proportion to their totals by eye, not measured in code | Screens | right |
| A ranking with three ways of counting (whole song, one set, each item) | Three options present | Screens | right |
| Gold marks only the gift you are following | The gold colour in the styles is used on the followed gift's blocks, label, pointer, chip, row and readout edge | styles.css, screens | right |
| Both sides of the day 7 claim are written on the chart | $13,800.76 and $18,107.54 both shown | Screens | right |
| A tree that adds up under it as the song plays | Under-tree total at day 6 is 56 gifts, $13,800.76; at day 12, 364 and $223,602.76. Both match the running sum. Only these two states seen | CSV, screens | right |
| A ranking that shows why the dearest gift changes | The whole-song note says the swans arrive six times and the lords three (7 rows of verse: 13 - 7 = 6, 13 - 10 = 3) | CSV, screens | right |
| Price history is not in the data | Three columns: Day, Gift Received, 2026 Estimated Value | CSV | right |
| Source: PNC Christmas Price Index 2026, at the URL given; source supplied | card.json says the same, status "supplied" | card.json, data-profile | right |
| The page says it is not made or endorsed by PNC | It does, in the footer | Screens | right |
| Data source name and LUID, 12 rows | 12 rows, sum 52,983.24 at that LUID | VDS, data-profile (name) | right |
| Cleaning changed nothing | `changes: []` | card.json | right |
| The file states no currency | No currency column or symbol | CSV | right |
| US dollars is from PNC's page | card.json and data-profile record it; page not opened | no web access | can't check |
| No reuse licence was found for PNC's figures | card.json and data-profile record it; search not repeated | no web access | can't check |
| PNC changed the maids' wage basis in 2026 | Only data-profile's web citation; the CSV cannot show it | no web access | can't check |
| Price per item is the set price divided by the day number | 13,387.5 / 7 = 1,912.50; 156.16 / 8 = 19.52; the other rows match the app's list | CSV, screens | right |
| The every-repeat total is our calculation | Recomputed: 223,602.76 | CSV | right |
| That total matches PNC's published figure | data-profile cites 223,602.76 from PNC's release, which is equal; release not opened | no web access | can't check |
| Lisa Trescott, Alison Pitt and Mark Bradbourne vizzes, looked at, nothing copied | Nothing in the files I may use shows this | not checkable here | can't check |
| The index name is a trade mark | Not in the data | no web access | can't check |
| Pounds would need an exchange rate from outside the data | No rate in the data | CSV | right |
| The app does not use "birds" or "people" as groups | "birds" appears only in the gift name "calling birds" | app.js search, full.aria.yml | right |

## Not checked

These are about the build process, not the data: URL, harness version and tag, loop scores (83, 87, 88) and target, open issues F17 to F24 (including the 140px gap), speed figures, the gate failure, and "Loops that got worse: none".
