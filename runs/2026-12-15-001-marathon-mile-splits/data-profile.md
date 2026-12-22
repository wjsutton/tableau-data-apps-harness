# Data profile: 2026-12-15-001-marathon-mile-splits

- **App title**: USA Track and Field 2012 Olympic Marathon Trial Mile Splits
- **Source and credit**: "USA Track & Field 2012 Olympic Marathon Trial Mile Splits" by Will Sutton (wjsutton), https://public.tableau.com/app/profile/wjsutton/viz/Book6_519/USA2012OlympicMarathon1MileSplits. Original description: "A viz showing the 1-mile marathon splits from the USA Track & Field 2012 Olympic marathon trials."

## The subject

The USA Track & Field 2012 Olympic Marathon Trials: separate men's and women's races, each run over 26.2 miles with split times recorded at every mile marker (26 full miles plus a final 0.2-mile segment). The source extract records 297 runners (111 men, 186 women), each with a bib number, gender, name, finishing place (or "DNF"), and a timestamp at every mile they reached. All facts below come from the extract itself, not from outside knowledge.

## Published data source

- Name: `marathon-mile-splits data`
- LUID: `f0010f3b-d39f-4ede-8763-50133087587d`
- Project: Will (tilpulsebeta)
- Row count: 7,315 (confirmed with `query-datasource` `COUNT`, matches the source `.hyper` extract exactly)

## Cleaning done

The source extract stores `Mile` as text (e.g. `"Mile 26.2"`) and `Time`/`Split Time` as 1899-12-30 timestamps (Tableau's duration-as-datetime convention) rather than real numbers. Per the harness rule, this was rebuilt into a cleaned CSV (`data/marathon_splits_clean.csv`, 7,315 rows, matching the source) with:

- `mile_number` (DOUBLE) parsed from the `Mile` text.
- `split_distance_miles` (DOUBLE): `0.2` for the final partial-mile marker (`mile_number = 26.2`), `1.0` otherwise. The original workbook's own calculated fields (`Calculation3`, `split time in seconds including .2`) divide that split by 0.2 to normalise pace — treating it as a full mile would understate the final-stretch pace, the exact mistake this harness is built to avoid.
- `elapsed_time_seconds` / `split_time_seconds` (BIG_INT) converted from the timestamp columns to plain seconds.

## Fields (published data source)

| Field | Type | Role | Range / values | Nulls |
|---|---|---|---|---|
| place | STRING | dimension | "1"–"152", "DNF" | none |
| bib_number | STRING | dimension | e.g. "3M", "1M" | none |
| gender | STRING | dimension | "Male", "Female" | none |
| first_name / last_name / name | STRING | dimension | runner names | none |
| mile_number | REAL | dimension | 1.0–26.2 (27 distinct markers) | none |
| split_distance_miles | REAL | dimension | 0.2 (final marker only) or 1.0 | none |
| elapsed_time_seconds | INTEGER | measure | cumulative time since start, in seconds | none |
| split_time_seconds | INTEGER | measure | time for that specific mile/segment, in seconds | none |

## Caveats

- `place` is `"DNF"` for runners who didn't finish; their `elapsed_time_seconds`/`split_time_seconds` rows stop at whichever mile they last reached, so a straight average "time per mile" across all rows would quietly drop DNF runners' later miles rather than penalise them — any finishing-time comparison should filter to runners who have a row at `mile_number = 26.2`.
- The final split (`mile_number = 26.2`) covers only 0.2 miles, not a full mile; its `split_time_seconds` must be divided by 0.2 before comparing to other miles' pace, or it reads as an implausibly fast final mile.
- `place` numbering is separate per gender (men and women each have places "1" upward), so place is only meaningful within a gender, not across the whole field.
- No course location or date is given in the source; only the race name and mile markers are confirmed by the data.

## Checked findings

1. **297 runners took part: 111 men, 186 women.** Checked via `query-datasource` `COUNTD(name)` grouped by gender (Male: 111, Female: 186) and independently via a `scratchpad` script grouping the raw cleaned CSV by runner (Male: 111, Female: 186). Both match.
2. **60 runners did not finish: 26 of 111 men (23%), 34 of 186 women (18%).** Checked via `query-datasource` `COUNTD(name)` filtered to `place = "DNF"` by gender (Male: 26, Female: 34) and independently via the raw CSV grouped by runner and DNF status (Male: 26, Female: 34). Both match.
3. **The men's trial was won by Meb Keflezighi in 2:09:08 (7,748 seconds).** Checked via a raw-CSV scan for the fastest `elapsed_time_seconds` at `mile_number = 26.2` among men, and independently via `query-datasource` `MIN(elapsed_time_seconds)` filtered to `mile_number = 26.2`, grouped by name — Meb Keflezighi's 7,748 is the lowest value returned for men in both.
4. **The women's trial was won by Shalane Flanagan in 2:25:38 (8,738 seconds).** Checked the same two ways; 8,738 is the lowest value for women in both the raw-CSV scan and the `query-datasource` grouped `MIN`.
5. **The slowest finish recorded is Jaymee Marty's 3:07:32 (11,252 seconds, women's field); the slowest men's finish is Daniel Browne's 2:42:21 (9,741 seconds).** Checked via the same raw-CSV scan (taking the maximum `elapsed_time_seconds` at `mile_number = 26.2` per gender) and cross-checked against the `query-datasource` grouped list, where both values are the highest returned for their gender.
6. **Almost every finisher faded in the second half: of 237 runners who completed all 26.2 miles, only 10 ran the second half (miles 14–26) faster than the first half (miles 1–13); 227 ran it slower.** Worked out twice from the rawest columns by two different methods that must agree if correct: (a) summing `split_time_seconds` for miles 1–13 vs 14–26 per runner, and (b) taking the difference of cumulative `elapsed_time_seconds` at mile 13 and mile 26 per runner. Both methods independently return the same count: 10 faster, 227 slower. A rate here is a total-over-total comparison (summed/cumulative time, not an average of per-mile paces), avoiding the averaging mistake the harness is built to catch.
