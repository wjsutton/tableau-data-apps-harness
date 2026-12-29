# Data profile
- App title: Measles came back
- Source and credit: Our World in Data, https://ourworldindata.org/measles-vaccines-save-lives (article by Saloni Dattani and Fiona Spooner, CC BY 4.0). Row-level sources: Project Tycho, CDC WONDER, CDC MMWR, CDC Stacks, JSTOR (column `source`).
- Subject: reported measles cases by US state and territory, by year, 1888 to 2022.
- Published data source: `measles-came-back data`, LUID `2fee53c8-6e62-4fb6-bfa9-ce64e02302b7`, project Will.
- Rows: 6,103 (VDS `COUNT(country)`), one per place and year, no repeats on that grain.

## Fields
| Field | Type | Role | Range or values | Nulls |
|---|---|---|---|---|
| country | text | the place | 56 places: 50 states, District of Columbia, 5 territories (American Samoa, Guam, Northern Mariana Islands, Puerto Rico, Virgin Islands). No "United States" row | 0 |
| year | integer | time | 1888 to 2022 | 0 |
| case_count | integer | measure | sum 23,842,411; 992 rows are zero | 0 |
| source | text | provenance | one link per year and source | 0 |
| case_rate | decimal | rate, per 100,000 people (Alabama 1910: 622 cases, 28.9) | up to 3,399.6 (Utah 1942: 19,567 cases) | 425 |

## Caveats
- Places per year vary (13 to 23 before 1910, about 50 after): totals across years are not like for like. A missing place-year is not zero.
- No national row: a US total is a sum of the places present. A US rate can't be worked out from this file without populations.
- Reported cases, not infections. Sources change in 2002 and 2016.
- The data ends in 2022. Anything later is not in it.
- The place field is called `country` but holds states and territories.

## The subject
- Measles, US states, reported cases 1888 to 2022 (data).
- First vaccine licensed 1963; improved vaccine 1968; second dose recommended 1989; eliminated 2000 [web: https://www.cdc.gov/measles/about/history.html, 2026-12-29].
- 1989 to 1991 resurgence: over 55,000 cases, 123 deaths [web: https://www.cdc.gov/surv-manual/php/table-of-contents/chapter-7-measles.html, 2026-12-29].
- National cases 1990: 27,808 [web: https://ourworldindata.org/grapher/number-of-measles-cases.csv?csvType=filtered&country=~USA, 2026-12-29].
- California 1990: 12,479 [web: https://www.cdc.gov/mmwr/preview/mmwrhtml/00001999.htm, 2026-12-29].
- 2025: 2,289 confirmed cases; 2026 to 17 December: 9,210, 22 deaths [web: https://www.cdc.gov/measles/data-research/index.html, 2026-12-29].
- Elimination status lost, announced 17 November 2026; MMR 93% effective after one dose, 97% after two; 95% coverage generally considered needed [web: https://www.cnbc.com/2026/11/17/us-measles-elimination-status.html, 2026-12-29].
- Kindergarten MMR coverage 95.2% (2019-20), 92.4% (2025-26) [web: https://www.cdc.gov/measles/data-research/index.html, 2026-12-29].

## More caveats
- 1989 and 1990 are about 37 to 39% short of OWID's national figures (`story/analysis/p3.py`: 10,931 against 17,914, and 17,619 against 27,808).
- Before 1928, coverage is uneven: 29 places and 3,092 cases in 1906, 39 places and 41,668 in 1907 (`story/analysis/p4.py`).
- DC and the five territories have no rates. DC has no rate on any row (`story/analysis/p2.py`, 113 rows).

## Findings
- F1: 520,154 cases a year on average, 1953 to 1962 (50 states and DC).
- F2: 308 a year, 2013 to 2022.
- F7: all 50 states' 1968-77 rate under a fifth of 1953-62.
- F11: 1,013 cases in 1983.
- F12: 17,619 in 1990 (file is short).
- F20: 1,275 in 2019.
- F32: New York held 71% of 2019 cases.
