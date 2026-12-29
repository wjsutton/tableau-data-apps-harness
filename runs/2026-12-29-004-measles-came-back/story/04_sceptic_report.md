# Sceptic report

Scripts: `analysis/p2.py`, `p3.py`, `p4.py`. "National" means the sum of the 50 states and DC.

| Check | Result | Rating |
|---|---|---|
| Completeness, early years | 13 to 23 places a year in the 1890s. 1906: 29 places, 3,092 cases. 1907: 39 places, 41,668. That jump is coverage and reporting changing, not proof of an epidemic | Caveat: start comparisons at 1928 (47 to 51 states a year) |
| Gaps since 1928 | Alaska and Hawaii missing before about 1950; a few other years missing for some states. A balanced set of 44 states gives the same pattern (p4) | OK |
| Missing weeks, zeros | Zeros are very rare before 1980 and common after (CDC and CDC WONDER rows). Whether a zero means none reported or not reported is unknown | Caveat |
| Benchmarks, most years | 1941, 1958 to 1962, 1968, 1981, 1986, 2014, 2019, 2022 are within 9% of OWID's national series; 2014, 2022 exact | OK |
| Benchmarks, 1989 and 1990 | File: 10,931 and 17,619. OWID: 17,914 and 27,808. About 37 to 39% short. 1990 California is 6,664 here against 12,479 in a CDC report | Blocks exact claims about the size of the 1989-91 return from this file. Direction holds; say "at least" |
| Benchmarks, other | 1963 14% short, 1983 32% short, 1993 and 2000 about 24% short | Caveat |
| Collection bias | Reported cases, not infections; CDC estimates 3 to 4 million infections a year before the vaccine | Caveat |
| Definitions change | Sources change (Tycho to 2001, CDC, CDC WONDER from 2016); case definition tightened by 2012. Levels at 2001/2002 and 2015/2016 show no step larger than ordinary year-to-year swings | Caveat |
| Counts read as rates | State counts follow population. Use rates. DC has no rate in any year; territories Guam, American Samoa, Northern Mariana Islands, Puerto Rico and Virgin Islands have none | Caveat |
| Rates | Population is not in the file; national rates here are worked back from count and rate (filled between years where a count is 0) | Caveat |
| Missing altogether | Deaths, hospital stays, vaccination rates, ages, imported or home-caught, anything after 2022 | Blocks any cause or coverage claim |
| Duplicates, impossible values | No repeated country and year rows; no rate above zero with a zero count; no two states with copied series | OK |
| Outliers | Peak Utah 1942, 3,400 per 100,000. Removing the five highest states, the 1953-62 rate moves from about 304 to 283 | OK |
| Layout: 2 to 3 year cycle | 1928-62 the national count changed direction 25 times out of 33 chances. Rate 120 (1945) to 770 (1938). Never compare single years | Caveat: use decade averages |
| Layout: 1963 and 1968 | Drop starts in 1964-67 and deepens to 1968. 1963 itself was lower than 1962, which fits the cycle | OK: show decades, no single year |
| Layout: 1989-91 | Rise visible, sits where the research puts it | OK |
| Layout: 2000 elimination | Cases were already low (65 to 88 a year); zero cases never reached nationally | OK |
| Source change dates 1997/1998 etc. | No visible step | OK |

## How might we be wrong?
- The pre-vaccine "fall" from the 1930s to 1950s could be reporting, not less disease.
- The vaccine timing fits, but this file shows timing only, not cause.
- Recent state rates rest on very small counts.

## What else could someone conclude?
"Measles is back to the old days": no. "Measles never came back" from this file alone: also no, it stops at 2022.

## What matters but can't be measured here
Deaths, coverage, who caught it and how.
