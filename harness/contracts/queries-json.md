# queries.json

`content/queries.json` holds every query the app runs. The Builder writes it, before any chart code. Types: `tools/lib/queries.ts`.

```json
{"datasource": {"luid": "f0010f3b-...", "name": "marathon-mile-splits data", "dimensions": ["mile_number"]},
 "queries": [
   {"name": "splits",
    "fields": [{"fieldCaption": "name"}, {"fieldCaption": "mile_number"}, {"fieldCaption": "split_time_seconds", "function": "SUM"}],
    "filters": [], "options": {},
    "expect": {"uniqueKey": ["name", "mile_number"], "controlTotals": ["split_time_seconds"]}}]}
```

- `fields` and `filters` are in VDS query shape, the same as `query-datasource`. `options` takes only `disaggregate` and `rowLimit`.
- `datasource.name` is the published name: the app finds its data source by it, because the `id` Tableau gives an app is not the LUID.
- `datasource.dimensions` lists the number fields that are categories (a mile marker, a year, a rating), not amounts. Tableau gives every number the role MEASURE, so the app has to say. A number not listed needs a `function` in every query's `fields`, unless the query has `allowDisaggregate`. A listed one may be grouped by, counted, or given MIN or MAX, but not summed or averaged.
- `expect`: `uniqueKey`, `minRows`, `maxRows`, `rowsEqualDistinct` (one column), `maxNullRate` (0 to 1, every column), `controlTotals` (field captions) and `allowDisaggregate` (the reason, as text: needed for `"disaggregate": true`) and `allowMixed` (the reason, as text: lets a query add up what the Data card says doesn't add up). `uniqueKey` and `rowsEqualDistinct` use the result's column names. An unknown key fails tier 1, because a misspelled one would turn a check off without a word.
- **Top N.** Tableau applies context filters, then picks the top N, then applies the other filters. So in a query with a TOP filter, every other filter must say `"context": true` (filter first, then find the top N) or `"context": false` (find the top N, then filter: fewer may be left). A TOP filter doesn't sort: add `sortPriority`. Or sort, and set `rowLimit` and `expect.maxRows` to N: every filter then comes first.

Three files in `content/src/` belong to the harness; the Builder never edits them:

| File | What it is |
|---|---|
| `dataLayer.js` | Copy of `tools/app/dataLayer.js`. The only file that may call `queryAsync` or `readMetadataAsync`. Gives the app `getData("<name>")`, a promise of the rows |
| `queries.js` | `queries.json` as a script, because a packaged app can't fetch its own files |
| `tableau.extensions.*.js` | Tableau's library, from the scaffold |

`npx tsx tools/data-layer.ts install --run <run-id>` writes the first two, and the Data Gate rewrites `queries.js` whenever `queries.json` changes. The Builder runs `install` straight after the scaffold, before `queries.json`: it also puts `queries.js` and `dataLayer.js` in `index.html` straight after Tableau's library (if the library is not the first script, it changes nothing and says so), and moves each script `index.html` loads that calls `queryAsync` or `readMetadataAsync` (the scaffold's starter) to `runs/<id>/tmp/starter/`, leaving a two-line stub. Running it again changes nothing more. `index.html` loads the library, `queries.js`, `dataLayer.js`, then the app's own scripts.

On every load `dataLayer.js` refuses a query that breaks `expect` (`uniqueKey`, `minRows`, `maxRows`), returns no rows (unless `minRows` is 0), fills its own `rowLimit` without being a sorted top N, sets `disaggregate` without `allowDisaggregate`, or uses an amount with no `function`. It then sets `data-app-state="error"` and shows the message. With `maxRows` set it asks for one row more, so a result that was cut short fails instead of looking complete.
