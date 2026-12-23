# Sceptic report

Script: `story/analysis/sceptic.py`. Quality Facts: Q1 to Q11.

| Check | Rating | What was found |
|---|---|---|
| Completeness | OK | 12 rows, all 12 days, no blanks [Q1][Q6]. The clean file equals the source file. |
| Duplicates and impossible values | OK | No repeated gift or day; no zero or negative value. The number word in each gift name matches its Day. |
| Totals among the rows | OK | No row equals the sum of the others or of the earlier rows. |
| Outliers | Caveat | Lords (17,000.00) and swans (13,387.50) lie above the usual outlier fence. Both match PNC's page, so they are real list prices, not errors. PNC calls swans the most volatile gift. [web: https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html, 2026-12-22] |
| Collection bias | Caveat | One year, one publisher, one supplier per gift in places. PNC is not an official statistics body. [web: https://en.wikipedia.org/wiki/Christmas_Price_Index, 2026-12-22] |
| Definitions that change | Caveat | The maids' wage basis changed in 2026 and 2025 was restated. [web: https://pnc.mediaroom.com/2026-12-01-PNCs-2026-Christmas-Price-Index-Holiday-Inflation-Cools,-but-the-Band-Gets-a-Raise, 2026-12-22] No effect inside this one-year file. |
| Counts read as rates | Caveat | A row is one set, so ten lords and one partridge are not like for like. Price per item is the value divided by Day. |
| What is missing | Caveat | No currency, no earlier years, no online price, no method, no split of bird and pear tree. |
| Headline against benchmarks | OK | One of each 52,983.24; every repeat 223,602.76; without swans 39,595.74. All equal PNC's. [web: https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html, 2026-12-22] [web: https://pnc.mediaroom.com/2026-12-01-PNCs-2026-Christmas-Price-Index-Holiday-Inflation-Cools,-but-the-Band-Gets-a-Raise, 2026-12-22] |
| Layout | Blocks the claim | The sum of the column is NOT the cost of the twelve days: the song repeats gifts, so the gift of day N is received 13 minus N times. Any "total for the twelve days" must use that weighting. "Which gift is dearest" has two answers (one of each, or every repeat), so the app must say which it uses. |
| Forecasts | OK | None. "2026 Estimated Value" is PNC's published price for 2026, released 1 December 2026. [web: https://pnc.mediaroom.com/2026-12-01-PNCs-2026-Christmas-Price-Index-Holiday-Inflation-Cools,-but-the-Band-Gets-a-Raise, 2026-12-22] |

## How might we be wrong?

- The repeat rule assumes you receive a fresh set every time it is sung. That is PNC's reading and the usual one.
- Price per item divides a set price by the number in it. It assumes the set scales evenly. For day 1 it includes the pear tree, so it is not the price of a partridge.
- Grouping "birds" and "people" is our reading of the gift names. Maids are a wage with no cows.

## What else could someone conclude?

- "Lords are the most expensive gift" is true for one set, false over the twelve days.
- "Gold rings cost the most" is false in both.

## What matters but can't be measured

Whether any of it could really be bought or hired, and what the reader's own prices would be.
