# Wording, loop 01 (source: the app)

## False

Nothing found. Counts, ages, scores and Oscar numbers match the CSV.

## Could mislead

W1. Beat 1, note on the chart (desktop and phone). Words: "No nomination in the 50 titles before" / "None in 50 earlier titles".
How it reads: the note sits in the empty left side of the 20s row, so "before" or "earlier" has nothing to point to. It can be read as 50 titles made before these ones, at 25.
Data: `SELECT COUNT(*), SUM(oscar_nominations) FROM data WHERE age_turned_that_year<62` gives 50 and 0.
Smallest change: "No nomination in the 50 titles before 62" / "None in 50 titles before 62".

W2. Title screen against beat 6. Words: "Guess what was still ahead of him at 60." The answer is headed "At 61, he still had 27 titles and all 11 nominations ahead", with "Back to 61".
How it reads: the question asks about 60 and the answer is about 61. Beat 4's "From 60" also counts age 60 as after the line.
Data: `SELECT COUNT(*) FILTER (WHERE age_turned_that_year>60), SUM(oscar_nominations) FILTER (WHERE age_turned_that_year>60), COUNT(*) FILTER (WHERE age_turned_that_year=61) FROM data` gives 27, 11 and 0.
Smallest change: in the hook, "at 61" instead of "at 60" (same answer, as no title came out at 61).

W3. Beat 5. Words: "The record does not say why the prizes came when they did."
How it reads: the sentences that follow are about five nominated films, two of which brought him wins (`SELECT title, oscar_wins FROM data WHERE oscar_nominations>0`: Unforgiven 2, Million Dollar Baby 2, the other three 0). "Prizes" suggests all five won.
Smallest change: "nominations" instead of "prizes".

## Repeats

W4. Beat 6. Words: "The empty pieces were still to come."
The key beside it already says "Empty: still to come" ("To come" on phone), and the large number says "27 titles still to come". It also leaves out the five gold pieces, which were still to come too.
Smallest change: cut the sentence.

W5. Beat 6, chart description for screen readers. Words: "27 titles were still ahead."
The same description has just said "27 still to come, at age 61", and the headline says it too.
Smallest change: cut the sentence (`says.back` in `App.svelte`).

## Could not check

- "From 60, he acted for another director only twice". True of the file (2: In the Line of Fire, Trouble with the Curve). The file may leave out cameos, as the footer says, and `00_research.md` counts 6 uncredited or cameo film roles without giving their years. From background knowledge, not checked: Casper (1995) has a brief Eastwood cameo under another director. The Researcher should confirm that no such part falls at 60 or later, or "only twice" needs "on this list".
- "So instead of them moving on from me, I just moved on from them." Matches `quotes.json`. Nothing on screen says who "them" is, and the run files don't settle it, so the lead-in "why he had branched out" and the end line "before others could move on from him" were not tested against the full interview.
- "Two lines people still quote", "First bit parts", the film-line credits, the Esquire quote and the photo credits: web facts, checked only against `quotes.json` and `00_research.md`. No web access here.

Statements checked: 55 (title screen, six beats, chart labels and keys, the age control's generated sentences, chart descriptions, end section and footer).
