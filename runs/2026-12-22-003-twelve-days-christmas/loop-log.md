# Loop log

Written by `tools/loop-log.ts`; don't edit it. Targets: score 95, query 1 s, app's share 4 s. Times are p75 of cold loads. "App's share" is data drawn minus Tableau's own load, the part the app can change. A missed speed target is reported, but doesn't cause another loop. * = a timing warning below says how far to trust the times.

| Loop | Score | Query | Data drawn | App's share | Failed checks |
|---|---|---|---|---|---|
| 01 | 83 | 0.53 s | 7.74 s | 2.81 s | 0 of 16 |
| 02 | 87 | 0.61 s | 7.71 s | 2.75 s | 0 of 19 |
| 03 | 88 | 0.59 s | 7.99 s | 2.80 s | 0 of 50 |

## Loop 01

**Score:** 83, Vizzy Good, no ethics cap. **Open fixes:** 0 high, 5 medium, 4 low. **Regressions:** 0 high, 0 medium, 0 low.

**Domains (out of 10):** Audience Adaptation 8.5, Message Alignment 8.5, Chart Usage 8, Layout and Hierarchy 8.5, Color and Typography 9, Accessibility 8.5, Interactive-Design Signals 7.5

- Fix F1 (medium, Message Alignment): The hero heading says day 7 costs more than the first six days together, but the $13,801 it is compared with appears only in screen-reader text (#tree-desc). Readers must add six figures to check it. Nothing on screen says the 'That day' column adds up to the headline total.
- Fix F2 (medium, Chart Usage): Following a cheap gift nearly removes the highlight: the maids are $156 of a $52,983 row (under 2 px, less the gap overlay), and hens and doves are only a few pixels. Outside lords, ladies and swans the followed gift is also never named on the tree, so the reader has only colour to find it.
- Fix F3 (medium, Interactive-Design Signals): Nothing visible says that ranking rows, day rows or segments can be pressed ('Press a gift to follow it' is screen-reader only). A tree row does two different things a few pixels apart: clicking a segment follows that gift, clicking beside it moves the stop day and greys out later days.
- Fix F4 (medium, Interactive-Design Signals): On a phone, tapping day 7 opens a tall floating box that hides days 8 to 12 and the top of the ranking panel (filter-phone-row.png), with no visible way to close it.
- Fix F5 (medium, Layout and Hierarchy): On a phone the headline, subtitle, select and four-line readout fill about the first half of the screen, so the tree is cut off just as day 7, the point of its heading, appears.
- Fix F6 (low, Audience Adaptation): 'PNC's 2026 in-shop prices' assumes the reader knows PNC is a bank and why it prices a carol; that explanation is at the very bottom.
- Fix F7 (low, Color and Typography): The same amount reads two ways side by side: swans $13,388 in the One set ranking and $13,387.50 in the readout, rings $13,199 and $13,199.20.
- Fix F8 (low, Accessibility): Judged, not tested: switching Whole song, One set or Each item changes the heading, note and order with no announcement, and day buttons are named only 'Day 7, $18,108 that day', not what pressing does.
- Fix F9 (low, Interactive-Design Signals): 'Play the song' only fills rows and updates a running total; it never says what arrives each day, which is the fun a song fan expects. After stopping early there is no one-press way back to all 12 days.
- Load phases (p75): tableau_load 4.96 s, app_files 1.26 s, api_setup 0.98 s, query 0.53 s, query_wait 0.53 s, query_download 0.00 s, render 0.04 s

## Loop 02

**Score:** 87, Vizzy Good, no ethics cap. **Open fixes:** 0 high, 1 medium, 6 low. **Regressions:** 0 high, 0 medium, 0 low.

**Domains (out of 10):** Audience Adaptation 8.5, Message Alignment 9, Chart Usage 9, Layout and Hierarchy 8.5, Color and Typography 9, Accessibility 9, Interactive-Design Signals 8

- Fix F10 (medium, Interactive-Design Signals): Play and the slider outline the days not yet sung, but the large line under the tree still reads 'All 12 days: 364 gifts, $223,602.76' (it is set once in tree()). The growing total, the reason to press Play, is only in 13px muted text under the verse heading, at or below the first screen on a phone.
- Fix F11 (low, Interactive-Design Signals): On opening, 'Stop at day 12' sits directly above 'Day 7 adds seven swans a-swimming', and after tapping day 9 the slider still says 12, so the two day numbers look contradictory. The gift chips look like a price list: nothing says they can be pressed to follow a gift.
- Fix F13 (low, Message Alignment): A phone reader's first screen shows $80,325 for the swans but not that this is the most of any gift (the ranking starts about a screen further down), and nothing by the day 7 heading says the jump is the swans arriving.
- Fix F14 (low, Color and Typography): There is no key, and the hint says only 'The wider the bar, the more that day costs', so a reader has to work out that each sage block in a row is one gift in that verse.
- Fix F12 (low, Audience Adaptation): '35.92% of the bill' is finer than a festive reader needs, and '$13,387.50 a set' is shop talk for seven swans each time they are sung.
- Fix F15 (low, Accessibility): Judged, not tested: when the song is stopped early, later day buttons are outlined but still named like sung days, and the <output id="stop-out"> is likely read out as a bare number on top of the status sentence.
- Fix F16 (low, Layout and Hierarchy): The ranking heading wraps as 'Sing the whole song and the swans cost / most', leaving one word on its own line.
- Earlier fix F1: fixed
- Earlier fix F2: fixed
- Earlier fix F3: fixed
- Earlier fix F4: fixed
- Earlier fix F5: fixed
- Earlier fix F6: fixed
- Earlier fix F7: fixed
- Earlier fix F8: fixed
- Earlier fix F9: fixed
- Load phases (p75): tableau_load 4.96 s, app_files 1.23 s, api_setup 0.85 s, query 0.61 s, query_wait 0.60 s, query_download 0.00 s, render 0.06 s

## Loop 03

**Score:** 88, Vizzy Good, no ethics cap. **Open fixes:** 0 high, 0 medium, 8 low. **Regressions:** 0 high, 0 medium, 0 low.

**Domains (out of 10):** Audience Adaptation 9, Message Alignment 9, Chart Usage 9, Layout and Hierarchy 8.5, Color and Typography 9, Accessibility 9, Interactive-Design Signals 8.5

- Fix F17 (low, Interactive-Design Signals): Hovering a tree block names its gift, but clicking it only shows that day's verse. A reader who wants to follow the big lords block has to find the same gift again in the chips, the list or the ranking.
- Fix F18 (low, Interactive-Design Signals): With the song stopped at day 6 and day 9 picked, the line under the tree reads 'By day 6: 56 gifts, $13,800.76' while the verse card reads 'By day 9: 165 gifts, $77,629.14'. A reader has to work out which total is the bill so far.
- Fix F19 (low, Message Alignment): After any day is picked, and all through Play, 'Day 7 jumps because the swans arrive' is replaced by 'Day 9 adds nine ladies dancing: $27,457.14 that day', which the verse card already says. A desktop reader loses the reason under the day 7 heading and reads the same line twice.
- Fix F20 (low, Layout and Hierarchy): On desktop the ranking stops about 140px above the bottom of its panel, so the two panels look unevenly filled.
- Fix F21 (low, Layout and Hierarchy): On a phone the ranking, which answers 'which ones cost the most', starts about 1,200px down, after the player and the whole verse card, and nothing on the first screen says it is there.
- Fix F22 (low, Color and Typography): When the song is stopped early the followed gift's unsung blocks are hairline outlines that are hard to tell from the sage ones, so the reader loses the gift they are following as Play starts.
- Fix F23 (low, Color and Typography): The readout sets the count, the total, the share and the price in one weight, so '$80,325 over the song', the answer for the followed gift, does not stand out.
- Fix F24 (low, Accessibility): Judged, not tested: with the song stopped at day 6 the tree's text alternative still describes only the full tree and never says that days 7 to 12 are drawn as not yet sung.
- Earlier fix F10: fixed
- Earlier fix F11: fixed
- Earlier fix F13: fixed
- Earlier fix F14: fixed
- Earlier fix F12: fixed
- Earlier fix F15: fixed
- Earlier fix F16: fixed
- Load phases (p75): tableau_load 5.04 s, app_files 1.21 s, api_setup 1.04 s, query 0.59 s, query_wait 0.59 s, query_download 0.00 s, render 0.05 s
