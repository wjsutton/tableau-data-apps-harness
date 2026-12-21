# Data Apps and Extensions

A data app (a worksheet app built on the Extensions API) or a viz extension stores an extension on the worksheet instead of normal Rows, Columns and Marks content. A dashboard extension sits in its own dashboard zone. The workbook XML holds no mark type, fields or formatting for what the app draws, so XML-based sharpening sees an empty sheet. The screenshot can still show the app. This file says how to find these zones, what changes in each domain, and what to tell the user. The rule behind all of it: skip what doesn't apply, keep what still works, say what wasn't checked, never guess.

***

## Detection (Workbook Scan only; stop at the first rung that works)

1. **Extension list.** Call `get-workbook-extensions` once, in the Phase 1 batch. Record each extension, the worksheet or dashboard it belongs to, and, if the output says so, whether it is packaged in the workbook or loaded from a web address. A worksheet listed here is a **data app sheet**, and a zone holding it is a **data app zone**. A dashboard listed here **has a dashboard extension**, and the zone holding it is an **extension zone**.
2. **Sheet contents.** If that tool is unavailable, fails twice, or returns nothing that names a sheet, use the `get-xml` (`kind: worksheet`) reads from Phase 1. A worksheet whose XML refers to an extension (a manifest, extension id or package name) and has none of its own fields on Rows, Columns or the Marks card is a **possible data app sheet**. A zone in the `get-xml` (`kind: dashboard`) read that refers to an extension the same way is a **possible extension zone**.
3. **Can't tell.** If neither rung settles it, a worksheet zone whose sheet XML read succeeded but shows no fields on any shelf is **content not readable**. It may be a data app, an extension or an unfinished sheet. Never call it empty.

In Image Only mode no XML is read, so detection doesn't run. If the user says a zone is a data app, apply the table below to it.

***

## What changes for these zones

| Domain or step | Data app zone or extension zone (including possible ones) | Content not readable |
|---|---|---|
| Phase 0 screenshot | Still taken. If the app rendered in Desktop, it shows in the capture and is valid visual evidence. | Same. |
| Domain 1 Audience Adaptation | Still scored. A visible app counts as one chart in the chart count; judge its complexity from the image only. | Same. |
| Domain 2 Message Alignment | Still scored. The zone is never an empty or unused zone, even if the app looks blank in the screenshot. | Not downgraded as an empty zone. Listed as not checked. |
| Domain 3 Chart Usage | Scored from the image only. XML mark-type verification is not applicable, so the "trust the XML for mark type" rule doesn't apply. Never route it to `chart-swap-advisor` or `worksheet-builder`. If the app isn't visible in the screenshot, leave it out of the chart count and say so. | XML mark-type verification not checked. Score from the image, confidence no higher than Medium. |
| Domain 4 Layout and Hierarchy | Still scored. Zone position, size and nesting still come from the dashboard XML. Not an empty zone. | Same. |
| Domain 5 Color and Typography | Scored from the image. The app's colors and fonts live in the extension, so the fix is made in the app, not through Format in Desktop. Not routed to `format-drift-scanner`. | Scored from the image. |
| Domain 6 Accessibility | Scored from the image (contrast estimates). The fix is made in the app. | Scored from the image. |
| Domain 7 Interactive-Design Signals | Controls drawn inside the app are scored from the image only. XML cross-reference (filter actions, parameter references) doesn't cover what happens inside the app, so never call a gap from XML alone. | Image only. |
| Ethics gatekeeper | Still runs on image evidence. Never infer the app's logic or filters; they aren't in the workbook. | Same. |

**Coverage and gates.** Not-applicable XML checks on data app zones never make a domain UNSCANNED, never fail V1, and never make the run partial. A content-not-readable zone is "not checked" for XML mark type: say so in the Domain 3 rationale and on the Data apps line. Record data apps, the not-applicable checks and any not-checked zones in the handoff `notes`. Leave data app sheets out of `route_to_chart_swap_advisor_per_chart` and `route_to_worksheet_builder_per_chart`.

***

## What to tell the user

Tier A, one line under the Overall line (after any ethics or drift banner), only when a data app or extension (or a possible one) was found:

`Data apps: "{sheet}", "{dashboard}" extension ({packaged in the workbook | loaded from a web address | source not known}). Scored from the screenshot only; workbook XML checks don't apply.{ Not checked: "{sheet}" (content not readable).}`

Say how they were found when it wasn't the extension list: "(possible, from sheet contents)" or "data apps could not be confirmed". An extension that couldn't be matched to a zone is named with "sheet not identified". Tier B repeats the line in the header block.

Recommendations that touch an app say the fix is made in the app, not in Desktop.

**Publish facts (only when the post-delivery routing points to publishing, or the user asks):**

- How an app renders after publish isn't checked here. `publish-readiness` covers it.
- Packaged data apps go to Tableau Cloud in a packaged workbook (.twbx), which carries the app files. As of 2026-12-15, packaged extensions are a Tableau Cloud beta and don't work on Tableau Server.
- If the site doesn't support them, Cloud replaces each app with a text box reading "Embedded extension removed when workbook was downgraded."
- Check by opening the published workbook in a browser. Thumbnails don't show apps.
- If an app doesn't render, the site admin may need to allow the extension package. Viewers need access to the data source each app queries. Extensions loaded from a web address must be allowed in the site's extension settings.
- For packaged apps, use the publish-packaged-extension skill if it's installed.

***

## Never

- Never call a data app sheet or extension zone empty, bare, blank, unused, broken, duplicate or scratch because it has no shelf fields, and never downgrade Domain 2 or 4 for it as an empty zone.
- Never take a mark type for a data app from the XML, and never route it to a chart-swap or rebuild.
- Never say an app or extension will be blank, broken or fine after publish.
- Never open, read or edit extension or package files. This skill is read-only.
