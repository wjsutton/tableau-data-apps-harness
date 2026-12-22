# Loop log

Written by `tools/loop-log.ts`; don't edit it. Targets: score 95, query 1 s, app's share 4 s. Times are p75 of cold loads. "App's share" is data drawn minus Tableau's own load, the part the app can change. A missed speed target is reported, but doesn't cause another loop. * = a timing warning below says how far to trust the times.

| Loop | Score | Query | Data drawn | App's share | Failed checks |
|---|---|---|---|---|---|
| 01 | 81 | 1.36 s (missed) | 9.41 s | 4.04 s (missed) | 0 of 21 |
| 02 | 86 | 1.22 s (missed) | 8.39 s | 3.92 s | 0 of 40 |
| 03 | 88 | 1.07 s (missed) | 10.44 s | 3.84 s | 0 of 50 |
| final | no critique | 1.07 s (missed) | 10.44 s | 3.84 s | 0 of 50 |

## Loop 01

**Score:** 81, Vizzy Good, no ethics cap. **Open fixes:** 0 high, 7 medium, 5 low. **Regressions:** 0 high, 0 medium, 0 low.

**Domains (out of 10):** Audience Adaptation 8, Message Alignment 8.5, Chart Usage 8, Layout and Hierarchy 8, Color and Typography 8, Accessibility 8, Interactive-Design Signals 8

- Fix F1 (medium, Chart Usage): In chart D five of six regions are the same grey. Segments are named only by a wrapped key row under the bar that is not aligned to them, so on desktop the reader matches '8.0%' and '5.3%' to 'Latin America' and 'Northern America' by order, and on phone by a stacked list. Africa, the subject, is second after Asia, so its bar starts at a different x in 1950 and 2023 and the 10.9% to 28.8% rise is hard to compare by length. The 3.3% and 0.5% segments carry no label at all.
- Fix F2 (medium, Chart Usage): With the default pick (Ecuador) the 'Typical country' row is an exact copy of the Ecuador row (25.0 / 17.4 / 49.5 / 8.1), labelled 'Ecuador, same as above', so the default view shows a duplicated bar. On phone the 65+ segment (the figure the story is about) is too narrow for a label (w < 44), so '8.1%' or '10.0%' appears nowhere in the bar. 'Typical country' is also chosen by how far its 65+ share has risen, which does not make its age mix typical.
- Fix F3 (medium, Message Alignment): The 2019 crossing is stated four times above chart B: the h2.finding, the 808 and 654 million stat cards, the section A heading 'The world: the two lines met in 2019', and the chart end labels and 'Lines cross, 2019'. Section D then changes subject to Africa's share of under-15s with no sentence tying it to the crossing.
- Fix F4 (medium, Audience Adaptation): The audience asks what this means for them and their children, but no sentence turns the lines into a plain read. The pick sentence gives a crossing year and shares, and nothing about what that means for the number of young and old people around the reader. The deck also says '262 places' while 25 of those are regions and income groups.
- Fix F5 (medium, Interactive-Design Signals): On phone the picker is position: sticky inside .controls, whose box ends before the chart panel, so it never stays on screen while the reader looks at the chart. After choosing a country the chart that changed is about 800 px below the select in filter-phone.png, and the sentence block holds a large empty gap (.sentence min-height 190 px at under 600 px).
- Fix F6 (low, Layout and Hierarchy): The header band keeps min-height 230 px, leaving about 70 px of empty cream under the vintage note. '808 million' and '654 million' wrap onto two lines at 32 px in 130 px-wide cards, so the two stat cards read as clumsy tall boxes.
- Fix F7 (low, Layout and Hierarchy): In section B the controls panel (min-height 340 px plus the 110 px sentence) ends about 40 px lower than the chart panel beside it, so the two bottoms do not line up. Chart D's panel keeps about 50 px of empty space under the 2023 bar (#chartD height 230 px).
- Fix F8 (medium, Color and Typography): Orange is the colour of under-5s and under-15s in A, B and the strip, but chart D also uses it for Africa, and keeps it for Africa when the toggle is Over-65s, where teal is the colour for 65+ in every other chart. Grey means '25 to 64' in the strip and 'all other regions' in D. The pick's blue appears only on chart C.
- Fix F9 (medium, Accessibility): The year readout (hover, tap, arrow keys) is drawn only as SVG shapes. A screen reader user who presses ArrowLeft hears the slider's output change to the year but not the values (e.g. '2022: aged 65+ 782 million, under 5 663 million'). The sr-only tables for A and B hold 74 rows each and sit in reading order before the next section, so the next heading is 150 rows away. D's heading and note change on a radio toggle with no announcement.
- Fix F10 (low, Accessibility): The aria-label on the A and B chart groups ('Line chart: people aged 65 and over and under-5s in the world, 1950 to 2023') says only that it is a chart; the finding sits in the separate described-by sentence, which gives the crossing year but not the 2023 values.
- Fix F11 (low, Interactive-Design Signals): Chart C counts 130 countries but the reader cannot reach which ones, or read a year off it, though A and B give a year readout. The quick picks include the Central African Republic and Italy but not the countries this audience most likely lives in. There is a year slider under chart A as well as hover and keys, adding a second control block where one suffices.
- Fix F12 (low, Interactive-Design Signals): There is no visible reset: after exploring, the way back to the default is to know that Ecuador is the default and press its quick button, and the sliders and the share mode have no reset either.
- Load phases (p75): tableau_load 5.63 s, app_files 1.19 s, api_setup 1.73 s, query 1.36 s, render 0.06 s

