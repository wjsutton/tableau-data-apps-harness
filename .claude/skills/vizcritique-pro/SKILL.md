---
name: vizcritique-pro
description: Unattended VizCritique Pro. Scores a published Tableau Data App from harness screenshots against the upstream viz-critique-pro-studio rubric (7 domains plus ethics cap, deterministic scoring) and writes critique JSON (viz_critique_report/1 plus fixes, previous_fixes_verified, regressions) with fixes aimed at the app's code. Never asks questions. Use from the critic agent or a scoring session when given a screenshots folder or manifest.json.
---

# VizCritique Pro (unattended wrapper)

This skill is a thin wrapper. **The rubric is upstream's**, vendored byte-identically at `vendor/vizcritique-pro/upstream/` (paths below are relative to the repo root). Version: `vendor/vizcritique-pro/VERSION`.

Never edit anything under `vendor/vizcritique-pro/upstream/`. If the rubric looks wrong for Data Apps, say so in `notes`; rubric feedback goes upstream as a GitHub issue, not into our copy.

## Step 0: load upstream

Read these before you score, in this order. They are the source of truth for everything this file does not override.

1. `vendor/vizcritique-pro/upstream/SKILL.md`: modes, multi-image stitching, genre detection, 7 domains and weights, ethics cap, locked scoring order, tiers, hard constraints HC#1 to HC#19, validation gate.
2. `vendor/vizcritique-pro/upstream/skill-expertise/rubric_evaluation_framework.md`
3. `vendor/vizcritique-pro/upstream/skill-expertise/ethics_privacy_gatekeeper.md`
4. Domain files: `audience_and_context.md`, `chart_selection_guide.md`, `layout_and_hierarchy.md`, `color_typography_accessibility.md`, `interactive_elements.md` (all in `upstream/skill-expertise/`).
5. `upstream/skill-expertise/data_apps.md`: how a data app is scored (see 1 for where this wrapper differs).
6. `upstream/skill-expertise/scoring_tiers_and_tone.md`, `handoff_schema.md`, `validation_gate.md`.

Skip `report_template.md` and `examples.md`: the Tier A chat summary and Tier B file are replaced by the JSON output below.

## Inputs (given by the caller, as file paths)

| Input | Required | Notes |
|---|---|---|
| Screenshots | yes | A folder such as `runs/<id>/screenshots/loop-NN/` (`*.png` + `manifest.json`), or a list of PNG paths. |
| `manifest.json` | if present | Defines image order and which images are states. |
| Output path | no | Default: `runs/<id>/critique-NN.json`, with `NN` taken from the `loop-NN` folder. |
| `brief.md` | no | Scoring session only: title, route, credit, goal. |
| `style-guide.md` | no | Palette, type, layout rules. |
| `data-profile.md` and the CSV in `data/` | no | Only for checking numbers, names and rankings the app states. |
| Data Gate report | no | `gates/data-NN-*.json`, the one the caller names. |
| `user-asks.md` | no | What the user asked for. Settled: judge how well it is done. |
| The app in use | no | `tools/use-app.ts` and its pictures in `use-NN/<seat>/`: evidence for Domain 7 first, and for any domain a picture shows. |
| App source | no | Default: `runs/<id>/app/` (`.trex` manifest, HTML/JS/CSS). |

Do not read anything else in the run folder (build-log, loop-log, `scratchpad/`, `references/` unless you are scoring the original): the critique must stand on the published app as seen.

## What this wrapper changes (only these five things)

### 1. Harness screenshots, Image Only mode, stitched

