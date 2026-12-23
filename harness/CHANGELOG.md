# Harness changelog

CI appends an entry for each merged PR and tags the next version (v1.0.0, v1.1.0, v1.1.1). A merged PR is a round of weekly improvements or user feedback and bumps the minor version. A PR labelled `patch` bumps the patch version. The entry is the `## Changelog` section of the pull request, or its title.

## v1.1.1 — 2026-12-23

PR #5, merged 2026-12-23: Share run 003, and the data for every example run

- Add The Twelve Days Bill as an example build, and share the data files and workbooks for every example run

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
- **Two example builds are in the repo**, under `runs/`, without transcripts, data or working files.
- **Load target** is now 4 s for the app's own share, not 3 s. A missed speed target no longer causes another loop.
- **Needs** Claude Code 2.1.242 or later, and the Python packages `pandas` and `duckdb`.

## v1.0.0 — 2026-12-15
- First public release: agents, commands, stats hook, screenshot tool, CI, inbox topic check and intake in `/data-app` (add a viz or data file, then build).
- Fix retro findings (#1), merged 2026-12-15
- harness v1.0.0: semver tags, diagram as PNG, versions table (#2), merged 2026-12-15
