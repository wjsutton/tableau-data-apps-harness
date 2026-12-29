# Data Gate

```
npx tsx tools/data-gate.ts --run <run-id> [--loop NN] [--tier 1|2|3|4] [--trigger save]
```

Checks the app's queries on this computer, cheapest tier first, and stops at the first tier that fails. `--tier` is the last tier to run (default 4). `--loop` defaults to the loop of the last `START build NN` in `phases.log`, or `00`.

| Tier | Checks |
|---|---|
| 1. Static | `queries.json` is valid, has no unknown keys and names this run's data source; `disaggregate` has its reason; only `dataLayer.js` queries Tableau, and it is unchanged; no literal array of more than 20 rows in the app's code, nor as many rows in a `.json`, `.csv` or `.tsv` file in `story/` (a map's outlines may stay, without numbers in their `properties`); no secrets; `index.html` loads the scripts in order |
| 2. Schema | fields exist (the closest name is suggested); functions suit the type; amounts in `fields`, or ranked by a TOP filter, have a function; query names are unique; no field twice in a query; filters beside a TOP filter say `context`. With a Data card, for SUM and AVG, unless the query returns single rows of the file or has `allowMixed`: no `rate`; no totals beside their parts; no `stock` added up over time |
| 3. Dry run | each query runs with its own options, and its rows meet `expect` |
| 4. Reconcile | for each query that names them, `controlTotals` against a grand total with the same filters, and against the quality Facts; `rowsEqualDistinct` against the source's own distinct count |

Tiers 3 and 4 run on Hyper ("Local app"). A query Hyper can't translate is asked of Tableau once, using `datasource.luid`, and counted. Answers are kept in `gates/cache.json` by query and options, so an unchanged query isn't run again, and changing only `expect` costs nothing. `gates/metadata.json` keeps the field names and types. Both start again if the extract changes. A run with no `.tdsx` in `data/` can't be checked (exit 1).

Failures print one line per issue, `- <query>: <problem>. <fix>.`, at most 10. Exit 0 passed; 1 error, such as no answer from Tableau, which is not an attempt and leaves no report; 3 failed.

`--trigger save` is for the save hook: it stops at tier 2 and leaves out what can't be true yet in a half-written app (the script tags).

Every attempt writes `gates/data-<NN>-<n>.json` and a line in `gates/log.md`; nothing is overwritten, and a report appears only once it is whole. One that can't be read is skipped with a note on stderr, and is never a pass:

```json
{"gate": "data", "loop": "02", "attempt": 1, "trigger": "run|check|save", "at": "<ISO time>", "app_hash": "<sha256 of content/>",
 "passed": false, "tier": 3, "issues": [{"query": "runners", "problem": "...", "fix": "..."}],
 "query_hashes": {"runners": "..."}, "engine": "hyper", "vds_queries": 0}
```

`tier` is the last tier reached. A pass at tier 4 for the current `app_hash` is what a publish needs. `<n>` counts every report in the loop, `attempt` only full runs (`"trigger": "run"`): a run with a lower `--tier` is a `check`, which the Builder may do as often as it likes. `gate_attempts` in `harness/config.yaml` is how many a loop gets: after that many failures the command says to stop, and the loop ends with no publish.
