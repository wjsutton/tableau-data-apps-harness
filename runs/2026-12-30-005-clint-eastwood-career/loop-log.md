# Loop log

Written by `tools/loop-log.ts`; don't edit it. Targets: score 95, query 1 s, app's share 4 s. Times are p75 of cold loads, from page start. "Title seen" is when the reader has something to read. "App's share" is data drawn minus Tableau's own load, the part the app can change. A missed speed target is reported, but doesn't cause another loop. * = a timing warning below says how far to trust the times.

| Loop | Score | Query | Title seen | Data drawn | App's share | Failed checks |
|---|---|---|---|---|---|---|
| 01 | 86 | 0.77 s | 6.10 s | 7.72 s | 3.09 s | 0 of 7 |
| 02 | 86 | not measured | not measured | not measured | not measured | 0 of 7 |
| 03 | 87 | 1.01 s (missed) | 7.07 s | 9.03 s | 4.14 s (missed) | 0 of 33 |
| final | no critique | 1.01 s (missed) | 7.07 s | 9.03 s | 4.14 s (missed) | 0 of 33 |

## Loop 01

**Score:** 86, Vizzy Good, panel mean 84.6, no ethics cap. **Open fixes:** 0 high, 10 medium, 3 low. **Regressions:** 0 high, 0 medium, 0 low.

**Domains (out of 10):** Audience Adaptation 8.5, Message Alignment 8, Chart Usage 9, Layout and Hierarchy 8.5, Color and Typography 9, Accessibility 8.5, Interactive-Design Signals 8.5

