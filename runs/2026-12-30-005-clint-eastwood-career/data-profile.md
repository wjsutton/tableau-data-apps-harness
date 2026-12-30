# Data profile

- **App title:** Clint Eastwood piece by piece
- **Source and credit:** Wikidata (CC0); DLu/oscar_data (BSD-2-Clause)
- **Subject:** the screen career of the American actor and director Clint Eastwood: one row per film or TV series, 1955 to 2024. Acting and directing credits, as given in the file.
- **Published name:** clint-eastwood-career data
- **LUID:** 54aaf8ed-7010-4439-9228-aa62666ee0ec
- **Rows:** 77 (grain: one per title)

## Fields

| Field | Type | Role | Notes |
|---|---|---|---|
| title | text | dimension | unique per row |
| year | int | dimension | release or first-air year, 1955 to 2024 |
| last_year | int | dimension | equals year except Rawhide (1965) |
| decade | text | dimension | "1950s" to "2020s" |
| age_turned_that_year | int | measure | 25 to 94; age reached in the release year, not age on set |
| format | text | dimension | Film, TV series |
| eastwood_role | text | dimension | Acted only, Acted and directed, Directed only |
| directed / on_screen | text | dimension | Yes / No |
| genre | text | dimension | one genre per title (Western, Crime and thriller, Drama, Comedy, War and military, Horror and sci-fi) |
| is_western | text | dimension | Yes / No |
| dirty_harry_series | text | dimension | Yes / No |
| critic_score_pct | int | measure | percentage; blank where no score |
| oscar_nominations / oscar_wins | int | measure | Eastwood's own for that title, per the file (check definition) |
| editor | text | dimension | may list several, joined with "&"; often blank |
| regular_costars | text | dimension | recurring co-stars, joined with "&"; often blank |
| imdb_id / wikidata_id | text | dimension | identifiers |

## Photos (downloaded from Wikimedia Commons, in `references/photos/`)

`references/photos/credits.json` gives each file's author, licence and source page. The app must show the credit; the CC BY 2.0 one also needs the licence link and a note of any crop. There is no free photo of Eastwood directing or as Dirty Harry. Use only these.

- `rawhide.jpg`, `josey-wales-barbecue-1976.jpg`, `josey-wales-publicity-1976.jpg`, `new-york-film-festival.jpg`, `camp-pendleton-2019.jpg`

## Facts of the subject from the web

Clint Eastwood died on 22 December 2026, aged 96: use the past tense. Source and others: `story/00_research.md`.

## Caveats

- There are no film quotes, interviews, box office figures or photos in the data. Those must come from the web, with sources.
- What the Oscar columns count (the film's, or Eastwood's own) is not stated in the file: the Researcher or the detective must settle it before the app says "Eastwood won".
- Critic scores are missing for some early titles, so a career average over scores leaves them out. Where they come from and when they were taken is not stated.
- The list may not be every credit (cameos, shorts, TV guest spots, producing-only work).

## The subject

- Clint Eastwood (born 31 May 1930, died 22 December 2026, aged 96), American actor and director. [web: https://abcnews.com/GMA/Culture/clint-eastwood-dead-96/story?id=17454733, 2026-12-30]
- Data years: 1955 to 2024. Rawhide ran 1959 to 1965 (query: `last_year` for Rawhide).
- Dirty Harry films: 1971, 1973, 1976, 1983, 1988 (`year` where `dirty_harry_series` = Yes).
- The Rookie 1990, Unforgiven 1992, Million Dollar Baby 2004, Flags of Our Fathers 2006, American Sniper 2014, Play Misty for Me 1971, For a Few Dollars More 1965, The Outlaw Josey Wales 1976, Cry Macho 2021, Juror #2 2024 (`year` in the data).
- Ages in the data run from 25 to 94.

## Caveats (from the sceptic report)

- Ages are release year minus 1930 (`story/analysis/sceptic.py`: 0 rows differ).
- Critic scores are blank for 11 titles: 9 from the 1950s, Rawhide and The Witches (`story/analysis/sceptic.py` lists them). Source and date not stated.
- Oscar columns are Eastwood's own: 11 nominations, 4 wins, matching the official ceremony pages (see `story/00_research.md` section 3).
- Rawhide is one row for 1959 to 1965, so ages 30 to 33 have no new title (`sceptic.py`: no release years 1960 to 1963).
- Breezy and American Sniper are "Directed only" in the data; probably cameos, so say "as the file records it".
- The Dollars westerns are dated by first release, three years before the first US release. [web search: https://encyclopedia.com/media/encyclopedias-almanacs-transcripts-and-maps/eastwood-clint-1930, 2026-12-30]

## Findings

- F3: no Oscar nomination for titles released before he was 62.
- F4: 11 nominations for titles released from 62. F5: 4 wins.
- F11, F12: median critic score 79% before 62, 76% from 62.
- F16, F18: acted without directing in 35 titles before 60, 2 from 60.
- F21, F42: 11 scored titles under 50%, spread over 6 age decades.
- F26, F28: westerns were 9 of the titles before 40, 7 from 40.
- F34, F35: first Dirty Harry film 89%, none of the later ones above 69%.
