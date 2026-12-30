# Domain brief: Clint Eastwood's screen career

## What the data is

- One row per film or TV series, 77 rows, 1955 to 2024 (release or first-air year). `title` names a row, and so do `imdb_id` and `wikidata_id`: none repeats. [data]
- Supplied as "Wikidata (CC0); DLu/oscar_data (BSD-2-Clause)". Who assembled the file, and how, was not found. [inferred]
- Wikidata's structured data is released under CC0. [web: https://www.wikidata.org/wiki/Wikidata:Licensing, 2026-12-30]
- DLu/oscar_data is a set of Academy Award nominations with IMDb IDs, taken from the Oscars.org database, licence BSD-2-Clause. [web: https://github.com/DLu/oscar_data, 2026-12-30]
- Eastwood was born on 31 May 1930 [web: https://abcnews.com/GMA/Culture/clint-eastwood-dead-96/story?id=17454733, 2026-12-30]. `age_turned_that_year` is release year minus 1930 [web+data]: not his age on set.
- He died on 22 December 2026, aged 96. Use the past tense. [web: https://abcnews.com/GMA/Culture/clint-eastwood-dead-96/story?id=17454733, 2026-12-30]

## Column profile

| Field | Type | Missing | Distinct | Range or top values |
|---|---|---|---|---|
| title | text | 0 | 77 | unique [data] |
| year | int | 0 | 51 | 1955 to 2024 [data] |
| last_year | int | 0 | 50 | 1955 to 2024; differs from year only for Rawhide [data] |
| decade | text | 0 | 8 | 1970s 16 titles, 1950s 12, 1980s 12 [data] |
| age_turned_that_year | int | 0 | 51 | 25 to 94 [data] |
| format | text | 0 | 2 | Film 76, TV series 1 [data] |
| eastwood_role | text | 0 | 3 | Acted only 37, Acted and directed 24, Directed only 16 [data] |
| directed | Yes/No | 0 | 2 | Yes 40 [data] |
| on_screen | Yes/No | 0 | 2 | Yes 61 [data] |
| genre | text | 0 | 6 | Crime and thriller 24, Drama 21, Western 16, War 8, Comedy 6, Horror and sci-fi 2 [data] |
| is_western | Yes/No | 0 | 2 | Yes 16 [data] |
| dirty_harry_series | Yes/No | 0 | 2 | Yes 5 [data] |
| critic_score_pct | int | 11 | 41 | 13 to 97 [data] |
| oscar_nominations | int | 0 | 4 | 0 to 3; 72 rows are 0 [data] |
| oscar_wins | int | 0 | 2 | 0 or 2 [data] |
| editor | text | 40 | 5 | Joel Cox most often [data] |
| regular_costars | text | 25 | 39 | several names joined with "&" [data] |
| imdb_id, wikidata_id | text | 0 | 77 | identifiers [data] |

## How the career is laid out

- Small early parts from 1955, several uncredited. [web: https://en.wikipedia.org/wiki/Clint_Eastwood_filmography, 2026-12-30]
- Rawhide, a TV western, ran 1959 to 1965, 217 episodes: one row here, though it was years of weekly work. [web: https://en.wikipedia.org/wiki/Clint_Eastwood_filmography, 2026-12-30]
- Leone's three "Dollars" westerns are dated 1964, 1965 and 1966, but US releases came from 1967. [web search: https://encyclopedia.com/media/encyclopedias-almanacs-transcripts-and-maps/eastwood-clint-1930, 2026-12-30]
- Play Misty for Me (1971) was his first film as director, the same year as Dirty Harry. [web: https://abcnews.com/GMA/Culture/clint-eastwood-dead-96/story?id=17454733, 2026-12-30] [web+data]
- Dirty Harry: five films, 1971 to 1988. [web search: https://m.imdb.com/name/nm0000142, 2026-12-30] [web+data]
- His company Malpaso produced his American films from 1967 to 2024. [web: https://en.wikipedia.org/wiki/Clint_Eastwood, 2026-12-30]
- Mayor of Carmel-by-the-Sea, 1986 to 1988. [web: https://www.oscars.org/collection-highlights/clint-eastwood, 2026-12-30]
- Last acting role Cry Macho (2021); last film as director Juror #2 (2024). [web: https://en.wikipedia.org/wiki/Clint_Eastwood, 2026-12-30] [web+data]
- Oscars are given the year after release, so a ceremony year and a data year differ by one. [inferred]

## Benchmarks, checked against the data

| Benchmark | Data | Verdict |
|---|---|---|
| Four Oscars from 11 nominations [web: https://abcnews.com/GMA/Culture/clint-eastwood-dead-96/story?id=17454733, 2026-12-30] | oscar_nominations sum 11, oscar_wins sum 4 | Match [web+data]. The columns are Eastwood's own, not the film's |
| Unforgiven: film got 9 nominations, 4 wins; Eastwood 3 and 2 [web: https://www.oscars.org/oscars/ceremonies/1993, 2026-12-30] | 3 and 2 | Match [web+data] |
| Directed about 40 films [web: https://abcnews.com/GMA/Culture/clint-eastwood-dead-96/story?id=17454733, 2026-12-30] | 40 rows with directed = Yes | Match [web+data] |
| 63 acting features and 40 directed, 26 of them also acted in, 14 not [web: https://en.wikipedia.org/wiki/Clint_Eastwood_filmography, 2026-12-30] | 60 films on screen (plus Rawhide); 24 acted and directed, 16 directed only | Data lists fewer small appearances. The two extra "Directed only" rows are Breezy and American Sniper [data]; probably cameos [inferred] |

## What people commonly get wrong

- "Go ahead, make my day" is from Sudden Impact (1983), not the first Dirty Harry. [web: https://slashfilm.com/2337659/clint-eastwood-sudden-impact-line-coolest-movie-quote, 2026-12-30]
- The first film's line is "You've got to ask yourself one question: 'Do I feel lucky?'", not "Do you feel lucky, punk?". [web: https://www.slashfilm.com/2343557/clint-eastwood-best-dirty-harry-line-greatest-cop-movie-quote/, 2026-12-30]
- Widely shared 2025 lines about getting better with age came from an article Eastwood called "entirely phony". Never quote them. [web: https://consequence.net/2025/05/clint-eastwood-95-not-done-directing/, 2026-12-30]
- People think of him as a western and cop star; how much of the list that really is gets counted later. [inferred]

## Glossary

| Field | Plain English |
|---|---|
| title | Name of the film or TV series |
| year, last_year | Year it came out; year it ended (only differs for Rawhide) |
| age_turned_that_year | The birthday he had that year |
| eastwood_role | Whether he acted, directed or did both |
| on_screen | Whether the file counts him as acting in it |
| genre | One label per title, chosen by the file's maker |
| critic_score_pct | Share of good reviews or similar; source and date not stated |
| oscar_nominations, oscar_wins | Eastwood's own Oscar nominations and wins for that title, including Best Picture as producer [web+data] |
| editor | Film editor or editors, often blank |
| regular_costars | People who turn up with him in more than one title |
