# Harness changelog

CI appends an entry for each merged PR and tags the next version (v1.0.0, v1.1.0, v1.1.1). A merged PR is a round of weekly improvements or user feedback and bumps the minor version. A PR labelled `patch` bumps the patch version. The entry is the `## Changelog` section of the pull request, or its title.

## v1.2.0 — 2026-12-29

PR #6, merged 2026-12-29: v1.2.0: rival concepts, a Svelte story kit and a blind Critic panel

- **Svelte story kit.** New apps are written in small Svelte files, with ready-made parts for scrolling and stepped stories.
- **Rival concepts.** Three sketches on the real data compete before any app code is written.
- **Blind panel.** Three Critics, one of them on Opus, use the app and score each loop. The median counts.
- **Readers, a Checker and triage** find what trips a reader or isn't true, and give the Builder one fix plan.
- **Component skills.** Thirteen `viz-*` skills for choosing and building charts, scroll stories, maps, quotes and more.
- **Dashboards and interactive maps.** New, and not yet used in a build.
- **Style rules and a craft check** measure type, colour, words, overlaps and clipped text on every beat.
- **Checked quotes, title screens and four bundled Google fonts.**
- **Local loops.** The first two loops are tested on your computer before anything replaces the live app.
- **New examples:** Measles came back, and Clint Eastwood, piece by piece, with their workbooks and data. For the second, the harness found its own news, quotes and photos.
- **Slower and dearer:** 2.5 to 3 hours and about $50 a build. Set `critics: 1` and `opus_critics: 0` to spend less.
- **Needs** Node.js 20.19, 22.12 or 24, or a later release of one of them. Run `npm ci` after updating.

What the retro of 28 December 2026 found, and why the harness is set as it is:

- **A panel's score is good to about 2 points either way.** One build each way shows only a gap of 7 points or more, so small differences between versions mean nothing.
- **Weak builds were the problem, not the best one.** Fix plans patched a shared fault beat by beat, set real faults aside, and broke things after the last check. So a fix plan starts with the whole piece, only a low fault can wait, and the last checks follow the repairs.
- **One of three Critics runs on Opus** (`opus_critics: 1`). In a trial of five Critics on each model, Opus and Sonnet gave the same average score but noticed different faults. Haiku scored about 3 points higher and missed what readers see.
- **`score_noise` is 1.** At 3, most simulated runs shipped a worse last loop.
- **No build can reach `pass_threshold: 95` yet**, so every build uses all its loops. Nine in every domain is 90, and no Critic has given a 10.
- **`harness/first-build.md`** comes from the first-loop faults of four builds on two subjects. It is untested on others.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## v1.1.0 — 2026-12-22
- Remove the inbox topic check workflow (#3), merged 2026-12-22

PR #4, merged 2026-12-22: v1.1.0: story-first builds, with a Data Gate and an Accessibility Gate

- **Story first.** A Researcher and a Story Detective find what a reader would want to know before the design starts. Code works out every number behind a story again.
- **Data Gate.** An app's queries are checked on a local copy of the data, and its totals against the source. An app that fails can't be published.
- **Accessibility Gate.** Every state is checked against WCAG 2.2 AA, on desktop and phone. An app that fails can't be published.
- **The Builder tests its own live app** and fixes what it finds before the Critic scores it. It can't change the tests or their results.
- **Local tests.** `local-app.ts` runs an app on its real data without Tableau.
- **Better words.** The Builder edits out AI phrasing, and claims such as "only" and "never" have to be counted.
- **New commands and options.** `/detective` runs the story step alone. `/data-app <id> --test` builds without touching the live app.
- **Your own data files** are cleaned and described before a build uses them.
- **Scoring rubric** updated to VizCritique Pro 0.3.0, with Tableau's guidance for Data Apps. Scores from 0.1.0 aren't directly comparable.
- **Three example builds are in the repo**, under `runs/`, with their data files and workbooks. Transcripts and working files are left out.
- **Load target** is now 4 s for the app's own share, not 3 s. A missed speed target no longer causes another loop.
- **Needs** Claude Code 2.1.242 or later, and the Python packages `pandas` and `duckdb`.

PR #5, merged 2026-12-23: Share run 003, and the data for every example run

- Add The Twelve Days Bill as an example build, and share the data files and workbooks for every example run

## v1.0.0 — 2026-12-15
- First public release: agents, commands, stats hook, screenshot tool, CI, inbox topic check and intake in `/data-app` (add a viz or data file, then build).
- Fix retro findings (#1), merged 2026-12-15
- harness v1.0.0: semver tags, diagram as PNG, versions table (#2), merged 2026-12-15
