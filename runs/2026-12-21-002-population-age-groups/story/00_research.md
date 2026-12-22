Used 6 searches and opened 6 pages (5 gave content). Could not reach: un.org pages (HTTP 403), population.un.org WPP pages (empty or 404), data/card.json (read blocked by hook), OWID chart metadata (page is JavaScript-rendered).

## 1. The dataset

- Identification: the fields (Entity, Code, Year, five age bands, OWID_* codes, 1950 to 2023) match Our World in Data's "Population by age group" chart, built on UN World Population Prospects 2024. Fairly sure (about 80%): the match rests on field names, codes and date range, not a row-by-row check against the OWID file. [web search: https://ourworldindata.org/grapher/population-by-age-group, 2026-12-22]
- The OWID age-group page names the source as "UN, World Population Prospects (2024) – processed by Our World in Data". It covers 1950 to 2023 and was retrieved from the UN downloads page on 11 July 2024. [web: https://ourworldindata.org/grapher/age-group-with-the-largest-population, 2026-12-22]
- Original data credit: United Nations, Department of Economic and Social Affairs, Population Division (2024). World Population Prospects 2024, Online Edition. [web: https://ourworldindata.org/grapher/age-group-with-the-largest-population, 2026-12-22]
- Publisher of the processing: Our World in Data. Its charts and code are CC BY 4.0. Third-party data stays under the provider's terms, so the UN's terms apply to the underlying figures. [web: https://ourworldindata.org/grapher/age-group-with-the-largest-population, 2026-12-22]
- Suggested credit line, from the sources above: "UN, World Population Prospects (2024) – processed by Our World in Data". The UN's own re-use terms were not found. [web: https://ourworldindata.org/grapher/age-group-with-the-largest-population, 2026-12-22]
- OWID standardised country names and region definitions, converted units and added metadata to the UN data. [web: https://ourworldindata.org/grapher/age-group-with-the-largest-population, 2026-12-22]
- The UN says its estimates cover 237 countries or areas and draw on fertility, mortality and migration data. The dataset has 262 entities because it adds regions and groups. [web: https://ourworldindata.org/grapher/age-group-with-the-largest-population, 2026-12-22]
- The UN publishes population by single year of age. OWID adds those up into broader bands. [web search: https://ourworldindata.org/grapher/population-by-age-group-to-2100, 2026-12-22]
- The UN's WPP 2024 is the 28th round of estimates and projections from the Population Division. [web search: https://www.un.org/development/desa/pd/node/4326, 2026-12-22]
- Not found: the exact age-band definitions on the OWID chart (for example whether "Ages 15-24" means 15 to 24 inclusive), and the UN's own licence text.
- What the measures do not mean: counts are modelled estimates of resident population, not census counts. "Ages 65+" is not "retired" and "Ages 25-64" is not "in work". The bands span 5, 10, 10, 40 and open-ended years, so they cannot be compared per year of age. [web: https://ourworldindata.org/age-structure, 2026-12-22] (the page defines dependency by age only, and says a labour-force ratio is a different measure.)

## 2. How the subject is laid out

- Region groupings follow the UN. "Less developed regions" means all of Africa, Asia (excluding Japan), Latin America and the Caribbean, and Oceania (excluding Australia and New Zealand). "More developed regions" is the rest: Europe, Northern America, Australia, New Zealand and Japan. The UN says the labels are for statistics, not a judgement. [web search: https://desapublications.un.org/file/20622/download, 2026-12-22]
- Least developed countries: 45 as of 8 May 2024 (WPP 2024). UNCTAD lists 44 as of December 2024, after Bhutan graduated. The count depends on the date. [web search: https://unctad.org/es/node/2972, 2026-12-22]
- Income groups use World Bank GNI per capita (May 2024). They are not available for every country or area. [web search: https://desapublications.un.org/file/20622/download, 2026-12-22]
- The (UN) entities (for example "Europe (UN)") are the UN's own continental scheme. The unmarked ones (for example "Europe") are OWID's regions. Their definitions differ slightly. This is consistent with the profile's figures, but I did not find the OWID page that states it.
- Estimates run to 2023 and projections start after. WPP 2024 also gives a probabilistic median with 80 and 95 per cent prediction intervals, plus 13 deterministic scenarios. The dataset has no projection years. [web search: https://www.un.org/development/desa/pd/node/4326, 2026-12-22]
- OWID's last update to the chart was 14 March 2024, next expected July 2027 (as stated on the page). [web: https://ourworldindata.org/grapher/age-group-with-the-largest-population, 2026-12-22]

## 3. Benchmark figures

- World population: about 2.5 billion in 1950 and more than 8 billion around 2021 to 2022. OWID's chart marks 8 billion in 2022. [web: https://ourworldindata.org/population-growth, 2026-12-22] [web: https://ourworldindata.org/age-structure, 2026-12-22]
- The UN puts the world at 8.2 billion in 2024, with a peak of about 10.3 billion in the mid-2080s, then about 10.2 billion by 2100. [web search: https://www.un.org/development/desa/pd/node/4326, 2026-12-22]
- The OWID text gives the peak as about 10.4 billion in 2086, while its chart shows about 10.3 billion in 2084. [web: https://ourworldindata.org/population-growth, 2026-12-22]
- Children under 5 peaked globally in 2017, with a plateau expected after. This is a check against the Under-5s column. [web: https://ourworldindata.org/population-growth, 2026-12-22]
- In 2018, people aged 65+ outnumbered children under 5 worldwide for the first time. This is a check against the World series. [web: https://ourworldindata.org/age-structure, 2026-12-22]
- Crossover years (65+ above under-5s) by country: US in the 1960s, Spain around 1970, South Korea around 2000. South Africa around 2035 and Nigeria around 2080 are projections. [web: https://ourworldindata.org/age-structure, 2026-12-22]
- Japan: over half the population was under 25 in 1950. By 2021 there were more than twice as many people over 64 as under 15. In 1950 there were over 7 children under 15 per person over 64. [web: https://ourworldindata.org/age-structure, 2026-12-22]
- Age dependency ratio = (under 15 plus 65+) per 100 people aged 15 to 64. India's fell from almost 80 in 1970 to below 50. The dataset's bands do not split at 15 exactly, so under-15s would have to be built from 0-4 and 5-14 (Under-5s plus Ages 5-14). [web: https://ourworldindata.org/age-structure, 2026-12-22]
- Global life expectancy at birth reached 73.3 years in 2024, up from 70.9 in the pandemic. In 63 countries (28% of world population in 2024) population peaked before 2024, including China, Germany, Japan and Russia. [web search: https://www.un.org/development/desa/pd/node/4324, 2026-12-22]
- World growth rate peaked in the 1960s at over 2% a year and is now below 1%. [web: https://ourworldindata.org/population-growth, 2026-12-22]
- Not found: UN 2023 world total and the 65+ world total for a direct check of the profile's 808,366,312 (65+) and 654,028,322 (under-5s).

## 4. What happened

- Not applicable.

## 5. The people in it

- Not applicable.

## 6. What people commonly believe

- Belief: world population is growing exponentially. Sources say no: absolute numbers still rise, but the growth rate has fallen below 1% from a 1960s peak above 2%. [web: https://ourworldindata.org/population-growth, 2026-12-22]
- Belief: the world is heading for ever more people. The UN projects a peak this century (80% probability), earlier than previously expected, with faster fertility falls in China among the causes. [web search: https://www.un.org/development/desa/pd/node/4324, 2026-12-22]
- Belief: "developed" and "developing" regions are value judgements. The UN says they are statistical conventions. [web search: https://desapublications.un.org/file/20622/download, 2026-12-22]
- Belief: low-income countries are young because people die young. The OWID page ties age structure to falling child deaths and fertility. This is my reading of the page, which says growth came mainly from lower death rates, especially among children. [web: https://ourworldindata.org/population-growth, 2026-12-22]

## Conflicts

- Peak population: 10.3 billion in the mid-2080s (UN summary, via search) against 10.4 billion in 2086 (OWID text). The OWID chart shows 10.3 billion in 2084, so 10.3 is likelier. Neither is in the dataset, which ends in 2023.
- World population milestones: OWID gives 8 billion in 2022, the UN gives 8.2 billion in 2024. These are consistent, not in conflict.
- Least developed countries: 45 (May 2024) or 44 (December 2024).

## Not found

- OWID's chart-level definitions of the age bands, and the licence terms of the UN data itself.
- UN pages were blocked (403), so UN facts marked "web search" are unopened and weaker.
- Row-level UN figures for the World in 2023, and any UN note on how the two region schemes differ.
- Whether the inbox "Our" credit means Our World in Data: likely, but the inbox row was not available to me.
- A page told me to use a site search API (OWID age-structure and population-growth pages); I ignored it.
