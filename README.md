# Tableau Data App harness

This harness uses Claude Code to build Tableau Data Apps without anyone watching. Give it a Tableau Public viz to remake, or a dataset, and it builds an app, tests it, scores it, fixes it and publishes the best version to Tableau Cloud.

## Quick start

Once you have done the [setup](#set-up-your-computer), open Claude Code in this folder and enter one command:

```
/data-app https://public.tableau.com/app/profile/<author>/viz/<workbook>/<view>
```

`/data-app` adds the viz to the inbox, checks that the topic is safe to publish, builds the Data App and marks the inbox row `published` when it finishes. In v1.2.0, expect 2.5 to 3 hours and about $50 of tokens at API prices: the last two took 2 h 31 min and $48, and 3 h 3 min and $54. v1.1.0 took about 70 minutes and $15. For a cheaper build with a less reliable score, set `critics: 1` and `opus_critics: 0` in `harness/config.yaml`. See [Example builds](#example-builds) for what comes out.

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
| [Measles came back](runs/2026-12-29-004-measles-came-back/handover.md) | v1.2.0, just before release | A data file | 87, 85, **88** | 2 h 31 min | $48 |
| [Clint Eastwood, piece by piece](runs/2026-12-30-005-clint-eastwood-career/handover.md) | v1.2.0 | A data file and a 30-word brief | 86, 86, **87** | 3 h 3 min | $54 |

The score in bold is the loop that was published. The costs are API list prices, not a bill. The builds had different data, and the first used an older version of the scoring rubric, so they don't show how much of the change came from the harness.

<img src="runs/2026-12-29-004-measles-came-back/screenshots/final/full.png" width="480" alt="Measles came back, the v1.2.0 example: the title screen of a Data App, over a grid with one square for each US state and year from 1928 to 2022, dark before the vaccine and pale after it">

Each example includes its workbook and its data:

| Build | Workbook | Data | Data credit and licence |
|---|---|---|---|
| Marathon mile splits | [.twbx](runs/2026-12-15-001-marathon-mile-splits/marathon-mile-splits.twbx) | [CSV](runs/2026-12-15-001-marathon-mile-splits/data/marathon_splits_clean.csv), [.tdsx](runs/2026-12-15-001-marathon-mile-splits/data/marathon_splits_clean.tdsx), [original .twbx](runs/2026-12-15-001-marathon-mile-splits/data/source/Book6_519.twbx) | [Will Sutton's Tableau Public viz](https://public.tableau.com/app/profile/wjsutton/viz/Book6_519/USA2012OlympicMarathon1MileSplits) of the USA Track & Field 2012 Olympic marathon trials. No licence recorded. |
| Old Meets Young | [.twbx](runs/2026-12-21-002-population-age-groups/old-meets-young.twbx) | [CSV](runs/2026-12-21-002-population-age-groups/data/population-by-age-group.csv), [.tdsx](runs/2026-12-21-002-population-age-groups/data/population-by-age-group.tdsx) | UN, World Population Prospects (2024), processed by Our World in Data (CC BY 4.0). The source was worked out from the file and is not fully confirmed. |
| The Twelve Days Bill | [.twbx](runs/2026-12-22-003-twelve-days-christmas/the-twelve-days-bill.twbx) | [CSV](runs/2026-12-22-003-twelve-days-christmas/data/twelve-days-christmas.csv), [.tdsx](runs/2026-12-22-003-twelve-days-christmas/data/twelve-days-christmas.tdsx) | [PNC Christmas Price Index 2026](https://www.pnc.com/en/about-pnc/topics/pnc-christmas-price-index.html). Also shared as [#MakeoverMonday 2026 week 51](https://makeovermonday.vercel.app/dataset/twelve-days-of-christmas). Neither page states a reuse licence, and PNC's says all rights reserved. Not made or endorsed by PNC. |
| Measles came back | [.twbx](runs/2026-12-29-004-measles-came-back/measles-came-back.twbx) | [CSV](runs/2026-12-29-004-measles-came-back/data/measles-came-back.csv), [.tdsx](runs/2026-12-29-004-measles-came-back/data/measles-came-back.tdsx) | [Our World in Data](https://ourworldindata.org/measles-vaccines-save-lives), from Project Tycho, CDC and the US Census Bureau (CC BY 4.0). A makeover of its heatmap, for #MakeoverMonday 2026 week 52. |
| Clint Eastwood, piece by piece | [.twbx](runs/2026-12-30-005-clint-eastwood-career/clint-eastwood-piece-by-piece.twbx) | [CSV](runs/2026-12-30-005-clint-eastwood-career/data/clint-eastwood-career.csv), [.tdsx](runs/2026-12-30-005-clint-eastwood-career/data/clint-eastwood-career.tdsx) | Wikidata (CC0) and [DLu/oscar_data](https://github.com/DLu/oscar_data) (BSD-2-Clause). The file does not say where its critic scores come from; the ones checked match Rotten Tomatoes. The harness found the photos on Wikimedia Commons: [credits and licences](runs/2026-12-30-005-clint-eastwood-career/references/photos/credits.json). Not made or endorsed by anyone named in it. |

Each workbook reads its data from a data source on Tableau Cloud, so it does not hold the data itself. To use one on your own site, publish the `.tdsx` there first, then point the workbook at it.

## What a build does

1. Prepares the data and publishes it to Tableau Cloud.
2. Reads about the subject, then finds the stories in the data that are worth telling.
3. For a remake, scores the original viz and lists its problems.
4. Decides whether readers need a story to read once or a dashboard to come back to. Chooses the components it needs (scroll, steps, small multiples, pictures and so on), and sketches three rival concepts on the real data. The Art Director picks one and says what a top score looks like for it.
5. Writes a style guide and builds the Data App, from a kit of story parts.
6. Checks the Data App's numbers, its accessibility and the general style rules, and fixes what fails. Only an app that passes both checks is published.
7. Measures its speed and tests its interactions. A first reader then lists every place someone would stumble, and a Checker lists what the last changes broke and any sentence that is false or could mislead. The Builder fixes it all, and a second reader checks the fixes, before anyone scores it.
8. Has three Critics use the app and score it, none of them told what came before. The Art Director names the one change that would lift it most.
9. Sorts the Critics' fixes, so that the Builder gets only the ones worth doing. Then the Builder makes the big change and those fixes, and steps 6 to 8 repeat. A build has at most three loops. The first two are tested on this computer, apart from one trial publish in the first, as `Data App test`. The third is published and tested live.
10. Publishes the best version, after putting back anything important it had lost, and writes a handover.

Each week the harness can also propose changes to itself in a pull request.

## Words in this document

| Word | Meaning |
|---|---|
| Build | One full run of the harness for one inbox item. |
| Loop | One cycle of build, test and score. A build has one to three loops. |
| Beat | One step of a story: one heading, and one thing the picture does. |
| Gate | A check in code that an app must pass before it can be published. There are two: Data and Accessibility. |
| Skill | Instructions that an agent reads when it needs them, in `.claude/skills/`. |
| Hook | A script that runs by itself when an agent does something. |
| Inbox | The queue of items to build: `inbox/index.md`. |
| Agent | A Claude process that does one job. |
| Run folder | All the files from one build: `runs/<run-id>/`. |
| PAT | A Tableau personal access token. It is a secret. |
| Connected app | A Tableau setting that lets the test tools open the Data App. It has a secret value. |

## How the harness works

![How the harness works, with the agent for each step on the left and the code it uses on the right. The Coordinator prepares the data, the Researcher and the Story Detective find the story, three Concept agents sketch rival ideas and the Art Director picks one. The Builder makes the app, must pass two Gates, and tests it. Two Readers and a Checker list what to repair, then three Critics score it without seeing earlier scores and the Art Director names the one biggest change. The Checker sorts the fixes, and those worth doing go back to the Builder, for up to three loops. Then the best version is published.](assets/harness-diagram.png)

Each row is one step: the agent on the left, the main code for that step on the right. A hook is a script that runs by itself when an agent does something, so the agent can't skip it. [Find a file](#find-a-file) says which folder each file is in. The editable source is `assets/harness-diagram.svg`.

| Agent | When | Job | Skills it starts with |
|---|---|---|---|
| Coordinator | All the time | The main Claude Code session. It starts the other agents, writes the tests for the app, checks that the version going to the Critics is the one that was tested, and decides when the loops stop. | None: it follows `data-app.md` |
| Researcher | Once, first. Again if a Critic asks what the data can't answer | It reads about the subject on the web and writes what it finds, with a source for each claim. No other agent uses the web. | None |
| Story Detective | Once, next | It decides what the public would want to know, and tests how far the data can be trusted. It writes the stories worth telling, with a number behind each that can be checked again. | None |
| Concept | Three at once | Each sketches one idea for the whole Data App on the real data, before any app code. | `component-selector`, `viz-chart-form` |
| Art Director | After the concepts, then after each loop but the last | It picks one sketch and writes the direction. Later it looks at the pictures and names the one biggest improvement. It never sees a score or the code. | `component-selector`, `viz-chart-form` |
| Builder | A new one for the design and for each loop | It makes the style guide, then builds, tests and publishes the Data App, and fixes it. It can't change the tests or their results. | `build-data-app`, `component-selector` |
| Reader | Two in each loop, before the Critics | It reads the app as the audience would, beat by beat, and lists where a reader stumbles. The second checks that the stumbles were fixed and that everything the user asked for is still there. It gives no score, and the Critics never see its list. | `viz-annotation`, `viz-explore` |
| Checker | Several in each loop | It lists what the last change broke, and tests every sentence against the data. After the Critics, it sorts their fixes: do it now, leave it for later, or reject it. It gives no score. | None |
| Critic | Three in each loop | It uses the Data App on a desktop and a phone, and examines the screenshots, the test results and the code. Two run on Sonnet and one on Opus. The middle score in each domain counts. None sees an earlier score. From the second loop, one more checks whether the last fixes worked. | `vizcritique-pro` |

For a remake, a Critic gives the original viz a score before the Builder starts.

The agents share work only through files in the run folder. The Critic does not see the notes of the Builder or the score of the original viz.

The weekly improvement writes lessons in `harness/learnings.md`. Builds never read that file. A lesson changes a build only after you merge the pull request.

**New here?** Read these in order: this page, one [example handover](runs/2026-12-22-003-twelve-days-christmas/handover.md), `.claude/commands/data-app.md` (the steps of a build), the file of any agent you are curious about in `.claude/agents/`, then [the component map](harness/components.md) before you change anything. `GLOSSARY.md` explains the harness's own words.

## What v1.2.0 adds

Each part below is there because of something that went wrong in earlier builds.

| Part | What it does for a build | Where |
|---|---|---|
| Svelte, D3 and SveltePlot | New apps are written in small files that a person can follow. See [The app's code](#the-apps-code-svelte). | `tools/app/svelte/`, skill `svelte-story` |
| Story kit | Ready-made parts for a story that scrolls or steps: a pinned chart, moving marks, colour keys, tooltips, phone layout, keyboard use and a still version. | `tools/app/kit/`, guide `harness/kit.md` |
| Component skills | `component-selector` helps an agent choose how to tell each part of the story. Thirteen `viz-*` skills then say when to use a component, when not to, and how to build it. An agent reads only the ones it chose. | `.claude/skills/` |
| Dashboards | One screen of linked numbers and charts, for people who come back to look things up. The skill gives principles, not a set layout: the reader's questions decide what goes where, and what each click changes. | `tools/app/svelte-dash/`, skill `viz-dashboard` |
| Interactive maps | Principles for maps that readers search, pick from or follow a route on, linked to a list or chart. No map code yet, and no build has used it. | skill `viz-interactive-map` |
| Rival concepts | Three sketches compete before any app code, so a weak idea costs little. | `concept.md`, `art-director.md` |
| Style rules | Type size, line length, colours, words and motion, measured as numbers on every beat. The Builder can break a rule if it writes down why. | `harness/style-rules.yaml`, `tools/style-check.ts` |
| Craft check | Finds overlaps, tiny or clipped text, dead space, and controls that change nothing. It advises and never blocks. | `tools/craft-check.ts` |
| Fonts | Four Google fonts that go inside the app's stylesheet. Tableau blocks a link to Google Fonts unless the site's administrator allows its two addresses, so a linked font would be missing on most sites. | `tools/fonts.ts` |
| Checked quotes | A person's own words are shown only if the exact words are on the page they came from. | `tools/check-quotes.ts`, skill `viz-quote` |
| Readers and Checker | Find what trips a reader, what a change broke and what isn't true, before anything is scored. | `reader.md`, `checker.md` |
| Blind panel | Three Critics score each loop, and use the app instead of only looking at pictures. One Critic alone gave a score that moved too much. | `tools/use-app.ts`, `tools/merge-critiques.ts` |
| Triage | The Builder gets the fixes worth doing, not every fix. Questions the data can't answer go to the Researcher, or to you in the handover. | `tools/triage.ts` |
| Local loops | The first two loops are tested on your computer. The first is also published once, as `Data App test`, to find what breaks only inside Tableau. | `tools/local-shots.ts` |
| Final repair | If the best loop lost something an earlier one had, the Builder puts it back before the app is published. No Critic scores that change, and the handover says so. | `tools/loop-log.ts` |
| Humanizer | Takes the AI habits out of the app's text. | `.claude/skills/humanizer/`, by Siqi Chen, MIT licence |
| Token line | Tells each agent how much of its context it has used. | `.claude/hooks/token-line.mjs` |

Two more tools are for people changing the harness, and no build uses them. `tools/compare-panels.ts` says whether two builds' scores are far enough apart to mean anything. `tools/calibrate-critic.mjs` scores one saved loop many times, to see how steady the Critics are.

## The app's code: Svelte

[Svelte](https://svelte.dev) is a way to write a web page as small files, each holding its own words, drawing and logic. A build step then turns them into ordinary JavaScript. The harness uses the same main tools as [the starter that The Pudding publishes](https://github.com/the-pudding/svelte-starter) for its visual stories: Svelte 5, D3, SveltePlot and Vite. It takes none of The Pudding's code, fonts or page templates.

**Why use it.** Before v1.2.0 an app's story was one long `app.js`, which was hard for a person to pick up and edit. Now each file has one job. That is the reason for the change: in our trials it did not raise the score or make edits cheaper for the agents.

**Who does what**

| Part | Job |
|---|---|
| Svelte | Draws the page, and redraws only what changed. |
| D3 | Works out positions and scales. It never draws. |
| SveltePlot | Draws a standard chart, such as bars or lines, with its axes. |
| The story kit | Runs the scrolling, the pinned chart, the tooltip, the labels and the phone layout. |
| Vite | Packs all of it into one file. |

**Where to look in an app.** The files are in `story/`, inside the run's `app/` folder. Each new app starts as a small working story in this shape, and has its own `README.md` that says which file to open for which change.

| To change | Open |
|---|---|
| The words, or the order of the beats | `App.svelte` |
| The title screen | `Title.svelte` |
| Which picture a beat shows, or which marks stand out | `Chart.svelte` |
| What one mark looks like | `Mark.svelte` |
| One picture: its axis, notes and layout | `pictures/<Name>.svelte` |
| What a word such as "best" means in the data | `data.js` |

`main.js` starts the app. `lib/` belongs to the harness: leave it alone.

A dashboard starts from `tools/app/svelte-dash/` instead, with a file for each panel in `panels/`. Install it with `npx tsx tools/kit.ts install --run <run-id> --form dashboard`.

`Chart.svelte` holds the plan of the whole story, one line for each beat:

```js
const BEATS = {
  all: { Picture: Timeline, place: placeTimeline },
  best: { Picture: Values, place: placeValues },
};
```

A mark keeps its identity from beat to beat, so a reader sees the same dot move from the timeline to its value. A beat can also name a different chart for a phone.

**How it gets into Tableau**

```mermaid
flowchart LR
  A["story/<br>the files you edit"] -->|"tools/story.ts build"| B["content/src/story.js<br>story.css<br>one script, one stylesheet"]
  K["Story kit<br>kit.js, kit.css"] --> D
  Q["dataLayer.js<br>runs the queries, checks the results"] --> D
  B --> D["The Data App<br>packed as a .twbx"]
  D --> T["Tableau Cloud"]
```

Tableau runs a Data App in a sandbox that refuses JavaScript modules, so everything has to end up in one plain script. Edit the files in `story/`, never `story.js`. Then build it again:

```powershell
npx tsx tools/story.ts build --run <run-id>
```

The build names any file longer than 150 lines, and any file missing from the app's `README.md`. `story/` stays in the run folder and isn't in the published workbook.

Apps built before v1.2.0 stay in plain JavaScript. For a new app without Svelte, use `npx tsx tools/kit.ts install --run <run-id> --plain`.

## Targets

The harness aims for the highest score it can reach. It stops before the last loop (`max_loops`) only when the Data App meets the first two targets below and all high and medium corrections are done. Speed is measured and reported, but a slow Data App does not cause another loop.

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

1. Install Claude Code 2.1.242 or later, Node.js 20.19, 22.12 or 24, or a later release of one of them, Python 3 and Git. On Windows, also install Git Bash.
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

Run folders stay on your computer: Git ignores them, apart from the [example builds](#example-builds). To share another, read it first, then add a line for it under `runs/*` in `.gitignore`. Its data is shared too, so check that you may publish it. Its transcripts (`logs/`), working files (`tmp/`), copies of other people's vizzes, the pictures the Critics took while using the app (`use-NN/`) and all but the full-page screenshot of each loop are still left out.

## Versions

This release is v1.2.0. Each round of weekly improvements and user feedback is one pull request, and merging it adds a minor version (v1.1.0, v1.2.0). A pull request with the label `patch` adds a patch version instead (v1.1.1), for a fix between rounds. Change the major version by tagging by hand.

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
| v1.2.0 | 2026-W53 | 1 | 88 | 17 of 17 | 2.45 s | 5.42 s |

The v1.2.0 build ran just before the release, so its `run.json` says v1.1.0. It missed both speed targets.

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
| `.claude/agents/` | The instructions for the Researcher, the Story Detective, the Concept agents, the Art Director, the Builder, the Reader, the Checker and the Critic. |
| `.claude/skills/build-data-app/` | The instructions to build and publish a Data App. |
| `.claude/skills/component-selector/` | What award-winning data stories do, what to build for, and how to choose a story's components. Each component has its own `viz-*` skill beside it. The Concept agents, the Art Director and the Builder use it. |
| `harness/first-build.md` | What to get right in the first loop. The Builder reads it before loop 01. |
| `harness/style-rules.yaml` | The general rules of layout, type, colour, words and motion, as numbers. `tools/style-check.ts` measures them on every beat. |
| `.claude/skills/humanizer/` | Takes the AI habits out of the app's text. The Builder uses it. By Siqi Chen, MIT licence: [blader/humanizer](https://github.com/blader/humanizer). |
| `.claude/skills/vizcritique-pro/` | The instructions to score a Data App. The scoring rules are in `vendor/vizcritique-pro/`. |
| `vendor/tableau-data-app/` | Scripts from Tableau. The Builder uses them to prepare a Data App, connect its data and make the `.twbx` file. |
| `.claude/hooks/` | Scripts that run by themselves: they limit what the agents can do, check each save and publish, and save the statistics of a build. |
| `.github/workflows/` | The checks and the automatic tasks in GitHub. |
| `harness/contracts/` | The exact file formats and commands, one file per section. `harness/contracts.md` lists them. |
| `harness/kit.md`, `tools/app/kit/` | The story kit: scroll, moving marks, scales, labels and phone layout, ready to use in an app. |
| `.claude/skills/svelte-story/SKILL.md`, `tools/app/svelte/` | How a new app is written, and the small working story it starts from. See [The app's code](#the-apps-code-svelte). |
| `harness/config.yaml` | The targets and the limits. |
| `harness/learnings.md` | The lessons from earlier builds. The weekly improvement uses them. A build does not read them. |
| `inbox/` | The items to build, and their data files. |
| `runs/` | One folder for each build: its app, data, scores, checks and handover. Only the examples are in the repository. |
| `tools/` | The tools that add inbox items, package the data, run the two Gates, test the Data App and measure its speed. |
| `scripts/ci/` | The topic check, and the scripts that the GitHub tasks use. |
