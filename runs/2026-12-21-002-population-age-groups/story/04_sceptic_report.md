# Sceptic report

Script: `story/analysis/sceptic.py`. Data card completed in `data/card.json`. Quality Facts written with grain Entity, Year (24 Facts).

| Check | Rating | What I found |
|---|---|---|
| Completeness | OK | 262 entities x 74 years = 19,388 rows, no repeated Entity and Year, no blanks except `Code` (592 rows, 8 groups), no zeros. |
| Collection bias | Caveat | These are modelled UN estimates, not counts. Quality is weaker for countries with poor records, and for the early 1950s. Nothing in the file shows which values are weaker. |
| Definitions change part way | Caveat | The data has one definition for all years, but the region schemes differ (OWID and UN). Entity mixes 237 countries and territories, 11 OWID regions and groups, 6 UN continents and 8 codeless groups. |
| Counts read as rates | Caveat | All five columns are people counts. Any ranking of places by size mostly ranks big countries. Shares must be computed: band over the sum of the five bands. Bands are 5, 10, 10, 40 and open-ended years wide, so size of band is not "how common that age is". |
| Who is missing | Caveat | The file has no sex split, no urban/rural, no migration and no cause, so "why" can not be answered. Nothing after 2023. |
| Totals among the rows | Caveat | `World` is a total. The 237 countries add up to 99.987% of World in 2023, the six UN continents add up to World within 0.00000001, and the OWID continents match the countries. The four income groups reach only about 99.6% to 99.8% of World, because some places have no income class. Never sum Entities without filtering. |
| Outliers and duplicates | Caveat | No repeated rows. 96 country-years move more than 10% in a year (for example Kuwait 1990 to 1992, Rwanda 1994 and 1995, Hong Kong in the 1960s), which fits war and migration in the estimates but the data can't say why. 8 countries have fewer than 10,000 people in 2023; Vatican has 501. Tiny places give wild shares. |
| Repeated or impossible values | OK | No zeros or negatives. 228 cases where a band repeats exactly from one year to the next, in 43 entities, mostly small places (13 of them have over 100,000 people, such as Cyprus and Luxembourg). Harmless for the stories: the reason is not in the data. Age bands sum to a World total that matches the benchmark. |
| Headline figures vs benchmarks | Caveat | World 1950 is 2.49 billion (benchmark about 2.5 billion, OK). 2022 is 8.02 billion (benchmark 8 billion, OK). Under-5s peak in 2017 (OK). Crossover of 65+ above under-5s for the world is 2019 in this data, against 2018 on the web page. One year out: probably a different vintage of the estimates. Treat the data as the truth for the app, and say "2019 in this data". US crossover 1968, Spain 1970, South Korea 2000, all as the web says. Japan: 54.9% under 25 in 1950, 7.2 under-15s per person over 64, and 2.4 times as many over 64 as under 15 in 2021: all match. World growth peak 1964 (2.2%) and now 0.9%: matches. |
| Layout | OK | The file is a series of years with no lap, shift or rule. The layout that matters is the region scheme. Compared with the neighbours: median country growth by year moves smoothly (about 2.1% to 2.3% in 1954 to 1965, 1.4% around 2000, 1.1% in 2022 and 2023) with no bump at round years or decade starts. No step at 2023 either. |
| Forecast | OK | No forecast. `time.forecast_from` left out. The file ends at 2023 and the Researcher says projections exist elsewhere. Nobody counted the early values: they are estimates. |

## How might we be wrong?

- The crossover year and the peak year depend on the data vintage.
- Small places swing; ranks of oldest and youngest should leave out places under, say, 100,000 people (37 of 237 countries).
- UK crossover is 1950, which is the first year in the data, so it may have happened earlier. Say "by 1950".

## What else could someone conclude?

- That ageing is a rich-country problem only: check whether China and others are catching up.
- That falling shares of young people mean fewer young people: counts and shares tell different stories (Africa).

## What matters but can't be measured here

- Why: fertility, deaths, migration.
- Work, pensions, health: age alone does not say.
- The future.

## Open questions for Will

- Confirm "Our" is Our World in Data and confirm re-use terms for UN figures.
