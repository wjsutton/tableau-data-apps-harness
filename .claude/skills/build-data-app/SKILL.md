---
name: build-data-app
description: How to scaffold, wire, package and publish a Tableau Data App, and what the harness's tests need from its code. Use when the Builder writes app code, publishes a loop or republishes an earlier one.
---

# Build and publish a Data App

A Data App is a Tableau viz extension packaged inside a workbook (`.twbx`): a manifest plus HTML, JS and CSS. It reads the **published data source** at runtime through the Tableau Extensions API. There is no server-side code, and the front-end code holds no secrets: no PAT, tokens, credentials or private URLs.

The scripts in `vendor/tableau-data-app/scripts/` are Tableau's own. Run them with `python3` from the repo root, and use them instead of doing their steps by hand. Each one stops with a `✗` message and a non-zero exit rather than leave a broken workbook: fix what it names and run it again (for `apply_plan.py`, unzip a fresh copy first).

1. **Scaffold** (first build only) with `scaffold-data-app` (`datappName`: the app title from `data-profile.md`). It returns a template zip (`filePath`) and a `postUnzip` plan. Unzip it into the run's `app/` folder, save the `postUnzip` object unchanged as `tmp/plan.json`, then run `apply_plan.py <run>/app <run>/tmp/plan.json`. It makes the workspace `app/<App Name>/`. Keep the scaffold's file names and manifest format; the scaffold is the source of truth for structure. Note its `allowedOrigins` and keep every outbound request inside them. Then, before you write any file in `content/`, run `npx tsx tools/data-layer.ts install --run <run-id>`. It adds `src/dataLayer.js`, makes `index.html` load Tableau's library, `src/queries.js` and `src/dataLayer.js` in that order, and moves the starter's own script (it queries Tableau directly) to `tmp/starter/`, leaving a stub in its place. Without this, the Data Gate's save hook fails on the starter's code as soon as you save `queries.json`.
2. **Wire the data** (first build only) to the published data source named in `data-profile.md` (find it with `list-datasources`; check fields with `get-datasource-metadata`). Use `tools/csv_sql.py` to confirm the numbers the app will show. Write `tmp/datasource.json` with every field the app might query, because a workbook can be wired only once:

   ```json
   {"caption": "NAME", "repositoryId": "CONTENTURL from list-datasources",
    "fields": [{"name": "Profit", "datatype": "real", "role": "measure"},
               {"name": "Region", "datatype": "string", "role": "dimension"}]}
   ```

   Then run `wire_datasource.py "<run>/app/<App Name>/<App Name>.twb" <run>/tmp/datasource.json`.

   If the published app can't find its data source, replace what the script wrote with this form, which has worked on our site (`HOST` and `SITE` from the site's URLs), and log it:

   ```xml
   <!-- workbook level -->
   <datasources><datasource caption='NAME' inline='true' name='sqlproxy.harness' version='18.1'>
     <repository-location derived-from='https://HOST/t/SITE/datasources/CONTENTURL?rev=1.0' id='CONTENTURL' path='/t/SITE/datasources' revision='1.0' site='SITE' />
     <connection channel='https' class='sqlproxy' dbname='CONTENTURL' directory='/dataserver' port='443' server='HOST' server-ds-friendly-name='NAME' username=''>
       <relation name='sqlproxy' table='[sqlproxy]' type='table' />
     </connection>
   </datasource></datasources>
   <!-- inside the worksheet's <view>, in place of <datasources> and <datasource-dependencies> -->
   <datasources><datasource caption='NAME' name='sqlproxy.harness' /></datasources>
   ```

3. **Write the queries before any chart code.** Put every query the app runs in `content/queries.json`, by name. The format is in `harness/contracts/queries-json.md`:

   ```json
   {"datasource": {"luid": "...", "name": "<published name>", "dimensions": ["mile_number"]},
    "queries": [{"name": "splits",
      "fields": [{"fieldCaption": "name"}, {"fieldCaption": "mile_number"}, {"fieldCaption": "split_time_seconds", "function": "SUM"}],
      "expect": {"uniqueKey": ["name", "mile_number"], "controlTotals": ["split_time_seconds"]}}]}
   ```

   - Tableau calls every number a measure. List the ones that are categories (a mile marker, a year) in `dimensions`; give every other number a `function`, or Tableau groups by it.
   - Say what one row is with `uniqueKey`, and use `maxRows`, `controlTotals` and `rowsEqualDistinct` wherever they fit: they are what catches a wrong query.
   - If the run has a `data/card.json`, the Gate refuses sums that mean nothing. Filter out totals that sit beside their parts (`levels`), add a `stock` up at one time only, and never add up or average a `rate`: ask for the counts behind it, then divide in the app. `expect.allowMixed` with a reason is for the rare query that means to.
   - Ask for each view's own rows, never the whole file: one country in every year is 15 KB, every country in every year 3.5 MB.
   - Leave out `"disaggregate": true`. It returns one row per source record, even for a few descriptive fields: an app once counted 2,708 men where there were 111.
   - Top N: a TOP filter picks its N **before** the other filters, unless those say `"context": true`. Every filter beside a TOP filter must state `context`.

   The Data Gate writes `src/queries.js` from it each time you save. Then run `npx tsx tools/data-gate.ts --run <run-id> --tier 3`, as often as you need: it doesn't use up the loop's tries. Start the charts only when it passes.
