# critique-NN.json

VizCritique Pro `viz_critique_report/1` (see `vendor/vizcritique-pro/`) plus:

```json
{
  "fixes": [{"id": "F1", "severity": "high|medium|low", "area": "<rubric area>",
             "location": "app/main.js:applyFilters", "issue": "...", "suggested_fix": "..."}],
  "previous_fixes_verified": [{"id": "F1", "status": "fixed|partial|not_fixed", "evidence": "..."}],
  "regressions": [{"description": "...", "severity": "high|medium|low"}]
}
```

Each entry in `domains` may also carry `ten_looks_like` (one line: what a 10 would be for this app) and `ceiling` (why no change would help this app's reader). The validator ignores both.

The `check-critique.mjs` hook checks the file each time the Critic saves it, and hands it any errors. It checks the format; that each scored domain's `anchor_matched` starts with the anchor's score or row (`9: Example 1.1`, `8-9: score table`) and the score is within half a point of it; and, in a `critique-NN.json`, that every domain below 10 has `ten_looks_like` and either a fix whose `area` is the domain or a `ceiling`, that `notes` has a `Headline check:` with `true` or `false`, and every domain that scores 1 or more below the latest earlier `critique-NN.json`. Such a domain needs a `regressions` entry whose `description` names it, or `No regression: <domain>: <why>` in `notes`. Top-level `score` (0–100), `band` and `ethics_cap_applied` (bool) must be present; the coordinator decides on those three. `score`/`band` must equal upstream's `overall_score`/`tier` (six upstream tiers). Upstream's own `ethics_cap_applied` object is renamed `ethics_cap` (`{triggered, cap_ceiling, raw_overall_score}`). `vizcritique_version` is required (PRD §9).

- Fix IDs: unfinished fixes keep their ID across loops; new fixes continue the numbering. `fixes` is `[]` when nothing is worth changing. `location` is relative to the run folder (`app/...`). `area` is one of the 7 rubric domains or "Ethics and Privacy". `fixes` may be `[]` when no app code is available (social repo scoring session).
- Failure: with no usable screenshot the critic writes no file and ends with `NO_CRITIQUE: <reason>`; the coordinator runs `vendor/vizcritique-pro/scripts/validate-critique.mjs` on the file and sends format errors back to the same critic once. A missing file, or one that still fails, is a failed loop.
- Schema: `vendor/vizcritique-pro/schema/critique.schema.json`.
