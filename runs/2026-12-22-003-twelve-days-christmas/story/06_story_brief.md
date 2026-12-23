# Story brief: Twelve Days of Christmas

## Summary

The price list in the data adds up to 52,983.24 [Q9] US dollars, but that is only one of each gift. The song sings every earlier gift again on each new day, and if you receive them every time the bill is 223,602.76 [F1], for 364 [F2] items. That also changes the winner: with one of each, ten lords are the dearest gift, at 17,000 [F7]; over the whole song, the swans are, at 80,325 [F4].

## Assumptions

- Values are US dollars (PNC's page; the file does not say). [web: https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html, 2026-12-22]
- "Every time the song gives it" means a fresh set each time, so the gift of day N arrives 13 minus N times.
- Price per item is the set price divided by the number in the set.
- "Birds" and "people" are our grouping of the gift names.
- The data is a single year's prices. Nothing here says anything about change over time.

## Candidate stories

### 1. The song costs far more than the price list

- **The body:** the song is well known, and its repeats are easy to overlook when pricing it.
- **The evidence:** 12 [Q1] rows, one per gift, weighted by how often the song gives each.
- **The vital clue:** every repeat costs 223,602.76 [F1], which is 4.22 [F3] times one of each at 52,983.24 [Q9].
- **The killer:** your true love hands over 364 [F2] items, not 12 [Q1] lines of a list.
- **Zoomer pairing:** total first, then follow the gold rings. Rule for the case: a gift from the middle of the price list (rank 6 [F10] of 12) that readers expect to be dear. One set is 1,649.90 [F9]; over the song you get 40 [F33] rings for 13,199.20 [F32], which lifts them to rank 4 [F11]. You would also receive the partridge 12 [F16] times.
- **Caveats:** the total matches PNC's "True Cost of Christmas". It is in-shop prices, a bit of fun, and not what you would pay.
- **Suggested visuals:** (a) a calendar or staircase where each day adds all gifts so far; (b) one set against every repeat (`once_vs_repeats`).
- **Confidence:** high. The computed total equals PNC's published figure, which is an independent test of the repeat rule.

### 2. Lords win the price list, swans win the song

- **The body:** "which gift costs most?" is a natural question, and it has two answers.
- **The evidence:** rank of each gift, once and with every repeat.
- **The vital clue:** lords are rank 1 [F38] and swans rank 2 [F39] with one of each; counting repeats the swans are rank 1 [F37]. Swans then take 35.92% [F5] of the bill at 80,325 [F4], against 51,000 [F6] for lords. One set of swans is 13,387.50 [F31]. Lords are 32.09% [F8] of one of each.
- **The killer:** swans, lords and ladies together are 75.18% [F27] of the whole bill. The gold rings are rank 6 [F10] once and rank 4 [F11] over the song: not the pricey bit.
- **Zoomer pairing:** the flip first, then the drummers. They come last and have the biggest number, rank 4 [F21] on the list, yet over the song only 2 [F22] of the other gifts cost less. They are chosen because readers expect them to be dear.
- **Caveats:** lords and ladies are the price of hiring performers. PNC calls swans the most volatile gift. [web: https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html, 2026-12-22]
- **Suggested visuals:** a two-column rank flip or a switch between "one of each" and "every repeat" (`once_vs_repeats`).
- **Confidence:** high. Both rankings come straight from the rows. The flip depends only on the repeat rule.

### 3. Day 7 is the first big leap in the daily bill

- **The body:** it answers "which day is the most expensive?" and makes the song feel like a mounting bill.
- **The evidence:** each day's cost is every gift up to that day, once each.
- **The vital clue:** day 7 alone costs 18,107.54 [F14], more than days 1 to 6 together at 13,800.76 [F15]. It is the day the swans arrive.
- **The killer:** the last three days are 65.28% [F20] of the money. Day 12 alone costs 52,983.24 [F36], the same as one of each gift.
- **Zoomer pairing:** the day-by-day climb first, then day 7 as the moment the reader can picture. It is the case the pattern is about, not a typical day.
- **Caveats:** the daily bill can only rise, because each day includes every earlier gift. That is the song's rule, not a finding. Day 7 is not the biggest single step: day 10 adds more, the lords at 17,000 [F7] against the swans at 13,387.50 [F31].
- **Suggested visuals:** daily bill columns (`daily_bill`), a running total (`running_bill`).
- **Confidence:** high. It is arithmetic on the rows; I checked the size of each day's step before wording the heading. A different order for the last four verses would change the daily figures and the every-repeat total. [web: https://en.wikipedia.org/wiki/The_Twelve_Days_of_Christmas_(song), 2026-12-22]

### 4. One swan costs about a hundred maids

- **The body:** price per bird or person is easy to picture.
- **The evidence:** set price divided by the number in the set.
- **The vital clue:** one swan works out at 1,912.50 [F12] and one maid at 19.52 [F13], 97.98 [F45] times as much. The maids are also the cheapest set, rank 12 [F44].
- **The killer:** the middle of the list is a piper at 370.55 [F47], so swans sit far above the usual gift.
- **Zoomer pairing:** the typical piper first as a yardstick (chosen as the middle of the price-per-item list), then swan and maid.
- **Caveats:** this is a division, not a quoted price. The maid is an unskilled wage with no cow. [web: https://en.wikipedia.org/wiki/Christmas_Price_Index, 2026-12-22] The partridge figure includes the tree.
- **Suggested visuals:** unit chart or bars (`per_item`); a row of 97.98 [F45] maids beside one swan.
- **Confidence:** medium. The arithmetic is exact but assumes a set scales evenly.

### 5. Over the whole song, the birds out-cost the people

- **The body:** birds or performers, which would you have to pay more for?
- **The evidence:** gifts grouped by name, with every repeat.
- **The vital clue:** bird gifts come to 109,246.80 [F23] against 101,156.76 [F24] for maids, ladies, lords, pipers and drummers. Without the partridge row and its tree the birds still total 104,084.64 [F48].
- **The killer:** six sets of swans do the heavy lifting.
- **Zoomer pairing:** the two totals first, then the swans at 80,325 [F4].
- **Caveats:** our grouping. The margin is small and could change in another year.
- **Suggested visuals:** two stacked bars, birds and people, split by gift. Gold rings are the third group.
- **Confidence:** medium. Tested without the partridge row; not tested against other years, which the file lacks.

Ranking: 1 and 2 are the most surprising and rest on a figure PNC also publishes. 3 is solid but partly built into the song. 4 and 5 rest on our own choices (dividing, grouping).

## Questions the data can't answer

- Is it dearer than last year? Not in the file. PNC says the one-of-each total rose 2.7%. [web: https://pnc.mediaroom.com/2026-12-01-PNCs-2026-Christmas-Price-Index-Holiday-Inflation-Cools,-but-the-Band-Gets-a-Raise, 2026-12-22]
- What would it cost online? PNC puts the whole song at $258,495.86. [web: https://pnc.mediaroom.com/2026-12-01-PNCs-2026-Christmas-Price-Index-Holiday-Inflation-Cools,-but-the-Band-Gets-a-Raise, 2026-12-22]
- What would it cost in pounds? No exchange rate in the data.
- How was each price worked out? PNC names some suppliers but not the method. [web: https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html, 2026-12-22]

## Data health

- Completeness: OK.
- Duplicates and impossible values: OK.
- Totals among the rows: OK.
- Outliers: caveat (lords and swans are real list prices).
- Collection bias: caveat (one publisher, one year).
- Definitions: caveat (maids' wage basis changed this year).
- Counts read as rates: caveat (rows are sets of different sizes).
- Missing: caveat (no currency, history or method).
- Benchmarks: OK.
- Layout: blocks the claim that the column sum is the cost of the twelve days.
- Forecasts: OK, none.

## Open questions for Will

- May the app show PNC's figures, given no reuse licence was found and the index name is a trade mark?
- Should the app show pounds as well? It would need an exchange rate from outside the data.
- Are "birds" and "people" acceptable groups?