- Never ask for an image. Use the screenshots given. `mode: image_only`, `mode_source: workbook_closed`, `xml_context_used: false`, `workbook_open_at_time_of_evaluation: false`. Include upstream's Image Only disclaimer string verbatim in `image_only_disclaimers`.
- Drop any image whose manifest `blank_check` says it is blank or half-drawn; list it in `run_metadata.tool_failures` as `screenshot:<file>`.
- **No usable image left:** upstream HC#4 applies. Do not fabricate. Write no output file and end with `NO_CRITIQUE: <reason>`.
- **One usable image:** upstream single-image rules apply unchanged, including HC#12 (aspect ratio taller than 2:1 → Domains 4 and 7 `"unscanned"` with a `reason`). Do not offer re-runs; note the limit in `notes`.
- **Two or more:** apply upstream Multi-Image Stitching (HC#12-MI) without the confirmation ask: the images are one dashboard, in manifest order (else filename order). Images with no `filters` and no `device` are canvas sections, stitched top to bottom. Images with `filters` or a `device` (phone) are **states of the same canvas**: use them as Domain 7 evidence (does the filter/action visibly work, is the state legible), and as evidence for other domains only where they show something the unfiltered canvas does not. Never treat them as separate dashboards (HC#2 does not fire). Add upstream's cross-seam caveat to `image_only_disclaimers`, and record each image with `role: section | canvas | state` in `inputs.screenshots`.
- `dashboard_name`: the app title as shown, else the brief's title. `dashboard_id`: the view LUID if the caller gives one, else `null`. `workbook_name`: `null`.
- `brief.md` counts as the user's statement for upstream purposes: stated audience (HC#9, `audience.stated: true`, mapped to upstream's `audience_type` values; a public/social audience is `External`), and a stated genre if it names one. `style-guide.md` counts as user-provided brand colours for upstream's brand-anchored palette check. Neither changes anchors or weights.
- No `brief.md` (in-loop critiques never get one): the audience is the public on social media, so set `audience.stated: true` and `External`, and `inputs.brief` to `null`.
- The whole canvas is a data app, as if the user had said so: apply upstream's `data_apps.md` table to it. Two differences, because the harness has the app's code and live checks and upstream's Desktop path does not: each chart the app draws counts as a chart (the app is the canvas, not one zone), and the app source, the manifest's interaction `checks` and the `.aria.yml` files are evidence beside the images (read only; never edit them). Add to `notes`: `Data apps: whole canvas. Scored from screenshots, the app in use, interaction checks and app source; no workbook XML read.`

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
| `inputs` | `{run_id, loop (text, "03"), screenshots: [{file, method, filters, role}], manifest, brief, style_guide, previous_critique, app_dir}`, `null` where not given |
| `fixes[]` | see 4 |
| `previous_fixes_verified[]` | `[{id, status: fixed|partial|not_fixed, evidence}]`. `[]` when you score; a separate verifying Critic judges the earlier fixes |
| `regressions[]` | `[]`, as above |

In each domain:
- `anchor_matched` starts with the anchor's score or row, then names it: `9: Example 1.1`, `8-9: score table`, `10: Story 3`. The score sits within half a point of it; if it doesn't, the app matches a different anchor: name that one.
- `ten_looks_like` (in a build critique, every domain below 10): one line on what a 10 would look like for this app.
- `ceiling` (only where the domain has no fix): why no change would help this app's reader.

Scoring is upstream's, unchanged apart from the calibration examples for a story-led app (5): anchor-first, Locked Scoring Order (Domains 1 to 7, weighted sum rounded halves up, any bonus or penalty, ethics, cap, tier from the post-cap score), weights, half-points, HC#18 genre and HC#19 primary-chart cap. `raw_overall_score` is upstream's `overall_pre_cap`; name each bonus or penalty in `notes`.

