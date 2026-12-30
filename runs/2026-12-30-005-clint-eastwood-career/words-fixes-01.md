# Wording check: suggested fixes, loop 01

Source: screen words in `critique-01.json` (`fixes` and their `also` entries; `set_aside` not tested) and `art-01.json`.
CSV queries are on run `2026-12-30-005-clint-eastwood-career`, table `data`.

## False

W1. art-01 `biggest_move`, state B heading: "27 more titles and all 11 nominations came after 60"
- Data: 27 titles after 60 in all (`select count(*) from data where age_turned_that_year>60` = 27). State A's heading has just said "he still had 27 titles ... ahead", so "27 more" reads as another 27, or 54.
- Smallest change: cut "more": "27 titles and all 11 nominations came after 60". See also W7.

## Could mislead

W2. F4 (End.svelte): "He was remembered as a cowboy, though from 40 most of his titles were not westerns."
- Data: "from 40" says it was different before 40. It was not: westerns were 9 of 20 titles before 40, so most were not westerns then either (7 of 57 from 40). `select age_turned_that_year<40 u, is_western, count(*) from data group by 1,2`
- Smallest change: "He was remembered as a cowboy. From 40, 7 of his 57 titles were westerns."

W3. F4 (End.svelte): "What are you still known for that you no longer do?"
- Data: after a line about westerns, this says he stopped making them. He made 7 from 40, among them Unforgiven at 62 and Cry Macho at 91.
- Smallest change: cut "that you no longer do" and keep "What are you still known for?"

W4. F1 (harry beat): "he returned to the role four times between 43 and 58 although no sequel scored above 69%"
- Data: ages 43, 46, 53 and 58 are right, as is 69%. But "although" says he went back in spite of the scores. When he made the first sequel, at 43, no sequel had a score. The data gives no reason for any return.
- Smallest change: "He returned to the role four times, from 43 to 58, and directed one: Sudden Impact." (`select title, age_turned_that_year, eastwood_role from data where dirty_harry_series='Yes'`; only Sudden Impact is directed.) The 69% is already in the heading.

W5. F5 (west beat): "made the Italian westerns at 34 to 36"
- Data: 34, 35 and 36 are the ages he turned in the years of release, not when the films were made (A Fistful of Dollars 1964, For a Few Dollars More 1965, The Good, the Bad and the Ugly 1966). "Made" can be a year out.
- Smallest change: "the Italian westerns came out when he was 34 to 36".

W6. F7 and F15 (beat 1 column heads): "decades run down, years run across"; "left to right: each year of the decade"
- Data: the rows are decades of his age and the columns the last figure of his age. "Years" and "year of the decade" read as calendar years (1950s, 1955), which the beat's own "25 in 1955" invites.
- Smallest change: "Youngest on the left" or F15's "ages ending 0" and "ending 9". Drop "decades run down, years run across".

W7. art-01 `biggest_move`, state B legend: "Outlined: came after 60"
- The move lets a typed age empty the face, and lists only heading, number and sentence as following it. At 40 this key would still say "after 60".
- Smallest change: make the key follow the age, or hide it once an age is entered (state A's "still to come" key then applies).

W8. F11 (harry beat): "Critic scores are percentages from the title list, which does not say where they come from."
- A reader has not heard of any "title list", and "percentages from the title list" can read as shares of the titles.
- Smallest change: "Critic scores here have no stated source."

W9. F11 (critics beat): "Line up his scored titles from lowest to highest and the middle one got 79% before he was 62, and 76% from then on."
- Data: the figures are right (79 of 39 scored before 62, 76 of 27 from 62). The sentence asks for one line of all the titles and then gives two middles.
- Smallest change: "Line up each period's scores from lowest to highest: the middle one was 79% before he was 62 and 76% from then on."

W10. F3 (phone beat 1 label): "Iwo Jima"
- Data: the title is "Letters from Iwo Jima". Flags of Our Fathers, also about Iwo Jima and also 2006 (age 76), sits in the same row with no nomination.
- Smallest change: "Letters" on a first line and "from Iwo Jima" on a second, or the full title.

## Repeats

W11. art-01 `biggest_move`, state B heading: "27 ... titles and all 11 nominations came after 60"
- State A's heading, one scroll up, is "At 60, he still had 27 titles and all 11 nominations ahead". The same two figures again.
- Smallest change: keep state A's heading through state B, so no new heading. Keep the large 27 and its label together.

W12. F5 (west beat): "he began at 25 in bit parts"
- Beat 1 has already said "25 in 1955" and labels the chart "First bit parts, 25". The move to Rawhide at 29 and the Italian westerns adds something; this clause adds little, except on the phone where the label is missing.
- Smallest change: fix the phone label, or keep the clause only if that label stays missing.

## Could not check

- F5: "Italian westerns" (no country field) and "bit parts" (no role-size field). Both are open in `claims.json` (Q10, Q7).
- F4: "He was remembered as a cowboy". How people remember him is not in the data.
- F13: quote V3 and its credit match `quotes.json` letter for letter. Whether he said it was not rechecked. The age 78 fits 2008.
- F5 and F6: quotes V1 and V4 are listed in `quotes.json`; their sources were not reopened.
- F11: what the critic score measures (`claims.json` Q9, open).

Statements checked: 27.
