---
name: build-data-app
description: How to scaffold, wire, package and publish a Tableau Data App, and what the harness's tests need from its code. Use when the Builder writes app code, publishes a loop or republishes an earlier one.
---

# Build and publish a Data App

A Data App is a Tableau viz extension packaged inside a workbook (`.twbx`): a manifest plus HTML, JS and CSS. It reads the **published data source** at runtime through the Tableau Extensions API. There is no server-side code, and the front-end code holds no secrets: no PAT, tokens, credentials or private URLs.

The scripts in `vendor/tableau-data-app/scripts/` are Tableau's own. Run them with `python3` from the repo root, and use them instead of doing their steps by hand. Each one stops with a `✗` message and a non-zero exit rather than leave a broken workbook: fix what it names and run it again (for `apply_plan.py`, unzip a fresh copy first).

1. **Scaffold** (first build only) with `scaffold-data-app` (`datappName`: the app title from `data-profile.md`). It returns a template zip (`filePath`) and a `postUnzip` plan. Unzip it into the run's `app/` folder, save the `postUnzip` object unchanged as `tmp/plan.json`, then run `apply_plan.py <run>/app <run>/tmp/plan.json`. It makes the workspace `app/<App Name>/`. Keep the scaffold's file names and manifest format; the scaffold is the source of truth for structure. Note its `allowedOrigins` and keep every outbound request inside them.
2. **Wire the data** (first build only) to the published data source named in `data-profile.md` (find it with `list-datasources`; check fields with `get-datasource-metadata`). Use `query-datasource` to confirm the numbers the app will show. Write `tmp/datasource.json` with every field the app might query, because a workbook can be wired only once:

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

   The app then queries with `ds.queryAsync({fields: [...]})`, the same query shape as `query-datasource`.
3. **Write the app** in `app/`:
   - **Fast.** Queries under `target_query_s` and the app's share of the load (files, API setup, query, drawing) under `target_app_s` (`harness/config.yaml`). Ask Tableau for the fewest rows and fields the first view needs, as one query where possible (a calculated field per column can return one row per item instead of one per measurement), and fetch the rest after drawing.
   - **Testable.** Give every control an accessible name (`<label>` or `aria-label`): the screenshot tool works them by that name. Set `data-app-state` on `<html>` to `loading`, `ready` or `error`, so the tools know when the data has drawn.
   - **Honest.** If a calculation leaves data out (such as stopped miles or outliers), say so next to every number, name or ranking it affects.
   - **Complete.** Handle loading, empty and error states.

   Try it with `npx tsx tools/local-app.ts --run <run-id>` before packaging. It runs the app's code on the published extract, on this computer, and reports page errors and any refused query. A query it "can't check locally" needs `--datasource <LUID>` too, and uses Tableau's hourly quota.
4. **Package** with `package_twbx.py "<run>/app/<App Name>" <run>/tmp/loop-NN/<slug>.twbx` (NN = the loop number in your prompt; make the folder first), then run `npx tsx tools/run.ts save-loop NN`, which copies `app/` to `tmp/loop-NN/app/` so any loop can be republished later. Everything under `Packages/` ships, so delete starter files the app doesn't use. Check each `⚠` warning: a credit link is fine, and Tableau's own library can set off the "secret-looking keys" one if you inline it.
5. **Publish** with `publish-workbook`: `workbookFilePath` = that `.twbx`, `projectId` = the `cloud_project` from `harness/config.yaml` (look it up with `list-projects`), `name` = `Data App`, `overwrite: true`. The fixed name is deliberate: the project holds one app at a time, so each publish replaces the previous app. Then find the published view with `list-views` and record its URL and LUID.
6. **Log** in `build-log.md` (append a `## Loop NN` section), which the coordinator reads to test the app: what changed, the queries you verified, each control's accessible name and options, every chart interaction (hover, click, tap, keys) and what it should do, the `.twbx` path, published URL, view LUID, and anything that failed and how you worked round it.

**To republish loop NN:** publish `tmp/loop-NN/<slug>.twbx` exactly as in step 5 and log it.
