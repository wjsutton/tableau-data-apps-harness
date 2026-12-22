# Data profile: 2026-12-21-002-population-age-groups

- **App title:** Old Meets Young
- **Source and credit:** "UN, World Population Prospects (2024) – processed by Our World in Data". The inbox row only said "Our"; the Researcher worked out the rest (about 80% confidence) and nobody has confirmed it. The UN's own re-use terms were not found; Our World in Data's are CC BY 4.0.
- **Subject:** estimated resident population of each place, split into five age bands, per year, 1950 to 2023 (copied from the data: `MIN`/`MAX` of `Year` returned 1950 and 2023). No year is a forecast.
- **Published data source:** `population-age-groups data`, LUID `b69d6df8-3cd6-4518-9bb8-346af59bb58c`, project `Will`.
- **Rows:** 19,388 (`query-datasource`, matches the CSV). 262 entities x 74 years, so every entity has every year.

## Fields

| Field | Type | Role | Range / values | Nulls |
|---|---|---|---|---|
| Entity | string | dimension | 262 distinct places and groups | none seen |
| Code | string | dimension | 254 distinct codes (ISO-3 for countries, `OWID_*` or `UN_*` for groups) | 8 entities have no code (see caveats) |
| Year | integer | dimension | 1950 to 2023 | none |
| Ages 65+ | integer | measure | people; e.g. World 2023 = 808,366,312 | none seen |
| Ages 25-64 | integer | measure | people | none seen |
| Ages 15-24 | integer | measure | people | none seen |
| Ages 5-14 | integer | measure | people | none seen |
| Under-5s | integer | measure | people; e.g. World 2023 = 654,028,322 | none seen |

Field names are as in the CSV (spaces, `+`, `-`): `clean_csv.py` changed nothing (`card.json` `changes` is empty).

## Caveats

- **Countries and groups share one column.** `Entity` mixes countries with regions and groups. `query-datasource` for 2023 returned `World`, `Asia`, `Africa`, `Europe`, `Europe (UN)`, `Asia (UN)`, `Africa (UN)`, `Oceania`, `Oceania (UN)`, `North America`, `Northern America (UN)`, `South America`, `Americas (UN)`, `Latin America and the Caribbean (UN)`, four income groups (`High-income`, `Upper-middle-income`, `Lower-middle-income`, `Low-income countries`) and development groups (`More developed regions`, `Less developed regions`, `Least developed countries`, `Land-locked developing countries (LLDC)`, `Small island developing states (SIDS)`, two more `Less developed regions, excluding ...`). Summing across `Entity` double counts. A ranking of "places" must filter these out.
- **Two region schemes overlap.** The same continent appears twice (for example `Asia` 2023 Ages 65+ = 469,211,996 and `Asia (UN)` = 469,404,379; `Europe` = 149,808,310 and `Europe (UN)` = 149,615,702), so they are close but not equal.
- **Eight entities have no `Code`:** `Least developed countries`, `Small island developing states (SIDS)`, `Less developed regions`, `Less developed regions, excluding least developed countries`, `Americas (UN)`, `Less developed regions, excluding China`, `More developed regions`, `Land-locked developing countries (LLDC)`. All are groups. Query: `COUNTD(Entity)` = 262 against `COUNTD(Code)` = 254.
- **Tiny places.** `Vatican` 2023: Ages 65+ = 225, Under-5s = 10. Shares and growth rates for places this small swing on a few people.
- **Counts, not shares.** The data holds people, with no total column. A total is the sum of the five bands; the age bands do not cover the same number of years (5-14 is ten years, 25-64 is forty), so band sizes are not comparable per year of age.
- **Estimates.** Figures are modelled estimates, not a census count. Method and vintage are not supplied.
- **Ranges checked:** no zeros or blanks in the five measures. Smallest value 10 (Vatican under-5s, 2023), largest 3,999,849,869 (World, Ages 25-64, 2023). `story/analysis/profile.py`.
- **Totals among the rows.** `World` is a total. The six UN continents add up to World within 0.00000001 for every year (`story/analysis/sceptic.py`); the 237 countries add up to 99.987% of World in 2023; the four income groups add up to only about 99.6% to 99.8%.
- **Benchmark gap.** The world crossover of 65+ above under-5s is 2019 in this file; the web source says 2018 (a different vintage, likely).
- **Repeats.** 228 cases of a band repeating exactly in consecutive years, in 43 entities (`story/analysis/insights.py`, F56 and F57).
- **Source.** Credit "UN, World Population Prospects (2024) – processed by Our World in Data" (identified, not confirmed). The UN's re-use terms were not found.

## The subject

- What: estimated people in five age bands for 262 places and groups, 1950 to 2023, from UN World Population Prospects 2024 as processed by Our World in Data. [web search: https://ourworldindata.org/grapher/population-by-age-group, 2026-12-22]
- Benchmarks from the web: world 8 billion in 2022; under-5s peaked in 2017; growth peaked above 2% a year in the 1960s. [web: https://ourworldindata.org/population-growth, 2026-12-22]
- The age bands do not cover equal numbers of years, so band sizes are not comparable. "Under 15" = Under-5s plus Ages 5-14.

## Caveats

See `story/04_sceptic_report.md`: estimates not counts; Entity mixes countries and groups; two region schemes; shares must be computed; no forecast; tiny places swing; no cause columns.

## Findings

- F6: 2019 was the first year the world had more people aged 65 and over than under-5s.
- F4: 808,366,312 people were aged 65 and over in 2023; F5: 654,028,322 were under 5.
- F10: the world has 6.4 times as many over-65s as in 1950, against 3.2 times for the whole population (F3).
- F16: 130 of 237 countries and territories have more over-65s than under-5s in 2023; F15: 18 in 1950.
- F27: Africa (UN) held 28.8% of the world's under-15s in 2023; F26: 10.9% in 1950.
- F20: Japan is 29.5% aged 65 and over; F23: the Central African Republic is 49.2% under 15.
- F34 and F36: world growth was 2.2% in 1964 and 0.9% in 2023.
- F43 to F49: Ecuador, the typical country (median rise in the 65+ share).
