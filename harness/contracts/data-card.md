# Data card

`data/card.json` says what a data file holds and which of its numbers may be added up. `fresh` and `style-transfer` runs have one; other runs don't, and every tool then works as it did without cards. Types: `tools/lib/card.ts`.

```
python3 tools/clean_csv.py <file> --check
python3 tools/clean_csv.py <file> --out runs/<run-id>/data --name <slug> [--source "<web address or credit line>"]
```

`clean_csv.py` finds the encoding, the delimiter and the header row, names blank and repeated columns, turns a column per year into rows, reads thousands separators, `%`, one currency sign and signs for "missing" in columns of numbers, blanks those signs in columns of dates or of nothing else, and lists each change. What is ambiguous (`03/04/2026`, a column that mixes `$` and `£`) is left as text and reported, and so is any other column that is mostly numbers, or has whole numbers over 64 bits (long IDs). It also reports blanks in the time column. It refuses a file with no rows, no header or one column, or with more than 5% of its rows a different width (exit 1, with the reason). With `--out` it writes `source/<file>` (the original), `<slug>.csv` and the draft card.

```json
{"source": {"status": "supplied", "url": "https://datahub.io/core/working-age-population", "publisher": "UN DESA Population Division",
            "licence": "CC BY 3.0 IGO", "credit": "UN Population Division, World Population Prospects 2024"},
 "changes": [], "notes": [],
 "grain": ["location", "location_type", "year"],
 "time": {"field": "year", "forecast_from": 2024, "flag": {"field": "period", "value": "projection"}},
 "levels": {"field": "location_type", "total": "world", "adds_up": ["country"]},
 "measures": {"working_age": {"kind": "stock", "unit": "people aged 15 to 64"}, "dependency_ratio": {"kind": "rate", "unit": "per 100 aged 15 to 64"}},
 "avoid": {"workers": "working-age people"}}
```

- `source.status`: `supplied` (came with the file), `identified` (the Researcher recognised it, and nobody has confirmed it) or `unknown`. The first two need a `credit`.
- `changes`: what cleaning did. `notes`: the titles and notes found above and below the table.
- `grain`: the fields that name one row. `time.forecast_from`: the first value that is a forecast.
- `levels`: only if some rows are totals of others. `adds_up` lists the values of `field` that add up to `total` by themselves; groupings that overlap don't. `"rest"`: everything but `total`, for a "Total" row among the rows it totals.
- `measures.<field>.kind`: `stock` (a count at one moment: add across places, never across time), `flow` (a count over a period: add across both) or `rate` (a share, ratio or average: never add up or average).
- `avoid`: words the app must not use, and what to say instead.

Code drafts `source`, `grain`, `time`, `levels` and any `kind` it can tell from a name; the rest is `null`. The Story Detective checks and completes it (the coordinator, if the Detective is off or failed), and `check-facts.ts --story` fails until it is complete. The Data Gate uses it ("Data Gate", tier 2), `quality-facts.ts` leaves out totals that mean nothing, and `local-app.ts` lists words in `avoid` and a forecast with no label.
