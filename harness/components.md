# Component map

Use this file to find the code you need to change. File formats, options and exit codes are in `harness/contracts/`, one file per section (index: `harness/contracts.md`), and each file starts with a comment on how it works. When you add, move or delete a tool, hook or CI script, change its row here.

## How the folders fit together

| Folder | Holds |
|---|---|
| `.claude/commands/` | What the Coordinator (the main session) follows: `data-app.md`, `detective.md`, `refresh.md` |
| `.claude/agents/` | One file for each agent: `researcher`, `detective`, `builder`, `critic` |
| `.claude/skills/` | `build-data-app` and `humanizer` for the Builder, `vizcritique-pro` for the Critic |
| `.claude/hooks/` | Scripts that Claude Code runs by itself |
| `tools/` | Commands that the agents run |
| `tools/lib/` | Code that those commands share. Nothing here is run directly |
| `tools/lib/gate/` | The checks inside the two Gates |
| `tools/stats/` | Turns session transcripts into `stats.json` |
| `scripts/ci/` | What GitHub Actions and the pre-commit hook run |
| `vendor/` | Other people's code and the scoring rubric. Don't edit it here |

## Tools, in the order a build uses them

### Set up a run and its data

| File | What it does | Run by | Writes |
|---|---|---|---|
| `tools/inbox-add.ts` | Adds a viz or a data file to the queue | Coordinator | `inbox/index.md`, `inbox/data/` |
| `tools/run.ts` | Makes run folders, marks phases, copies apps and data, stamps `finished_at`, and (`final-from`) takes a tested last loop's results as final | Coordinator, Builder | `runs/.current`, `phases.log`, `sessions.txt`, `tmp/loop-NN/` |
| `tools/twbx.py` | Downloads, unpacks and describes a Tableau Public workbook; `to-csv` turns its `.hyper` into a typed CSV with snake_case column names, and a profile whose `renamed` maps each original name to the new one | Coordinator | `data/source/`, `data/<slug>.csv` |
| `tools/clean_csv.py` | Cleans a CSV or TSV and drafts its Data card | Coordinator | `data/<slug>.csv`, `data/card.json` |
| `tools/make_tdsx.py` | Packages a CSV or extract so that it can be published | Coordinator | `data/*.tdsx` |
| `tools/tableau-public.ts` | Searches Tableau Public, or fetches one viz's credit, colours and fonts | Coordinator | `search.json` or `viz.json` |
| `tools/public-image.ts` | Saves a Tableau Public view as readable tiles, and after clicks or hovers | Coordinator, `tableau-public.ts` | `references/original/` |

### Find and check the story

| File | What it does | Run by | Writes |
|---|---|---|---|
| `tools/quality-facts.ts` | Writes Facts about the data's quality | Coordinator, Story Detective | `facts.json` |
| `tools/check-facts.ts` | Works every Fact out again. With `--story`, checks the detective's documents too | Coordinator, Story Detective, Builder | Nothing |
| `tools/svg-png.ts` | Turns draft charts into images that an agent can look at | Story Detective | `story/charts/*.png` |
| `tools/compare-facts.ts` | Compares the Facts of two runs | A person. No agent uses it | Nothing |

### Build and check an app before it is published

| File | What it does | Run by | Writes |
|---|---|---|---|
| `tools/app/dataLayer.js` | Ships inside every app. Runs its queries and checks each result | The app | Nothing |
| `tools/data-layer.ts` | Puts `dataLayer.js` and the queries into the app. Straight after the scaffold, it also orders `index.html`'s scripts and moves the starter's own script aside | Builder | `src/dataLayer.js`, `src/queries.js`, `index.html`, `tmp/starter/` |
| `tools/truth-checks.ts` | Adds a test that the Facts are on screen | Coordinator | `interactions.json` |
| `tools/local-app.ts` | Tries the app on real data without Tableau, and measures its layout shift on load as `perf.ts` does | Coordinator, Builder | `tmp/local/`, `gates/` |
| `tools/palette-check.ts` | Checks the colours in `style-guide.md` with the Accessibility Gate's sums, before any app code. A `Label: #hex` bullet takes its role from the label | Builder | Nothing |
| `tools/data-gate.ts` | The Data Gate: checks the app's queries in four tiers | Coordinator, Builder, `data-gate-save.mjs` | `gates/` |
| `tools/a11y-gate.ts` | The Accessibility Gate: checks the app against WCAG 2.2 AA | Coordinator, Builder | `gates/` |
| `tools/publish-check.ts` | Says whether a `.twbx` passed both Gates | Builder, `guard-publish.mjs` | Nothing |

### Test a published app and finish the run

