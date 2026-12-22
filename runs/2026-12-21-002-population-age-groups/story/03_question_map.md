# Question map

Countries only means Entities with an ISO-3 code (not `OWID_*`, `UN_*`, or blank). Total = sum of the five bands.

| # | Question | Columns | Analysis | Denominator | Feasibility | Care | Answerable |
|---|---|---|---|---|---|---|---|
| 3 | When did old people outnumber small children? | Ages 65+, Under-5s, Year, Entity | Crossover year per entity | 65+ divided by under-5s (ratio) | answerable | 5 | 5 |
| 2 | How has my country's age mix changed? | All bands, Year | Share of total by band over time | Total of five bands | answerable | 5 | 5 |
| 1 | How many people and how old? | All bands, Entity | Latest-year bar or stack | Total | answerable | 5 | 5 |
| 4 | Oldest and youngest countries | 65+, Under-5s, 5-14, Total | Rank by share 65+ and share under 15 | Total | answerable, ignore tiny places | 5 | 4 |
| 10 | More under 15 than over 65 or the reverse | Under-5s, 5-14, 65+ | Count countries by year | Number of countries | answerable | 3 | 5 |
| 5 | Is world growth still fast? | all bands, Year, World | Annual growth of total | Previous year's total | answerable | 4 | 5 |
| 8 | Have under-5s stopped growing? | Under-5s, World | Peak year | None | answerable | 4 | 5 |
| 6 | Which age group grows fastest? | all bands | Change since 1950 | 1950 value | answerable, band widths differ | 4 | 4 |
| 7 | Compare two countries | all bands | Side by side shares | Total | answerable | 4 | 5 |
| 9 | Where do the young live? | Under-15, Entity | Share of world's children by region | World total | answerable with UN regions only (no double counting) | 3 | 4 |
| - | Why did it change (fertility, deaths, migration) | none | none | none | not answerable: no such columns | 5 | 1 |
| - | Working vs retired people | none | none | none | not answerable: age is not job | 3 | 1 |
| - | Future | none | none | none | not answerable: nothing after 2023 | 4 | 1 |
