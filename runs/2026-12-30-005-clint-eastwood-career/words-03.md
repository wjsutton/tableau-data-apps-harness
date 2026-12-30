# Wording, loop 03 (source: the app)

## False

Nothing found.

## Could mislead

Nothing found.

## Repeats

W1. Last beat, reader types 16 to 24: heading "At 24, none of these 77 titles was out yet" (`story/data.js`, `heading`), and beside the face "None of these titles was out yet." (`thatYear`).
The second sentence says the heading again and adds nothing.
Smallest change: cut it. In `thatYear`, return an empty string when nothing is behind him. The large "77 titles still to come" stays.

## Could not check

- The two Dirty Harry film lines and their writer credits: not in the CSV or `claims.json`.
- The wording of the 2003 Associated Press quote and his age-73 credit against the source page. `claims.json` Q5 covers the reason he gave.
- Cal Fussman as the Esquire interviewer: the Q8 claim covers Esquire and age 78, and does not name him.
- Life dates, photo dates and credits, Oscar definition and critic score source rest on `claims.json` (Q1 to Q4, Q9), not on the CSV.

Statements checked: 62 (headings, body text, chart labels and keys, spoken chart summaries, age-input headings and lines, closing text and notes).