Order of work, to keep each critique independent:
1. Score all 7 domains and run ethics from the screenshots (plus style guide and user asks) **before** opening the app source.
2. Then read the app source to place `fixes`.
3. Write the file. Without a shell, a hook validates it as you save: fix what it names and write the file again. With one, run `node vendor/vizcritique-pro/scripts/validate-critique.mjs <output>`. Fix and re-run once if it fails (this is upstream's V1 to V4 gate). If it still fails, rename the file to `<output>.invalid.json` and end with `INVALID_CRITIQUE: <errors>`.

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
- IDs: `F1`, `F2`, ... from 1. Every critique is blind; `tools/merge-critiques.ts` renumbers the panel's fixes across loops.
- **Every gap a reader would notice is a fix, whatever the score.** This overrides upstream's recommendation cadence (`scoring_tiers_and_tone.md`: 0-1 recommendations at 90+, 2-3 at 80-89, and so on), which applies to `top_recommendations` only. Every domain below 10 has at least one fix with its name as `area`, or a `ceiling`.
- Order by severity, then by estimated score impact. `top_recommendations` still follows upstream's per-tier cadence and tone.
- `rebuild_handoff_payload` keeps upstream semantics (`route_to_viz_planner: true` below 50) for the coordinator to read; the routed skills are not invoked. The per-chart route lists stay `[]`: a data app's charts are never routed to a chart swap or worksheet rebuild (`data_apps.md`).

### 5. Anchors for a story-led Data App

Upstream's calibration examples are KPI dashboards, its Data Art anchors expect no controls, and `data_apps.md` says what evidence counts for an app but adds no anchors. None of them fits a **story-led Data App**: one long scroll, prose between the charts, a headline that states a claim, and controls the reader uses (a select, clicking or tapping marks, keyboard). For that kind of app, match each domain to these examples instead (`anchor_matched`: `10: Story 1`, `9: Story 1`, and so on), and write `Genre: Story-led Data App` in `notes`. They put upstream's own score rows into this shape of app: rows, weights, anti-patterns and caps are unchanged, and so is the bar. An app that falls short of the 9 by more than one minor gap scores lower, as upstream's rows say. Audience budget: upstream's External / Public row (30-90 seconds, 0-1 filters, 3-5 charts, pre-scoped).

A scroll story opens on a **title screen**: name, a hook that sells the story, one picture, the way down, no chart to read. Judge it as a title: would a stranger scroll? The headline to test for a true claim is then beat 1's heading. That the first chart comes next is not a fault.

| Story | 10 | 9 |
|---|---|---|
| 1 Audience | A public reader gets the answer in 30-90 seconds from the first chart; 3-5 charts, each one step of the story; one main control, set to a useful default; plain words throughout; caveats sit where they matter, method and full tables are folded away. | The same, with one minor mismatch: one block of method text or one extra chart to get past, or one term left unexplained. |
| 2 Message | The headline is a claim that is true as written, and the chart that shows it is on the first screen, or straight after a title screen: the point reads in 5 seconds. Every section heading states that section's finding; every section moves the claim on or tests it; nothing repeats or competes. | Reads in 10 seconds; one or two elements are off-message, or two claims near the top repeat each other. |
| 3 Chart | Each chart answers its section's question in the form upstream's taxonomy gives that question (line for time, sorted bar for ranking, dots or strips for distribution); charts compared side by side share scales; no anti-pattern at any tier, Info included. | One Info-tier issue or one minor mismatch, such as an axis that changes with the selection (disclosed) or one crowded label cluster. |
| 4 Layout | One column in story order (claim, evidence, the reader's own runner or item, caveats, credit). The main finding's chart is the largest thing on the first screen, or on the one after a title screen; each section is heading, chart, words; controls sit beside what they change; widths, rules and spacing line up the whole length; no section longer than its point needs. | One minor issue: one block off the grid, one competing element, or one over-long section. |
| 5 Colour and type | Style-guide palette; each hue means one thing in every chart, key and sentence; the highlight colour is kept for the selected or named item; every meaningful colour has a second channel (shape, label or text); one type ladder used the same in every section; keys and labels quieter than the data. | One or two minor drifts, such as a key heavier than the marks it explains, or a hue to learn where a direct label would do. |
| 6 Accessibility | Gates pass, and judged: each chart's text alternative states its finding and stays true after every control change; read in order, a screen reader meets the claim first; nothing needed is only on hover; everything that responds to a pointer responds to the keyboard and announces what changed. | One or two gaps, such as a selection change that isn't announced, or a long text alternative that buries its finding. |
| 7 Interaction | The story reads fully without touching anything. One main control (External budget), labelled, with a default and a visible reset; everything clickable looks clickable and says what it does; a mark that stands for people or items the reader may want to follow lets them follow it, with the same result as the control; plain tooltip labels; works by touch on a phone. | One or two minor gaps, such as one chart that counts things the reader can't reach from it, or a control that is hard to find from where it's needed. |

### 6. A dashboard Data App

`Form: dashboard` in the prompt: score with upstream's own calibration examples for KPI dashboards (`9: Example 4.1`), not the Story anchors, and write `Genre: Analytical Dashboard (Data App)` in `notes`. Weights, anti-patterns, caps and the bar are unchanged. Where an app differs from a workbook:

- **Audience budget**: upstream's row for the reader the Audience summary describes (Executive, Manager, Analyst, Operations), stated. Number tiles count as charts.
- **Message**: the claim to test word for word is the sentence under the name, as it opens and after two picks. A heading that a filter makes false is a `high` fix.
- **Layout**: one screen at 1440 x 900 with no page scroll. No arrangement is right in itself: judge whether size, order and closeness follow the reader's questions, and whether what they compare sits side by side. A long table scrolling in its own panel is not a fault. On a phone one scrolling column is right.
- **Interaction**: use the app: pick a mark, change each control, then Show all. Tiles, sentence, headings, charts and text alternatives must agree each time; one left behind is a `high` fix. What is picked is written out.
