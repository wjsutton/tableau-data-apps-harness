# Second read, loop 01

Pictures: `tmp/style/` (full beats, both sizes) and `tmp/local/` (states, re-run with `tmp/read-01.json`, renamed to "Try your age" and "Back to 60"). Numbers checked against the CSV.

## Stumbles

| # | Stumble | Verdict | Picture | Why |
|---|---|---|---|---|
| 1 | Beat 6 default set to 61 | fixed | style/desktop-07-back, style/phone-07-back; local/filter-d-back-reset, filter-d-back-61 | Hook, heading, big 27, sentence, input and button all say 60. 61 now appears only if typed. |
| 2 | Later photo not explained | fixed | style/desktop-07-back, style/phone-07-back | "A later photo of him, at 89, filled title by title from the bottom left." On phone it sits below the chart. |
| 3 | "Set an age" | fixed | style/desktop-07-back, style/phone-07-back | "Try your age". |
| 4 | Beat 1 columns unexplained, no years | partly | style/desktop-02-prizes, style/phone-02-prizes | Text now says "decades down, years across, 25 in 1955 to 94 in 2024", and the phone note says "before 62". The new column marks "0" and "9" sit next to "Age", so the phone reads "Age 0", before the explanation below the chart. |
| 5 | Gold on beat 5 suggests later work scored higher | fixed | style/desktop-06-critics, style/phone-06-critics | All squares grey, no legend, prize paragraph gone. The "Unforgiven 96%" label is beside its own square (the lower of the two 96% ones). |
| 6 | Beat 6 gold key | fixed | style/desktop-07-back, style/phone-07-back; local/filter-p-back-96, filter-d-back-73 | "Number is nominations, dot a win". At 96 only "Made" is keyed. |
| 7 | "Another director" not named | fixed | style/desktop-05-direct, style/phone-05-direct | Column and key say "Acted, another directed" (phone column "For others"). The two grey squares are named. |
| 8 | Who is "them"? | partly | style/desktop-05-direct, style/phone-05-direct, style/desktop-08-screen | Lead-in now gives "so as not to keep repeating one part". "Them" is still unexplained, and the end card says "others". The build log says the run files do not say who. |
| 9 | Acting Oscar assumed | fixed | style/desktop-02-prizes, style/phone-02-prizes | "A dot is a win, never for acting." |
| 10 | Gran Torino never named | partly | style/desktop-02-prizes, style/phone-02-prizes | The name is there on both, but floats over three identical grey squares in a row with no leader, so I cannot tell which is it. Phone still leaves Mystic River, Letters from Iwo Jima and American Sniper as bare gold squares. |
| 11 | "Fistful" reads as a 20s film | partly | style/phone-03-west | Now under the 30s row, but it lies across the dividing line and into "Everything else". |
| 12 | Totals level with single rows | fixed | style/desktop-03-west, style/phone-03-west | Each total is centred on its block of rows. |

## New words and marks

- "Gold counts his Oscar nominations." Not true as read: there are five gold squares and 11 nominations. The numbers on them count, and neither this sentence nor the key says so.
- "He directed all five gold films, after 15 with none." True (15 directed before 1992), but "directed" has dropped out, so "15 with none" needs working out: 15 what, with none of what?
- "0" and "9" column marks: see stumble 4.
- "At 60 came The Rookie and White Hunter Black Heart", "A later photo of him, at 89" and "Acted, another directed": fine.

## Asks

| Ask | Verdict | Picture |
|---|---|---|
| A1 career, early days to 90s | met | style/desktop-02-prizes (20s to 90s rows) |
| A2 lessons learned | met | style/desktop-08-screen |
| A3 westerns | met | style/desktop-03-west, style/phone-03-west |
| A4 Dirty Harry | met | style/desktop-04-harry, style/phone-04-harry |
| A5 film quotes | met | style/desktop-04-harry |
| A6 interviews | met | style/desktop-05-direct (AP, 2003), style/desktop-07-back (Esquire) |
| A7 reflect on own careers | met | style/desktop-08-screen, style/phone-08-screen |
| A8 freely licensed photos | met | style/desktop-01-opening; credits in style/phone-09-screen |

No fix removed an ask.

## Send back

1. **Beat 1 text, both sizes (new).** "Gold counts his Oscar nominations" reads as if each gold square is one. Change to "A gold square brought him Oscar nominations: the number counts them."
2. **Beat 1, "Gran Torino", both sizes (partly).** Give the label a short leader to its square, as "Unforgiven" has on desktop. On phone, name the three bare gold squares if there is room.
3. **Beat 2, phone, "Fistful" (partly).** Right-align it to end just left of the dividing line. There is room beside "Good Bad Ugly".
4. **Beat 1 text, both sizes (new).** "after 15 with none" becomes "He had directed 15 before them without one."
5. **Beat 1 column marks, phone first (partly).** "Age 0" reads as an age. Write "+0" and "+9".
6. **Beat 4 quote (partly).** "Them" can only be fixed if a source says who it is. If none does, leave the quote as it is.

## Not checked

- Phone pictures after "See what he made" then a tap on a square (`local/filter-p-tap-gran`, `filter-p-tap-prize`) caught the pieces mid-move, so no phone tooltip on beat 1 was seen.
- `filter-p-tap-west` failed on the first run (my hover step on the phone) and was not repeated.
- The `.aria.yml` files were not re-read: none in the folders used.
