# Data profile: USA 2012 Olympic Marathon Mile Splits

- **App title**: USA 2012 Olympic Marathon Mile Splits
- **Source and credit**: "USA Track & Field 2012 Olympic Marathon Trial Mile Splits" by Will Sutton (`wjsutton`), https://public.tableau.com/app/profile/wjsutton/viz/Book6_519/USA2012OlympicMarathon1MileSplits. Original description: "A viz showing the 1-mile marathon splits from the USA Track & Field 2012 Olympic marathon trials." Data taken from the workbook's packaged `.hyper` extract (`Extract.Extract`, 7,315 rows, no nulls in any column).

## The subject

Mile-by-mile split times for every runner in the USA Track & Field 2012 Olympic Marathon Trials (men's and women's races both included in one table, distinguished by `gender`). Each row is one runner's arrival at one mile marker (1 through 26, plus a final partial marker at 26.2 for the finish). The source `Mile` column stores this as text (`"Mile 1"` … `"Mile 26"`, `"Mile 26.2"`); the cleaned data splits it into a numeric `mile` and a `segment_distance_miles` (1.0 for whole miles, 0.2 for the final marker), which is the only derived field — everything else is copied from the source columns.

## Published data source

- Name: `marathon mile splits data`, project `Will`, site `tilpulsebeta`
- LUID: `ea762c9f-7904-435e-9e77-4650e3fa745f`
- Row count (confirmed via `query-datasource`, `COUNT(bib)`): **7,315**
- Distinct runners (confirmed via `COUNTD(bib)`): **297**

## Fields

| Field | Type | Role | Values / range | Nulls |
|---|---|---|---|---|
| `bib` | STRING | dimension | runner bib number, e.g. `3M`, `100F` (suffix appears to echo gender, not derived from it) | 0 |
| `gender` | STRING | dimension | `Male` (2,708 of 7,315 rows, 111 runners), `Female` (4,607 of 7,315 rows, 186 runners) | 0 |
| `first_name` / `last_name` | STRING | dimension | runner's name | 0 |
| `name` | STRING | dimension | `first_name` + " " + `last_name` (only derived-from-source field besides mile/segment) | 0 |
| `place` | STRING | dimension | final finishing place as a string (`"1"`, `"2"`, … ) **or** `"DNF"`; ranked separately within each gender, not across both | 0 |
| `dnf` | STRING (`"True"`/`"False"`) | dimension | whether this runner's `place` is `DNF` | 0 |
| `mile` | REAL | dimension | `1.0` … `26.0`, plus `26.2` for the finish marker | 0 |
| `segment_distance_miles` | REAL | dimension | `1.0` for miles 1–26; `0.2` for the 26.2 marker (the last, partial segment) | 0 |
| `cumulative_time_seconds` | INTEGER | measure | elapsed race time in seconds at that mile marker, range 291 s (4:51) to 11,252 s (3:07:32) | 0 |
| `split_time_seconds` | INTEGER | measure | time in seconds for that specific split (this marker minus the previous one; equals `cumulative_time_seconds` for mile 1), range 64 s (1:04) to 975 s (16:15) | 0 |
| `pace_seconds_per_mile` | REAL | measure | `split_time_seconds / segment_distance_miles` — normalises the 0.2-mile final marker to a per-mile pace so it's comparable to the other splits | 0 |

## Caveats

- **`place` is gender-specific.** The men's and women's trials are two separate races in this one table; `place = 1` appears twice (once per gender). Any ranking or "top N" view must filter or group by `gender` first, or it will mix two different races.
- **The finish marker (mile 26.2) is a 0.2-mile segment, not a full mile.** Its raw `split_time_seconds` is for 0.2 miles, not a full mile — comparing it directly to the other 26 splits without using `pace_seconds_per_mile` understates how fast that segment was run.
- **`dnf` is retrospective, not a per-mile event.** A runner who did not finish has `place = "DNF"` on every one of their rows, including the miles they did complete — it marks the runner's final result, not the specific mile where they dropped out. The highest mile number recorded for a DNF runner is the best proxy for where they stopped.
- **One extreme split looks like a data/behaviour anomaly, not pace.** Craig Curley (bib `94M`, finished 84th) recorded a 16:15 split for mile 26 — more than 2.5x the overall average per-mile pace (5:57) and the slowest single whole-mile split in the data. He still finished, so this is very likely a stop (injury, aid station, bathroom break) rather than a running pace, and would badly distort any "slowest mile" or average-pace view if not called out.
- **No start-line or weather/course context in the data.** Only bib, name, gender, place, and mile-by-mile times are recorded — no age, qualifying time, or external race-day conditions, so the app can describe splits and outcomes but not explain why any individual runner sped up, slowed down or dropped out.

## Checked findings (verified against the published data source / cleaned CSV)

1. **297 runners started: 111 men and 186 women.** (`COUNTD(bib)` = 297; confirmed per-gender via distinct bibs in the cleaned CSV.)
2. **237 of the 297 starters finished (60 DNF): 85 of 111 men (23.4% DNF) and 152 of 186 women (18.3% DNF).** Men dropped out at a higher rate than women in this field.
3. **The fastest finishers were Meb Keflezighi (men, 2:09:08) and Shalane Flanagan (women, 2:25:38)** — both place `1` in their gender's field, confirmed from the mile-26.2 cumulative time.
4. **The slowest finishers were Daniel Browne (men, 2:42:21) and Jaymee Marty (women, 3:07:32)** — the latter is the slowest finish time in the whole dataset.
5. **Average finish time was 2:19:04 for male finishers and 2:44:53 for female finishers** (mean of `cumulative_time_seconds` at mile 26.2 for each gender's finishers).
6. **Only 6 of the 237 finishers (2.5%) ran a negative split** (average pace for miles 14–26.2 faster than miles 1–13); the other 231 (97.5%) slowed in the second half. Fading, not negative-splitting, is the norm in this field.
7. **DNF runners reached an average of mile 15.3** before their last recorded split, and reached as early as mile 2 (bib `30F`) — the dropout point varies widely across the 60 DNFs.
8. **The single slowest whole-mile split in the data is Craig Curley's mile 26 at 16:15** (bib `94M`, finished 84th overall), 2.5x the dataset's average per-mile pace of 5:56 — see caveats above before using it in any "slowest mile" claim.