| File | What it does | Run by | Writes |
|---|---|---|---|
| `tools/perf.ts` | Times the published app over several loads | Builder, Coordinator | `performance.json`, `performance-NN.json` |
| `tools/screenshot.ts` | Takes the published app's pictures for the Critic and runs their interaction tests (the critic set); `--all` and `--loop final` run every test | Builder, Coordinator | `screenshots/` |
| `tools/loop-log.ts` | Puts speed, tests and critique for each loop in one file | Builder, Coordinator | `loop-log.md` |
| `tools/brief.ts` | The Builder's first call each loop: loop, publish name, live tests used, the app's files with each top-level function's line, the last critique's fixes and regressions pointed at file:line, and build-log.md's last line as the Edit anchor | Builder | Nothing |
| `tools/tested-check.ts` | Says whether the live app is the one that was tested (exit 1 if not), then whether the Builder finished the loop: `scratchpad/notes.md` changed after `START build NN`, and the tested app's words match the last humanizer record (exit 2 if not) | Coordinator | Nothing |
| `tools/humanized.ts` | Records the app's words straight after the Builder's humanizer pass, for `tested-check.ts` | Builder | `tmp/loop-NN/humanized.json` |
| `tools/stats/save-stats.ts` | Copies the transcripts and works out time and tokens | The SessionEnd hook, Coordinator | `logs/`, `stats.json`, `harness-map.json` |
| `tools/check-run.ts` | Checks that a finished run's record is complete | Coordinator | Nothing |
| `tools/csv_sql.py` | Runs one read-only SELECT over the run's CSV (DuckDB, no file access); on an error it lists every table's columns (quoted where needed) and suggests the closest name | Critic | Nothing |

### Connect to Tableau

| File | What it does | Used by |
|---|---|---|
| `tools/with-env.mjs` | Reads `.env`, then starts a command. The only code that reads that file | `.mcp.json`, and the tools that sign in |
| `tools/tableau-feature-gate.cjs` | Turns on `publish-datasource` in the Tableau MCP server | `.mcp.json` |

## Shared code

### Starting a tool and reading the run folder

Use these in any new tool, so that it behaves like the others.

| File in `tools/lib/` | What it does |
|---|---|
| `cli.ts` | `runMain` runs a tool's `main`, prints its result or a one-line error, and sets the exit code. `perf.ts` and `screenshot.ts` use `runLiveMain` |
| `run-folder.ts` | Checks a run ID and finds its folder. Reads the run in progress and its sessions |
| `files.ts` | Reads text, JSON and JSON Lines files that may be missing or cut short |
| `config.ts` | Reads the targets and limits in `harness/config.yaml` |
| `is-main.mjs` | Says whether a file was started as a command or only imported. The CI scripts use it too |

### The app's data and queries

| File in `tools/lib/` | What it does |
|---|---|
| `queries.ts` | The shape of `queries.json`, and the hash that identifies an app |
| `hyper-query.ts` | Turns a Tableau query into SQL and runs it on the local extract |
| `hyper_server.py` | The Python process that runs that SQL |
| `dry-run.ts` | Runs each query and checks its rows. Data Gate tier 3 |
| `card.ts` | Reads and checks the Data card |
| `content-dir.ts` | Finds the app's folder inside a run |
| `zip.ts`, `twbx-hash.ts` | Read a `.twbx`, and hash the app inside it |

### Facts and numbers

| File in `tools/lib/` | What it does |
|---|---|
| `facts.ts` | Reads `facts.json` and runs a Fact's query |
| `numbers.ts` | Finds numbers in text, and says whether one states a given value |
| `known-numbers.ts` | Finds numbers that no Fact supports |
| `ai-tells.ts` | Finds AI habits, big claims and words to avoid in the app's text |
| `app-words.ts` | Reads the app's words from its source (page text, labels, code strings of two words or more), and hashes them |

### Opening and testing an app

| File in `tools/lib/` | What it does |
|---|---|
| `embed-session.ts` | Opens a published app in a headless browser |
| `embed-token.ts`, `tableau-rest.ts` | Sign the embed token, and call Tableau's REST API |
| `checks.ts` | The checks that `interactions.json` can ask for |
| `untested.ts` | Finds dropdowns and tooltips that no test covers |
| `phone.ts` | Phone pictures, layout warnings and the screen reader's view |
| `blank-check.ts` | Spots a blank or half-drawn image |
| `perf-metrics.ts` | What `perf.ts` measures, with the thresholds |
| `live-tests.ts` | Counts the live tests a loop has used |

### Records and safety

| File in `tools/lib/` | What it does |
|---|---|
| `vds-log.ts` | Counts the queries sent to Tableau, in `vds-queries.jsonl` |
| `secrets.ts` | Removes secrets from anything written to disk, with the patterns in `scripts/ci/secrets-scan.mjs` |
| `sleep-watch.ts` | Notices that the computer slept during a test |

### Inside the Gates

| File in `tools/lib/gate/` | Gate | What it does |
|---|---|---|
| `static.ts` | Data, tier 1 | Reads the app's files. Runs nothing |
| `schema.ts`, `card-rules.ts` | Data, tier 2 | Check field names, types and what may be added up |
| `reconcile.ts` | Data, tier 4 | Compares the app's totals with the source's |
| `source.ts` | Data | Gets answers from the extract, or from Tableau, and caches them |
| `a11y.ts` | Accessibility | Runs axe-core, then judges the charts |
| `a11y-page.ts`, `colours.ts` | Accessibility | Measure the charts, and compare colours. `palette-check.ts` uses `colours.ts` too |
| `report.ts` | Both | Writes and reads the reports in `gates/` |

