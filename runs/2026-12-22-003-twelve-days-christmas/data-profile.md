# Data profile

- App title: The Twelve Days Bill
- Source and credit: https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html (supplied with the file)
- Subject: the gifts of the song "The Twelve Days of Christmas" with an estimated 2026 value for each day's gift. The file holds no other facts about the subject.

## Published data source

- Name: twelve-days-christmas data
- LUID: 01dedd62-2b36-4ac5-9ef2-5ef6e962f79a
- Project: Will
- Rows: 12 (`COUNT(Day)`), one per day

## Fields

| Field | Type | Role | Range or values | Nulls |
|---|---|---|---|---|
| Day | integer | dimension (order) | 1 to 12 | 0 |
| Gift Received | text | dimension | 12 distinct gifts, "A partridge in a pear tree" to "Twelve drummers drumming" | 0 |
| 2026 Estimated Value | real | measure | 156.16 (Eight maids a-milking) to 17000 (Ten lords a-leaping); sum 52983.24 | 0 |

## Caveats

- The currency is not stated in the file.
- Each value is for one row of the file (the gift as named, such as "Two turtle doves"), not per bird or person. In the song each gift is repeated on every later day, so the sum of the column (52983.24) counts each gift once and is not the cost of everything received over the twelve days.
- "Estimated": the file does not say how the values were estimated or on what date.
- `MIN`, `MAX` and `SUM` of `2026 Estimated Value` checked in Tableau: 156.16, 17000, 52983.24.
- Cleaning: no changes (`data/card.json`, `changes: []`).
- The cost of every repeat weights each row by 13 minus Day. `story/analysis/facts.py` returns 223602.76 (F1), equal to PNC's published figure.
- Lords (17000) and swans (13387.5) sit above the outlier fence of 13253.38 (`story/analysis/sceptic.py`); both match PNC's page.
- Price per item is set price divided by Day. The day 1 value includes the pear tree. Maids are a wage only.
- PNC changed the maids' wage basis in 2026. [web: https://pnc.mediaroom.com/2026-12-01-PNCs-2026-Christmas-Price-Index-Holiday-Inflation-Cools,-but-the-Band-Gets-a-Raise, 2026-12-22]
- No reuse licence was found for PNC's figures. [web: https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html, 2026-12-22]

## The subject

- PNC Christmas Price Index 2026, US dollars, in-shop prices, the 43rd edition. [web: https://www.pnc.com/insights/wealth-management/markets-economy/the-cost-of-christmas-rises-in-pncs-2026-index.html, 2026-12-22]
- Released 1 December 2026. It began in 1984. [web: https://pnc.mediaroom.com/2026-12-01-PNCs-2026-Christmas-Price-Index-Holiday-Inflation-Cools,-but-the-Band-Gets-a-Raise, 2026-12-22] [web: https://www.pnc.com/insights/wealth-management/markets-economy/the-cost-of-christmas-rises-in-pncs-2026-index.html, 2026-12-22]
- One of each: $52,983.24, up 2.7%. Every repeat: $223,602.76, up 2.1%. [web: https://pnc.mediaroom.com/2026-12-01-PNCs-2026-Christmas-Price-Index-Holiday-Inflation-Cools,-but-the-Band-Gets-a-Raise, 2026-12-22]
- Online: $57,216.78 one of each, $258,495.86 every repeat. [web: https://pnc.mediaroom.com/2026-12-01-PNCs-2026-Christmas-Price-Index-Holiday-Inflation-Cools,-but-the-Band-Gets-a-Raise, 2026-12-22]
- The song was first printed in England around 1780. [web: https://en.wikipedia.org/wiki/The_Twelve_Days_of_Christmas_(song), 2026-12-22]
- The twelve days start at Christmas; one account runs to 5 January. [web: https://en.wikipedia.org/wiki/The_Twelve_Days_of_Christmas_(song), 2026-12-22]

## Findings

- F1: Receiving every gift every time the song gives it costs 223,602.76 US dollars.
- F2: That is 364 items.
- F3: It is 4.22 times one of each.
- F37: Counting every repeat, the swans are rank 1 by cost.
- F38: With one of each gift, the lords are rank 1 by price.
- F4: The swans cost 80,325.00 with every repeat.
- F14 and F15: Day 7 alone (18,107.54) costs more than days 1 to 6 together (13,800.76).
- F20: The last three days are 65.28% of the whole bill.
- F12 and F13: One swan works out at 1,912.50, one maid at 19.52.
