# critique-NN.json

A loop's critique is a **panel**: `critics` blind Critics (`harness/config.yaml`) write `critique-NN-a.json`, `-b`, `-c` (the last `opus_critics` of them on Opus, the rest on Sonnet), a verifying Critic writes `verify-NN.json` (from loop 02), and `tools/merge-critiques.ts` makes `critique-NN.json` from them. In the merged file each domain is the entry of the Critic with the median score, `score` is worked out from those, `panel` lists each Critic's score, `panel_mean` is the plain mean of the panel to one decimal (compare loops and builds on that: `tools/compare-panels.ts`), and each fix has `seen_by`. An ethics cap needs most of the panel; from one Critic alone it becomes a `high` fix. `previous_fixes_verified` and `regressions` come from `verify-NN.json`: a fix it finds still open is listed again under its old ID. One it calls `partial` takes the `severity` it gives what is left, never a higher one, unless the new panel raised the fault itself: then the panel's counts.

`art-NN.json` is the Art Director's review of the same pictures (shape: `.claude/agents/art-director.md`). It has no score and never reaches a Critic.

**Critics use the app.** `tools/use-app.ts` runs `tmp/loop-NN/app/` on the run's own data and writes its pictures to `use-NN/<seat>/` (`a`, `b`, `c`, `verify`, `triage`). Every blind Critic takes the same tour, on desktop and phone, so scores stay comparable, then explores. A fix found that way has `found_by: "use"` and `steps`. The hook sends back a critique whose Critic didn't use the app on both.

`triage-NN.json` is the Checker's verdict on every open fix: `{"fixes": [{"id", "verdict": "now|park|reject", "why", "evidence", "same": ["F12"]}]}`. `now` costs the reader something; `park` is real but not worth the risk or the time, only a `low`, and never twice; `reject` needs a picture, a query or an ask as evidence, and `direction.md` is not one. `same`: other fixes that are the same fault, folded into this one, each kept whole under its `also`. `tools/triage.ts` applies it: `now` fixes stay in `fixes`, in triage's order; the rest move to `set_aside`, each with its `triage`. Nothing downstream asks for a fix set aside. A later panel raises it again? `merge-critiques.ts` marks the new fix `set_aside_before`. The score never changes. Never for a Critic.

**Owners and questions.** Each `now` has `owner`: `builder`, or `art-director` where something must be decided first (`decide-NN.md`). `needs` lists the questions a fix waits for. `questions`: `{"id": "Q1", "for": "researcher|will", "claim", "screen", "where"}`. `triage.ts` adds them to `claims.json`, one for the whole run, IDs running on:

`{"claims": [{...question, "verdict": "open|confirmed|contradicted|not_found|will", "say", "sources": [{"url", "opened"}]}]}`

The Researcher settles the open ones. `confirmed` and `contradicted` need an opened page that isn't Wikipedia. `triage.ts --answers` writes each into the fixes that need it; a claim on screen that no fix covers becomes a new fix, `high` if contradicted, `medium` if not found, none if `say` is `as it is`. The Critics do get `claims.json`: it has no loop, score or fix in it, and it stops them asking again.

`fix-plan-NN.md` is the coordinator's, for the next Builder: critique `NN`'s open fixes and regressions, each once, under the beat where the reader meets it. The same fault on two or more beats, or one mark with two meanings, goes under `whole piece` instead, once, and is done first: changing the marks to fix it is not a new idea. None? Leave it out. Never for a Critic.

```
## whole piece
Fixes: F83, F85, F88
Shared cause: no mark for "both", so two headings can't be counted
Decision: one mark rule, on every beat, key and tooltip

## company
Fixes: F44 (Repeat), F61, F74
Shared cause: name list under the phone ring takes the ring's room
Clash: Art Director cut names, Critics want them back. Decision: keep all five names
```

Settle a clash in this order: the user's ask, then what is true, then what the reader needs to read the chart (Critics), then look (Art Director). A heading or layout in `direction.md` gives way to a Repeat. Leave `Shared cause` or `Clash` out where there is none; say what to do only where agents disagree. Replacement words from the words check go in quotation marks, exactly as written: a shortened one once kept a fix open for three loops.

`fixes-NN.md` is loop `NN`'s Builder's answer to the critique before it: `| ID | fixed, unseen, left or void | pictures | what they show, or why |`. `fixed` names a desktop and a phone picture taken in this loop. `tools/tested-check.ts` checks it. Never for a Critic: it would tell them what was meant.

VizCritique Pro `viz_critique_report/1` (see `vendor/vizcritique-pro/`) plus:

```json
{
  "fixes": [{"id": "F1", "severity": "high|medium|low", "area": "<rubric area>",
             "location": "app/main.js:applyFilters", "issue": "...", "suggested_fix": "..."}],
  "previous_fixes_verified": [{"id": "F1", "status": "fixed|partial|not_fixed", "severity": "high|medium|low", "evidence": "..."}],
  "regressions": [{"description": "...", "severity": "high|medium|low"}]
}
```

Each entry in `domains` may also carry `ten_looks_like` (one line: what a 10 would be for this app) and `ceiling` (why no change would help this app's reader). The validator ignores both.

The `check-critique.mjs` hook checks each Critic's file each time the Critic saves it, and hands it any errors. It checks the format; that each scored domain's `anchor_matched` starts with the anchor's score or row (`9: Example 1.1`, `8-9: score table`) and the score is within half a point of it; and, in a `critique-NN.json`, that every domain below 10 has `ten_looks_like` and either a fix whose `area` is the domain or a `ceiling`, that `notes` has a `Headline check:` with `true` or `false`, and every domain that scores 1 or more below the latest earlier `critique-NN.json`. Such a domain needs a `regressions` entry whose `description` names it, or `No regression: <domain>: <why>` in `notes`. Top-level `score` (0–100), `band` and `ethics_cap_applied` (bool) must be present; the coordinator decides on those three. `score`/`band` must equal upstream's `overall_score`/`tier` (six upstream tiers). Upstream's own `ethics_cap_applied` object is renamed `ethics_cap` (`{triggered, cap_ceiling, raw_overall_score}`). `vizcritique_version` is required (PRD §9).

- Fix IDs: unfinished fixes keep their ID across loops; new fixes continue the numbering. `fixes` is `[]` when nothing is worth changing. `location` is relative to the run folder (`app/...`). `area` is one of the 7 rubric domains or "Ethics and Privacy". `fixes` may be `[]` when no app code is available (social repo scoring session).
- Failure: with no usable screenshot the critic writes no file and ends with `NO_CRITIQUE: <reason>`; the coordinator runs `vendor/vizcritique-pro/scripts/validate-critique.mjs` on the file and sends format errors back to the same critic once. A missing file, or one that still fails, is a failed loop.
- Schema: `vendor/vizcritique-pro/schema/critique.schema.json`.
