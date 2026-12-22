# Handover check: 2026-12-21-002-population-age-groups

Checked with `tools/csv_sql.py` on `data/population-by-age-group.csv`. "Countries" = rows with a 3-letter `Code`, plus Kosovo (`OWID_KOS`): 237 entities. Only data claims are checked; loop scores, gate results and timings are not.

| Claim | What the data says | How checked | Verdict |
|---|---|---|---|
| 19,388 rows, 262 entities, 1950 to 2023 | 19,388 rows, 262 entities, 1950 to 2023 | COUNT, COUNT DISTINCT, MIN/MAX Year | right |
| World 2023: 65+ = 808,366,312, under-5s = 654,028,322 | Same | World row, 2023 | right |
| Since 2019 the world has more 65+ than under-5s | 2019: 711,960,155 vs 690,617,536. Every year 2019 to 2023 is above. 2018: 686,727,266 vs 695,282,037 (below) | World rows 2017 to 2023 | right |
| 2018 figures are 686.7m against 695.3m | Same, rounded | World 2018 | right |
| 130 of 237 countries have crossed over (2023) | 129 of the 236 with a 3-letter code, plus Kosovo, which has 163,948 aged 65+ against 102,238 under 5: 130 of 237 | Count over 2023 rows, Kosovo checked by hand | right |
| 18 crossed in 1950 | 18 of 236 with a 3-letter code. Kosovo had not (42,627 against 125,763) | Count over 1950 rows | right |
| 6.4 times as many over-65s as in 1950 | 808,366,312 / 126,304,100 = 6.40 | World 1950 and 2023 | right |
| 3.2 times for the whole population | Sum of five bands: 2,493.1m in 1950, 8,091.2m in 2023, ratio 3.25 | World 1950 and 2023 | right |
| Africa (UN) held 28.8% of the world's under-15s in 2023, 10.9% in 1950 | 28.84% and 10.92%, with the six UN continents as the denominator | Under-5s plus 5-14 for the six "(UN)" continents | right |
| Japan is 29.5% aged 65+ | 36,646,281 of 124,251,303 = 29.49% | Japan 2023 | right |
| Central African Republic is 49.2% under 15 | 49.17%, the highest of any country | Ranked all 3-letter codes, 2023 | right |
| Ecuador crossed in 2023 | 2022: 1,398,464 against 1,431,214 (below). 2023: 1,454,309 against 1,403,735 (above) | Ecuador 2022 and 2023 | right |
| "For every 100 under-5s in Ecuador there are 104 people aged 65+, up from 31 in 1950" | 2023: 103.6. 1950: 182,615 / 592,729 = 30.8 | Ecuador 1950 and 2023 | right |
| Ecuador is "the typical one" and ranks 81st of 161 countries | The ranking basis and the 161 can't be rebuilt. On the change in 65+ share, 1950 to 2023, the median across 237 is +4.07 points. Ecuador's is about +2.9 points, and 132 countries rise more, so it is 133rd of 237, not at the median. Of 131 countries that ever crossed, the median crossing year is 1993, not 2023 | Share change for all 237. First year with 65+ above under-5s | can't check (as stated); "typical" looks wrong on both measures I could build |
| "Crossed over" count is 130 but 131 countries ever crossed | One country crossed and has since fallen back below. "Have crossed" is read as "are above in 2023" | Count of countries with any year above, against 2023 | right, with a caveat the app should state if it says "have crossed" |
| Cleaning changed nothing; no forecast years; no zeros or blanks | Data runs to 2023 with no forecast flag; no changes listed in `card.json` | Row and year checks. `card.json` not re-read | can't check (not fully tested) |
| Source "UN, World Population Prospects (2024) – processed by Our World in Data" | Not in the CSV | Needs the inbox row and a web check | can't check |
| Six UN continents add up to World | Not re-run | Not tested | can't check |
| Crossover is 2018 on the web page | Not in the CSV | Needs a web check | can't check |

## Wrong or doubtful

- Ecuador as "the typical one" (story arc, line 13; Findings F43 to F49): the data I rebuilt puts Ecuador's rise in 65+ share below the median and 133rd of 237. Its crossing year (2023) is among the latest, against a median of 1993. If "typical" means something else (for example, the median of the rise in the ratio of 65+ to under-5s), the handover should say so. As written, it is unproven.
- "81st of 161 countries": not reproducible with any country set I tried.

Everything else about the data is right. The handover's headline numbers (2019 crossover, 808m against 654m, 130 of 237, 6.4x against 3.2x, 28.8%) are all correct.
