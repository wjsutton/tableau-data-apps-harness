# facts.json

```json
{"facts": [
  {"id": "Q1", "kind": "quality", "claim": "The data has 7,315 rows", "value": 7315, "unit": "rows",
   "check": {"fields": [{"fieldCaption": "name", "function": "COUNT"}]}, "caveat": null},
  {"id": "F3", "kind": "insight", "claim": "Meb Keflezighi won the men's race in 2:09:08", "value": 7748, "unit": "seconds",
   "check": {"fields": [{"fieldCaption": "elapsed_time_seconds", "function": "MIN"}], "filters": []}, "caveat": null}]}
```

`check` is a query in VDS shape (`fields`, `filters`, `options`) that returns one cell, the value. With `"count": "rows"` the value is the number of rows it returns. It is `null` only if one query cell can't express it. `script` then names what works it out: a Python script in the run folder, such as `story/analysis/halves.py`, whose **last printed line** is a JSON object of Fact IDs and values (`{"F7": 10, "F8": 4.2}`), run with the run folder as the current folder; or, for a quality Fact, `tools/quality-facts.ts`. The `claim` states the value. `unit` decides which forms of the number match: use `seconds`, `minutes`, `%`, `USD` and so on, or a plain word such as `runners`. Types: `tools/lib/facts.ts`.

`npx tsx tools/quality-facts.ts --run <run-id> --grain <field,field>` writes the quality Facts from the extract: row count, distinct values of each grain field, repeated rows on the grain, filled values per column, and SUM, MIN and MAX of each number (with a Data card, SUM only where it means something). It replaces the quality Facts already there and leaves the insight Facts alone.

`npx tsx tools/check-facts.ts --run <run-id> [--story]` works every Fact out again on the extract, in Hyper or by its script, and compares at the places the Fact gives. It also wants each claim to state its value. It makes no Tableau query, so a `check` that Hyper can't translate has to be a script. One line per issue; exit 0 all right, 1 error, 3 something is wrong. `--story` also checks the documents (next section).

**Numbers on the first screen.** If the run has a `facts.json`, every number the app states in words on its first screen must be in a Fact (its value, claim or caveat) or in `data-profile.md`. The first screen is the top 1000 px at most, however tall the capture. Numbers inside charts, tables, grids, axes, legends, form controls and SVG don't count: they are data, not statements. Buttons and labels do count. The check compares values, not what they count: "7,315 runners" passes if 7,315 is the row count, so a Critic still has to read the words. `local-app.ts` fails on one that isn't, `screenshot.ts` records it in the manifest as `{"numbers_are_facts": true}`, and `check-run.ts` reports it.

`npx tsx tools/truth-checks.ts --run <run-id> --facts F1,F3` adds an entry named `facts` to `interactions.json`, with a `{"number": 7748, "unit": "seconds"}` check for each Fact the app shows. It replaces an earlier `facts` entry. A `number` check passes if the screen shows that value in any usual form: `7748`, `7,748`, `2:09:08`, `129 min`, `12%` for 0.12 or 12, or rounded to the places shown. Whole numbers under 100 must be exact, or "10" would stand for any average near 10. Units must agree: a bare `12` isn't 12%, and `2:09:08` needs a unit of time. Quality Facts for SUM, MIN and MAX have no unit, so a time shown as `2:09:08` needs an insight Fact in seconds.

`npx tsx tools/compare-facts.ts <run-a> <run-b>` compares the Facts of two runs on the same dataset. It is for Will only: no agent in a build reads another run. It says first if the data differs, going by the quality Facts. Two Facts are the same claim if their `check` asks the same query, whatever the order, aliases or IDs. Insight Facts and scripted ones with no query in common are paired by value and wording, and listed as possible matches to check by eye. It shows the pairs whose values differ, the claims only one run made, and how many agree. Values are compared by the rules for `number` checks above. It reads only the two `facts.json` files and writes nothing; exit 0 whatever the differences, 1 bad input.
