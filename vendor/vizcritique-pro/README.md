# VizCritique Pro (shared, unattended)

The critique and scoring package used by the Tableau Data App Harness (in-loop critic) and the social repo (score of record). It wraps the upstream `viz-critique-pro-studio` skill so it runs with no one at the keyboard. See PRD §9.

## What's here

| Path | What |
|---|---|
| `upstream/` | Byte-identical copy of `viz-critique-pro-studio` from `tableau/tableau-ai-utilities` (source path and commit in `UPSTREAM.json`). The rubric, weights, anchors and `skill-expertise/` files. |
| `UPSTREAM.json` | Repo, path, ref, commit SHA, tree SHA, licence, fetch date. |
| `LICENSE.txt`, `NOTICE` | Upstream Apache 2.0 licence (copied byte-identically) and our notice. |
| `VERSION` | Package version. Every critique records it as `vizcritique_version`. |
| `schema/critique.schema.json` | JSON Schema for the output: upstream `viz_critique_report/1` plus the harness fields (`score`, `band`, `ethics_cap_applied`, `fixes`, `previous_fixes_verified`, `regressions`). |
| `scripts/validate-critique.mjs` | Dependency-free validator: `node vendor/vizcritique-pro/scripts/validate-critique.mjs <critique.json>`. Exit 0 valid, 1 invalid, 2 usage/IO error. |
| `examples/critique-02.json` | A valid sample. |
| `.gitattributes` | `* -text` so Git never converts line endings (upstream files are CRLF and must stay byte-identical). |

The skill itself lives at `.claude/skills/vizcritique-pro/SKILL.md` in the consuming repo and loads `upstream/` by relative path. It changes five things:

1. Harness screenshots in Image Only mode with stitching. The whole canvas is a data app under upstream's `data_apps.md`, except that each chart the app draws counts as a chart and the app source, interaction checks and `.aria.yml` files are evidence too (0.3.0).
2. No confirmation steps.
3. JSON output, with `ten_looks_like`, `ceiling` and an `anchor_matched` that starts with the anchor's score in each domain (0.2.0). Rounding and bonus order are upstream's (0.3.0).
4. Fixes against Data App code; every gap a reader would notice is a fix or a `ceiling`, whatever the score (0.2.0).
5. Story-led anchors for a long-scroll Data App, which upstream doesn't have (0.2.0).

## Rules

- **Never edit `upstream/`.** It is replaced wholesale by the upstream sync (PRD §9), which compares it against `UPSTREAM.json`'s path at the new commit. Check it is still identical with `git hash-object` per file against `git ls-tree` upstream, or compare the folder's tree SHA.
- **Rubric feedback goes upstream** as GitHub issues on `tableau/tableau-ai-utilities` (for example, gaps when scoring Data Apps), not as changes to our copy.
- Wrapper changes (skill, schema, validator) bump `VERSION`. An upstream sync bumps it too, because scores can change.

## Where it's going

In v0.3 (PRD §14) this folder moves to its own repo and is pulled in as a git submodule at `vendor/vizcritique-pro/`, shared by the harness and the social repo, with one version number. Until then it lives here; keep everything it needs inside this folder plus the one skill file, so the move is a straight lift.
