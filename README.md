# Tableau Data App harness

This harness uses Claude Code to build Tableau Data Apps. No person is necessary during a build.

You give the harness a dataset, or a Tableau Public viz to remake. The harness then does these steps:

1. It prepares the data and publishes it to Tableau Cloud.
2. For a remake, it gives the original viz a score and finds its problems. Then it makes a style guide.
3. It builds the Data App and publishes it.
4. It measures the speed of the Data App, tests it and gives it a score.
5. It corrects the Data App, publishes it and does step 4 again. It does a maximum of three loops.
6. It publishes the best version and writes a handover.

You can also use the harness to improve itself. Each week, it proposes changes in a pull request.

## Words in this document

| Word | Meaning |
|---|---|
| Build | One full run of the harness for one inbox item. |
| Loop | One cycle of build, test and score. A build has one to three loops. |
| Inbox | The list of items to build: `inbox/index.md`. |
| Agent | A Claude process that does one job. |
| Run folder | The folder that contains all the files from one build: `runs/<run-id>/`. |
| PAT | A Tableau personal access token. It is a secret. |
| Connected app | A Tableau setting that lets the test tools open the Data App. It has a secret value. |

## How the agents work

```mermaid
flowchart TD
    inbox["<b>Inbox</b><br/>A dataset or a viz"] --> coordinator["<b>Coordinator</b><br/>Prepares the data<br/>Controls the loops"]
    coordinator -->|"Goal and data profile"| builder
    builder["<b>Builder</b><br/>Makes the Data App<br/>Same agent in each loop"]
    tools["<b>Test tools</b><br/>Speed, interactions, screenshots<br/>Scripts, no AI"]
    critic["<b>Critic</b><br/>Gives a score and corrections<br/>New agent in each loop"]
    builder -->|"Published Data App"| tools
    tools -->|"Test results and screenshots"| critic
    critic -->|"Corrections<br/>Maximum of three loops"| builder
    critic -->|"After the last loop"| handover["<b>Handover</b><br/>Best version, published"]
    handover --> refresh["<b>Weekly improvement</b><br/>Proposes changes to the harness"]

    classDef agent fill:#e8e4fb,stroke:#5b4bb5,color:#1f1a3d
    classDef other fill:#f1f1ef,stroke:#77776f,color:#222222
    class coordinator,builder,critic,refresh agent
    class inbox,tools,handover other
```

Purple boxes are Claude agents. Grey boxes are files and scripts.

| Agent | Job |
|---|---|
| Coordinator | It starts the other agents and runs the test tools. It decides when the loops stop. |
| Builder | It makes the style guide, then builds and publishes the Data App. It uses the corrections to improve the Data App. |
| Critic | It examines the screenshots, the test results and the code. It does not operate the Data App. |

For a remake, a Critic gives the original viz a score before the Builder starts.

The agents share work only through files in the run folder. The Critic does not see the notes of the Builder or the score of the original viz.

The weekly improvement writes lessons in `harness/learnings.md`. The coordinator and the Builder do not read this file. A lesson changes a build only after you merge the pull request.

## Targets

The harness tries to get the highest score possible. It stops before loop three only if the Data App meets all these targets. All high and medium corrections must also be complete.

| Target | Value |
|---|---|
| VizCritique Pro score | 95 or more, out of 100 |
| Interaction tests | All tests pass |
| Query time | Less than 1 second |
| Load time of the Data App | Less than 3 seconds |

The load time does not include the time that Tableau uses before the Data App starts. That time is 5 to 6 seconds, and a build cannot change it.

You can change the targets in `harness/config.yaml`.

## Set up your computer

Do these steps one time.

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

5. Make a PAT in Tableau Cloud. Give it only the access that is necessary to publish to the `Will` project.
6. Make a connected app. Refer to "Make a connected app".
7. Make a file with the name `.env` in the top folder of the repository.
8. Write these settings in the file:

   ```
   SERVER=<address of the Tableau Cloud site>
   SITE_NAME=tilpulsebeta
   PAT_NAME=<name of the PAT>
   PAT_VALUE=<value of the PAT>
   CONNECTED_APP_CLIENT_ID=<client ID>
   CONNECTED_APP_SECRET_ID=<secret ID>
   CONNECTED_APP_SECRET_VALUE=<secret value>
   ```

