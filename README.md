# Tableau Data App harness

This harness uses Claude Code to build Tableau Data Apps without anyone watching. Give it a Tableau Public viz to remake, or a dataset, and it builds an app, tests it, scores it, fixes it and publishes the best version to Tableau Cloud.

## Quick start

Once you have done the [setup](#set-up-your-computer), open Claude Code in this folder and enter one command:

```
/data-app https://public.tableau.com/app/profile/<author>/viz/<workbook>/<view>
```

`/data-app` adds the viz to the inbox, checks that the topic is safe to publish, builds the Data App and marks the inbox row `published` when it finishes. The inbox starts empty. A build takes about 70 minutes.

You can also give it your own data, or both:

```
/data-app path/to/data.csv
/data-app <viz URL> --data path/to/data.csv --brief "Make it easier to compare years"
```

| You give it | The harness does |
|---|---|
| A Tableau Public URL | Remakes the viz. It downloads the original workbook, scores it, and builds something better from the same data. |
| A data file | Builds a new app from the data. |
| A URL and a data file | Builds an app in the style of that viz, using your data. |

## What a build does

1. Prepares the data and publishes it to Tableau Cloud.
2. For a remake, scores the original viz, lists its problems and writes a style guide.
3. Builds the Data App and publishes it.
4. Measures its speed, tests its interactions and scores it.
5. Fixes the problems the score found, publishes again and repeats step 4. A build has at most three loops.
6. Publishes the best version and writes a handover.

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

```mermaid
flowchart TD
    you["<b>You</b><br/>/data-app with a viz URL<br/>or a data file"] --> inbox["<b>Inbox</b><br/>Adds a queued row"]
    inbox --> topic["<b>Topic check</b><br/>Only safe topics go on"]
    topic --> coordinator["<b>Coordinator</b><br/>Prepares the data<br/>Controls the loops"]
    coordinator -->|"Goal and data profile"| builder
    builder["<b>Builder</b><br/>Makes the Data App<br/>Same agent in each loop"]
    tools["<b>Test tools</b><br/>Speed, interactions, screenshots<br/>Scripts, no AI"]
    critic["<b>Critic</b><br/>Gives a score and corrections<br/>New agent in each loop"]
    builder -->|"Published Data App"| tools
    tools -->|"Test results and screenshots"| critic
    critic -->|"Corrections<br/>Maximum of three loops"| builder
    critic -->|"After the last loop"| handover["<b>Handover</b><br/>Best version published<br/>Inbox row marked published"]
    handover --> refresh["<b>Weekly improvement</b><br/>Proposes changes to the harness"]

    classDef agent fill:#e8e4fb,stroke:#5b4bb5,color:#1f1a3d
    classDef other fill:#f1f1ef,stroke:#77776f,color:#222222
    class coordinator,builder,critic,refresh agent
    class you,inbox,topic,tools,handover other
```

Purple boxes are Claude agents. Grey boxes are files and scripts.

| Agent | Job |
|---|---|
| Coordinator | It starts the other agents and runs the test tools. It decides when the loops stop. |
| Builder | It makes the style guide, then builds and publishes the Data App. It uses the corrections to improve the Data App. |
| Critic | It examines the screenshots, the test results and the code. It does not operate the Data App. |

For a remake, a Critic gives the original viz a score before the Builder starts.

The agents share work only through files in the run folder. The Critic does not see the notes of the Builder or the score of the original viz.

The weekly improvement writes lessons in `harness/learnings.md`. Builds never read that file. A lesson changes a build only after you merge the pull request.

## Targets

The harness aims for the highest score it can reach. It stops before loop three only when the Data App meets every target below and all high and medium corrections are done.

| Target | Value |
|---|---|
| VizCritique Pro score | 95 or more, out of 100 |
| Interaction tests | All tests pass |
| Query time | Less than 1 second |
| Load time of the Data App | Less than 3 seconds |

Load time leaves out the 5 to 6 seconds Tableau takes before the Data App starts. A build cannot change that.

Change the targets in `harness/config.yaml`.

## Set up your computer

Do these steps once.

1. Install Node.js 20.12 or later, Python 3 and Git. On Windows, also install Git Bash.
2. Install the packages. This also turns on the checks that run before each commit:

   ```powershell
   npm ci
   ```

3. Install the test browser:

   ```powershell
   npx playwright install chromium
   ```

4. Install the Tableau Hyper API:

   ```powershell
   pip install tableauhyperapi
   ```

5. Make a PAT in Tableau Cloud. Give it only the access it needs to publish to your project.
6. Make a connected app. Refer to "Make a connected app".
7. Set `cloud_project` and `site` in `harness/config.yaml` to your own Tableau Cloud project and site.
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
4. Reads the inbox row again. `published` means the build is complete, and `/data-app` gives you the run folder and the published address. `skipped` means it could not build, with the reason in the Notes column.

Builds run in series, not in parallel. They share one `runs/.current` marker, one `Data App` workbook and one set of speed measurements, so two at once would overwrite each other.

The topic check needs `ANTHROPIC_API_KEY` in your environment. Without it, Claude screens the item itself against `inbox/topic-check.md`, and the check on GitHub repeats it after you push.

## Build from the queue

You can also fill the inbox yourself. The instructions are in `inbox/index.md`. Make sure the **Topic check** column shows `ok`, then enter `/data-app` with no arguments to build what is queued. To build a particular row, add its ID, for example `/data-app 001`.

**CAUTION:** Run one build at a time. Two builds cannot share a PAT.

**CAUTION:** A build replaces the `Data App` workbook in your project. Each run folder keeps its own copy.

Use a terminal, not the Claude desktop app. If the desktop app has its own server called `tableau`, the harness cannot find its Tableau tools, and the build stops before it changes anything.

To start a build from a terminal and leave it, use this command:

```powershell
$env:HARNESS_UNATTENDED = "1"; $env:CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS = "0"; claude -p "/data-app" --model sonnet
```

The first setting stops Claude Code ending an unfinished build. The second removes a 10-minute limit. Without them a build can stop early.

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
| `screenshots/final/` | Images of the published Data App, and the test results. |
| `<slug>.twbx` | The published workbook. |

## Set up the weekly schedule

This is optional. Do these steps once.

1. Push this repository to GitHub.
2. In GitHub, open **Settings**, **Actions**, then **General**.
3. Give workflows read and write permission.
4. Let workflows create pull requests.
5. Add the repository secret `ANTHROPIC_API_KEY`. The topic check uses it.
6. Create the label `emergency-fix`.
7. Protect the `main` branch. Refer to "Protect the main branch".
8. Make a Claude Code cloud environment with the settings in the table below.
9. Make a scheduled task for Tuesday, Wednesday and Thursday at 06:00, Europe/London time. Set the command to `/data-app` and the model to Sonnet.

| Cloud setting | Value |
|---|---|
| Secrets | `TABLEAU_PAT_NAME`, `TABLEAU_PAT_VALUE`, `TABLEAU_CONNECTED_APP_CLIENT_ID`, `TABLEAU_CONNECTED_APP_SECRET_ID`, `TABLEAU_CONNECTED_APP_SECRET_VALUE` |
| Variables | `TABLEAU_SERVER` (address of the site), `TABLEAU_SITE=<your site name>`, `SOCIAL_REPO=<owner/name>` |
| Permitted network addresses | The address of the Tableau site, `public.tableau.com`, `registry.npmjs.org`, `github.com`, `pypi.org`, `files.pythonhosted.org` |
| Setup script | `npm ci && npx playwright install --with-deps chromium && pip install tableauhyperapi` |

Your Tableau site must run version 2026.3 or later.

To do the weekly improvement, enter `/refresh --week <YYYY-Www>`.

## Protect the main branch

1. In GitHub, make these checks necessary before a merge: `config`, `vizcritique-rubric`, `secrets-scan` and `harness/merge-freeze`.
2. For `harness/merge-freeze`, select the commit status. Do not select the job. The status clears on Friday.
3. If the protection stops the release workflow, add the secret `RELEASE_TOKEN`. As an alternative, let `github-actions` bypass the protection.
4. If you want checks to run on the VizCritique pull requests, add the secret `SYNC_PR_TOKEN`.

## Versions

The harness has whole-number versions: this release is v1, and each round of weekly improvements and user feedback adds one (v2, v3 and so on). A round is one pull request. When it merges to `main`, the `tag-on-merge` workflow tags the next version and adds a line to `harness/CHANGELOG.md`. Every `run.json` records the version that built it, so you can compare scores between versions.

To release v1, merge the pull request for this branch. The workflow creates the tag.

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

| Path | Contents |
|---|---|
| `.claude/commands/` | The instructions for adding and building items (`data-app.md`) and for the weekly improvement (`refresh.md`). |
| `.claude/agents/` | The instructions for the Builder and the Critic. |
| `.claude/skills/build-data-app/` | The instructions to build and publish a Data App. |
| `.claude/skills/vizcritique-pro/` | The instructions to score a Data App. The scoring rules are in `vendor/vizcritique-pro/`. |
| `vendor/tableau-data-app/` | Scripts from Tableau. The Builder uses them to prepare a Data App, connect its data and make the `.twbx` file. |
| `.claude/hooks/` | Scripts that load the settings and save the statistics of a build. |
| `.github/workflows/` | The checks and the automatic tasks in GitHub. |
| `harness/contracts.md` | The exact file formats and commands. |
| `harness/config.yaml` | The targets and the limits. |
| `harness/learnings.md` | The lessons from earlier builds. The weekly improvement uses them. A build does not read them. |
| `inbox/` | The items to build, and their data files. |
| `runs/` | One folder for each build. |
| `tools/` | The tools that add inbox items, test the Data App, measure its speed and package the data. |
