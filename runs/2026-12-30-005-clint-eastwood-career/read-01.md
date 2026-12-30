# First read, loop 01

## What I came for
(Taken from the audience profile. Written down with the table, not before the pictures were opened.)
1. How long did he work, and how much did he make? (years, not only ages)
2. What was he doing at my age?
3. When was his break, and when did the big prizes come?
4. Was he really mainly a cowboy?
5. Dirty Harry, and which famous line is from which film.
6. Did he win an Oscar for acting?
7. What did he say about work and ageing?
8. Names I will look for: Rawhide, The Good, the Bad and the Ugly, Dirty Harry, Unforgiven, Million Dollar Baby, Gran Torino.

## Beats

| Beat | What it tells me, in my words | Number, heading and lit marks agree? | Every mark named on this screen? | Label or number on the wrong thing, or sitting on something? | Word or rule I had to work out? | Phone says the same? |
|---|---|---|---|---|---|---|
| Title | His life, one piece per film; can I guess what came after 60? | Yes: his face, "Each piece is one film or TV series" | Four loose pieces lift off the corner and nothing says why | No | No | Yes: same hook, face, "See what he made" |
| 1 Prizes | All the Oscar nominations came from 62 | Yes: five gold squares, 3+2+3+2+1 = big "11" | Yes: gold, white dot, grey | Phone: "None in 50 earlier titles" sits in the 20s row | Columns (last digit of age) are never named, so gaps and the stepped "Age 62" line are a puzzle | Same finding; Mystic River, Letters and American Sniper unnamed |
| 2 Westerns | Westerns thinned out after 40 | Yes: rust left of the line, "9 of 20", "7 of 57" | Yes | Phone: "Fistful" hangs under the 20s row. "7 of 57" sits beside the 80s row, which has no western | No | Same |
| 3 Dirty Harry | The first was liked best | Yes: five blue bars, 89% against 69% | Yes: blue, "The other 72 titles" | No | No | Same, both lines shown |
| 4 Directing | Late on he mostly directed | Heading counts two films, but they are the quiet grey squares; teal is what stands out. Both are named | Yes | No | "Acted for another director" has to be read off "Acted only". "them" in the quote | Same ("Both") |
| 5 Critics | Scores did not rise with age | Lines say yes (79%, 76%); the gold squares, all high and late, say the opposite | Yes: gold and grey | No | "Middle score" | Same lines and The Rookie; no "Unforgiven 96%" |
| 6 Back | Much was still to come at 61 | "27" matches 27 empty or gold pieces | No: numbers and white dots have no key here | Hook said 60, this says 61 | "His face again": it is a different, older photo with no eyes showing | Same |
| End | Three questions about my own work; sources | Yes | n/a | No | No | Same |

## Stumbles
(worst first)

1. **Beat 6 default, both sizes.** The title asks what was ahead "at 60"; the answer is set to 61. So the text beside the big 27 is "Nothing new on this list came out that year", at the moment I wanted the pay-off, and the button says "Back to 61" while I am already at 61. Also in: heading, chart description, `backTitle` fallback, the input. **Change:** default and return value 60 ("At 60 came The Rookie and White Hunter Black Heart").
2. **Beat 6 default, both sizes.** "His face again, filled title by title". I see a chin, a collar and a tie belonging to an old man. The title's face was a young cowboy, the eyes are in the empty rows, and nothing says when this photo was taken (only the footer does). It also shows an 89-year-old face as "already made" at 60. Also: ages 16 to 60 show even less of him. **Change:** "A later photo of him, taken at 89, filled title by title from the bottom left."
3. **Beat 6 control, both sizes.** "What was he doing at my age?" is why I would use this, and it says "Set an age". I did not take it as an invitation to put mine in. **Change:** label it "Try your age".
4. **Beat 1, both sizes.** Squares are scattered along each row with holes. The text explains rows only. I cannot tell that left to right is the year of his age, so I cannot read the gaps, the stepped dashed line, or why "Rawhide, still on TV" sits where it does. No calendar year appears on this chart either ("from 25 to 94" only), so I cannot say when he started or stopped. On phone, "None in 50 earlier titles" reads as a note about the 20s. Also in: chart description. **Change:** "...in the row for his decade, left to right by age, from 25 in 1955 to 94 in 2024." and on phone "None in the 50 before 62".
5. **Beat 5, both sizes.** The heading is about later scores not being higher, but the only coloured marks are five gold squares, all late and nearly all high, so my eye reads "late work scored higher". The second paragraph (prizes, "He had directed 15 before them") is about nothing drawn on this chart. Also in: legend. **Change:** draw all squares grey on this beat and drop its legend; move the second paragraph to beat 1.
6. **Beat 6, both sizes.** Gold pieces carry "3", "2", "1" and white dots. This screen's key says only "To come, nominated". On phone the dots are tiny and unexplained. At 96 the key still shows gold and empty pieces when none are on screen (minor). **Change:** the gold key reads "Still to come: number is nominations, dot a win".
7. **Beat 4, both sizes.** "He acted for another director only twice": no column says "another director". I had to work out that "Acted only" means that, then find two grey squares, the quietest marks, under a heading about them. Also in: legend, column head, description. **Change:** name the column and key "Acted, another directed".
8. **Beat 4, quote, both sizes.** "So instead of them moving on from me, I just moved on from them." Who is "them"? The lead-in ("why he had branched out") does not say, and the second closing question rests on it. Also in: End, question 2. **Change:** if the source says who, put it in square brackets in the quote; if not, say in the lead-in that he meant moving on from the kind of part he played, only if the source supports that.
9. **Beat 1.** I believed he won an Oscar for acting. "A gold square brought him Oscar nominations ... each white dot is a win" on Unforgiven and Million Dollar Baby lets me go on believing it. The research file says he never won Best Actor. Also in: End table ("His Oscars"). **Change:** end the beat's paragraph "None of the wins was for acting."
10. **All beats.** Gran Torino, which I will look for, is never named on any chart; it is only in a tooltip or the folded list. Phone beat 1 also leaves Mystic River, Letters from Iwo Jima and American Sniper as bare gold squares. **Change:** one label, "Gran Torino", on beat 1 at both sizes.
11. **Beat 2, phone.** "Fistful" sits under the last square of the 20s row, so it reads as a 20s film (desktop is closer to right). **Change:** put it beside or just above the 30s row's first-from-line squares, clear of the 20s row.
12. **Beat 2, both sizes.** "7 of 57 from 40" is level with the 80s row, which has no westerns; "9 of 20" is level with the 30s. A quick look takes them as row counts. **Change:** centre each total on its block of rows (20s to 30s, 40s to 90s).

## Works
- The first beat: heading, five gold squares and the big 11 add up, and the number is in the first screen after the title.
- Westerns split across a line, with the line at 40 and both totals.
- Dirty Harry bars with each famous line under its own film.
- Direct names on the two grey exceptions and Play Misty for Me.
- The stepper: heading, big number, pieces and sentence stayed in step at 16, 29, 45, 61 and 96; "abc" kept the last age and said "Try an age from 16 to 96"; "Back to 61" restored the default.
- Three questions, "One life is no rule for yours", sources and photo credits.

## Not checked
- Tooltips were seen only on beat 4 (phone) and beat 5 (desktop); hover on bars, outline squares and Rawhide did not leave a tooltip in the picture (the page scrolled).
- One phone tap step on beat 2 could not be run.
- Ages 73 and 94 at the control were not seen in a picture (73 scrolled to another beat).