**CAUTION:** Do not commit the `.env` file. It contains secrets. Git ignores this file.

The settings in `.env` replace the `TABLEAU_*` settings of your computer. PowerShell commands do not get these settings.

## Make a connected app

A Data App does not open with a PAT. The test tools use a connected app to open it. Only a site administrator can do these steps.

1. In Tableau Cloud, open **Settings**, then **Connected Apps**.
2. Select **New Connected App**, then **Direct Trust**.
3. Set the access level to the `Will` project.
4. Add `http://localhost:8765` to the domain allowlist.
5. Enable the connected app.
6. Generate a secret.
7. Copy the client ID, the secret ID and the secret value to your `.env` file.

## Start a build

**CAUTION:** Run only one build at a time. Two builds cannot use the same PAT at the same time.

**CAUTION:** A build replaces the `Data App` workbook in the `Will` project. The run folder of each build keeps a copy of its Data App.

1. Add an item to `inbox/index.md`. The instructions are in that file.
2. Make sure that the **Topic check** column shows `ok`.
3. Open a terminal in this repository. Enter `claude` to start Claude Code.
4. Enter `/data-app` to build the first item in the queue. To build a different item, add its ID. For example, enter `/data-app 001`.

A build takes approximately 70 minutes.

Use a terminal, not the Claude desktop app. If the desktop app has a different server with the name `tableau`, the harness cannot find its own Tableau tools. The build then stops before it changes anything.

To start a build from a terminal and leave it, use this command:

```powershell
$env:HARNESS_UNATTENDED = "1"; $env:CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS = "0"; claude -p "/data-app" --model sonnet
```

The first setting stops Claude Code before it ends an incomplete build. The second setting removes a 10-minute limit. Without them, Claude Code can stop the build too early.

**CAUTION:** Connect the laptop to power and keep the lid open until the build is complete. If the computer goes to sleep, the build stops and the tests fail.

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

Do these steps one time.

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
| Variables | `TABLEAU_SERVER` (address of the site), `TABLEAU_SITE=tilpulsebeta`, `SOCIAL_REPO=<owner/name>` |
| Permitted network addresses | The address of the Tableau site, `public.tableau.com`, `registry.npmjs.org`, `github.com`, `pypi.org`, `files.pythonhosted.org` |
| Setup script | `npm ci && npx playwright install --with-deps chromium && pip install tableauhyperapi` |

The Tableau site must have version 2026.3 or later.

To do the weekly improvement, enter `/refresh --week <YYYY-Www>`.

## Protect the main branch

1. In GitHub, make these checks necessary before a merge: `config`, `vizcritique-rubric`, `secrets-scan` and `harness/merge-freeze`.
2. For `harness/merge-freeze`, select the commit status. Do not select the job. The status clears on Friday.
3. If the protection stops the release workflow, add the secret `RELEASE_TOKEN`. As an alternative, let `github-actions` bypass the protection.
4. If you want checks to run on the VizCritique pull requests, add the secret `SYNC_PR_TOKEN`.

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
| `.claude/commands/` | The instructions for a build (`data-app.md`) and for the weekly improvement (`refresh.md`). |
| `.claude/agents/` | The instructions for the Builder and the Critic. |
| `.claude/skills/build-data-app/` | The instructions to build and publish a Data App. |
| `.claude/skills/vizcritique-pro/` | The instructions to score a Data App. The scoring rules are in `vendor/vizcritique-pro/`. |
| `vendor/tableau-data-app/` | Scripts from Tableau. The Builder uses them to prepare a Data App, connect its data and make the `.twbx` file. |
| `.claude/hooks/` | Scripts that load the settings and save the statistics of a build. |
| `.github/workflows/` | The checks and the automatic tasks in GitHub. |
| `docs/PRD.md` | The reasons for the design. |
| `harness/contracts.md` | The exact file formats and commands. If it does not agree with the PRD, obey `contracts.md`. |
| `harness/config.yaml` | The targets and the limits. |
| `harness/learnings.md` | The lessons from earlier builds. The weekly improvement uses them. A build does not read them. |
| `inbox/` | The items to build, and their data files. |
| `runs/` | One folder for each build. |
| `tools/` | The tools that test the Data App, measure its speed and package the data. |
