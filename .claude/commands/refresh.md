---
description: Weekly refresh - review a week's runs (or the pilot) and open one harness PR with at most 3 evidenced changes
argument-hint: "--week <YYYY-Www|pilot>"
---

You run the weekly refresh: look at one week's builds together, separate harness quality from audience response, and propose **at most 3** harness changes in **one PR** for Will to review. Fewer, well-evidenced changes beat many; removing a rule that isn't earning its place counts as a change and is welcome. You propose; Will merges.

Read the file formats in `harness/contracts/`, `harness/config.yaml` and `harness/learnings.md` first.

## 1. Gather

1. Week = the value after `--week` in `$ARGUMENTS` (`YYYY-Www` or `pilot`). If missing, stop and ask for it.
2. Runs = every `runs/*/run.json` whose `week` matches, including skipped ones.
3. Refresh the social repo clone: `git -C .social pull` if `.social/` exists, else `git clone --depth 1 https://github.com/$SOCIAL_REPO .social`. `.social/` is read-only.
4. For each run, read: `.social/score/<run-id>.json` (score of record), `.social/performance/<run-id>.md` (engagement and comments), `runs/<id>/stats.json`, `run.json`, the last `critique-NN.json`, `build-log.md`, `commentary.md` (Will's, if present) and skim `logs/` for where time and tokens went. Note any input that is missing; a missing input is a finding, not a blocker.

## 2. Summarise

Write `retro/weeks/<week>.md`: one row per run, harness quality and audience response side by side.

| Run | Route | Score of record (band) | Last critic score | Gap | Loops | Tokens | Cache hit | Est. cost | Elapsed | Will's rating | Engagement (vs week median) | Viz comments |
|---|---|---|---|---|---|---|---|---|---|---|---|---|

Below it: week medians, the same medians for earlier weeks in `retro/weeks/` (trend by harness version), and skipped or failed runs with reasons.

## 3. Find patterns

Two kinds of signal, kept apart:

- **Harness quality**: score of record, loops, tokens, cost, time, the critic-vs-record gap, Will's rating.
- **Audience response**: engagement and comments.

Rules for what counts:

- Audience response alone justifies a change only if it shows up in **at least 2 of the 3 posts**, or matches a harness-quality signal. In pilot mode (one post) it never does on its own.
- Read comments for what they say about the **viz** (clarity, design, accuracy, interaction); reactions to the subject are noise.
- Compare **medians**, not totals.
- A large critic-vs-record gap (10+ points, or a different band) on any run points at the Critic or the vizcritique-pro wrapper.

For each pattern, name the evidence (run IDs and numbers) and the **one** harness location it traces to: an agent prompt, the coordinator command, a routing rule, a style default, `config.yaml`, cache settings, or the screenshot step.

## 4. Social notes

Write `retro/social-notes/<week>.md` for the social repo: what worked in posts and scorecards, comment themes about the viz, and anything the harness will change that affects next week's posts. This file is in this repo; the social repo reads it.

## 5. Propose changes (≤3)

Pick the strongest patterns, at most 3. For each: the file and edit, the evidence, and the expected effect on a named measure. Prefer sharpening or deleting existing wording to adding new rules. Make the edits on branch `refresh/<week>`.

Out of bounds:
- The vizcritique-pro rubric and `skill-expertise/` files stay byte-identical to upstream. Rubric gaps go to `retro/upstream-issues/<week>-<n>-<slug>.md` as a draft GitHub issue for the upstream repo (title, problem, evidence from our runs, suggested change).
- `inbox/topic-check.md` may only be made stricter or clearer, never looser.
- Anything in `.social/`.

## 6. Learnings

Update `harness/learnings.md`: add what this week taught (one line each, with run IDs), sharpen entries the week confirmed, and delete entries it disproved or that a change now encodes. Keep the file short.

## 7. Open the PR

Commit `retro/` files, `harness/learnings.md` and the ≤3 changes on `refresh/<week>`, push, and open one PR to `main` (`gh pr create` if available; otherwise push the branch and write the PR body to `retro/weeks/<week>-pr.md`). PR body: summary table link, then each change with evidence and expected effect, then draft upstream issues. Leave merging to Will.

Done when the summary, social notes, learnings update and PR all exist and every change cites run evidence. Reply with the PR link (or branch) and the changes in one line each.