## Loop 02

**Score:** 86, Vizzy Good, no ethics cap. **Open fixes:** 0 high, 2 medium, 9 low. **Regressions:** 0 high, 0 medium, 0 low.

**Domains (out of 10):** Audience Adaptation 8.5, Message Alignment 9, Chart Usage 8.5, Layout and Hierarchy 8.5, Color and Typography 8.5, Accessibility 8.5, Interactive-Design Signals 8.5

- Fix F13 (medium, Chart Usage): In Share of population mode chart B draws two dotted grey world lines (the refs loop) with no label or key on screen; they are named only in the screen-reader description. A sighted reader sees two unexplained grey lines that cross the picked country's lines (filter-share-mode.png).
- Fix F14 (medium, Layout and Hierarchy): Reset is hidden at the default and shown on any other pick. When it appears the quick buttons no longer fit on one row, Central African Republic wraps, the select drops down and everything below moves about 24 px (filter-pick-japan.png against full.png). The page jumps under the reader's finger on every first pick.
- Fix F15 (low, Audience Adaptation): Every reader opens on Ecuador, a place most of the audience does not live in, so the 'my country' answer needs a click, and the 'middle country' note (a 25-word ranking rule) is the hardest sentence on the page.
- Fix F16 (low, Interactive-Design Signals): Only chart C's note says 'Hover, tap or use the arrow keys to read a year'. Charts A and B give the same readout but nothing near them says so, now that the year sliders are gone. Chart C also counts 130 countries and the reader cannot see which ones.
- Fix F17 (low, Layout and Hierarchy): The staircase label 'Northern America 3.3%' starts at the segment's x and runs about 120 px to the right, past the panel's right border (filter-regions-over-65-note.png and full.png, text ends near x 1175 against a panel edge at 1171).
- Fix F18 (low, Message Alignment): In the Over-65s view D's heading becomes 'Where the world's people aged 65 and over live', a topic, while every other section heading states a finding. 'Find your country' and 'Age mix in 2023' are also topic headings.
- Fix F19 (low, Color and Typography): Direct labels inside the SVG charts are 13 px (strip legend and segment labels, D segment and leader labels, C labels, 'Lines cross', the peak label), below the style guide's 14 px floor (13 px is for axis ticks only). They are the main way segments and lines are named.
- Fix F9 (low, Accessibility): Partly fixed: tables A and B are now folded in details, and live regions announce readouts. The chart C table (74 rows) still sits open in a sr-only div between sections C and D, and the strip and D tables are inline too, so a screen reader meets 74 rows before section D's heading.
- Fix F3 (low, Message Alignment): Partly fixed: section A's heading now moves the claim on and D ties back to under-5s falling since 2017. The two header stat cards (808 million, 654 million) still repeat chart A's end labels at the same weight a few hundred pixels apart.
- Fix F5 (low, Layout and Hierarchy): Partly fixed: on phone the picker and quick buttons now sit directly above chart B. The blank band left by .ratio min-height 120 px and .sentence min-height 150 px is still visible between the ratio and the sentence in filter-phone.png.
- Fix F6 (low, Layout and Hierarchy): Fixed on desktop (cards on one line). On phone '808 million' still wraps to two lines while '654 million' fits, so the two cards are different heights and look unmatched (filter-phone.png).
- Earlier fix F1: fixed
- Earlier fix F2: fixed
- Earlier fix F3: partial
- Earlier fix F4: fixed
- Earlier fix F5: partial
- Earlier fix F6: partial
- Earlier fix F7: fixed
- Earlier fix F8: fixed
- Earlier fix F9: partial
- Earlier fix F10: fixed
- Earlier fix F11: fixed
- Earlier fix F12: fixed
- Load phases (p75): tableau_load 5.17 s, app_files 1.83 s, api_setup 0.81 s, query 1.22 s, query_wait 0.55 s, query_download 0.69 s, render 0.06 s

