# Words: suggested fixes, loop 02

## False

W1. F40, "The empty squares are titles still to come at your age."
The age box takes 16 to 96, but the last title is at 94 (`select max(age_turned_that_year) from data` gives 94). At 94, 95 or 96 there are no empty squares.
Change: show the sentence only when an empty square exists, and word it "Empty squares are titles that came after the age you typed." ("at your age" can also read as the reader's own titles.)

## Could mislead

W2. art-02 `biggest_move`, key "Line: age 60"
The first beat has a line marked "Age 62", and the footer says "The line at 62 is drawn where the first nomination fell." A second "Line" at 60 can read as a mistake.
Change: "Above the line: came after 60" (`count(*) where age_turned_that_year > 60` gives 27, the pieces above the line).

W3. F36, "The titles checked match Rotten Tomatoes' Tomatometer, the percentage of professional critic reviews that are positive; the file states no date. 11 titles have none."
A reader doesn't know who checked, or what "the file" is, and "none" can read as no date or no reviews. The definition is already in the Dirty Harry beat.
Change: "For the titles we checked, critic scores match Rotten Tomatoes' Tomatometer. No date is given for them. 11 titles have no score." (`count(*) where critic_score_pct is null` gives 11; Q9 covers the match.)

W4. F46, "Unforgiven: 3, 2 wins"
The 3 doesn't say what it counts. The data has 3 nominations and 2 wins.
Change: "Unforgiven: 3 noms, 2 wins", or keep the number in the square.

## Repeats

W5. art-02 `biggest_move`, heading "After 60 came 27 titles and all 11 Oscar nominations"
True (27 titles and 11 nominations where age > 60), but the beat just before is headed "At 60, he still had 27 titles and all 11 nominations ahead". The large 27 and its label then say it again.
Change: don't use this heading. A finding for this beat should not restate the 27 or the 11.

W6. F38, "He made 27 of these 77 titles after 60. What is ahead at your age?"
The first sentence repeats the previous heading and the large 27 beside it.
Change: cut it and keep "What is ahead at your age?".

## Could not check

- Placement and fit of any new wording: not built yet.
- F36's match to Rotten Tomatoes rests on claims.json Q9, not the CSV.
- The `set_aside` entries in critique-02.json were not tested: the task covers the fixes.

Statements checked: 19 (F13, F36, F38, F39, F40, F42, F43, F46, F54, F57, F58 and art-02). F13's quote and credit match quotes.json V3 letter for letter.
