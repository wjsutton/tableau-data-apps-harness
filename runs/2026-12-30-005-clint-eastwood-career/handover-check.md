# Handover check: 2026-12-30-005-clint-eastwood-career

Counts come from `data/clint-eastwood-career.csv` (77 rows, 77 distinct titles) by query. Ages are release year minus 1930 (0 rows differ).

| Claim | What the data says | How checked | Verdict |
|---|---|---|---|
| Title "Clint Eastwood piece by piece" | The app's h1 reads "Clint Eastwood, piece by piece" | `screenshots/final/full.aria.yml` | right |
| Headline / insight: no nomination for any title released before 62; 62 on brought 11 nominations and 4 wins | Before 62: 50 titles, 0 nominations. From 62: 27 titles, 11 nominations, 4 wins, on 5 titles. First is Unforgiven, 1992 | Sum and count by age group | right |
| Hook: "still ahead of him at 60" | After 60: 27 titles, all 11 nominations, 4 wins | Filter age > 60 | right |
| Median critic score 79% before 62, 76% from 62; scores do not show he got better | Medians 79 (39 scored) and 76 (27 scored). Mean 71.1 and 70.1 | Median and mean by group | right |
| Acted without directing in 35 titles before 60, 2 from 60 | 35 and 2 (In the Line of Fire, Trouble with the Curve) | Count by role and age | right |
| First Dirty Harry 89%; none of the four later above 69% | 89; then 67, 69, 51, 53 | Row list | right |
| 77 squares, one per title | 77 titles, 77 rows | Count; title screen picture | right |
| Rows are decades of age; only sideways position changes on the calendar beats | Squares keep their decade row, but also move up and down within it: they stack differently on the prizes, directing and critics screens (e.g. the 20s row is two rows of six on directing, two rows of five plus singles on critics) | `desktop-02`, `-05`, `-06` pictures | wrong |
| Gold means nomination only, rust western, teal directing | Matches the pictures seen | Final desktop pictures | right |
| One age control fills the face to the reader's age | At 45: 46 titles still to come, data says 46 | `filter-age-45.png`; count | right |
| At 60 the top of his face is empty; later titles complete it | 27 titles after 60; top pieces empty | `sheet-desktop.png` panels 7 and 8 | right |
| The same 77 squares carry the whole story | All 77 stay; on the Dirty Harry screen five become score bars | `sheet-desktop.png` | right |
| Headings state findings that hold against the CSV | 9 of 20 westerns before 40, 7 of 57 from 40; 27 of 77 after 60 is 35%; Dirty Harry, directing, critics and prize headings hold | Queries against each heading in `full.aria.yml` | right |
| Last two headings count the same 27 titles twice | Both use the 27 titles after 60 | Count; headings | right |
| 11 titles have no critic score | 11 | Count of blanks | right |
| Main credits only; cameos and producing-only work may be missing | The file does not define its coverage | Profile says it may not be every credit | can't check |
| No source or date for scores; spot checks match Rotten Tomatoes | No source field; `claims.json` Q9 settles the spot checks | Fields; claims | right |
| Cleaning changed nothing | `card.json` lists no changes | Card only; source file not compared row by row | right |
| Ages are release year minus 1930 | 0 rows differ | Query | right |
| Died 22 December 2026, from web not data | `claims.json` Q1 confirms December 2026; the day is in the profile's web source | Claims and profile; web not reopened | can't check |
| Two of five photos used; licences from Commons | Two in `story/media`; five listed in `credits.json` | File list; licences not re-checked | right |
| Q7: bit parts now dated by release year | "His first bit parts reached cinemas when he was 25" | App text; earliest year 1955 | right |
| Q10: app does not call Rawhide his first leading role | It does not | App text | right |
| No web claims stayed `not_found` | 8 confirmed, 2 contradicted, 0 not_found | `claims.json` | right |
| Gate failures: loop 01 document title and mark contrast; loop 03 mark and chart-text contrast; each fixed | Matches | `gates/log.md` | right |
| App URL and harness v1.2.0 "see run.json" | No `run.json` in the run folder; `publishes.jsonl` has no URL | File list | can't check |

## Not checked

Not about the data, so left out: critic scores, fix numbers, speed timings, phone target sizes and the inspiration credits. One thing shows on its face: 86, 88 and 88 average 87.3, not the "87.2" stated (the critique file was not opened).
