# Words, loop 02 (app)

## False

W1. Beat "yours" (California, and any state within 10% of the middle), `story/data.js` line 116. "Before the vaccine, measles was about as common in California as in most states: the middle state had about 1 in 340 a year."
Only 4 of 50 states were within 10% of the middle rate; 23 were more than 10% above it and 23 more than 10% below (range about 38 to 919 per 100,000). Being at the middle does not make California like most states.
`WITH s AS (SELECT country, 100000.0*SUM(case_count)/SUM(case_count*100000.0/case_rate) r FROM data WHERE year BETWEEN 1953 AND 1962 AND case_rate>0 AND country NOT IN ('American Samoa','Guam','Northern Mariana Islands','Puerto Rico','Virgin Islands, U.S.','District of Columbia') GROUP BY country), m AS (SELECT MEDIAN(r) m FROM s) SELECT COUNT(*) FILTER (WHERE ABS(r/m-1)<=0.1), COUNT(*) FILTER (WHERE r>1.1*m), COUNT(*) FILTER (WHERE r<0.9*m), MIN(r), MAX(r) FROM s, m`
Change, for the within-10% branch: "Before the vaccine, California was near the middle of the 50 states: the middle state had about 1 in 340 a year." (California 1 in 330.)

## Could mislead

W2. Beat "yours", the Tab button after another state is picked (`filter-your-state.png`). "Explore the chart: California: measles fell from 1 in 330 people a year to 1 in 1.1 million by 2013–22"
The heading, key and chart all show Texas (1 in 170 to 1 in 4 million), but the focused button still names California. The kit copies the heading once, when it builds the button (`kit.js`, `doors`).
Change: make this button read "Explore the chart: your state", or rewrite it when the pick changes.

## Repeats

W3. Beat "yours", second paragraph. "From 2013 to 2022 it was about 1 in 1.1 million a year."
The heading directly above already says "to 1 in 1.1 million by 2013–22".
Change: cut the visible sentence. Keep it when it carries the "(n of the 10 years have a figure)" note, and keep it in the chart's spoken description if wanted.

## Could not check

- Vaccine dates (1963, 1968), elimination in 2000 and its meaning, the loss of status, national counts for 1989 to 1991 and 2023 to 2026, "highest since 1991", MMR coverage and the 95% level: not in the CSV. Those listed in `claims.json` (Q1 to Q7) are confirmed there; the meaning of "eliminated" is not listed there and was not checked.
- Source and credit lines: not data claims.
- State sentences for states other than California and Texas: the templates were read, not every state's output.
- Screenshots: the contact sheets and selected pictures were opened, not every single picture. All wording was read from both `.aria.yml` files and the code.

Statements checked: 45.