### Run statistics

| File in `tools/stats/` | What it does |
|---|---|
| `transcripts.ts` | Reads Claude Code's transcripts |
| `phases.ts` | Reads `phases.log`, and adds the phases that tools time themselves |
| `compute.ts` | Adds up tokens, cost and time |
| `harness-map.ts` | Lists the agents with their skills and servers |

## Hooks

`.claude/settings.json` sets the hooks for every session. Four more are set in an agent's own file and apply to that agent only.

| File in `.claude/hooks/` | Runs | What it does |
|---|---|---|
| `guard-agents.mjs` | Before an agent starts | Stops a build starting the wrong agent |
| `guard-bash.mjs` | Before Bash, in a build | Refuses commands the unattended mode would refuse anyway (`cd`, heredocs, `$VAR`, globs, `sed -i`, chains with a command not on the allow list), with the exact rewrite |
| `guard-names.mjs` | Before a workbook or data source is published | Refuses the names in `HARNESS_PROTECT`, and in a test run any but the test names |
| `guard-publish.mjs` | Before a workbook is published | Refuses an app that hasn't passed both Gates |
| `log-publish.mjs` | After a workbook is published | Adds the time and the app's hash to `publishes.jsonl` |
| `data-gate-save.mjs` | After a Write or Edit | Runs Data Gate tiers 1 and 2 when the app's queries or JavaScript change |
| `keep-running.sh` | When the main session stops | Keeps an unattended build going until it is finished |
| `guard-researcher.mjs` | Before the Researcher reads or writes | Limits it to its own notes file |
| `guard-results.mjs` | Before the Builder writes, edits or uses Bash | Protects the tests, their results and the Gate reports |
| `check-critique.mjs` | After the Critic writes | Checks the format of the critique, each anchor against its score, a fix or ceiling for every domain below 10, the headline check and any score that fell |
| `guard-critic-bash.mjs` | Before the Critic uses Bash | Allows `python3 tools/csv_sql.py` and nothing else |
| `gate-run.mjs` | Not a hook | What the `.mjs` hooks share: reading the input, finding the run, refusing a call and running a tool |

## CI scripts

| File in `scripts/ci/` | Run by | What it does |
|---|---|---|
| `secrets-scan.mjs` | pre-commit, `pr-checks` | Looks for secrets in added lines. The Data Gate and `secrets.ts` use its patterns |
| `validate-config.mjs` | pre-commit, `pr-checks` | Checks agents, commands, skills, settings and `config.yaml` |
| `topic-check.mjs` | `inbox-topic-check`, Coordinator | Screens inbox rows for sensitive topics |
| `release.mjs` | `tag-on-merge` | Works out the next version and writes the changelog |
| `vizcritique-sync.mjs` | `vizcritique-sync` | Brings in a new version of the scoring rubric |
| `vizcritique-compare.mjs` | `vizcritique-sync.mjs` | Compares our copy of the rubric with upstream, file by file. `pr-checks` checks the copy offline, with its git tree hash |
| `lib/frontmatter.mjs` | `validate-config.mjs`, `tools/stats/harness-map.ts` | Reads frontmatter, and holds the rules for each kind of config file |
| `lib/inbox-table.mjs` | `topic-check.mjs`, `tools/inbox-add.ts` | Reads and edits the inbox table |
| `lib/release.mjs` | `release.mjs`, `vizcritique-sync.mjs` | Version numbers and changelog text |

## Where to make a change

| To change | Edit |
|---|---|
| A target or a limit | `harness/config.yaml` |
| The set of tools, by adding one | A new file in `tools/` that ends with `runMain(import.meta.url, main)`, and a row in this file |
| A speed threshold for a rating | `tools/lib/perf-metrics.ts` |
| A rule about queries | The file for its tier in `tools/lib/gate/`, or `dry-run.ts` for tier 3 |
| An accessibility rule | `tools/lib/gate/a11y.ts` |
| A kind of check in `interactions.json` | `tools/lib/checks.ts`, then `harness/contracts/screenshots.md` |
| What an agent may not do | Its hook in `.claude/hooks/`, then "Gate hooks" in `harness/contracts/publishing.md` if the hook is listed there |
| The steps of a build | `.claude/commands/data-app.md`, or the `build-data-app` skill for the Builder's part |

## Tests

`npm test` runs everything in `tests/`. A test file is named after the tool or shared file it covers, apart from `guards` (the hooks that refuse a call), `gate-hooks` (the other hooks) and `env` (everything that reads `.env`). `tests/ci/` covers the CI scripts. `tests/helpers.ts` holds what several files need: temporary folders, a browser, packaged extracts, and running a tool or hook as a command.