- Fix F2, F9 (medium, Interactive-Design Signals): A typed age does nothing until Enter or focus leaves the box (onchange only): the box shows 30 while the heading, face, number and sentence still describe the earlier age. Seen for 30, 84, 20 and 94 on desktop and 45 on phone; there is no hint to press Enter.
- Fix F3, F12 (medium, Layout and Hierarchy): Phone beat 1 (screenshot and use): 'Unforgiven' is printed under the two grey squares to the right of the gold Unforgiven square, not under its own, so it reads as naming a film with no nomination. Mystic River and Letters from Iwo Jima are in the names list but are dropped silently on the phone, and the words there do not name them either, so two of the five gold films are anonymous without a tap. Desktop is fine.
- Fix F10, F30 (medium, Layout and Hierarchy): Each beat's labels, quotes and numbers are drawn the moment the beat changes, while the squares take about a second to arrive. Moving pieces cross the text in every beat filmed: the film names and age line in prizes, both Dirty Harry quotes and bar names in harry, the middle-score labels in critics, and '27 titles still to come' with its sentence in back, worst on the phone. A reader starting to read has the words covered.
- Fix F8 (medium, Interactive-Design Signals): On the phone an age outside 16 to 96 just snaps back to the old number with no visible reason: 'Try an age from 16 to 96' wraps to a second line inside a 54px foreignObject and is clipped. It is announced to screen readers only. On desktop it shows, small, to the right of the buttons.
- Fix F5, F6 (medium, Audience Adaptation): The reader came to see how the career unfolded from the early days, but no heading or sentence says how it started: bit parts at 25, Rawhide at 29 and the Italian westerns appear only as small chart labels, and the story opens on an Oscar at 62. On the phone the 'first bit parts' label is absent altogether. [[ANSWER, which wins over the suggested words: Q7 contradicted: His first bit parts reached cinemas in 1955, the year he turned 25; the first was shot in summer 1954.. Q10 contradicted: He was second lead in Rawhide, and A Fistful of Dollars made him a bankable film actor with an international name.]]
- Fix F11 (medium, Audience Adaptation): The critics beat rests on two ideas it never explains: what a critic score is, and what the 'middle score' lines at 79% and 76% are. The words mention only the 11 titles under 50%, so the numbers that prove the heading are left to small chart labels, cut to 'Middle 79% before 62' on the phone. The Dirty Harry beat uses the same score first, also unexplained. That the scores have no stated source is said only in the footer. [[ANSWER, which wins over the suggested words: Q9 confirmed: The titles checked match Rotten Tomatoes' Tomatometer, the percentage of professional critic reviews that are positive; the file states no date.]]
- Fix F1 (medium, Message Alignment): The Dirty Harry beat does not say what it means for the career: its only sentence, 'Two lines people still quote come from two different films', is a trivia note unrelated to the heading or the reader's working life, on desktop and phone.
- Fix F4 (medium, Message Alignment): The reader is meant to reflect on their own career, but none of the three questions uses the story's main findings (no Oscar nomination until 62, then 11; 27 titles still ahead at 60). The first pairs 'not westerns' with 'What are you still known for?', a link a reader has to work out.
- Fix F13 (medium, Message Alignment): His best line about work, the one the closing question 'What are you still learning?' leans on, is reported flat: 'At 78 he told Esquire he was still working because he learnt something new all the time.' The checked quote V3 is available. Readers who came for his interviews and for lessons get only one line in his own voice in the whole story.
- Fix F7, F15 (medium, Audience Adaptation): Beat 1's column heads '+0' and '+9' are a code a general reader has to work out, on the first chart, desktop and phone. The words beside it no longer say that across means the years within a decade.
- Fix F14 (low, Layout and Hierarchy): Phone westerns beat: 'Fistful' touches the centre line, and 'Good Bad Ugly  Fistful' run together as one phrase under the 30s row.
- Fix F16, F32 (low, Interactive-Design Signals): On the last beat the tip says only 'Still to come at that age' or 'Already made at that age', even for the gold pieces: Unforgiven's tip loses '3 nominations, 2 wins', which its number and dots are asking the reader to decode.
- Fix F25, F33 (low, Accessibility): A tooltip opened by hover stays over neighbouring squares on Escape; Escape is handled only when a square has keyboard focus. Affects every square chart.
- Load phases (p75): tableau_load 4.63 s, app_files 1.46 s, api_setup 0.84 s, query 0.77 s, query_wait 0.77 s, query_download 0.12 s, render 0.05 s

## Loop 02

**Art Director's move offered to this loop:** Give beat 6 a second scroll state where the face completes. The first state stays as built (at 60, top empty). One scroll further, the 27 missing pieces fill in, oldest first from the bottom up, and the whole 2019 face is there, eyes included. (kept)

**Score:** 86, Vizzy Good, panel mean 86.1, no ethics cap. **Open fixes:** 0 high, 8 medium, 4 low. **Regressions:** 0 high, 0 medium, 0 low.

**Domains (out of 10):** Audience Adaptation 8.5, Message Alignment 8.5, Chart Usage 9, Layout and Hierarchy 9, Color and Typography 8.5, Accessibility 8.5, Interactive-Design Signals 8

- Fix F41, F44 (medium, Accessibility): Every square that carries a piece of photo has the box of the whole photo, not of the square (the nested svg is clipped to the eye but not for measuring). On the finished face, and on the made squares of the age-60 and typed-age faces, the desktop tooltip opens at the foot of the whole face, over 'Try your age', far from its square, and keyboard focus draws its ring round the whole face, so nobody can tell which square is being read. Seen with Firefox, Honkytonk Man, Sudden Impact, City Heat. A test click on the named square also lands on the middle square. Phone: the ring and the near-miss tap (kit nearest-mark distance uses the same box) are affected, judged from code.
- Fix F37, F42 (medium, Color and Typography): The payoff picture is hard to see, on desktop and phone: 27 thick ink or gold frames lie across the forehead and eyes, and the top two rows and left column are near-flat grey that looks unfilled, so 'eyes and all' is not felt. The same ink outline means 'still to come' on the age-60 face and 'came after 60' (made) on the next.
- Fix F40 (medium, Message Alignment): After the reader sets an age, the words beside the face still say 'Here he is at 89' while the heading says 'At 45...' and the face shows only shirt and chin with empty squares above. Same on desktop and phone, at every age entered.
- Fix F38 (medium, Message Alignment): The last heading, 'The titles after 60 complete his face, eyes and all', describes the graphic, not his working life, and the beat shows the same large 27 as the beat before; the end section says it a third time.
- Fix F13 (medium, Message Alignment): His best line about work, the one the closing question 'What are you still learning?' leans on, is reported flat: 'At 78 he told Esquire he was still working because he learnt something new all the time.' The checked quote V3 is available. Readers who came for his interviews and for lessons get only one line in his own voice in the whole story. (still open: The last beat still reports it flat: 'At 78 he told Esquire he was still working because he learnt something new all the time.' (App.svelte, Step whole; desktop-08-whole.png). Quote V3 is not set.)
- Fix F43 (medium, Interactive-Design Signals): The reader's age changes the face but not the closing questions: the first still reads 'At 60, he still had 27 titles and all 11 Oscar nominations ahead' after they enter 45. The reflection the app asks for stays about 60, not about them.
- Fix F39 (medium, Chart Usage): All squares turn grey, so the words 'The record does not say why the prizes came when they did' refer to prizes that are not on the chart, and a reader cannot see whether the nominated films were the better-reviewed ones (desktop and phone).
- Fix F36 (medium, Audience Adaptation): The note says critic scores have no stated source, while claims.json Q9 settled that the titles checked match Rotten Tomatoes' Tomatometer. A reader cannot tell whose critics these are. [[ANSWER, which wins over the suggested words: Q9 confirmed: The titles checked match Rotten Tomatoes' Tomatometer, the percentage of professional critic reviews that are positive; the file states no date.]]
- Fix F54, F58 (low, Audience Adaptation): On the phone the first column is headed 'For others' while its key says 'Acted, another directed', and 'For others' alone does not say he was acting. In the beat 1 calendar, column figures 0 to 9 carry no label of their own, so a reader must work out that row plus column is his age.
- Fix F57 (low, Layout and Hierarchy): Labels sit on lines. Critics, both sizes: the 76% line runs into the '75%' tick label. Critics, phone: 'Unforgiven 96%' lies across the 76% line. Prizes, desktop: the dashed line touches the foot of 'Age 62', and 'Unforgiven' sits above that line, on the 'before 62' side, though the film is the first one after it. Prizes, phone: 'Rawhide, 29 to 35' rests on a 30s square.
- Fix F48 (low, Layout and Hierarchy): 'Rawhide, 29 to 35' floats under the 8 and 9 columns of the 20s row with no line to a square, on desktop and phone, so the reader cannot tell which square is Rawhide.
- Fix F46 (low, Color and Typography): On the phone calendar the nomination number and win dots are squeezed into a square of about 15px: the 3 on Unforgiven and Million Dollar Baby touches the top edge and the dots are specks.
- Earlier fix F2: fixed
- Earlier fix F3: fixed
- Earlier fix F10: fixed
- Earlier fix F8: fixed
- Earlier fix F5: fixed
- Earlier fix F11: fixed
- Earlier fix F1: fixed
- Earlier fix F4: fixed
- Earlier fix F13: not fixed
- Earlier fix F7: fixed
- Earlier fix F14: fixed
- Earlier fix F16: fixed
- Earlier fix F25: fixed

