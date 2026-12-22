# Domain brief

`00_research.md` exists. The web was reachable for the Researcher, but UN pages were blocked (HTTP 403), so UN claims tagged "web search" are weaker.

## What the dataset is

- One row per place or group per year, 1950 to 2023: 19,388 rows, 262 entities x 74 years, every entity has every year, no repeated Entity and Year pair. [data]
- Five columns hold the number of people in an age band: Under-5s, Ages 5-14, Ages 15-24, Ages 25-64, Ages 65+. All are whole numbers with no blanks and no zeros. Smallest value is 10 (a Vatican under-5s count), largest is 3,999,849,869 (World, Ages 25-64, 2023). [data]
- Only `Code` has blanks: 592 rows, which is 8 entities x 74 years. All 8 are groups. [data]
- Identification: matches Our World in Data's "Population by age group" chart, built on UN World Population Prospects 2024. About 80% sure; based on field names, codes and years, not a row check. [web search: https://ourworldindata.org/grapher/population-by-age-group, 2026-12-22]
- Source line: "UN, World Population Prospects (2024) – processed by Our World in Data". Original credit: United Nations, Department of Economic and Social Affairs, Population Division (2024). World Population Prospects 2024, Online Edition. [web: https://ourworldindata.org/grapher/age-group-with-the-largest-population, 2026-12-22]
- OWID's charts and code are CC BY 4.0; third-party data keeps the provider's terms. The UN's own licence text was not found. [web: https://ourworldindata.org/grapher/age-group-with-the-largest-population, 2026-12-22]
- OWID adds up the UN's single-year-of-age figures into broader bands. [web search: https://ourworldindata.org/grapher/population-by-age-group-to-2100, 2026-12-22]
- The UN's estimates cover 237 countries or areas; this file has 262 entities because it adds regions and groups. [web: https://ourworldindata.org/grapher/age-group-with-the-largest-population, 2026-12-22]
- Counts are modelled estimates, not census counts. [web: https://ourworldindata.org/age-structure, 2026-12-22]
- No year is a forecast: the file stops at 2023 and the projections that follow are not in it. [web search: https://www.un.org/development/desa/pd/node/4326, 2026-12-22] [data]

## How the subject is laid out

- Entities are of three kinds: countries and territories (with ISO-3 codes), regions (`OWID_*` and `UN_*` codes), and groups with no code. [data]
- Two continent schemes sit side by side: unmarked names (OWID) and names ending "(UN)". The definitions differ slightly. [data] (the exact reason is not on a page the Researcher opened)
- "Less developed regions" means Africa, Asia (excluding Japan), Latin America and the Caribbean, and Oceania (excluding Australia and New Zealand); "More developed regions" is the rest. The UN says the labels are for statistics, not a judgement. [web search: https://desapublications.un.org/file/20622/download, 2026-12-22]
- Income groups use World Bank GNI per capita (May 2024). [web search: https://desapublications.un.org/file/20622/download, 2026-12-22]
- Least developed countries: 45 as of 8 May 2024, 44 as of December 2024. [web search: https://unctad.org/es/node/2972, 2026-12-22]
- The age bands are 5, 10, 10 and 40 years wide, plus open-ended 65+, so band sizes are not comparable per year of age. [web: https://ourworldindata.org/age-structure, 2026-12-22]

## Benchmarks (checked in stage 4)

- World about 2.5 billion in 1950, 8 billion in 2022. [web: https://ourworldindata.org/population-growth, 2026-12-22]
- Under-5s peaked globally in 2017. [web: https://ourworldindata.org/population-growth, 2026-12-22]
- In 2018 people aged 65+ outnumbered under-5s worldwide for the first time. [web: https://ourworldindata.org/age-structure, 2026-12-22]
- Crossovers (65+ above under-5s): US in the 1960s, Spain around 1970, South Korea around 2000. [web: https://ourworldindata.org/age-structure, 2026-12-22]
- Japan: over half the population under 25 in 1950; by 2021 more than twice as many over 64 as under 15. [web: https://ourworldindata.org/age-structure, 2026-12-22]
- World growth rate peaked in the 1960s above 2% a year, now below 1%. [web: https://ourworldindata.org/population-growth, 2026-12-22]

## What people commonly get wrong

- That world population grows exponentially: the rate has fallen while the totals still rise. [web: https://ourworldindata.org/population-growth, 2026-12-22]
- That "developed" and "developing" are value judgements. [web search: https://desapublications.un.org/file/20622/download, 2026-12-22]
- That 65+ means retired or 25-64 means working. The data only has age. [web: https://ourworldindata.org/age-structure, 2026-12-22]
- That regions and countries can be added together: they overlap. [data]

## Glossary

| Field | Plain English |
|---|---|
| Entity | The place or group: a country, a continent or a UN grouping |
| Code | Short code for the entity; blank for 8 groups |
| Year | The year of the estimate |
| Under-5s | Estimated number of children younger than 5 |
| Ages 5-14 | Estimated number of people aged 5 to 14 |
| Ages 15-24 | Estimated number of people aged 15 to 24 |
| Ages 25-64 | Estimated number of people aged 25 to 64 |
| Ages 65+ | Estimated number of people aged 65 and over |

Whether "5-14" includes 14 is not stated on a page the Researcher found. Assume the bands are whole years, with no gaps. [inferred]

## Open questions for Will

- Is "Our" Our World in Data? Probable, not confirmed.
- UN licence terms for re-use are not found.
