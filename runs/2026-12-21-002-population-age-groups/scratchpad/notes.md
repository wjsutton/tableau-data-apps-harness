## State
- Loop 03 (last) published: same URL as loop 02 below, view 684e0df9-edec-4eb7-9913-d56760527f28, tmp/loop-03/old-meets-young.twbx. Live 50/50. Query p75 1.07 s. READY FOR CRITIC.
- Loop 02 live: https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17973254125040/OldMeetsYoung , view 684e0df9-edec-4eb7-9913-d56760527f28 , tmp/loop-02/old-meets-young.twbx. Score 86.
- Data source LUID b69d6df8-3cd6-4518-9bb8-346af59bb58c. Project Will bed07e8f-d389-40c8-8752-d009e340d584.

## Learnt
- Country = Code not blank, not OWID_ (except OWID_KOS), not UN_: 237.
- card.json avoid: workers, retired, pensioners, forecast, census, children, dependants.
- Facts with calculations can't be checked locally: use a script (story/analysis/ratio.py).
- No heredocs or cd in Bash; write scripts with Write.
- First paint is one query (`first`, 668 rows); quick, crossed, allyears follow.
- Chart D labels: staircase leaders, text right of the line; right margin 172 px.

## Rejected + why
- Population pyramids: five bands of unequal width.
- Locale-based default country (F15): static first query, tests pin Ecuador.

## Open fixes + why
- Query p75 just over 1 s: allyears (17.5k rows) is the heavy later query.
- Tableau load 4.6 to 5 s is not the app's.

## Next
- After tests-03 merged: local-app, a11y-gate, data-gate, save-loop 03, package, publish-check, publish, perf, screenshot --all, loop-log, log in build-log, READY FOR CRITIC.
