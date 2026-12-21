# Tableau Public

## Tableau Public workbook

```
python3 tools/twbx.py all <Tableau Public URL> --out <dir>
python3 tools/twbx.py structure <file.twb> [--fields]
```

For the data step of a remake; no login or MCP server. `all` writes `<dir>/<workbook>.twbx` and `<dir>/unpacked/`, then prints one JSON object: `download` (title, author, URL, description), `unpack` (files, `main_twb_path`), `profile` (columns of every CSV, Excel, JSON and `.hyper` file; `csv` also holds `.tsv` and `.txt`, each with its `delimiter`, and `unsupported` lists every file it couldn't read, so check it before saying a workbook has no data) and `structure` (data sources, sheets, dashboards, actions, parameters, calculated fields with readable formulas). A data source with `"extract": false` and no file in `unpack` is a live connection. On failure it prints `{"success": false, "error": ...}` and exits 1, including when the author has turned downloads off. `python3 tools/twbx.py --help` lists the single steps.

`python3 tools/twbx.py to-csv <file.hyper> --out <file.csv>` writes the extract's biggest table as a typed CSV. Its column names are lower-case snake_case (`First Name` becomes `first_name`, a duration `Split Time` becomes `split_time_seconds`), so SQL over it, `tools/csv_sql.py` included, needs no quotes. The JSON it prints has `renamed` (`{original: new}`, only the names that changed), so credits and field captions can be traced back, plus `columns` (type, nulls, distinct, range or top values) and `warnings`.

## Tableau Public details

`tools/tableau-public.ts` calls the Tableau Public API (https://github.com/wjsutton/tableau_public_api, no login) before the design, so the Builder needs no Tableau Public tools:

```
npx tsx tools/tableau-public.ts --search "<words>" --out runs/<id>/scratchpad/tableau-public [--count 20]
npx tsx tools/tableau-public.ts --viz <url> --out runs/<id>/scratchpad/tableau-public/<original | n-slug> [--images <dir>]
```

- `--search` writes `search.json`: `{query, results: [{title, author, url, favourites, views, description}]}`.
- `--viz` writes `viz.json`: `{title, author, url, description, last_published, views: ["<sheet>"], style: {colours, fonts, sizes: [{value, uses}]} | null, style_note}`. `style` is read from the workbook; it is `null` if the author doesn't allow downloads or the file can't be read. It also saves `full.png`, the tiles and `manifest.json` (next section) to `--images`, or to `--out`.

Exit 1 if the viz, its details or its image can't be fetched.

## Original viz images

`tools/public-image.ts` saves a Tableau Public view:

```
npx tsx tools/public-image.ts --viz <Tableau Public URL> --out <dir> [--states states.json]
```

`tools/tableau-public.ts --viz` does the same as a run without `--states`, which must come first. It writes `full.png`, `tile-NN.png` (canvas sections, top to bottom) and `manifest.json`. With `--states` it opens the live view and adds one `state-<name>.png` for each entry, each from a fresh load:

```json
[{"name": "tooltip", "steps": [{"hover": [500, 900]}]},
 {"name": "women", "steps": [{"click": [790, 565]}, {"click": "Female"}]}]
```

A step is a `hover` or a `click`. Its target is `[x, y]` in `full.png` pixels, or the exact text of something on the page, such as a filter option. Marks and their labels can't be found by text, so use pixels. `manifest.json` entries are `{file, method: "view-image|playwright", filters: <steps or null>, blank_check, changed}`; `changed` is only on states. Exit 1 if a state failed (the others are still written). If the view itself doesn't load, it stops there: the states after it would each wait 90 s for the same view, so they count as failed.