4. **Write the app** in `app/`. Run `npx tsx tools/kit.ts install --run <run-id>` first and build on `Kit` (`harness/kit.md` says which part solves what). That gives a new app `app/<App Name>/story/`: write it there in Svelte, following the skill `svelte-story`, and it is built into one script. An older app without `story/` stays in plain JavaScript. It gets its data with `const rows = await getData("splits")` and nothing else: no `queryAsync`, no Tableau calls (`dataLayer.js` starts Tableau itself), no rows typed into the code, and no edits to the files `install` wrote. `index.html` loads Tableau's library, `src/queries.js`, `src/dataLayer.js`, then your scripts. If `getData` fails it has already shown the error and set `data-app-state` to `error`, so don't set `ready` after it.
   - **Fast.** Queries under `target_query_s` and the app's share of the load (files, API setup, query, drawing) under `target_app_s` (`harness/config.yaml`). Ask Tableau for the fewest rows and fields the first view needs, as one query where possible (a calculated field per column can return one row per item instead of one per measurement), and fetch the rest after drawing.
   - **Steady.** Nothing moves once the page has painted: give each section, chart and number its final height (or a `min-height`) in the HTML and CSS, before the scripts run or the data arrives. `local-app.ts` fails a layout shift (CLS) above 0.1, as `perf.ts` rates it.
   - **Testable.** Give every control an accessible name (`<label>` or `aria-label`): the screenshot tool works them by that name. `data-app-state` on `<html>` says `loading`, `ready` or `error`, so the tools know when the data has drawn: a Svelte app sets it already, a plain one must.
   - **True.** Every number the first screen states in words must be in `data-profile.md` or a Fact in `facts.json`; `local-app.ts` fails on any other. Numbers in charts and tables are data and don't count: text inside `svg`, `canvas`, `table`, `select`, `input`, `option`, `role="img"` or `role="figure"`, or in an element whose class or ID ends in `axis` or `legend` (`hist-axis`, `legend-items`). A bin label in an HTML button is words.
   - **Honest.** If a calculation leaves data out (such as stopped miles or outliers), say so next to every number, name or ranking it affects.
   - **Bars from zero.** A bar's length is its number, so its scale starts at zero, or at an average if it shows the gap from that. A range too narrow for that (4:43 to 5:50 a mile) wants dots or a line. Put `data-bar-value="<the number its length shows>"` on every bar, SVG or HTML: the Accessibility Gate blocks a publish if lengths and numbers aren't in proportion.
   - **Human.** Your instructions, "Words".
   - **Complete.** Handle loading, empty and error states.
   - **Accessible.** The Accessibility Gate blocks a publish on any of these, in every state and at phone width:
     - Text has at least 4.5:1 contrast (3:1 from 24px, or 18.66px bold), in charts and table cells too. `#767676` is the palest grey that passes on white. On coloured cells, use black or white, whichever has more contrast.
     - Marks have at least 3:1 against the background, by fill or outline. Marks faded only to show context need `data-a11y-context="<why>"` on them or their group, and the Critic judges the reason. The pale end of a heat map's colour scale is allowed.
     - Every chart has a name (`role="img"` and `aria-label`, or a `figure` with a `figcaption`; `role="group"` if parts of it take focus) and a text alternative: `aria-describedby` pointing at a sentence or two with what it shows, or a table of its data in the same section. Pop-up charts too. Keep both true when the chart changes. A canvas needs them all the more.
     - Controls are at least 24 x 24 px. A checkbox's label counts, so pad the label.
     - At 320 px wide the page doesn't scroll sideways. A box that does has `role="region"`, an `aria-label` and `tabindex="0"`.
     - `<html lang>`, a `<title>` and a name for every control, as axe-core checks.

     It only warns about colour used alone (label series directly, or name them in the legend) and colours that look alike to red-green colour-blind people. Fix those too: nobody after you gets the report.

     Settle the colours in `style-guide.md` first, not in the code: `npx tsx tools/palette-check.ts --run <run-id>` does the Gate's colour sums on the palette, and adds blue-yellow colour blindness. It reads the bullets under `## Colours`; each `#rrggbb` takes its role from the words just before it (page, background, panel or tint; text; rules, gridlines or borders, which it skips; focus; anything else is a data colour), or from a `Background:`, `Text:`, `Data:`, `UI:` or `Decoration:` at the start of the bullet. It names each failing pair with the nearest colour that passes. A colour you change in the code goes back into `style-guide.md` and through the check again.

   Try it with `npx tsx tools/local-app.ts --run <run-id>` before packaging. It runs the app's code on the published extract, on this computer, and reports page errors, any refused query, the layout shift on load, and what the Accessibility Gate would say. A query it "can't check locally" goes to Tableau and uses its hourly quota.
