# Handover check: 2026-12-29-004-measles-came-back

"States + DC" means all places except American Samoa, Guam, Northern Mariana Islands, Puerto Rico and Virgin Islands. Queries ran on `data/measles-came-back.csv` with `tools/csv_sql.py`.

| Claim | What the data says | How checked | Verdict |
|---|---|---|---|
| Title: "Measles came back" | States + DC: 1,013 cases in 1983, 17,619 in 1990. The later return (2026) is from outside this data and settled in claims.json | Yearly sums; Q4, Q5 | right |
| Beat 1 heading: half a million reported cases a year before the vaccine | 520,154 a year, 1953 to 1962 | Sum per year, then mean | right |
| Average 520,154 a year, 1953 to 1962 (F1) | 520,154 for states + DC (522,549 with territories; states alone 519,091) | Sum per year, then mean of 10 years | right |
| Average 308 a year, 2013 to 2022 (F2) | 307.8 | Same | right |
| "yet it can come back" | 1,013 in 1983, then 17,619 in 1990 | Yearly sums | right |
| All 50 states' 1968-77 rate under a fifth of 1953-62 (F7) | 50 of 50. The worst state is at 0.19 | Per state, mean of yearly rates; a second test on rate pooled by implied population also gave all (DC has no rates) | right |
| "17,619 cases in this file in 1990" (F12) | The file holds 18,287 for 1990. 17,619 is states + DC; territories are left out | Sum for 1990 with and without territories | **wrong** (say "for the 50 states and DC") |
| "against 1,013 in 1983" (F11), same "in this file" | The file holds 1,080 for 1983. 1,013 is states + DC | Rows for 1983 | **wrong** (same scope fault) |
| "the file is short of the national count" | 1990: 17,619 (18,287 with territories) against 27,808. 1983: 1,013 (1,080) against 1,497 | Sums; Q3, Q11 | right |
| New York had 71% of the 1,275 cases in 2019 (F32, F20) | New York 911 of 1,275 = 71.5% | Rows for 2019 | right |
| Story arc: every state falls; returns in 1990 | 50 of 50 fell; 1990 is far above 1983 | As above | right |
| 2026 is the highest since 1991 (outside data) | Not in the file. Confirmed in claims.json | Q5 | right |
| "still far below the old days" | 9,210 is 1.8% of 520,154 | 9,210 / 520,154 | right |
| "1 in N instead of rates per 100,000" | The headline and notes on the state beat use "1 in N", but that chart's axis and the wall's key still use cases per 100,000 people | `screenshots/final/desktop-03-wall.png`, `desktop-08-yours.png` | **wrong** (rates per 100,000 are still on screen) |
| Query returns 51 places by 95 years | From 1928 to 2022 there are 95 years and 51 states + DC (4,743 rows, as some place-years are missing) | Counts from 1928. The query itself and its timing were not checked | right |
| App says rates were already lower than in the 1930s | Pooled states: 481 per 100,000 in 1930-39, 304 in 1953-62. Not true of every state: 34 of the 48 with 1930s figures | Pooled by implied population; per-state means | right (as a national statement) |
| About 50,000 hospital stays beside half a million reported cases | Not in the file. Confirmed in claims.json | Q9 | right |
| "Eliminated" wording differs from the checked wording, 12 months or more (F47) | The app says "non-stop", with no 12 months | `full.aria.yml` against Q10 | right |
| The 1983 shortfall has no figures (F44) | The app says only "also well below" | `full.aria.yml` against Q11 | right |
| 6,103 rows, 1888 to 2022 | 6,103 rows, 1888 to 2022, one per place and year | Count, min, max | right |
| Cleaning changed nothing | `card.json` has `changes: []`. The raw source file was not compared | card.json | right |
| No national row; DC has no rates | 56 places, none national; 0 rates on DC's 113 rows | Counts | right |
| A missing place-year is not zero | Zero rows exist separately from absent ones | Data profile and row counts | right |
| 1989 and 1990 about 37 to 39% short of OWID's national figures | States + DC: 10,931 of 17,914 (39% short), 17,619 of 27,808 (37% short). With territories it would be 36% and 34% | Sums; Q3 | right (states + DC only) |
| 2023 to 2026 and national caps are not from this file | File ends in 2022 and has no national row | Max year; Q3, Q4 | right |
| 9,210 in 2026, to 17 December, a part year | Confirmed to 17 December in claims.json | Q4 | right |
| 2026 count not rechecked against CDC's 29 December update | No record of that update to compare | None | can't check |
| Kindergarten MMR coverage given as sourced context; data cannot link it | Confirmed in claims.json; the file has no coverage field | Q2; columns | right |
| Claim not found: file furthest below in 1983, 1989 and 1990; ranking cut | Q8 is `not_found`; the app's text has no ranking | claims.json, `full.aria.yml` | right |

Not checked, as they are not about the data: URL and harness version, panel scores and fix counts, speed timings, Gate and loop history, and the design judgements in the open-fix list (F45, F46, F48 to F52, F35 to F68).
