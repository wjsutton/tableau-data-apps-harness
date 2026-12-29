# Loop log

Written by `tools/loop-log.ts`; don't edit it. Targets: score 95, query 1 s, app's share 4 s. Times are p75 of cold loads, from page start. "Title seen" is when the reader has something to read. "App's share" is data drawn minus Tableau's own load, the part the app can change. A missed speed target is reported, but doesn't cause another loop. * = a timing warning below says how far to trust the times.

| Loop | Score | Query | Title seen | Data drawn | App's share | Failed checks |
|---|---|---|---|---|---|---|
| 01 | 87 | 1.77 s (missed) | 6.21 s | 8.89 s | 3.93 s | 0 of 14 |
| 02 | 85 | not measured | not measured | not measured | not measured | 0 of 13 |
| 03 | 88 | 2.45 s (missed) | 7.31 s | 10.76 s | 5.42 s (missed) | 0 of 17 |

## Loop 01

**Score:** 87, Vizzy Good, panel mean 86.5, no ethics cap. **Open fixes:** 0 high, 11 medium, 5 low. **Regressions:** 0 high, 0 medium, 0 low.

**Domains (out of 10):** Audience Adaptation 8.5, Message Alignment 8.5, Chart Usage 9, Layout and Hierarchy 9, Color and Typography 9, Accessibility 8.5, Interactive-Design Signals 8

- Fix F6 (medium, Interactive-Design Signals): Moving from the grid to the 1981 columns, faded blocks shoot far above the top of the screen and the picture is an unreadable jumble for most of the move. Years outside the new range are still placed on the new y scale (up to 1,000,000 cases against a 30,000 top), so their hidden squares travel many screens up. The same code path runs going to clumps (from 1993), now (1981), and backwards from answer to any of them.
- Fix F10 (medium, Layout and Hierarchy): As the first chart scrolls in, the squares still lie as the wall while the columns' axis, vaccine lines, '520,154' and '308 a year' are already printed over them, so the first thing a reader meets is a rate wall labelled with case counts. Seen in the desktop film of the cliff beat (frames 2 and 3) and in filter-phone.png.
- Fix F2 (medium, Interactive-Design Signals): The grid beat tells the reader to tap another state's squares to pick theirs, but on phone only CA, NY, TX and WY are named and each of the 50 columns is about 7px wide, so finding one's own state is trial and error. A stray tap changes the state (seen: Michigan, Maine), and 'Back to California' and the 'Your state' list appear only on the last beat. On desktop the text says 'Tap' while the cue says 'Point at'.
- Fix F1 (medium, Message Alignment): The story says measles 'was declared eliminated in 2000' and never says whether it still is. data-profile.md records, from a web source, that loss of elimination status was announced on 17 November 2026. A reader asking 'did it really go away' is likely to leave thinking the status holds. The same gap is in the clumps annotation '2000: 65 cases, declared eliminated', and in the now and answer beats, which say it is back but not this. No beat gives any reason it returned, though the profile also has sourced kindergarten MMR coverage (95.2% in 2019-20, 92.4% in 2025-26). [[ANSWER, which wins over the suggested words: Q1 confirmed: The US lost its measles elimination status, announced on 17 November 2026.. Q7 confirmed: Measles was declared eliminated in the US in 2000]]
- Fix F5 (medium, Audience Adaptation): For states with no cases from 2013 to 2022 (Mississippi, Wyoming, Montana, North Dakota, West Virginia) the sentence ends 'it averaged 0.', which reads like a fault. It shows in the yours words, its text alternative and the spoken announcement.
- Fix F9 (medium, Color and Typography): On the phone the wall's key reads '0, under 1, 1–10, 10–100, 100–500, 500+' with no unit. The desktop line 'Colour: reported cases per 100,000 people' is only drawn when the wall isn't turned, so a phone reader can take the colours as numbers of cases.
- Fix F3, F15 (medium, Audience Adaptation): A public reader meets 'the rate slipped from 492.5 (1933 to 1942) to 303.5 (1953 to 1962), then fell to 16.9 (1968 to 1977)' on the first chart, which plots counts: six years and three rates to decode, and a 38% drop called a slip. The state sentence on the last beat (302.6, 22.2, 0.09 per 100,000) is as hard to feel. The phone grid key reads '0' where desktop says 'none reported', although the method says it can also mean no report was sent.
- Fix F4 (medium, Message Alignment): 'Now your state' is the only heading with no finding, on the beat that answers the reader's own question; on phone it is the only words above the chart.
- Fix F19 (low, Chart Usage): The state chart has no vaccine line; its axis names 1953 and 1968 without saying why, so the reader can't see their state's fall against the vaccine. The magnified part always labels 1990, even where another year is higher: Arkansas has a bar over 12 in the mid-1980s against 2.2 in 1990, New York peaks in 1991, Wyoming in the mid-1980s.
- Fix F8 (medium, Chart Usage): The state view cannot answer 'how did my state fare': no comparison with other states, no vaccine line (every national view and the wall has one), and 1990 is quoted without saying it was the resurgence year. Same on desktop, phone, the sentence and the text alternative.
- Fix F11 (low, Color and Typography): The 2023 to 2026 columns, including the 9,210 the story turns on, are thin hollow dashed outlines and are the faintest marks on the now beat; 59 and 285 barely show. On the answer beat the 1989 and 1990 dashed caps are unreadable red specks on the 1,000,000 scale.
- Fix F21 (low, Layout and Hierarchy): Gridlines run through labels: on the phone the 250k line crosses 'in 2026, to 17 December' in the answer beat. 'first vaccine, 1963' sits on the top gridline in the cliff beat on phone and desktop, and '2026, to 17 December' touches the 10,000 line in the now beat on both.
- Fix F22, F16 (low, Interactive-Design Signals): The state charts respond to pointing and tapping but are the only ones without a cue saying so. On the desktop wall the words say 'Tap another state's squares' while the chart says 'Point at a square', and the chart's cue doesn't say that a click picks the state.
- Fix F12 (low, Chart Usage): On phone, several stacked columns on the clumps beat (for example 2011 and 2015 to 2017) are cut by thin white lines that look like segment borders, though the style guide says slices have none.
- Fix F7 (medium, Message Alignment): A reader who has heard it is back gets no hint of why: the only line is 'This data can't say why outbreaks happen where they do'. data-profile.md holds sourced outside facts on kindergarten MMR coverage (95.2% in 2019-20, 92.4% in 2025-26; 95% generally considered needed). [[ANSWER, which wins over the suggested words: Q2 confirmed: Kindergarten MMR coverage fell from 95.2% in 2019-20 to 92.4% in 2025-26; 95% is generally considered needed.]]
- Fix F24 (medium, Message Alignment): On screen: "In some years this data is well below the national count, most of all in 1983, 1989 and 1990.". [[ANSWER: Q8 not found: cut it]]
- Load phases (p75): tableau_load 4.97 s, app_files 1.25 s, api_setup 0.81 s, query 1.77 s, query_wait 0.60 s, query_download 1.16 s, render 0.12 s

