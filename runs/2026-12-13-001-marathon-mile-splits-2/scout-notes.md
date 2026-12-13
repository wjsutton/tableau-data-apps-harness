# Scout notes

## Searched
- `search_visualizations` (type `vizzes`, queries "marathon", "marathon pacing splits", "heatmap race lap times rank bump chart", "slopegraph small multiples sports performance...") failed every time: `Resource not found while searching for vizzes ... "url": "/public/apis/bff/v1/search/query-workbooks", "status": 404`. Coordinator should log this tool failure. With type `viz` the schema rejected it (valid values are `vizzes`, `authors`).
- `get_viz_of_day` first call rejected my args: `limit` max 12, `filterMonth` min 1, `filterYear` min 2015. Retry with month 8 / year 2024 page 1 returned `{"vizzes": [], "page": 1}` (page index may be 0-based; not retried).
- `get_workbooks_list` rejected `visibility: PUBLIC` (valid: `NON_HIDDEN`, `ALL`). Not needed afterwards.
- Fell back to `get_related_workbooks` for `Book6_519` and `olympic_ages` and picked from those lists. Related lists were mostly unrelated (not marathon or race pacing).
- `get_workbook_details` on `Book6_519` confirmed the current version (revision 2.2, last updated 2022-11-05) matches the tiles.

## Used
Three references (brief allows 1 to 3 outside refs for fixes only): Dynamic Heat Maps (intensity ramp, one accent for selection), Tables Rules and Tips (table legibility, highlight outliers only), Highlight vs Heat Map (continuous vs classed colour; only the title page was seen).

## Rejected
- Visual History of F1 (James Smith): sports, but a dense poster; wrong for a phone, no principle that fixes anything in the original.
- Time Series Analyse, Fitbit Fitness, VOTD tutorials from the related lists: unrelated to pace-by-segment questions.

## Uncertain
- No close pace-by-segment reference was found because search was down. The grid-versus-line choice is argued from the original and the data, not from a reference viz. Builder may want to check whether a ranked line chart of cumulative gap would add a view; I did not include one to keep the story the same.
- Clamp of plus or minus 45 s and the 3 s neutral band are my starting values; data-profile gives median split 360 s, min 283 and max 950 (a 950 s split exists, Christine Ramsey mile 21), so check the distribution of deviations before locking.
- "Running place at each mile" for the tooltip needs cumulative time rank; may be costly; marked optional.
- Mile 26.2 pace conversion (split / 0.2) is my choice; it can look extreme for a sprint finish.
- vizcritique-pro is a screenshot-to-JSON wrapper for published apps; I used its lens on the original informally and did not write critique JSON or read vendor files.
- Did not read `runs/2026-12-13-001-marathon-mile-splits/` as instructed.
