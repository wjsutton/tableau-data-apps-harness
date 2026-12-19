---
name: vizcritique-pro
description: Unattended VizCritique Pro. Scores a published Tableau Data App from harness screenshots against the upstream viz-critique-pro-studio rubric (7 domains plus ethics cap, deterministic scoring) and writes critique JSON (viz_critique_report/1 plus fixes, previous_fixes_verified, regressions) with fixes aimed at the app's code. Never asks questions. Use from the critic agent or a scoring session when given a screenshots folder or manifest.json.
---

# VizCritique Pro (unattended wrapper)

This skill is a thin wrapper. **The rubric is upstream's**, vendored byte-identically at `vendor/vizcritique-pro/upstream/` (paths below are relative to the repo root). Version: `vendor/vizcritique-pro/VERSION`. Output contract: `harness/contracts.md` → `critique-NN.json`; machine schema: `vendor/vizcritique-pro/schema/critique.schema.json`.

Never edit anything under `vendor/vizcritique-pro/upstream/`. If the rubric looks wrong for Data Apps, say so in `notes`; rubric feedback goes upstream as a GitHub issue, not into our copy.

## Step 0: load upstream

Read these before you score, in this order. They are the source of truth for everything this file does not override.

1. `vendor/vizcritique-pro/upstream/SKILL.md`: modes, multi-image stitching, genre detection, 7 domains and weights, ethics cap, locked scoring order, tiers, hard constraints HC#1 to HC#19, validation gate.
2. `vendor/vizcritique-pro/upstream/skill-expertise/rubric_evaluation_framework.md`
3. `vendor/vizcritique-pro/upstream/skill-expertise/ethics_privacy_gatekeeper.md`
4. Domain files: `audience_and_context.md`, `chart_selection_guide.md`, `layout_and_hierarchy.md`, `color_typography_accessibility.md`, `interactive_elements.md` (all in `upstream/skill-expertise/`).
5. `upstream/skill-expertise/scoring_tiers_and_tone.md`, `handoff_schema.md`, `validation_gate.md`.

Skip `report_template.md`: the Tier A chat summary and Tier B file are replaced by the JSON output below.

## Inputs (given by the caller, as file paths)

| Input | Required | Notes |
|---|---|---|
| Screenshots | yes | A folder such as `runs/<id>/screenshots/loop-NN/` (`*.png` + `manifest.json`), or a list of PNG paths. |
| `manifest.json` | if present | From `tools/screenshot.ts`; shape in `harness/contracts.md`, "Screenshots". Defines image order and which images are states. |
| Output path | no | Default: `runs/<id>/critique-NN.json`, with `NN` taken from the `loop-NN` folder. |
| `brief.md` | no | Scoring session only: title, route, credit, goal. |
| `style-guide.md` | no | Palette, type, layout rules. |
| `data-profile.md` and the CSV in `data/` | no | Only for checking numbers, names and rankings the app states. |
| Gate reports | no | `gates/data-NN-*.json` and `gates/a11y-NN-*.json`, the ones the caller names. For Accessibility: what was tested, what was let through, what couldn't be measured. |
| Previous critique | no | `critique-(NN-1).json`. |
| App source | no | Default: `runs/<id>/app/` (`.trex` manifest, HTML/JS/CSS). |

Do not read anything else in the run folder (build-log, loop-log, `scratchpad/`, `references/` unless you are scoring the original): the critique must stand on the published app as seen.

## What this wrapper changes (only these four things)

### 1. Harness screenshots, Image Only mode, stitched

- Never ask for an image. Use the screenshots given. `mode: image_only`, `mode_source: workbook_closed`, `xml_context_used: false`, `workbook_open_at_time_of_evaluation: false`. Include upstream's Image Only disclaimer string verbatim in `image_only_disclaimers`.
- Drop any image whose manifest `blank_check` says it is blank or half-drawn; list it in `run_metadata.tool_failures` as `screenshot:<file>`.
- **No usable image left:** upstream HC#4 applies. Do not fabricate. Write no output file and end with `NO_CRITIQUE: <reason>`.
- **One usable image:** upstream single-image rules apply unchanged, including HC#12 (aspect ratio taller than 2:1 → Domains 4 and 7 `"unscanned"` with a `reason`). Do not offer re-runs; note the limit in `notes`.
- **Two or more:** apply upstream Multi-Image Stitching (HC#12-MI) without the confirmation ask: the images are one dashboard, in manifest order (else filename order). Images with no `filters` and no `device` are canvas sections, stitched top to bottom. Images with `filters` or a `device` (phone) are **states of the same canvas**: use them as Domain 7 evidence (does the filter/action visibly work, is the state legible), and as evidence for other domains only where they show something the unfiltered canvas does not. Never treat them as separate dashboards (HC#2 does not fire). Add upstream's cross-seam caveat to `image_only_disclaimers`, and record each image with `role: section | canvas | state` in `inputs.screenshots`.
- `dashboard_name`: the app title as shown, else the brief's title. `dashboard_id`: the view LUID if the caller gives one, else `null`. `workbook_name`: `null`.
- `brief.md` counts as the user's statement for upstream purposes: stated audience (HC#9, `audience.stated: true`, mapped to upstream's `audience_type` values; a public/social audience is `External`), and a stated genre if it names one. `style-guide.md` counts as user-provided brand colours for upstream's brand-anchored palette check. Neither changes anchors or weights.
- No `brief.md` (in-loop critiques never get one): the audience is the public on social media, so set `audience.stated: true` and `External`, and `inputs.brief` to `null`.

