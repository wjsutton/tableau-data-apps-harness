App title: The Twelve Days Bill

# Style guide

## Summary

1. Story: sung all the way through, the gifts come to $223,602.76 [F1], 4.22 [F3] times one set of each; and the dearest gift changes from the lords to the swans.
2. Form: a "bill tree" (12 centred stacked bars, one per day, one segment per gift) beside a gift ranking with three ways of counting.
3. One highlight everywhere: the gift you are following is gold, all others sage, on a dark pine page. It starts on the swans.

## Who it is for

People who know the song and are curious, in a festive mood. No economics words. Cheerful and plain. It is a bit of fun.

## Layout

Desktop (about 1200 px, everything important inside the first 1000 px):

```
 The Twelve Days Bill (small eyebrow)
 H1: Sing it right through and the gifts come to $223,602.76        [Follow a gift v]
 sub: 364 gifts, because each verse repeats all the earlier ones.    readout card for the
      One set of each comes to $52,983.24.                           followed gift
 +-- left, 58% ------------------------------+  +-- right, 42% --------------------------+
 | H2: Day 7 alone costs more than days 1-6  |  | H2 (changes with the choice below)     |
 | [Play] Stop at day [----o] running line   |  | (Whole song | One set | Each item)     |
 | bill tree, 12 rows, day | bar | day cost  |  | 12 ranked bars, name | bar | dollars   |
 +-------------------------------------------+  +----------------------------------------+
 notes (how the sum works, what the prices are) and credit
```

Phone (320 to 600 px): one column: headline, sub, gift picker, readout, tree (controls above it), ranking, notes. No sideways scroll. Tree rows 26 px, day label 24 px, cost column 62 px. Ranking puts the gift name on its own line above its bar.

## Loop 03 changes (these win over everything below)

- The total under the tree adds up as the song goes: "By day 6: 56 gifts, $13,800.76", and "All 12 days" at the end.
- The verse card sits under a rule, labelled "The verse you're reading", with the line "Pick a line of the verse to follow that gift."
- Readout: how often, money over the song and where that ranks, whole-number share, price "each time it's sung".
- The hint above the tree says the swans are why day 7 jumps and that each block is one line of the verse.
- Unsung day buttons are named "not sung yet"; the slider's output is not announced. Headings balance their lines.

## Loop 02 changes (these win over anything below)

- Layout: headline and sub full width, then one "follow bar" (select, readout, Start again) above both panels; the select is the one obvious control. Tree panel: heading, one hint line, tree, total line, then the player (Play, Stop at day, verse card). Phone first screen (390 x 844) holds headline, follow bar and the whole tree.
- Tree: rows are buttons that only show that day's verse (they never move the stop day). Bracket note "Days 1 to 6 together $13,800.76" beside rows 1 to 6, "Day 7 alone" beside row 7, day 7's cost bold. Total "All 12 days: 364 gifts, $223,602.76" under the cost column. Followed gift: gold, taller than other segments, gold pointer and name under day 12. No legend and no day tooltip; a mouse hovering a segment gets name and set price.
- Verse card: "Day 7 adds seven swans a-swimming", that day's cost and running total, and one chip per gift in the verse (press to follow). Opens on day 7.
- Gold marks only the followed gift. Eyebrow muted, star and slider in body text colour.
- Money: to the cent everywhere, no ".00".
- Start again: hidden until something changes; puts gift, ranking, stop day and verse back.
- One polite status announces each change of gift, ranking or day.

## Charts

**Bill tree** (hero).
- Rows are days 1 (top) to 12 (bottom). Each row holds every gift sung that day, one set each, newest first from the left (the order the verse is sung). Segment width is dollars. Rows are centred on one axis, so the whole thing is a Christmas tree; a tiny gold star sits above (decoration, `aria-hidden`).
- One dollar scale for all rows, fixed by day 12. A segment's length is its value from zero: `data-bar-value` on each. 1.5 px page-colour gap between segments, taken inside the segment so lengths stay in proportion; segments under 2 px keep 2 px minimum only if the Gate accepts it, otherwise true width.
- Right of each row: that day's cost in whole dollars. Label column header "That day".
- Gold segments show the followed gift repeating down the tree (swans: days 7 to 12).
- Legend directly above: gold swatch with the gift name, sage swatch "all other gifts".
- Text alternative: a visually hidden table of day, gifts that day, day cost, total so far.

