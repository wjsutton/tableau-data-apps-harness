# Tableau Data App harness

This harness uses Claude Code to build Tableau Data Apps without anyone watching. Give it a Tableau Public viz to remake, or a dataset, and it builds an app, tests it, scores it, fixes it and publishes the best version to Tableau Cloud.

## Quick start

Once you have done the [setup](#set-up-your-computer), open Claude Code in this folder and enter one command:

```
/data-app https://public.tableau.com/app/profile/<author>/viz/<workbook>/<view>
```

`/data-app` adds the viz to the inbox, checks that the topic is safe to publish, builds the Data App and marks the inbox row `published` when it finishes. A build takes about 70 minutes, and uses about $15 of tokens at API prices. See [Example builds](#example-builds) for what comes out.

You can also give it your own data, or both:

```
/data-app path/to/data.csv --source https://where-it-came-from.org
/data-app <viz URL> --data path/to/data.csv --brief "Make it easier to compare years"
```

| You give it | The harness does |
|---|---|
| A Tableau Public URL | Remakes the viz. It downloads the original workbook, scores it, and builds something better from the same data. |
| A data file (CSV or TSV) | Builds a new app from the data. `--source` is optional, and gives the credit on the app. The file stays on your computer, unless you [share the run](#read-the-result). |
| A URL and a data file | Builds an app in the style of that viz, using your data. |

## Example builds

| Build | Version | Made from | Score by loop | Time | Cost (estimate) |
|---|---|---|---|---|---|
| [Marathon mile splits](runs/2026-12-15-001-marathon-mile-splits/handover.md) | v1.0.0 | A Tableau Public viz | 72, **86**, 32 | 3 h | $31 |
| [Old Meets Young](runs/2026-12-21-002-population-age-groups/handover.md) | v1.1.0, just before release | A data file | 81, 86, **88** | 1 h 11 min | $14 |
| [The Twelve Days Bill](runs/2026-12-22-003-twelve-days-christmas/handover.md) | v1.1.0 | A data file | 83, 87, **88** | 55 min | $12 |

The score in bold is the loop that was published. The costs are API list prices, not a bill. The builds had different data, and the first used an older version of the scoring rubric, so they don't show how much of the change came from the harness.

<img src="runs/2026-12-21-002-population-age-groups/screenshots/final/full.png" width="480" alt="Old Meets Young, the v1.1.0 example: a Data App about people aged 65 and over outnumbering under-5s">

Each example includes its workbook and its data:

| Build | Workbook | Data | Data credit and licence |
|---|---|---|---|
| Marathon mile splits | [.twbx](runs/2026-12-15-001-marathon-mile-splits/marathon-mile-splits.twbx) | [CSV](runs/2026-12-15-001-marathon-mile-splits/data/marathon_splits_clean.csv), [.tdsx](runs/2026-12-15-001-marathon-mile-splits/data/marathon_splits_clean.tdsx), [original .twbx](runs/2026-12-15-001-marathon-mile-splits/data/source/Book6_519.twbx) | [Will Sutton's Tableau Public viz](https://public.tableau.com/app/profile/wjsutton/viz/Book6_519/USA2012OlympicMarathon1MileSplits) of the USA Track & Field 2012 Olympic marathon trials. No licence recorded. |
| Old Meets Young | [.twbx](runs/2026-12-21-002-population-age-groups/old-meets-young.twbx) | [CSV](runs/2026-12-21-002-population-age-groups/data/population-by-age-group.csv), [.tdsx](runs/2026-12-21-002-population-age-groups/data/population-by-age-group.tdsx) | UN, World Population Prospects (2024), processed by Our World in Data (CC BY 4.0). The source was worked out from the file and is not fully confirmed. |
| The Twelve Days Bill | [.twbx](runs/2026-12-22-003-twelve-days-christmas/the-twelve-days-bill.twbx) | [CSV](runs/2026-12-22-003-twelve-days-christmas/data/twelve-days-christmas.csv), [.tdsx](runs/2026-12-22-003-twelve-days-christmas/data/twelve-days-christmas.tdsx) | [PNC Christmas Price Index 2026](https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html). Also shared as [#MakeoverMonday 2026 week 51](https://makeovermonday.vercel.app/dataset/twelve-days-of-christmas). Neither page states a reuse licence, and PNC's says all rights reserved. Not made or endorsed by PNC. |

Each workbook reads its data from a data source on Tableau Cloud, so it does not hold the data itself. To use one on your own site, publish the `.tdsx` there first, then point the workbook at it.

## What a build does

1. Prepares the data and publishes it to Tableau Cloud.
2. Reads about the subject, then finds the stories in the data that are worth telling.
3. For a remake, scores the original viz and lists its problems.
4. Writes a style guide and builds the Data App.
5. Checks the Data App's numbers and its accessibility, and fixes what fails. Only an app that passes both checks is published.
6. Measures its speed and tests its interactions. The Builder fixes what fails, before anyone scores it.
7. Scores the Builder's final version.
8. Fixes the problems the score found and repeats steps 5 to 7. A build has at most three loops.
9. Publishes the best version and writes a handover.

Each week the harness can also propose changes to itself in a pull request.

## Words in this document

| Word | Meaning |
|---|---|
| Build | One full run of the harness for one inbox item. |
| Loop | One cycle of build, test and score. A build has one to three loops. |
| Inbox | The queue of items to build: `inbox/index.md`. |
| Agent | A Claude process that does one job. |
| Run folder | All the files from one build: `runs/<run-id>/`. |
| PAT | A Tableau personal access token. It is a secret. |
| Connected app | A Tableau setting that lets the test tools open the Data App. It has a secret value. |

## How the harness works

![How the harness works, with the agent for each step on the left and the code it uses on the right. The Coordinator prepares the data, the Researcher and the Story Detective find the story, the Builder makes the app and must pass two Gates to publish it, the Builder tests the published app and fixes what it finds, then the Coordinator submits the Builder's final version to the Critic, who scores it. Fixes go back to the Builder for up to three loops, then the best version is published.](assets/harness-diagram.png)

Each row is one step: the agent on the left, the main code for that step on the right. A hook is a script that runs by itself when an agent does something, so the agent can't skip it. [Find a file](#find-a-file) says which folder each file is in. The editable source is `assets/harness-diagram.svg`.

| Agent | Job |
|---|---|
| Coordinator | It starts the other agents, writes the tests for the app, and submits the Builder's final version to the Critic once it has checked that version was tested. It decides when the loops stop. |
| Researcher | It reads about the subject on the web and writes what it finds, with a source for each claim. No other agent uses the web. |
| Story Detective | It decides what the public would want to know, and tests how far the data can be trusted. It writes the stories worth telling, with a number behind each that can be checked again. |
| Builder | It makes the style guide, then builds, publishes and tests the Data App. It can't change the tests or their results. It uses the corrections to improve the Data App. |
| Critic | It examines the screenshots, the test results and the code. It does not operate the Data App. |

For a remake, a Critic gives the original viz a score before the Builder starts.

The agents share work only through files in the run folder. The Critic does not see the notes of the Builder or the score of the original viz.

The weekly improvement writes lessons in `harness/learnings.md`. Builds never read that file. A lesson changes a build only after you merge the pull request.

## Targets

The harness aims for the highest score it can reach. It stops before loop three only when the Data App meets the first two targets below and all high and medium corrections are done. Speed is measured and reported, but a slow Data App does not cause another loop.

| Target | Value |
|---|---|
| VizCritique Pro score | 95 or more, out of 100 |
| Interaction tests | All tests pass |
| Query time | Less than 1 second |
| Load time of the Data App | Less than 4 seconds |

Load time leaves out the 5 to 6 seconds Tableau takes before the Data App starts. A build cannot change that.

Change the targets in `harness/config.yaml`.

## Set up your computer

Do these steps once.

1. Install Claude Code 2.1.242 or later, Node.js 20.12 or later, Python 3 and Git. On Windows, also install Git Bash.
2. Install the packages. This also turns on the checks that run before each commit:

   ```powershell
   npm ci
   ```

3. Install the test browser:

   ```powershell
   npx playwright install chromium
   ```

4. Install the Tableau Hyper API, and the two packages the Story Detective uses:

   ```powershell
   pip install tableauhyperapi pandas duckdb
   ```

5. Make a PAT in Tableau Cloud. Give it only the access it needs to publish to your project.
6. Make a connected app. Refer to "Make a connected app".
7. Set `cloud_project` in `harness/config.yaml` to your own Tableau Cloud project. The site comes from `.env`.
8. Make a file called `.env` in the top folder of the repository, with these settings:

   ```
   SERVER=<address of the Tableau Cloud site>
   SITE_NAME=<name of your Tableau Cloud site>
   PAT_NAME=<name of the PAT>
   PAT_VALUE=<value of the PAT>
   CONNECTED_APP_CLIENT_ID=<client ID>
   CONNECTED_APP_SECRET_ID=<secret ID>
   CONNECTED_APP_SECRET_VALUE=<secret value>
   ```

**CAUTION:** Do not commit the `.env` file. It contains secrets. Git ignores this file.

The settings in `.env` replace any `TABLEAU_*` settings on your computer. Commands you run in PowerShell do not see them.

## Make a connected app

A PAT cannot open a Data App, so the test tools use a connected app. Only a site administrator can set one up.

1. In Tableau Cloud, open **Settings**, then **Connected Apps**.
2. Select **New Connected App**, then **Direct Trust**.
3. Set the access level to your project.
4. Add `http://localhost:8765` to the domain allowlist.
5. Enable the connected app.
6. Generate a secret.
7. Copy the client ID, the secret ID and the secret value to your `.env` file.

## Build a viz or a dataset

Open a terminal in this repository, enter `claude`, then enter `/data-app` with a Tableau Public URL, a data file, or both. See [Quick start](#quick-start) for examples. `/data-app` does these steps:

1. Adds a `queued` row to `inbox/index.md` and copies any data file into `inbox/data/`. If the same source is already in the inbox, it uses that row.
2. Runs the topic check. The harness builds only topics that are not political or sensitive. If the check flags your item, `/data-app` shows the reason and a suggested neutral angle, and does not build it.
3. Runs the build. If the inbox holds several queued items, it asks which to build, then builds them one after another. With one item it asks nothing.
4. Reads the inbox row again. `published` means the build is complete, and `/data-app` gives you the run folder and the published address. `skipped` means it could not build, with the reason in the Notes column. `blocked` means it built, but no loop passed the Data Gate and the Accessibility Gate, so nothing was published.

Builds run in series, not in parallel. They share one `runs/.current` marker, one `Data App` workbook and one set of speed measurements, so two at once would overwrite each other.

The topic check runs inside `/data-app`, not on GitHub. If `ANTHROPIC_API_KEY` is in your environment, a script does it. Without the key, Claude screens the item itself against `inbox/topic-check.md`.

## Build from the queue

You can also fill the inbox yourself. The instructions are in `inbox/index.md`. Leave the **Topic check** column blank, then enter `/data-app` with no arguments to check and build what is queued. To build a particular row, add its ID, for example `/data-app 001`.

**CAUTION:** Run one build at a time. Two builds cannot share a PAT.

**CAUTION:** A build replaces the `Data App` workbook in your project. Each run folder keeps its own copy.

Use a terminal, not the Claude desktop app. If the desktop app has its own server called `tableau`, the harness cannot find its Tableau tools, and the build stops before it changes anything.

To start a build from a terminal and leave it, use this command:

```powershell
$env:HARNESS_UNATTENDED = "1"; $env:CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS = "0"; claude -p "/data-app" --model sonnet
```

The first setting stops Claude Code ending an unfinished build. The second removes a 10-minute limit. Without them a build can stop early.

To try a build without touching the live app, its data or the inbox, add `--test` to the ID of an inbox row: `/data-app 001 --test`. The harness then publishes only as `Data App test` and `<slug> test data`, and replaces the last test.

To protect other names as well, list them in `HARNESS_PROTECT`, separated by semicolons. The harness then refuses to publish under those names, in any build:

```powershell
$env:HARNESS_PROTECT = "Sales App;sales data"
```

**CAUTION:** Keep the laptop plugged in with the lid open until the build finishes. If the computer sleeps, the build stops and the tests fail.

## Read the result

Open the run folder. Read these files first:

| File | Contents |
|---|---|
| `handover.md` | The result, the findings and the open problems. |
| `handover-check.md` | The check of each claim in `handover.md`. |
| `run.json` | The scores, the stop reason and the address of the Data App. |
| `critique-NN.json` | The score and the corrections for each loop. |
| `loop-log.md` | The speed, the test results and the review for each loop, in one file. |
| `performance-NN.json` | The full speed measurements for each loop. |
| `screenshots/final/` | Images of the published Data App, and the test results. `full.png` in `loop-01/` to `loop-03/` beside it shows the app after each loop. |
| `<slug>.twbx` | The published workbook. |

Run folders stay on your computer: Git ignores them, apart from the [example builds](#example-builds). To share another, read it first, then add a line for it under `runs/*` in `.gitignore`. Its data is shared too, so check that you may publish it. Its transcripts (`logs/`), working files (`tmp/`), copies of other people's vizzes and all but the full-page screenshot of each loop are still left out.

## Versions

This release is v1.1.0. Each round of weekly improvements and user feedback is one pull request, and merging it adds a minor version (v1.1.0, v1.2.0). A pull request with the label `patch` adds a patch version instead (v1.1.1), for a fix between rounds. Change the major version by tagging by hand.

A tag is a fixed label on one commit. A release is the GitHub page for that tag, with notes on what changed. Each version has one of each. When a pull request merges, the `tag-on-merge` workflow adds the tag, the entry in `harness/CHANGELOG.md` and the release. The entry is the `## Changelog` section of the pull request, or its title if there is none. Never give a branch the same name as a tag, because Git then cannot tell them apart.

To run an earlier version beside this one:

1. Put that version in its own folder:

   ```powershell
   git worktree add ../harness-v1.0.0 v1.0.0
   ```

2. In the new folder, do steps 2, 7 and 8 of [Set up your computer](#set-up-your-computer). It needs its own packages, settings and `.env` file.
3. Open a terminal in the new folder, enter `claude`, then enter `/data-app`.

**CAUTION:** Both versions publish to the same `Data App` workbook in Tableau. Do not run them at the same time.

`harness_version` in each `run.json` says which version built that run.

The table shows how each version scored, as an average across the builds of a week. To run the weekly improvement, enter `/refresh --week <YYYY-Www>`.

| Version | Weeks | Builds | VizCritique Pro score (target 95+) | Interaction tests passed | Query time (target under 1 s) | App load time (target under 4 s) |
|---|---|---|---|---|---|---|
| v1.0.0 | 2026-W51 | 1 | 86 | 21 of 22 | 4.51 s | 6.49 s |
| v1.1.0 | 2026-W52 | 2 | 88 | 100 of 100 | 0.83 s | 3.32 s |

## Test the harness

Run these commands after you change the harness:

```powershell
npm run typecheck
```

```powershell
npm test
```

```powershell
node scripts/ci/validate-config.mjs
```

## Find a file

To change the harness, start with [the component map](harness/components.md). It lists every tool, hook and script, with what it does and who runs it.

| Path | Contents |
|---|---|
| `.claude/commands/` | The instructions for adding and building items (`data-app.md`) and for the weekly improvement (`refresh.md`). |
| `.claude/agents/` | The instructions for the Researcher, the Story Detective, the Builder and the Critic. |
| `.claude/skills/build-data-app/` | The instructions to build and publish a Data App. |
| `.claude/skills/humanizer/` | Takes the AI habits out of the app's text. The Builder uses it. By Siqi Chen, MIT licence: [blader/humanizer](https://github.com/blader/humanizer). |
| `.claude/skills/vizcritique-pro/` | The instructions to score a Data App. The scoring rules are in `vendor/vizcritique-pro/`. |
| `vendor/tableau-data-app/` | Scripts from Tableau. The Builder uses them to prepare a Data App, connect its data and make the `.twbx` file. |
| `.claude/hooks/` | Scripts that run by themselves: they limit what the agents can do, check each save and publish, and save the statistics of a build. |
| `.github/workflows/` | The checks and the automatic tasks in GitHub. |
| `harness/contracts/` | The exact file formats and commands, one file per section. `harness/contracts.md` lists them. |
| `harness/config.yaml` | The targets and the limits. |
| `harness/learnings.md` | The lessons from earlier builds. The weekly improvement uses them. A build does not read them. |
| `inbox/` | The items to build, and their data files. |
| `runs/` | One folder for each build: its app, data, scores, checks and handover. Only the examples are in the repository. |
| `tools/` | The tools that add inbox items, package the data, run the two Gates, test the Data App and measure its speed. |
| `scripts/ci/` | The topic check, and the scripts that the GitHub tasks use. |