### 2. No confirmation, ever

- Never ask a question or wait for input. Every upstream point where it asks (mode announcement, image request, dashboard pick, stitching order, file-save opt-in and path, "full breakdown in chat?", post-delivery routing offers) is skipped and its default taken.
- Upstream HC#13 (file save needs opt-in) is replaced: always write the output file. No Tier A chat summary and no Tier B Markdown file. Set `delivery` to `{tier_a_rendered: false, tier_b_saved: false, tier_b_file_path: null, tier_b_format: null}`.
- HC#17 / V5 drift sample: each critique is a fresh session on a new build, so set `drift_sample.detection_method: "not_applicable"`, `drift_detected: "not_applicable"`, other fields `null` / `[]`.
- HC#1 and HC#6 still hold: read-only (never edit `app/` or anything else; the only file you write is the output JSON), never invoke another skill.

### 3. JSON output

Write one JSON object to the output path: upstream `viz_critique_report/1` (field names and values exactly as `handoff_schema.md`, YAML rendered as JSON) **plus**:

| Field | Value |
|---|---|
| `vizcritique_version` | contents of `vendor/vizcritique-pro/VERSION` |
| `score` | same number as `overall_score` (post-cap) |
| `band` | same string as `tier` |
| `ethics_cap_applied` | boolean, same as upstream's `ethics_cap_applied.triggered` |
| `ethics_cap` | upstream's `ethics_cap_applied` object `{triggered, cap_ceiling, raw_overall_score}`, renamed because the harness contract uses `ethics_cap_applied` for the boolean |
| `inputs` | `{run_id, loop, screenshots: [{file, method, filters, role}], manifest, brief, style_guide, previous_critique, app_dir}`, `null` where not given |
| `fixes[]` | see 4 |
| `previous_fixes_verified[]` | `[{id, status: fixed|partial|not_fixed, evidence}]` for every fix in the previous critique; `[]` if none |
| `regressions[]` | `[{description, severity: high|medium|low}]`: things that were fine in the previous critique's evidence and are now worse; `[]` if none |

Scoring is upstream's, unchanged: anchor-first, locked order (Domains 1 to 7, weighted sum, ethics, cap, tier), weights, half-points, HC#18 genre and HC#19 primary-chart cap. Two points upstream leaves open, fixed here so scores are reproducible:
- Rare bonuses/penalties from `rubric_evaluation_framework.md` go into `raw_overall_score` before the cap (so the cap stays the ceiling and the last step); name each one in `notes`.
- `raw_overall_score` and `overall_score` are rounded half-up to whole numbers; `tier` comes from the rounded post-cap score. Put the unrounded weighted sum in `notes`.

Order of work, to keep each critique independent:
1. Score all 7 domains and run ethics from the screenshots (plus brief and style guide) **before** opening the previous critique or the app source.
2. Then read the previous critique: fill `previous_fixes_verified` and `regressions` from screenshot evidence. Never change a domain score after reading it.
3. Then read the app source to place `fixes`.
4. Write the file. Without a shell, stop there: the coordinator validates it. With one, run `node vendor/vizcritique-pro/scripts/validate-critique.mjs <output>`. Fix and re-run once if it fails (this is upstream's V1 to V4 gate). If it still fails, rename the file to `<output>.invalid.json` and end with `INVALID_CRITIQUE: <errors>`.

Final message (one line): `<output path> score=<score> band=<band> ethics_cap_applied=<bool>`.

### 4. Fixes target Data App code, not Tableau Desktop

Upstream recommendations are Desktop-manual steps or routes to Desktop skills. Here every actionable recommendation and every Critical/Warning ethics fix becomes a `fixes[]` entry against the app source:

```json
{"id": "F3", "severity": "high", "area": "Accessibility",
 "location": "app/styles.css:.axis-caption",
 "issue": "Axis captions ~2.8:1 on white, below WCAG AA 4.5:1.",
 "suggested_fix": "Set .axis-caption { color: #595959; }"}
```

- `location`: path relative to the run folder, starting `app/`, then `:` and a function, selector, element id or line: `app/main.js:applyFilters`, `app/index.html:#runner-filter`, `app/styles.css:.kpi`, `app/<name>.trex`. Only name files and symbols that exist in the app source you read. If no app source was given (e.g. a scoring session), leave `fixes` as `[]` and keep the advice in `top_recommendations`.
- `suggested_fix`: the concrete code change: the CSS rule, the JS change (scale domain starting at zero, sort before render, palette constant, ARIA attribute), the Extensions API call (`worksheet.applyFilterAsync`, `getSummaryDataReaderAsync`, parameter `changeValueAsync`, event listeners), or the `.trex` manifest field. Never a Desktop menu path.
- `area`: the upstream domain name, or `Ethics and Privacy` for ethics fixes.
- `severity`, by effect on the reader: `high` stops the reader getting the main point, misstates data, or is a Critical/Warning ethics fix or an HC#19 trigger; `medium` visibly costs clarity or polish; `low` is refinement, or an Info ethics observation.
- IDs: a previous fix that is `partial` or `not_fixed` is listed again in `fixes` with the **same id**. New fixes continue from the highest id in the previous critique (`F1`, `F2`, ...).
- Order by severity, then by estimated score impact. `top_recommendations` still follows upstream's per-tier cadence and tone.
- `rebuild_handoff_payload` keeps upstream semantics (`route_to_viz_planner: true` below 50) for the coordinator to read; the routed skills are not invoked.