## Loop 03

**Art Director's move offered to this loop:** Redraw the completed state of beat 6 so that it is a clear, whole face: no box around any piece, a recentred crop with more contrast, and one thin line marking where 60 falls.

**Score:** 87, Vizzy Good, panel mean 87.2, no ethics cap. **Open fixes:** 0 high, 7 medium, 21 low. **Regressions:** 0 high, 0 medium, 1 low.

**Domains (out of 10):** Audience Adaptation 8.5, Message Alignment 9, Chart Usage 8.5, Layout and Hierarchy 8.5, Color and Typography 9, Accessibility 8.5, Interactive-Design Signals 9

- Fix F60 (medium, Message Alignment): 'At 60, he still had 27 titles...' is followed by 'He made more than a third of these titles after 60': the same 27 titles said twice in a row on the last two screens, on desktop and phone.
- Fix F61 (medium, Accessibility): Judged, not tested: the two film lines exist only inside the chart drawing. Neither .aria.yml has them in the story, and the beat's description gives only the five scores, so someone reading top to bottom with a screen reader misses the film quotes the piece was asked to include.
- Fix F62 (medium, Layout and Hierarchy): On phone 'Age 62' touches the square beside it and the 'Unforgiven 96%' label knocks a hole in the 76% median line.
- Fix F63 (medium, Layout and Hierarchy): On the finished face with no age entered, the space kept for the big number is blank: about a third of the chart area on desktop and 40% of the width on phone, leaving the composition lopsided.
- Fix F64 (medium, Interactive-Design Signals): On both face beats ('back' and 'whole', desktop and phone) every piece answers a hover or tap with its film, but the hint is blanked. A reader looking at five gold pieces over his eyes has no film names and no cue that tapping gives them.
- Fix F65 (medium, Message Alignment): 'From 60, he acted for another director in only two of these titles' is a narrow negative that has to be decoded. The finding the three columns show is that from 60 he was nearly always the director (27 of 29 titles).
- Fix F66 (medium, Audience Adaptation): The early career is one sentence of ages: bit parts at 25, Rawhide at 29, A Fistful of Dollars at 34. A reader who came to see how the career unfolded is not told what either title did for him, so the first big turn passes without notice.
- Fix F67 (low, Message Alignment): The brief asks for lessons learned and reflection, and only two interview lines appear. quotes.json holds a checked line about looking back (V4, 'In the end, you've just got to be happy with what you've done.') that is not used.
- Fix F68 (low, Audience Adaptation): The paragraph teaches what a median is ('Line up each period's scores...') without saying what 'period' is, then adds '11 titles scored under 50%' in a story that also has 11 nominations and 11 titles with no score. 'The record does not say' is also stiff for a general reader.
- Fix F69 (low, Audience Adaptation): The source note reads like working notes: 'For the titles we checked' and 'shown as directed only, as the file records them'. A public reader does not know what file is meant or why two films are singled out.
- Fix F70 (low, Layout and Hierarchy): Crowded labels on the calendar: on desktop the large 11 starts about 10px after 'Juror #2, 94', so they read as one string; on phone 'Million Dollar Baby' sits against the American Sniper square and the stepped line at 62 is cut into fragments round 'Unforgiven'.
- Fix F71 (low, Color and Typography): Gold pieces show nomination number and win dots on the calendar and the unfinished face, but only the number on the finished face, so the four wins vanish on the last picture.
- Fix F72 (low, Accessibility): The spoken description says '1 of these 77 titles were still to come' at age 93, and by the same template '1 empty pieces are gold, for 1 Oscar nominations' when a single nominated film is ahead (ages 76 to 83).
- Fix F73 (low, Chart Usage): The five score bars start at zero but nothing shows where 100% is, on desktop or phone, so the reader cannot see how far from full marks 89% or 51% is.
- Fix F74 (low, Interactive-Design Signals): Between the title mosaic and the calendar, and between the score strip and the face, all 77 squares cross at once and pile into a single heap mid-flight (desktop and phone films), so the reader cannot follow any piece.
- Fix F75 (low, Interactive-Design Signals): Phone only: the 'Go ahead, make my day' foreignObject (76px tall from 3px under the Sudden Impact bar) overlaps the top 9 of the 16px Dead Pool bar, so a tap on that bar lands on the quote box and no tooltip opens. The other four bars answer. The test tap could not reach it in three tries.
- Fix F76 (low, Chart Usage): Beat 'direct' says only two from 60 but shows no totals, so to feel the change a reader must count the 35 grey squares above the line (desktop and phone). The same is true of the chart's spoken description in App.svelte says.direct, which gives no numbers for the other two columns.
- Fix F77 (low, Audience Adaptation): 'Line up each period's scores from lowest to highest: the middle one was 79%' asks a general reader to carry out a method before getting the answer, and the chart labels 'Middle score 79% before 62' lean on that sentence (phone: 'Middle 79% before 62').
- Fix F78 (low, Layout and Hierarchy): Phone Dirty Harry beat: bars are 3px apart and the two quotes are wedged between them, so the first quote's credit almost touches 'Magnum Force' and it is hard to see which film a title or credit belongs to. There is unused height under the strip of other titles.
- Fix F79 (low, Layout and Hierarchy): Phone: once the last beat's words have passed under the face, about a quarter of the screen is an empty band between the age control and 'Three questions to take with you', which can read as the end of the piece.
- Fix F80 (low, Color and Typography): Desktop chart text is 14px condensed in the soft colour on a 1440px screen (ages, 'Age ends in', digit heads, keys, 'No nomination in the 50 titles before 62', the tap hint, the Harry credits). Older readers, likely among this audience, have to lean in beside 18px body text.
- Fix F81 (low, Audience Adaptation): The large 2003 quote, 'So instead of them moving on from me, I just moved on from them', never says who 'them' is. The reader has to guess, and the second closing question leans on the same line.
- Fix F82 (low, Layout and Hierarchy): On the desktop the five bars start 222px, 110px, 110px and 194px apart, with an empty band under each quote. The bars look like three groups, so comparing the first film with its sequels takes longer.
- Fix F83 (low, Interactive-Design Signals): With the age box empty, the first press of plus gives 61 and of minus gives 59. A 35-year-old who presses a button first lands on an age nobody mentioned and has to press many times or start again.
- Fix F84 (low, Interactive-Design Signals): On the desktop the tip opens centred above its square and covers what is there: the printed name 'Mystic River' and part of Unforgiven in prizes, the Pale Rider square in west, 'The Enforcer' bar in harry, In the Line of Fire in critics, the key in whole. The reader loses the neighbours they were comparing.
- Fix F85 (low, Accessibility): After an age is typed the heading becomes 'At 45, he still had 46 titles...', but the keyboard button for that beat still reads 'Explore the chart: He made more than a third of these titles after 60'. A keyboard or screen reader user hears a heading that is no longer on the page.
- Fix F86 (low, Accessibility): The text alternative for the Dirty Harry chart lists five scores and leaves the listener to find the point. The other charts' alternatives open with their finding.
- Fix F87 (low, Color and Typography): Two keys repeat what the chart says beside the marks. Harry: 'Dirty Harry film, critic score' and 'The other titles', when each bar is named and the strip is headed 'The other 72 titles'. Direct: 'Outlined: directed, did not act' above a column headed 'Directed only'. The reader decodes a key for nothing. On the phone, 'None' in the prizes and critics keys does not say none of what.
- Regression (low): Interactive-Design Signals: the 'Point at a square to read it' / 'Tap a square to read it' line has gone from the sixth beat (At 60), desktop and phone. loop-02 desktop-07-back.png shows it; loop-03 desktop-07-back.png and phone-07-back.png do not. The squares still respond. Back.svelte renders <g class="no-hint"> on both face beats, not only the finished face.
- Earlier fix F41: fixed
- Earlier fix F37: fixed
- Earlier fix F40: fixed
- Earlier fix F38: fixed
- Earlier fix F13: fixed
- Earlier fix F43: fixed
- Earlier fix F39: fixed
- Earlier fix F36: fixed
- Earlier fix F54: fixed
- Earlier fix F57: fixed
- Earlier fix F48: fixed
- Earlier fix F46: fixed
- Load phases (p75): tableau_load 4.89 s, app_files 1.67 s, api_setup 0.85 s, query 1.01 s, query_wait 0.82 s, query_download 0.23 s, render 0.08 s

## Loop final

- Load phases (p75): tableau_load 4.89 s, app_files 1.67 s, api_setup 0.85 s, query 1.01 s, query_wait 0.82 s, query_download 0.23 s, render 0.08 s
