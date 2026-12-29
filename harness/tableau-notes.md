# Tableau notes: how Data Apps, VDS and the Tableau MCP really behave

The tools change, so every note says what it was seen on. Re-check a section when the pinned version in `.mcp.json` changes, and date what you re-check. Builds don't read this file: what they need is in the `build-data-app` skill.

## Versions

| Tag | Date | Tableau MCP | Tableau Cloud | Extensions API in the app |
|---|---|---|---|---|
| **A** | 15 Dec 2026, the marathon run | `@tableau/mcp-server` 8.2.4 | 2027.1.0 (20271.26.1209.0243) | not recorded |
| **B** | 18-19 Dec 2026, probes for v1.1.0 | 8.2.4 pinned, but **not used**: asked through the VDS REST API (3.31) and `queryAsync` in the live app | 2027.1.0 (20271.26.1209.0243) | 1.19.0 |

How sure each note is: **seen** (a log or reply shows it), **code** (read in the 8.2.4 source, not seen happening), **reported** (a Tableau document or script says so). Unmarked notes are **seen**.

## Queries (VDS): tag B

Same engine behind `query-datasource`, REST and `queryAsync`, but the MCP tool adds its own checks (next section).

- Tableau gives **every number the role MEASURE**, whatever it means: `mile_number` too. Say which numbers are categories in `queries.json`, `datasource.dimensions`.
- A measure with no `function` is not an error: it is **grouped by**, like a dimension.
- `disaggregate: true` gives one row per source record, even for a few descriptive fields: name, gender and place gave 7,315 rows, not 297 (A). This was the marathon's loop 3 bug.
- An aggregate with `disaggregate: true` returns the record's own value, still named `SUM(x)`.
- A grand total over no rows returns **no row**, not a row of nulls.
- `STDEV` and `VAR` are the sample versions.
- Result columns are named `FUNC(caption)`, or `fieldAlias` if given.
- `options` takes `disaggregate` and `rowLimit`. `maxRows` and `limit` give an `internal-error`. **Nothing says that a result was cut short**: ask for one row too many and see if it comes.
- An unknown function such as `MEAN` is refused with HTTP 400, code 400802, naming the field's path.
- A filter on an aggregate (`COUNT(name)` at least 2) keeps whole groups, like HAVING.

### Order of operations

Context filters, then TOP N, then every other filter (number filters included), then sort and `rowLimit`.

- Top 5 runners beside a plain "Male" filter gave 0 rows, because the top 5 were women. With `"context": true` on the gender filter it gave 5 men.
- `context` goes on the **other** filter, not on the TOP one.
- TOP: `{"field", "filterType": "TOP", "howMany", "fieldToMeasure": {"fieldCaption", "function"}, "direction": "TOP"|"BOTTOM"}`.
- A TOP filter's result is **not sorted**.

### Quota

100 queries an hour. Each `queryAsync` is one `POST .../vizql-data-service/query-datasource`. `readMetadataAsync()` adds none of those.

## Inside a Data App: tag B unless marked