**Ranking** (sorted bars, from zero, `data-bar-value`).
- Choices: `Whole song` (default), `One set`, `Each item`.
- Names short and full ("Seven swans a-swimming"); in `Each item` they become "One swan", "One maid a-milking", "One partridge (with its tree)", "One ring" and so on.
- Value at the end of each bar. Followed gift gold and bold.
- H2 by choice:
  - Whole song: "Sing the whole song and the swans cost most" [F37]
  - One set: "Buy one set of each and the lords cost most" [F38]
  - Each item: "One swan works out at 98 times one maid's milking" [F45, F13; say "wage", not maid]
- One line under it, by choice:
  - Whole song: "The gold rings are fourth here. Six sets of swans outrun three sets of lords." [F11, F4, F6]
  - One set: "The swans come second and the gold rings sixth." [F39, F10]
  - Each item: "Each price is the set divided by the number in it, so it is a rough guide." 

**Readout card** (words, updates with the followed gift): name; "You get it 6 times: 42 swans" [F60]; "$80,325 over the song, 35.92% of the bill" [F4, F5]; "$13,387.50 a set" [F31].

## Colours

- Page background: #0E2A23
- Panel background: #143A30
- Body text: #F7F1E3
- Muted text: #B9CFC3
- Data, followed gift: #F2C14E
- Data, other gifts: #6F9C87
- Gridlines and borders: #2C5246
- Focus ring: #FFFFFF

Selected segmented button: page-colour text on #F7F1E3. Days not yet sung (below the stop day) are outlines only in #6F9C87 with `data-a11y-context="days not yet sung"`.

## Type

System fonts only. Headings `Georgia, 'Times New Roman', serif`; body `system-ui, 'Segoe UI', sans-serif`. H1 34 px desktop / 26 px phone; H2 20 px; body 15 px; chart labels 13 px, never under 12 px. Tabular figures for all dollars.

## Interactions

All numbers below come from the 12 rows; fix every section's height before data arrives.

| Control (accessible name) | What it does |
|---|---|
| select "Follow a gift" (12 gifts, default "Seven swans a-swimming") | Recolours tree and ranking, rewrites readout and legend. |
| radio group "Rank gifts by": "Whole song", "One set", "Each item" | Re-sorts bars with a 400 ms slide, changes H2 and note. Whole song is default. `--click "One set"` for perf. |
| button "Play the song" / "Pause" | Steps the stop day from 1 to 12, about 700 ms a day. |
| slider "Stop at day" (1 to 12, default 12) | Rows after it become outlines. Running line: "By day 7: $31,908 spent on 84 gifts" style, computed in app. At 12: "All 12 days: $223,602.76 for 364 gifts". |
| day row (button, "Day 7, $18,108 that day") | Click or Enter sets the stop day. Hover or focus shows a tooltip listing that day's gifts and cost and the total so far. |
| tree segment (pointer only) | Hover shows gift, set price, day; click follows that gift. Keyboard users have the select. |
| ranking row (button) | Click or Enter follows that gift. |

`prefers-reduced-motion`: no slides, Play jumps straight between days.

## States

- Loading: skeleton at final height, "Adding up the gifts".
- Empty: "No gifts came back from the price list. Reload the page to try again."
- Error: left to `dataLayer.js`; no `ready` afterwards.

## Words and honesty

- Notes: "Every verse gives its new gift and repeats all the earlier ones, so the partridge arrives 12 times and the drummers once." [F16]
- "Prices are PNC's 2026 in-shop figures in US dollars. PNC has published this light-hearted price index since 1984. Lords and ladies are priced as hired performers, the maids as a wage with no cow. A pear tree and its partridge count as one gift."
- Credit: "Source: PNC Christmas Price Index 2026, pnc.com. This page is not made or endorsed by PNC."
- Never write "inflation", "cost of living" or "resale value". Never say people "cost"; say hiring them does, or name the gift.
- No online prices, no pounds, no year-on-year claim.

## Query

One query, `gifts`: `Day` (dimension), `Gift Received`, `SUM(2026 Estimated Value)`; 12 rows, `uniqueKey` Day, control total on value. Repeats (13 minus Day), items (Day times repeats) and per-item price (value divided by Day) are computed in the app.

## Ideas seen elsewhere

Tableau Public vizzes by Trescott (ornaments), Pitt (tree of bars) and Bradbourne (ranked bars) were looked at. A tree shape is a common idea for this subject; nothing is copied.
