# Sceptic report

Scripts: `story/analysis/sceptic.py`, `explore.py`, `more.py`. Quality Facts are the Q entries in `facts.json`.

| Check | Rating | What we found |
|---|---|---|
| Completeness | Caveat | 77 titles, none repeated. Wikipedia lists more features (uncredited and cameo parts, one producer-only film) and TV appearances. This is a main-credits list, not every job he did. |
| Collection bias | Caveat | Built from Wikidata, so what is in depends on what editors there recorded. Who chose the rows is unknown. |
| Definitions that change | Caveat | `year` is release year. The Leone westerns are dated 1964 to 1966 but reached the US from 1967. Rawhide is one row for 1959 to 1965, so years of weekly work count as one title and ages 30 to 33 look empty. |
| "Acted only" and "Directed only" | Caveat | Breezy and American Sniper are "Directed only" here but are not among Wikipedia's 14 films he directed without acting, probably because of cameos. Say "without a main part", or "as the file records it". |
| Counts read as rates | Caveat | Decades and age bands hold different numbers of titles. Use shares. The 20s have 12 titles, mostly small parts. |
| Missing values | Caveat | `critic_score_pct` is blank for 11 titles: 9 from the 1950s, Rawhide and The Witches. Any score comparison leaves his early work out. `editor` is filled only for films he directed. `regular_costars` blank does not mean none. |
| Critic scores | Caveat | Source and date not stated. For older films they are likely later reviews, not the reception at release. They say nothing about ticket sales or audiences. |
| Oscar columns | OK | They add to 11 nominations and 4 wins, matching the official ceremony pages for Eastwood himself, not the films' totals. American Sniper's one is as producer. Honorary awards are not included. |
| Oscar comparison by age | Caveat | A director or producer nomination needs that job. Compare directed films with directed films. |
| Genre | Caveat | One label per title, chooser unknown. Space Cowboys is "Drama". |
| Outliers and duplicates | OK | No duplicate title or ID. No impossible values: age equals year minus 1930 on all rows, decade matches year, wins never exceed nominations, role matches the directed and on-screen flags, is_western matches genre. |
| Benchmarks | OK | 4 wins, 11 nominations and 40 directed match. Film counts are lower than Wikipedia's, explained by small parts left out. |
| Layout: ages | Caveat | The first Oscar nomination is for a film released when he was 62, so any "from 62" split is chosen around the result. State the whole run of ages (62 to 84) instead of treating 62 as a turning point. |
| Layout: directing start (1971, age 41) | OK | No directed title before 1971. Titles from 41 to 59 are half directed, so the change came in stages. |
| Layout: last years | Caveat | The 90s hold 2 titles. The longest wait for a new release after 1964 was 3 years, at the very end (2021 to 2024). |

## How might we be wrong?

- The prizes came late, but the Academy may simply reward long careers and directors. The data cannot separate that from the films being better.
- Critic scores given years later may flatter the classic westerns.
- One career is not a rule. Survivorship: we look at someone who was allowed to keep making films, partly through his own company.

## What else could someone conclude?

- That he got worse with age: the 2010s median score is low. But the 1980s were low too, and Juror #2 at 94 scored high.
- That he never had a bad patch: false, he had several.

## What matters but cannot be measured here?

Ticket sales, money, health, luck, who else was in the room, how he felt.

## Open questions for Will

- Are the critic scores Rotten Tomatoes, and from when?
- Is "regular_costars" a definition you want shown?