- An app is a worksheet viz extension in a workbook. Its `.trex` asks for `full data`, min API version 1.11, up to 50 fields (A).
- Get data with `initializeAsync()`, then `workbook.getAllDataSourcesAsync()` or `worksheetContent.worksheet.getDataSourcesAsync()` (both work), then `ds.queryAsync(query, options)`. **`options` is a second argument.**
- `ds.id` is `sqlproxy.<random>`, **not the LUID**. `ds.name` is the published name: the only thing to bind by.
- `ds.readMetadataAsync()` gives `{data: [{fieldCaption, fieldRole, dataType, defaultAggregation, columnClass, fieldType, fieldName, logicalTableId}], extraData}`. REST `read-metadata` gives the same fields.
- Also on a data source: `getLogicalTablesAsync`, `getLogicalTableDataAsync`, `getLogicalTableDataReaderAsync`, `getUnderlyingDataAsync`, `getConnectionSummariesAsync`, `getActiveTablesAsync`, `refreshAsync`. Also on `extensions`: `settings`, `ui`, `workspaceContent`, `fetchAsync`, `createVizImageAsync`, `setClickThroughAsync`, `reportExtensionRenderComplete`. Not tried.
- **An app can't `fetch()` its own files** (its sandbox has a null origin), so ship JSON as a `.js` file (reported, `package_twbx.py`). `<script src="src/...">` works.
- Outside origins must be declared in the manifest, or the CSP blocks them (reported).
- Height in `vh` follows the embed, so each taller capture made the app taller: 1,675, 2,147, then 2,478 px (A). Changing the embed's height does not reload the app or send a query, so one load is enough to find the height that fits: the same app has a 70vh-like grid and fitted at 3,476 px, 1 query a load (20 Dec 2026; MCP 8.2.4 pinned but not used).
- One load reported an error and the next worked with no change. The cause wasn't captured (A).
- The app sits two iframes deep, inside the shadow root of `<tableau-viz>`. axe-core can be aimed at that frame alone, and needs no query of its own: two page loads cost 2 VDS queries in all. It found the same on the published marathon app as on the local copy (20 Dec 2026; MCP 8.2.4 pinned but not used).
- **Reloading only the app's frame doesn't start it again.** After `location.reload()` or Playwright's `frame.goto()` on the app's own frame, the page and `tableau.extensions` load, but `initializeAsync()` was still pending 33 s later, with no VDS query: Tableau answers the handshake once per frame it builds. The frame's URL was the same before and after (no one-time token in it). What does work is the embed's `viz.revertAllAsync()`: Tableau drops the app's frame and builds a new one, and the app was ready again in 4.7-5.4 s (5 tries), 4 VDS queries each, as many as a load, with nothing left of the last state. Loading the embed page again in the same browser context took 6.2-6.8 s (6 tries); a new context, 8.5-11.3 s (6 tries): the difference is the browser's cache of Tableau's files, not sign-in, which the embed token does on each load (21 Dec 2026; Tableau Cloud 2027.1, Embedding API `3.latest`, Extensions API `1.latest` in the app; MCP not used).
- A Data App loads only with an embed token. `get-view-image` can return Tableau's sign-in page as a valid-looking image (reported, `contracts.md`).

### Speed: tag A, one app, 5 loads each time

- Tableau's own load took 5.3-8.9 s before the app started. App files added about 1 s and API setup about 0.8 s.
- For the same payload, the first byte took a steady 0.47-0.59 s; receiving it took 1.5-10.9 s.
- 7,315 rows of 7 fields was 1,111 KB, about the size of the raw JSON, so it looks uncompressed. Field names repeat on every row: fewer fields and short aliases should help (not tested).
- **Not proven:** that unaggregated queries are faster. The run's log says so from p75, but the medians went the other way.

## Packaging and publishing: tag A

- `Packages/` must sit at the root of the `.twbx`, or publishing fails with `PackageValidationException` (reported).
- The app was 88 KB zipped. 302 KB of its 376 KB unzipped is Tableau's library, which the template already holds.
- `package_twbx.py` leaves out files and folders that start with `.`, and `__MACOSX`. Inside a kept folder, though, `Resources/.agents/` ships: anyone who can download the workbook can read it.
- `wire_datasource.py`'s output works once published, with no server or site in the XML.
- `requestedOrigins` must be one string with spaces; other shapes are ignored without a word (reported).

## Tableau MCP tools: tag A (8.2.4)

45 calls in the run; only 4 failed, all `query-datasource`.

### query-datasource

