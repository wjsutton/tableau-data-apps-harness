# Domain brief: measles by US state

Note: the user's background article (`inbox/data/measles-article.md`) was supplied with the build. The Researcher could not open it; I read it. Claims from it are tagged `[inferred]` unless the same claim is in `00_research.md`.

## What the data is
- Reported measles cases for US states and territories, one row per place and year, 1888 to 2022 [data].
- Published by Our World in Data (OWID), article by Saloni Dattani and Fiona Spooner [web: https://ourworldindata.org/measles-vaccines-save-lives, 2026-12-29].
- Built from Project Tycho (digitised weekly notifiable disease tables), CDC reports, and state population estimates for the rates [web: https://ourworldindata.org/grapher/reported-measles-case-rate-by-state-in-the-united-states, 2026-12-29] [web+data] (the `source` column names Tycho, CDC and JSTOR).

## Columns
| Column | Plain English | Type | Missing | Distinct | Range and top values |
|---|---|---|---|---|---|
| country | the state or territory | text | 0 | 56 | 50 states, DC, 5 territories; most rows: Massachusetts, Illinois, Ohio, Michigan, Pennsylvania (135 each) [data] |
| year | calendar year | integer | 0 | 135 | 1888 to 2022 [data] |
| case_count | measles cases reported that year | integer | 0 | 2,609 | 0 to 146,467; most common value 0 (992 rows) [data] |
| source | where the figure came from | text | 0 | 57 | mostly Project Tycho (4,596 rows) [data] |
| case_rate | reported cases per 100,000 people | decimal | 425 | 4,687 | 0 to 3,399.6 [data] |

Grain: country and year; no repeats [data].

## Layout of the subject
- Measles became nationally notifiable in 1912 [web: https://www.cdc.gov/measles/about/history.html, 2026-12-29].
- Before the vaccine, epidemics came every 2 to 3 years [web: https://dph.illinois.gov/topics-services/diseases-and-conditions/measles/history-of-measles-in-illinois.html, 2026-12-29] [web+data] to be tested in stage 4.
- 1963: first vaccine licensed [web: https://www.cdc.gov/measles/about/history.html, 2026-12-29].
- 1968: improved vaccine distributed [web: https://www.cdc.gov/measles/about/history.html, 2026-12-29].
- 1989 to 1991: resurgence, over 55,000 cases and 123 deaths [web: https://www.cdc.gov/surv-manual/php/table-of-contents/chapter-7-measles.html, 2026-12-29] [web+data] to be tested.
- 1989: second dose recommended [web: https://www.cdc.gov/measles/about/history.html, 2026-12-29].
- 2000: declared eliminated (no continuous spread for 12 months, not zero cases) [web: https://www.cdc.gov/measles/about/history.html, 2026-12-29].
- 2026: elimination status lost, announced 17 November 2026 [web: https://www.cnbc.com/2026/11/17/us-measles-elimination-status.html, 2026-12-29]. After the data ends.
- 2026 to 17 December: 9,210 confirmed cases [web: https://www.cdc.gov/measles/data-research/index.html, 2026-12-29].

## Benchmarks (tested in stage 4)
- National cases 1958: 763,094; 1962: 481,530; 1968: 22,231; 1990: 27,808; 2000: 85; 2019: 1,274; 2022: 121 [web: https://ourworldindata.org/grapher/number-of-measles-cases.csv?csvType=filtered&country=~USA, 2026-12-29].
- 2024: 285; 2025: 2,289 [web: https://www.cdc.gov/measles/data-research/index.html, 2026-12-29].
- Kindergarten MMR coverage: 95.2% in 2019-20, 92.4% in 2025-26 [web: https://www.cdc.gov/measles/data-research/index.html, 2026-12-29].
- 95% is the level generally considered necessary to stop sustained spread [web: https://www.cnbc.com/2026/11/17/us-measles-elimination-status.html, 2026-12-29].

## What people get wrong
- "Eliminated" means no more cases. It means no continuous spread [web: https://www.cdc.gov/measles/about/history.html, 2026-12-29].
- Reported cases are the same as infections. CDC estimates 3 to 4 million infections a year before the vaccine [web: https://www.cdc.gov/pinkbook/hcp/table-of-contents/chapter-13-measles.html, 2026-12-29].
- "Hygiene ended measles": OWID says it did not reduce case numbers [web: https://ourworldindata.org/measles-vaccines-save-lives, 2026-12-29].

## Glossary
- MMR: the combined measles, mumps and rubella vaccine.
- Notifiable: doctors and states report each case to health authorities.
- Case rate: reported cases for every 100,000 people living there.
