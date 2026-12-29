# Wording check, suggested fixes, loop 02

## False

W1. F27, "down about 4 in 10 from the 1930s to the 1950s".
The 4 in 10 holds for 1933–42 to 1953–62 only (mean yearly rate 497 to 306). The 1930s to the 1950s is 481 to 334, about 3 in 10.
`WITH y AS (SELECT year, SUM(case_count)*100000.0/SUM(case_count*100000.0/case_rate) r FROM data WHERE case_rate>0 GROUP BY year) SELECT AVG(CASE WHEN year BETWEEN 1930 AND 1939 THEN r END), AVG(CASE WHEN year BETWEEN 1950 AND 1959 THEN r END), AVG(CASE WHEN year BETWEEN 1933 AND 1942 THEN r END), AVG(CASE WHEN year BETWEEN 1953 AND 1962 THEN r END) FROM y`
Smallest change: "down about 4 in 10 from 1933–42 to 1953–62".

## Could mislead

W2. F26, "In 1990 it was at least 1 in 4,500: this data undercounts 1989 to 1991."
"At least 1 in 4,500" reads as "the second number is at least 4,500", the opposite of what is meant (1 in 2,400 is more common). The shortfall is shown for the national sum (17,619 against 27,808), not for each state.
Change: "In 1990 this data shows about 1 in 4,500; it undercounts 1989 to 1991."

W3. F36, "Reported cases were already falling for each person before 1963, but after the vaccines they fell by more than 9 in 10 by 1968-77."
"Cases falling for each person" reads as each person having fewer cases. "Fell by ... by" also trips.
Change: "Reported measles rates were already falling before 1963. By 1968–77 they had fallen over 9 in 10."

W4. F38, "Measles rates by state were high until the 1960s and very low afterwards."
State rates reached 231 per 100,000 in 1976 and 142 in 1977, and the story is that measles came back.
`SELECT year, SUM(case_count), MAX(case_rate) FROM data WHERE year>=1975 AND country NOT IN ('Guam','Puerto Rico','American Samoa','Northern Mariana Islands','Virgin Islands') GROUP BY year ORDER BY 3 DESC LIMIT 6`
Change: "Measles rates by state were far lower after the vaccine than before it."

W5. F31, "Scale: up to 30,000, as in 1990".
Reads as "1990 had 30,000 cases". It had 27,808 nationally, 17,619 in this data.
Change: "Scale: back up to 30,000".

## Repeats

W6. F29, title "27,808 cases nationally in 1990" with the body kept as it is ("Dashed tops reach Our World in Data's national counts: 27,808 for 1990.").
The same number twice in one beat, and a third time as the new large label.
Change: cut ": 27,808 for 1990" from the body.

W7. art-02 biggest_move, "No year from 1992 to 2025 reached this".
The heading already says "highest count since 1991". It is true (Q5).
Change: cut the sentence if the line and the "1991: 9,643" label carry it without words.

## Could not check

- F24, "at least 1,013": the national 1983 count is unsettled (claims.json Q11, open). The file cannot show that 1,013 is a floor. Removing the 1983 mention, the fix's other option, needs no claim.

Statements checked: 17 (F24, F26 x2, F27, F29 x3, F31, F32, F36, F38 x2, F43, art-02 labels x4; F2 and F8 are set aside and not counted). Placeholders and layout values skipped. National figures for 1989 to 1991 and 2023 to 2026 rest on claims.json Q3 to Q5.
