# Domain brief: Twelve Days of Christmas

Started 2026-12-22. Script: `story/analysis/profile.py`.

## What the data is

- 12 rows, one per gift in the song "The Twelve Days of Christmas", with an estimated 2026 value. [data]
- It matches PNC's 2026 Christmas Price Index (total, top and bottom values). [web: https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html, 2026-12-22] [web+data]
- Publisher PNC, a US financial group; the 2026 edition is the 43rd. [web: https://www.pnc.com/insights/wealth-management/markets-economy/the-cost-of-christmas-rises-in-pncs-2026-index.html, 2026-12-22]
- PNC's investment office gathers prices from bird hatcheries, nursery suppliers, dance and theatre troupes and jewellery shops, domestic goods and services only. [web: https://www.pnc.com/insights/corporate-institutional/asset-management-group/addingalpha/december-2025-pnc-christmas-price-index.html, 2026-12-22]
- It is a light-hearted index, not an official statistic. [web: https://en.wikipedia.org/wiki/Christmas_Price_Index, 2026-12-22]
- Values are US dollars; the file does not say so. [web: https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html, 2026-12-22]
- No reuse licence found; the names are PNC trade marks. [web: https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html, 2026-12-22]

## Columns

| Field | Plain English | Type | Missing | Distinct | Range |
|---|---|---|---|---|---|
| Day | The verse of the song where the gift first appears | integer | 0 | 12 | 1 to 12 |
| Gift Received | The line of the song, such as "Two turtle doves" | text | 0 | 12 | all different |
| 2026 Estimated Value | Price in US dollars of one whole set of that gift | real | 0 | 12 | 156.16 to 17000 |

All from [data]. No repeated rows, days or gifts [data].

## Grain

One row per gift. `Gift Received` names a row; so does `Day`. [data]

## How the subject is laid out

This layout explains more than any behaviour does.

- The song is cumulative: each new verse sings all the earlier gifts again. PNC's "True Cost of Christmas" counts every repeat, 364 gifts in all, while the headline index counts one set of each. [web: https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html, 2026-12-22]
- So the gift of day N (N items) arrives 13 minus N times: the partridge 12 times, the drummers once. [inferred] Weighting each row this way gives exactly PNC's True Cost figure, so the rule holds. [data]
- "Day" also equals the number of items in the gift (one partridge, two doves, up to twelve drummers). [data] (read from the gift names)
- Each value is the price of one set (all seven swans), not one bird or person. [web: https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html, 2026-12-22]
- "A partridge in a pear tree" is the bird plus the tree, and the tree is most of the cost. [web: https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html, 2026-12-22]
- Ladies and lords are priced as hired performers (a dance company, a ballet). [web: https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html, 2026-12-22]
- "Eight maids a-milking" is an unskilled wage only: no cows, no milk. [web: https://en.wikipedia.org/wiki/Christmas_Price_Index, 2026-12-22]
- The four entertainment gifts are days 9 to 12. [web: https://www.pnc.com/insights/wealth-management/markets-economy/PNCs-Christmas-Price-Index-By-The-Numbers.html, 2026-12-22]
- The order of the last four gifts differs between versions of the song. [web: https://en.wikipedia.org/wiki/The_Twelve_Days_of_Christmas_(song), 2026-12-22]
- The twelve days start at Christmas; one account runs from Christmas Day to 5 January. [web: https://en.wikipedia.org/wiki/The_Twelve_Days_of_Christmas_(song), 2026-12-22]

## Benchmarks, checked against the data

| Figure | Web | Data | Tag |
|---|---|---|---|
| Index total (one of each) | 52,983.24 | 52,983.24 | [web: https://pnc.mediaroom.com/2026-12-01-PNCs-2026-Christmas-Price-Index-Holiday-Inflation-Cools,-but-the-Band-Gets-a-Raise, 2026-12-22] [web+data] |
| True Cost (all repeats) | 223,602.76 | 223,602.76 | [web: https://pnc.mediaroom.com/2026-12-01-PNCs-2026-Christmas-Price-Index-Holiday-Inflation-Cools,-but-the-Band-Gets-a-Raise, 2026-12-22] [web+data] |
| Core index (no swans) | 39,595.74 | 39,595.74 | [web: https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html, 2026-12-22] [web+data] |
| Lords | 17,000.00 | 17,000.00 | [web: https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html, 2026-12-22] [web+data] |
| Maids | 156.16 | 156.16 | [web: https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html, 2026-12-22] [web+data] |

All 12 per-gift prices on the PNC page equal the file's. [web: https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html, 2026-12-22] [web+data]

Outside the file (no history in the data): total up 2.7% on a restated 2025. [web: https://pnc.mediaroom.com/2026-12-01-PNCs-2026-Christmas-Price-Index-Holiday-Inflation-Cools,-but-the-Band-Gets-a-Raise, 2026-12-22]

## What people commonly get wrong

- Reading the total of the column as "the cost of the twelve days". It is one of each. [data]
- "The index measures inflation." It is a light-hearted comparison with the official index. [web: https://en.wikipedia.org/wiki/Christmas_Price_Index, 2026-12-22]
- "The song is a secret catechism." No evidence for it. [web: https://en.wikipedia.org/wiki/The_Twelve_Days_of_Christmas_(song), 2026-12-22]
- "Calling birds" were once "colly" (coal-black) birds. [web: https://blogs.loc.gov/catbird/2016/12/is-it-four-calling-birds-or-four-colly-birds-a-twelve-days-of-christmas-debate/, 2026-12-22]

## Open questions for Will

- May the app show PNC's figures, given no reuse licence was found?
- Should the app count the twelve days from 25 or 26 December? The data does not depend on it.