5. **Pass both Gates.** Fix what each names and run it again. If either says `STOP`, this loop has used its tries: don't package or publish, and reply with what still fails. Any change to the app after a pass, however small, needs both again.
   - **Accessibility Gate** first: `npx tsx tools/a11y-gate.ts --run <run-id>`. If `local-app.ts` has just passed the same app, it takes a second. `local-app.ts` uses up no tries, so get to `PASS accessibility` there.
   - **Data Gate**: `npx tsx tools/data-gate.ts --run <run-id>`. It checks the queries, then adds up their totals against the source.
6. **Save, then package.** Run `npx tsx tools/run.ts save-loop NN` (NN = the loop number in your prompt), which copies `app/` to `tmp/loop-NN/app/` so any loop can be republished later. If it says the loop has used its live tests, stop: don't package or publish, and reply as it says. Then `package_twbx.py "<run>/app/<App Name>" <run>/tmp/loop-NN/<slug>.twbx`. Everything under `Packages/` ships, so delete starter files the app doesn't use. Check each `⚠` warning: a credit link is fine, and Tableau's own library can set off the "secret-looking keys" one if you inline it.
   **In a local loop, go to step 8 next, then `npx tsx tools/local-shots.ts --run <run-id> --loop NN` in place of step 9.** It takes the Critic's pictures from the app on this computer: one per story beat, desktop and phone, and the critic set with its checks. Exit 3 means a check failed. Publish nothing, except loop 01's live smoke if `brief.ts` asks for it.
7. **Publish** only if `npx tsx tools/publish-check.ts --run <run-id> --twbx <that .twbx>` says OK. Use `publish-workbook`: `workbookFilePath` = that `.twbx`, `projectId` = the one in your prompt (if none, the `cloud_project` from `harness/config.yaml`, found with `list-projects`), `name` = `Data App` (`Data App test` if the run folder has a file called `test-mode`), `overwrite: true`. The fixed name is deliberate: the project holds one app at a time, so each publish replaces the previous app. Then find the published view with `list-views` and record its URL and LUID.
8. **Log** in `build-log.md`: one `## Loop NN` section, added with Edit after your loop's last test (loop 01: before `TESTS NEEDED` too). The coordinator reads it to write the app's tests: what changed, the queries you verified, each control's accessible name and options, every chart interaction (hover, click, tap, keys) and what it should do, the `.twbx` path, published URL, view LUID, and anything that failed and how you worked round it.
9. **Time and test** the live app straight after every publish, while nothing else is using Tableau. Two separate calls, each with a Bash `timeout` of 600000, and never piped through `tail`, which hides the exit code:
   - `npx tsx tools/perf.ts --run <run-id> --loop NN --view-url <url> --click "<main toggle>"`. `--click` needs a control that changes the view: the option that isn't selected when the app loads ("Women", if it opens on "Men"). For a dropdown, use `--select "<label>=<option>"`, with the option's exact words. If it says the control changed nothing or can't be worked, name another. If it fails otherwise, retry once, log it and carry on without timings.
   - `npx tsx tools/screenshot.ts --run <run-id> --loop NN --view-url <url> --filters runs/<run-id>/interactions.json`, plus `--all` in the last loop (`loop NN of NN`). Without it, it runs the critic set: the pictures the Critic needs and their checks (`local-app.ts` has run every entry). Exit 3 means a check failed but the images were written. If it says the computer slept, run it again: the failure isn't Tableau's or the app's. On any other non-zero exit, retry once, then log what it printed and say so in your reply.

   Then run `npx tsx tools/loop-log.ts --run <run-id>` and read `loop-log.md` (failed checks, and `query_time` and the app's share of the load against the targets) and the warnings in `screenshots/loop-NN/manifest.json`. Look at the images too. Tableau's own load (`tableau_load`) varies by 1-2 s and isn't the app's: no target covers it. Log the results and the control you timed in `build-log.md`.

**To republish loop NN:** publish `tmp/loop-NN/<slug>.twbx` exactly as in step 7 and log it. It needs no new passes: the ones it had still count.
