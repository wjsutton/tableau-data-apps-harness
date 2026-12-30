# Wording, loop 02 (source: the app)

## False

W1. Age beat, reader types 24: "At 24, he had not started. All 77 titles were ahead" and "He had not started yet." (`story/data.js`, `heading` and `thatYear`).
`claims.json` Q7: the first bit part was shot in summer 1954, when he was 24. The CSV shows only that the first release is 1955 (`SELECT min(year), min(age_turned_that_year) FROM data` gives 1955, 25).
Smallest change: "At 24, none of these 77 titles was out yet" and "None of these titles was out yet." Both hold for every age from 16 to 24.

## Could mislead

W2. Beat 1, desktop chart label: "First bit parts, 25".
It reads as the age at which he first played bit parts. Q7 marks this label "contradicted": 25 is the age in the release year, and filming began the year before. Beat 2's sentence ("reached cinemas when he was 25") already says it correctly.
Smallest change: "First films out, 25" (the four 1955 titles are all at age 25).

## Repeats

None worth cutting. The closing three lines recap earlier beats, but each sets up its question.

## Could not check

- The two Dirty Harry film lines and their writer credits: not in the CSV or `claims.json`.
- The wording of the 2003 Associated Press quote and his age-73 credit against the source page: the CSV cannot show it. Q5 covers the reason he gave, and the age agrees with 2003 minus 1930.
- The Esquire remark, life dates, photo credits and the critic score definition rest on `claims.json` (Q8, Q1, Q2, Q3, Q9), not on the CSV.

Statements checked: 58 (headings, body text, chart labels and keys, spoken chart summaries, age-input headings and lines, closing text and notes).