## Loop 02

**Art Director's move offered to this loop:** Build every national column out of the wall's own colours. Each column is that year's state squares stacked, height still cases, each state's cases keeping the rate colour its square has on the wall. (kept)

**Score:** 85, Vizzy Good, panel mean 85.2, no ethics cap. **Open fixes:** 2 high, 5 medium, 8 low. **Regressions:** 0 high, 0 medium, 0 low.

**Domains (out of 10):** Audience Adaptation 8.5, Message Alignment 9, Chart Usage 9, Layout and Hierarchy 9, Color and Typography 8.5, Accessibility 9, Interactive-Design Signals 6

- Fix F25 (high, Interactive-Design Signals): Pointer reading is measured from the transparent hit rect, which starts at y=30, while wallScales expects positions from the top of the drawing. Desktop wall: hovering or clicking California 1990 reads 'Arizona, 1990' and makes Arizona the reader's state (the heading, sentences, blue row and last chart all change to the wrong state); every row reads two above, so Wisconsin and Wyoming cannot be hovered or clicked. Phone wall: the same 30px is years, so a tap reads about nine years earlier than the square touched (code). Same code in point() and in the second read.hit inside tap(). Column beats use only x and are unaffected.
- Fix F26 (high, Message Alignment): The state beat states the 1990 rate with no word that this data is short for that year. California, the default, reads 'about 1 in 4,500', from 6,664 cases in the file; data-profile.md gives the CDC's 12,479 for California in 1990, about 1 in 2,400 on the file's own population. The undercount is only said four beats earlier, about the national total. A reader checking their own state takes away a figure that can be about half the real one. Same gap in the blue strip label ('1 in 4,500 in 1990'), in the 1991 'Highest' label for states such as New York, in the chart's text alternative and the spoken sentence, on desktop and phone.
- Fix F29 (medium, Message Alignment): The heading says 'at least 17,619 cases in 1990' while the chart above it and the words under it give the national count, 27,808. A reader who remembers one number remembers the one 37% short. The description (beats.js says, 'back') and the large chart label also lead with 17,619. [[ANSWER, which wins over the suggested words: Q3 confirmed: National measles counts were 17,914 in 1989, 27,808 in 1990 and 9,643 in 1991]]
- Fix F24 (medium, Message Alignment): 1983 is featured as 1,013 cases in the 'back before' beat (chart label desktop and phone, body sentence in App.svelte step 'back', and the text alternative 'Cases rise from 1,013 in 1983' in beats.js), with no national top like 1989 to 1991. Only the method note at the very end says this data is well below the national count for 1983, so a reader takes 1,013 as the count and sees a bigger rise than there may have been. [[ANSWER, which wins over the suggested words: Q11 confirmed: This data has 1,013 cases for 1983; Our World in Data's national count is 1,497.]]
- Fix F27, F36 (medium, Audience Adaptation): 'For its population, reported measles fell about 4 in 10 from 1933–42 to 1953–62. After the vaccines, by 1968–77, it fell over 9 in 10.' A public reader has to decode 'for its population' and three year ranges, and the chart beside it shows counts, not rates.
- Fix F30 (medium, Layout and Hierarchy): On the phone, when the key wraps to two lines, its second line touches the caption under it: 'Colour: reported cases per 100,000 people' on the wall beat, 'Tap a column for its year' on the answer beat, and the same cue on the cliff beat. The key and the note read as one crowded block, just where a phone reader is learning the colours.
- Fix F28 (medium, Interactive-Design Signals): On the last beat 'Tap a column for its year' sits over the magnified strip, but touching the strip rings a spot on the upper 1928 to 2022 chart, not the column touched. Phone, Alaska: a tap in the strip's area read 1999 and drew the ring on the upper chart's baseline. Same on desktop hover by the code, since at() only ever returns the upper chart's box.
- Fix F32 (low, Audience Adaptation): In the state view the heading, sentences and chart labels say '1 in 330 a year' while the y axis, the bracket height and the tooltips say cases per 100,000 (about 300). The reader is not told they are the same measure; same on phone and for every state.
- Fix F11 (low, Color and Typography): The 2023 to 2026 columns, including the 9,210 the story turns on, are thin hollow dashed outlines and are the faintest marks on the now beat; 59 and 285 barely show. On the answer beat the 1989 and 1990 dashed caps are unreadable red specks on the 1,000,000 scale. (still open: The 1989 and 1990 caps are gone from the answer beat, and the dashes are darker. The outside columns are still hollow with no hatch (Columns.svelte fill="none"); 59 and 285 barely show on the now beat.)
- Fix F31 (low, Chart Usage): 'back' says the scale is stretched over 30 times and 'clumps' says it is stretched again, but 'now' jumps from a 1,400 top back to 30,000 with no note, on desktop and phone.
- Fix F34 (low, Layout and Hierarchy): Phone wall: the second row of the key runs into the 'Colour: reported cases per 100,000 people' line. Phone 'now' beat (pictures/Columns.svelte): the 9,210 label sits high above its column and straddles the 'data ends 2022' rule, which is broken to make room.
- Fix F37 (low, Layout and Hierarchy): At 390px the key, the 'Tap a column' cue and the axis caption have different left edges and almost touch (cliff, wall, answer beats); on the back beat the '1,013' label runs into the '10k' axis label; on the last beat the magnified strip is only a few lines of text high, so its ticks crowd and small years can't be compared.
- Fix F35 (low, Accessibility): Judged, not tested: the current chart description is read as a paragraph, again as the chart group's description and again as the description of the canvas image 'Squares, one for each state and year'.
- Fix F38 (low, Accessibility): Judged, not tested. The 2026 chart's description lists the dashed columns but never says 2026 is the highest since 1991, its finding. The title wall's alternative, 'Shading: darkest early, palest recently', does not say it is measles rates that fell (Title.svelte #wall-said).
- Fix F43 (low, Accessibility): The answer chart's text alternative says 2026 is 'a tiny sliver beside the average of 520,154' and never gives 2026's figure. A screen-reader user who goes to the chart gets the comparison without its number, while the picture prints 9,210.
- Earlier fix F6: fixed
- Earlier fix F10: fixed
- Earlier fix F2: partial
- Earlier fix F1: fixed
- Earlier fix F5: fixed
- Earlier fix F9: fixed
- Earlier fix F3: fixed
- Earlier fix F4: fixed
- Earlier fix F19: fixed
- Earlier fix F8: partial
- Earlier fix F11: partial
- Earlier fix F21: fixed
- Earlier fix F22: fixed
- Earlier fix F12: fixed
- Earlier fix F7: fixed
- Earlier fix F24: partial

## Loop 03

**Art Director's move offered to this loop:** In the 'now' beat, make 2026 the loudest column and draw a level line from its top back to 1991, so the reader sees that no year in between reaches it.

**Score:** 88, Vizzy Good, panel mean 87.6, no ethics cap. **Open fixes:** 0 high, 9 medium, 18 low. **Regressions:** 0 high, 0 medium, 0 low.

**Domains (out of 10):** Audience Adaptation 8.5, Message Alignment 9, Chart Usage 8.5, Layout and Hierarchy 9, Color and Typography 8.5, Accessibility 9, Interactive-Design Signals 9

- Fix F44 (medium, Message Alignment): 'About these figures' says the data is 'well below the national count for 1983' without saying by how much; claims.json Q11 settles the wording with both numbers.
- Fix F45 (medium, Audience Adaptation): Beat 1's second paragraph, 'Rates were lower in 1953-62 than in the 1930s, but the steep fall followed the 1963 vaccine: down more than 9 in 10 by 1968-77', compares rates the columns do not plot (height is cases) and never says what fell. It reads as a footnote at the moment the reader should be taking in the cliff. On the 2026 beat 'MMR' is never spelled out, here or in 'About these figures'.
- Fix F46 (medium, Color and Typography): Crimson #99213f is the 100 to 500 rate band and also the 2026 level line, label and column outline, the hatch for outside-data figures (back, now beats and their keys) and the progress bar. On the 2026 beat a reader can take the crimson column to be a rate band.
- Fix F47 (medium, Message Alignment): Beat 'Rare isn't gone' says eliminated meant measles 'was no longer spreading non-stop within the country'. claims.json Q10 settles the wording as 'Eliminated meant no continuous spread for 12 months or more, not that there were no cases.' The app drops the 12 months, so a reader cannot tell how long 'eliminated' requires, or how the status could be lost in 2026. One place on screen (desktop and phone); it is not repeated in the chart descriptions.
- Fix F48 (medium, Interactive-Design Signals): On a phone the wall beat names only CA, NY, TX and WY across 50 columns about 6px wide, and the words say 'You can choose your state at the end'. A reader from any of the other 46 states cannot find their own line here except by tapping columns one at a time. Desktop names all 50 and allows a row click.
- Fix F49 (medium, Chart Usage): Heading and text say every state's rate fell under a fifth, but the wall's colour bands step by five and ten times, so no row lets the reader see a fifth; no number for either period is shown on the beat, for any state, on desktop, phone or in the chart description. The reader must take it on trust.
- Fix F50 (medium, Message Alignment): The first beat sets 'about 50,000 hospital stays' beside half a million reported cases, so a reader infers about 1 in 10 cases went to hospital and takes half a million as the true scale. The supplied source article says the US had around three to four million cases a year before the vaccine. The same gap affects the answer beat, whose 'under 2%' compares 2026 with a heavily under-reported past, and the footer, which only says 'A case nobody reported is missing'.
- Fix F51 (medium, Chart Usage): On the 'now' beat the 2026 column is drawn 28px wide on desktop against about 15px for other years, and 22px on a phone against about 5px. On the phone its area looks larger than the 1990 spike, which had three times the cases. The reader is told height is the measure, but the widest shape wins the eye.
- Fix F52 (medium, Message Alignment): The heading says measles has come back before, but the only paragraph is about the file's undercount. A reader who wants to know what a comeback looks like learns nothing about 1989 to 1991 beyond one number.
- Fix F53 (low, Layout and Hierarchy): The desktop wall's year axis reads 1930, 1940, 'first vaccine, 1963', 1990, 2000, 2010, 2022. 1950, 1960, 1970 and 1980 are missing, so the reader cannot date the fade after the vaccine.
- Fix F54 (low, Layout and Hierarchy): The last beat's key has one entry, 'California, reported rate', which repeats the heading and the picker. On a phone it sits tight under the three-line heading and pushes picker and two charts into a crowded block.
- Fix F55 (low, Audience Adaptation): The last beat's heading, sentences and labels speak of '1 in 330' while both axes (main chart and magnified strip) are cases per 100,000, with only '(100 is 1 in 1,000)' to convert. A reader cannot check '1 in 330' against the 1,500 axis without arithmetic.
- Fix F56 (low, Interactive-Design Signals): On the desktop wall a row can be clicked to make it yours, but the listening rect has no pointer cursor and hover rings only a single square, so only the sentence in the words column says rows are clickable.
- Fix F35 (low, Accessibility): Judged, not tested: the current chart description appears as a paragraph in each beat, again as the pinned group's paragraph and description, and as the drawing's description, so a screen reader hears the same long text several times (full.aria.yml ends with a repeat of the beat 1 description after all the story).
- Fix F57 (low, Message Alignment): The state heading says 'measles fell from 1 in 330 people a year' for every picked state, on desktop and phone, without 'reported'. These are reported cases, so it reads as the share who caught measles.
- Fix F58 (low, Chart Usage): On the state view (every state, desktop and phone, both panels) the axes read cases per 100,000 while the heading, sentences and chart labels read '1 in N'. The reader must convert to tie '1 in 4,500' to a column near 22.
- Fix F59 (low, Chart Usage): On the answer beat 9,210 is labelled only 'in 2026, to 17 December'. The key leaves out 'from outside the data' and the data ends 2022, so a reader landing here sees it as part of the same data as the columns. Desktop and phone.
- Fix F60 (low, Layout and Hierarchy): For states with missing years (Alaska, and by the same code Hawaii, Mississippi, Nevada, Kansas), the hatching runs behind '1953 to 1962', 'first vaccine, 1963' and the average labels on the phone, which makes the small text harder to read.
- Fix F61 (low, Accessibility): On desktop the focused 'Explore the chart: ...' button is fixed bottom left and the chart panel covers its right half, so a keyboard user reads 'Explore the chart: Before the vaccine, America reported half a r'. It applies to the button on each beat with a long heading.
- Fix F62 (low, Interactive-Design Signals): On the phone the wall says 'You can choose your state at the end.' but gives no way there. A reader who wants their state now has five beats to scroll through.
- Fix F63 (low, Audience Adaptation): 'This data' and 'from outside the data' are never explained before the footer. They appear in the keys on 'back' and 'now', the labels '17,619 in this data', 'data ends 2022' and 'dashed: from outside the data', the paragraphs on 'back', 'clumps', 'now' and 'yours', and every column tooltip. A public reader has to guess which data is meant.
- Fix F64 (low, Layout and Hierarchy): The key reads 'under 1, 1 to 10, 10 to 100' with no unit beside it. The unit ('cases per 100,000 people') is two lines lower, after the scale note and joined to the height label, on 'back' and 'now'. It also sits below the swatches on the wall, 'cliff' and 'answer', on desktop and phone.
- Fix F65 (low, Color and Typography): National counts are hatched in #99213f, the same crimson as the '100 to 500 per 100,000' band. On 'back' and 'now' the hatch sits on top of rate-coloured slices, so it can be read as a rate those years never had.
- Fix F66 (low, Accessibility): Judged, not tested: several text alternatives describe the drawing before the finding. 'clumps' opens with 'Columns from 1993 to 2022 on a scale up to 1,400' and never gives the 71%; 'back', 'answer' and 'yours' also open with the columns. A screen reader user hears the axis first.
- Fix F67 (low, Interactive-Design Signals): On a phone (run the steps with --phone) the reading panel sits over the foot of the screen and hides the last lines of the 'now' paragraph. Tapping the same column again changes nothing, on 'now' and on 'answer', so the reader has to find somewhere else to tap.
- Fix F68 (low, Message Alignment): 'In all 50' is true, but Kansas has figures for only 6 of the 10 years from 1953 to 1962 and Alaska for 9, and the beat doesn't say so. The state view does. A Kansas reader sees the hatched gap across the bracket with no explanation.
- Fix F37 (low, Layout and Hierarchy): At 390px the key, the 'Tap a column' cue and the axis caption have different left edges and almost touch (cliff, wall, answer beats); on the back beat the '1,013' label runs into the '10k' axis label; on the last beat the magnified strip is only a few lines of text high, so its ticks crowd and small years can't be compared. (still open: Key, cue and caption now have space and the 1983 label collision is gone. On phone the key still starts at a different left edge from the captions, and the magnified strip on the last beat is still only about 50px tall (phone-08-yours.png).)
- Earlier fix F25: fixed
- Earlier fix F26: fixed
- Earlier fix F29: fixed
- Earlier fix F24: fixed
- Earlier fix F27: fixed
- Earlier fix F30: fixed
- Earlier fix F28: fixed
- Earlier fix F32: fixed
- Earlier fix F11: fixed
- Earlier fix F31: fixed
- Earlier fix F34: fixed
- Earlier fix F37: partial
- Earlier fix F35: not fixed
- Earlier fix F38: fixed
- Earlier fix F43: fixed
- Load phases (p75): tableau_load 5.34 s, app_files 1.92 s, api_setup 0.85 s, query 2.45 s, query_wait 0.60 s, query_download 1.86 s, render 0.15 s