- Takes `{datasourceLuid, query: {fields, filters}, limit}` and gives `{"data": [{...}]}`. 1.4-4.0 s.
- `disaggregate` goes in a top-level `options` **beside** `query`. Inside `query` it is refused: `Unrecognized key: "options"`. (`disaggregate` accepted there: code.)
- It says a result was cut short only if you gave a `limit`: `mcp.resultInfo {returnedCount, truncated, truncationReason}`.
- A calculated field takes `fieldCaption` and `calculation`, with the aggregation in the formula and **no** `function`. Both together fail with `Invalid input`.
- An unknown key in a field gives the same vague `Invalid input`, with only the field's position. These are refused before reaching Tableau.
- FIXED LODs work, as a calculated field and in a filter.
- Filters that worked: SET (`values`, `exclude`), MATCH (`contains`), QUANTITATIVE_NUMERICAL (RANGE, MIN).
- `limit` without a sort is not a top N: the row order is arbitrary.
- **One call can cost several VDS queries**: it reads the metadata, then checks each SET or MATCH filter's values with a query of its own, unless `DISABLE_QUERY_DATASOURCE_VALIDATION_REQUESTS` is set (code). Not measured.
- A TOP filter beside dimension filters with no `context: true` gets a `MISSING_CONTEXT_ON_DIMENSION_FILTER` warning (code).

### Other tools

- `get-datasource-metadata`: `name`, `dataType`, `columnClass`, `defaultAggregation`. **No role**, unlike REST and `readMetadataAsync`. 2.3-6.1 s. `fieldNames` or `search` narrow it (code).
- `publish-datasource`: `{datasourceFilePath (absolute), name, projectId, overwrite}`. `.tds` or `.tdsx` only, not CSV or `.hyper` (code). 3.4 s, and it could be queried 6 s later. Off unless the `datasource-authoring` flag is on (`tools/tableau-feature-gate.cjs`). `contentUrl` is not the name: it gets a suffix from the publish time.
- `publish-workbook`: `{workbookFilePath, name, projectId, overwrite}`. 5.7-6.7 s. Overwriting keeps the LUIDs and URL. `overwrite: true` is fine on a first publish. The result already holds the view's LUID and URL, so `list-views` isn't needed for those. **`published` with no warnings doesn't mean the app works**: for a `.twbx` the warnings are always empty (code). Without `projectId` it goes to Personal Space (code).
- `scaffold-data-app`: takes only `datappName` (letters, digits, spaces, `.`, `_`, `-`). It returns a zip's path and a `postUnzip` plan, and creates nothing in your folder. It also gives the site's `allowedOrigins`.
- `list-projects`, `list-datasources`, `list-views`: filters such as `name:eq:Data App`; spaces need no quotes. 1.7-6.9 s.

### Data App in the live view (seen 2026-12-24, MCP 8.2.4, Tableau Cloud, the harness's test browser)

- `window.open` is blocked, so an outside link in an app does nothing. Show the address as plain text.
- A bundled muted MP4 and a WebM both failed to play (`NotSupportedError`). Cause not found: the test browser may lack the codec, so a real browser is untested.
- The app's own frame scrolls, not the outer page (frame 836, page 12074 on a phone), so `ScrollTrigger` and `IntersectionObserver` see the scrolling. A full-length screenshot stretches the frame and reads as "outer page".
- Classic scripts for GSAP 3.15.1 (with ScrollTrigger and SplitText) loaded from the package.
- Font files in the package failed to load inside Tableau; fonts embedded in the stylesheet raised no load error on the next live test (2026-12-27, MCP 8.2.4).
- An outside address, such as Google Fonts, needs two permissions: `requestedOrigins` in the app's `manifest.json`, and the site's own allow-list, which `scaffold-data-app` returns as `allowedOrigins`. A Google font needs both `https://fonts.googleapis.com` and `https://fonts.gstatic.com`. Neither has been on the list in any run so far, so a font by link is untested.
- A published Data App's phone width was 382 px where the local stand-in draws 390 px, so a chart label that fitted locally collided live (run 2026-12-27-004, MCP 8.2.4).

## Not tried yet

Date fields, nulls, parameters, browser storage, outside origins, file size limits, a spent quota's error, several data sources in one app, and a TOP filter through the MCP tool.
