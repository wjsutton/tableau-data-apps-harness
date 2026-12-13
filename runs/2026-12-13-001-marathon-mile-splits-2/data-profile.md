# Data profile

- **Published data source:** `marathon-mile-splits data`, LUID `a00b6b4d-170c-4d40-b21d-9fcf86b0aade`, project `Will` (`bed07e8f-d389-40c8-8752-d009e340d584`), extract. URL https://10ax.online.tableau.com/#/site/tilpulsebeta/datasources/36361545
- **Rows:** 7,315 (confirmed with `query-datasource` COUNT). 297 runners (111 men, 186 women). Grain: one row per runner per mile marker.
- **Source:** current version of Tableau Public workbook `Book6_519` (Will Sutton), `.hyper` extract unpacked to `data/source/`. Cleaned to `data/marathon-splits.csv` (same 7,315 rows), packaged as `data/marathon-mile-splits-data.tdsx`.
- **Cleaning:** original stored Mile as text ("Mile 1" ... "Mile 26.2"), Time and Split Time as timestamps on 1899-12-30, Place as text with "DNF". Now `Mile` is a number (26.2 stays 26.2), times are whole seconds, `Place` is an integer (null for DNF), and `Status` is `Finished`/`DNF`. Checked: cumulative `Time Seconds` minus the previous mile equals `Split Seconds` on every row (0 mismatches).

## Fields

| Field | Type | Role | Range / values | Nulls |
|---|---|---|---|---|
| Place | integer | dimension | 1-152 (per gender; the same place number appears once for men, once for women). Men finishers 85, women 152 | 916 (all DNF rows) |
| Status | text | dimension | Finished (237 runners), DNF (60: 26 men, 34 women) | 0 |
| Number | text | dimension | bib, e.g. `3M`, `7F`; unique per runner (297) | 0 |
| Gender | text | dimension | Male (2,708 rows), Female (4,607 rows) | 0 |
| First Name / Last Name / Runner | text | dimension | Runner = "First Last", 297 unique | 0 |
| Mile | number | dimension | 1 to 26 in whole miles, plus 26.2 | 0 |
| Mile Label | text | dimension | "Mile 1" ... "Mile 26.2" | 0 |
| Time Seconds | integer | measure | cumulative time at the marker: 291 to 11,252 | 0 |
| Split Seconds | integer | measure | time for that segment: 64 to 975 | 0 |

## Facts (verified)

- Rows per mile fall from 297 (miles 1-2) to 237 at mile 26.2, as 60 runners drop out. DNFs last record a split between mile 2 and mile 24 (median 16).
- Winners: men Meb Keflezighi 7,748 s (2:09:08), Ryan Hall 7,770, Abdi Abdirahman 7,787. Women Shalane Flanagan 8,738 s (2:25:38), Desiree Davila 8,755, Kara Goucher 8,766.
- Median finish: men 8,304 s, women 9,891 s. Slowest finish 11,252 s.
- Split Seconds: median 360 s for whole miles (min 283, max 950). Mile 26.2 is the last 0.2 miles, so its split is 64 to 174 s: do not compare it with whole-mile splits, or plot it on the same pace scale without converting.
- Highest single split: Christine Ramsey, mile 21, 950 s.

## Caveats

- Two men's/women's races share place numbers and bib letters (M/F): always filter or key by `Number`.
- Splits are whole seconds. Mile 26.2 is a partial segment.
- DNF runners have no Place and fewer rows.
