# Second read, loop 02

Pictures: `tmp/style/` (every beat, both sizes) and `tmp/local/` (rebuilt states, `tmp/read-02.json`).

## Stumbles
| # | Stumble | Verdict | Picture | Why |
|---|---|---|---|---|
| 1 | Age box emptied, chart still at 45 | fixed | local/filter-empty.png, filter-empty-tab.png, filter-p-empty.png | Emptying returns the whole face, "27 titles after 60" and the matching heading, on desktop and phone, with or without leaving the box. |
| 2 | Which square is The Good, the Bad and the Ugly | fixed | style/desktop-03-west.png, phone-03-west.png | A tick runs from each name to its square. The middle square of the five is marked. On the phone "Rawhide" ticks up and "Fistful" ticks down, so they read as two films. The ticks are small. |
| 3 | "ending 0 / ending 9" | fixed | style/desktop-02-prizes.png, phone-02-prizes.png | Columns are headed 0 to 9. |
| 4 | "Rawhide, still on TV" floating in the 30s | fixed | style/desktop-02-prizes.png, phone-02-prizes.png | Now "Rawhide, 29 to 35" under the last squares of the 20s row. On the phone the comma looks like a full stop (see Send back 1). |
| 5 | "this list": what list? | fixed | style/desktop-05-direct.png, phone-05-direct.png, local/filter-a96.png | Heading says "these titles". The age-96 sentence says "None of these titles came out that year". Two grey squares under the line match "two". |
| 6 | Critics: 62 to 69 squares look like an unnamed row | fixed | style/desktop-06-critics.png, phone-06-critics.png | The line is labelled "Age 62" and sits just under the "60s" label. |
| 7 | Who is "them"? | still there, left as allowed | style/desktop-05-direct.png, phone-05-direct.png | The run files do not say who. The first read said to leave it in that case. |
| 8 | Phone: "Unforgiven 96%" missing | fixed | style/phone-06-critics.png | The label is back beside its square. It trims nearby squares (see Send back 2). |

## New words and marks
- "0" to "9", "Rawhide, 29 to 35", "these titles", "Age 62" and the western ticks are true, and each belongs to the right thing.
- Phone Prizes: in two-line names the second line's pale outline cuts the tails off the first. "Mystic River" reads as "Mvstic River", and the comma after "Rawhide" reads as a full stop. "Mvstic" was already in `screenshots/loop-02/phone-02-prizes.png`; the first read missed it.
- Phone Critics: the "Unforgiven 96%" backing cuts the bottom off a few squares in the row above.

## Asks
| Ask | Met? | Picture |
|---|---|---|
| A1 career, early days to 90s | met | style/desktop-02-prizes.png, phone-02-prizes.png (20s to 90s rows) |
| A2 lessons learned | met | style/desktop-09-screen.png, phone-09-screen.png (three questions) |
| A3 westerns | met | style/desktop-03-west.png, phone-03-west.png |
| A4 Dirty Harry | met | style/desktop-04-harry.png, phone-04-harry.png |
| A5 film quotes | met | style/desktop-04-harry.png, phone-04-harry.png |
| A6 interviews | met | style/desktop-05-direct.png, desktop-08-whole.png, phone-05-direct.png, phone-08-whole.png |
| A7 reflect on own careers | met | style/desktop-09-screen.png, phone-09-screen.png, local/filter-a45.png |
| A8 freely licensed photos | met | style/desktop-01-opening.png, phone-01-opening.png, phone-10-screen.png (credits) |

No fix removed an ask.

## Send back
1. **Newly noticed, phone, Prizes:** "Mystic River" reads "Mvstic River", and "Rawhide," loses its comma. Change: a few pixels more line spacing in two-line chart labels on the phone, then check "Letters from" and "Million" too.
2. **Minor, newly added, phone, Critics:** "Unforgiven 96%" trims the squares above it. Change: move the label down a few pixels.

## Not checked
- My own "All 77 titles" click step timed out, so it shows nothing. The built-in step opens the list on desktop (local/filter-all-titles.png). The list opened on a phone was not seen.
- `.aria.yml` files were not re-read. Pointing at squares was checked only by the phone tap on Million Dollar Baby (local/filter-ptap.png).