## Loop 03

**Score:** 88, Vizzy Good, no ethics cap. **Open fixes:** 0 high, 0 medium, 7 low. **Regressions:** 0 high, 0 medium, 0 low.

**Domains (out of 10):** Audience Adaptation 8.5, Message Alignment 9, Chart Usage 8.5, Layout and Hierarchy 9, Color and Typography 9, Accessibility 9, Interactive-Design Signals 8.5

- Fix F15 (low, Audience Adaptation): Not fixed. Every reader still opens on Ecuador (full.png), so 'my country' needs a click, and the middle-country note under the strip is still a 30-word ranking rule ('Ecuador is also the middle country, halfway down the 161 countries with at least 1 million people, ranked by how much their share aged 65 and over has grown since 1950. It has no second bar.').
- Fix F24 (low, Interactive-Design Signals): The 'Which countries are they?' list names 130 countries as plain text (filter-which-countries.png). A reader who spots their own country there cannot follow it into the picker; the list looks like a dead end. Also the D age-group radio is not reset by Reset as far as the screenshots show (filter-reset.png only shows B).
- Fix F20 (low, Chart Usage): In both D bars the four small regions are named by staircase leader lines that drop below the bar and fan to the right (Oceania 0.4%, Northern America 5.3%, Latin America 8.0% in 1950; screenshot full.png). They are readable but busy and need a line-to-segment match.
- Fix F21 (low, Chart Usage): Chart C's axis ticks stop at 200 while the 'All 237 countries' ceiling sits above them, and the line occupies the lower third, so the rise from 18 to 130 looks gentle (full.png). The ceiling is not on the axis.
- Fix F22 (low, Accessibility): Judged, not tested. The strip's image label ('Stacked bars: age mix in 2023 for Ecuador, World') and D's ('Stacked bars: each UN region's share ... with Africa first') say what the chart is, not what it shows; the finding sits in the heading and the following paragraph. Chart C's label also omits the picked country's tick.
- Fix F23 (low, Layout and Hierarchy): Section D's 'Age group' radio pair sits loose under the heading, outside any panel, while B's controls sit in a panel. In People mode chart B's plot also leaves roughly a quarter of its panel empty right of the end labels (full.png, x 740 to 820).
- Fix F25 (low, Message Alignment): The '130 of 237 countries' card in the header is repeated as section C's h2 ('People aged 65 and over outnumber under-5s in 130 of 237 countries, up from 18 in 1950'), at heading weight, 1,300 px apart. 'Find your country' is a topic label, not a claim or a clear job.
- Earlier fix F3: fixed
- Earlier fix F5: fixed
- Earlier fix F6: fixed
- Earlier fix F9: fixed
- Earlier fix F13: fixed
- Earlier fix F14: fixed
- Earlier fix F15: not fixed
- Earlier fix F16: fixed
- Earlier fix F17: fixed
- Earlier fix F18: fixed
- Earlier fix F19: fixed
- Load phases (p75): tableau_load 6.54 s, app_files 1.65 s, api_setup 0.82 s, query 1.07 s, query_wait 0.57 s, query_download 0.54 s, render 0.05 s

## Loop final

- Load phases (p75): tableau_load 6.54 s, app_files 1.65 s, api_setup 0.82 s, query 1.07 s, query_wait 0.57 s, query_download 0.54 s, render 0.05 s
