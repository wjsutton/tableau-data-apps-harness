# PRD: Tableau Data App Harness (v0.2)

**Owner:** Will Sutton
**Status:** Decisions settled in a grilling session (12 Dec 2026). Ready to build v0.1.
**Runtime:** Claude Code in the cloud, from a GitHub repo. One coordinator session plus subagents, all on Sonnet.
**Companion:** Social Media Agent, a separate repo with its own PRD. This document only defines the interface with it (§11).

---

## 1. Purpose

This is an **experiment**: how good can a Claude Code harness get at building Tableau Data Apps from just a dataset or a viz to remake, and at improving itself?

- **Inner loop (minutes):** build → critique → rebuild until the app passes or runs out of loops.
- **Outer loop (weekly):** three apps are built and posted each week (Tue, Wed, Thu), all on the same harness version. On Monday, one **weekly refresh session** looks at all three together: the independent scores, social performance, usage, logs and Will's commentary. From these it proposes harness changes as a pull request. Looking at a batch of three reduces noise from any single build, such as a sensitive topic attracting comments unrelated to the harness (§12.1).
- **Pilot first:** the first app (inbox 001, the remake) runs on its own as a pilot, followed by its own refresh and harness changes. The weekly rhythm starts after that.

**Human involvement:** none during builds. Will takes part only in **social posting** (in the social repo) and in **refresh sessions** (reviewing and merging PRs, and adding commentary).

**Content:** portfolio work on data in the public domain. No client data and no thought-leadership pieces.

### Non-goals
- Scoring inside the build context (§8)
- Posting to social media (that's the social repo's job, and a person approves posts)
- Merging harness changes without Will's approval
- A fixed benchmark set. Evals will build up over time; for now the target is a strong VizCritique Pro score.

---

## 2. Success measures

| Measure | Source |
|---|---|
| VizCritique Pro score of record (target: 80+, "Vizzy Good" or better) | Social repo scoring session (§11) |
| Loops to reach the best version | `run.json` |
| Tokens, cache hit rate, estimated API-equivalent cost | `stats.json` |
| Elapsed time per phase and per agent | `stats.json` |
| Social engagement and comments | `performance/<run-id>.md` (social repo) |
| Will's rating and commentary | Refresh session PR thread |
| Harness version that built it | `run.json` (git SHA + tag) |

Over time these are tracked by harness version, to show whether changes are helping.

---

## 3. Environment

| Item | Decision |
|---|---|
| Repo | GitHub, under Will's account |
| Execution | Claude Code cloud sessions, started by a **scheduled task on Tue, Wed and Thu at 06:00 UK** that builds the next queued inbox item (weekly rhythm in §12.1) |
| Tableau Cloud | Site `tilpulsebeta`, project **Will**. **Only one Data App sits there at a time.** |
| Tableau Public | Available soon. Apps move there once it's ready, and the harness reads them back through the Tableau Public MCP. |
| Tableau auth | Personal Access Token (supplied by Will), stored as a **cloud environment secret**, never in the repo. Uses the open-source Tableau MCP, run by the harness, because the hosted MCP needs a browser login. |
| Network allow list | tilpulsebeta's Tableau Cloud address, `public.tableau.com`, npm registry, GitHub |
| Model | Sonnet for the main session and every subagent. Set at session start and never switched mid-run. |

### Release plan for content
1. The first Data App is built on Cloud in the next few days.
2. Further builds wait until Tableau Public is ready, then publish there.
3. Rescoring always reads apps through the Tableau Public MCP. Each run folder still keeps the final `.twbx` and screenshots.

---

## 4. Tools

### 4.1 MCP servers
| MCP | Tools the harness uses | Used by |
|---|---|---|
| **Tableau MCP** (official, open source, PAT login) | The `INCLUDE_TOOLS` list in `.mcp.json`: find, query and publish data sources and workbooks. No delete tools | Coordinator, Builder, Critic |
| **Tableau Public MCP** (`@wjsutton/tableau-public-mcp-server`) | `search_visualizations`, `get_viz_of_day`, `get_workbooks_list`, `get_workbook_details`, `get_workbook_image`, `download_workbook_twbx`, `unpack_twbx`, `get_twbx_data_profile`, `get_twbx_workbook_structure`, `get_twbx_calculated_fields` | Data step for remakes, rescoring. The Builder's details come from `tools/tableau-public.ts` |

Will is fixing open issues in the Tableau Public MCP, so the harness assumes it works.

### 4.2 Skills
- **VizCritique Pro (unattended)**: one shared package used by **both** repos. Details in §9.

### 4.3 Data App constraints (design inputs)
- A Data App is an extension packaged in a `.twbx` (a `.trex` manifest plus HTML/JS/CSS and the Extensions API).
- It queries **published data sources** at runtime. There's no server-side code, and no secrets may go in front-end code.
- It's in beta.
- Server-side view images can come back blank for extension content, so screenshots need a fallback (§7.4).

---

## 5. Architecture

```
 Scheduled cloud task, Tue/Wed/Thu 06:00 UK
        │ reads inbox/index.md, takes the first `queued` row
        ▼
┌──────────────────────────────────────────────────────┐
│ COORDINATOR (/data-app, main session)                │
│  route → data → design → Builder ⇄ Critic (≤3)       │
│  → publish best version → screenshots → handover     │
│  → stats.json, run.json → update inbox row           │
└──────────────────────────────────────────────────────┘
        │ writes runs/<id>/handover.md + stats.json
        ▼
┌──────────────────────────────────────────────────────┐
│ SOCIAL REPO (separate PRD)                           │
│  scoring session (independent VizCritique) →         │
│  score + scorecard → post drafts → Will posts →      │
│  performance/<id>.md                                 │
└──────────────────────────────────────────────────────┘
        │ harness reads the social repo (read-only)
        ▼
┌──────────────────────────────────────────────────────┐
│ WEEKLY REFRESH (/refresh --week <YYYY-Www>, Monday)  │
│  score + stats + logs + social performance +         │
│  Will's commentary → PR with ≤3 harness changes      │
└──────────────────────────────────────────────────────┘
        │ Will reviews and merges → CI tags new version
        ▼
     next build uses the new harness version
```

**Rules**
- The main session is the only orchestrator, because subagents can't start other subagents.
- Agents pass work only through **files in the run folder**.
- Each repo reads the other and **never writes to it**.

---

## 6. Inbox and routing

### 6.1 Inbox
The inbox is `inbox/index.md`: a table with one row per item, worked through top to bottom. Data files go in `inbox/data/`. See the separate **inbox-index.md** template. First item:

> **001 · remake:** Will's earliest Tableau Public viz, *USA 2012 Olympic Marathon: 1 Mile Splits*:
> https://public.tableau.com/app/profile/wjsutton/viz/Book6_519/USA2012OlympicMarathon1MileSplits
> (workbook `Book6_519`). The original was updated later, so use the current version.

Status moves through: `queued` → `building` → `published` → `retro-due` → `done`.

### 6.2 Routes
| Inbox type | Route | Flow |
|---|---|---|
| `fresh` | Dataset only | Data step → Builder designs (inspiration) → Builder ⇄ Critic |
| `remake` | Tableau Public URL | Data from the original `.twbx` → Critic scores the original, live states included → Builder designs (its shortcomings become keep / fix / drop) → Builder ⇄ Critic |
| `style-transfer` | URL plus new dataset | Data step → Builder designs (extract style only) → Builder ⇄ Critic |
| `iterate` | Earlier run ID | Critic on current version → Builder ⇄ Critic |

The route and the reason for it are written to `brief.md`. There's no "ask the user" route: if an item is ambiguous, the coordinator picks the most likely route and records why.

### 6.3 Data step
- **Fresh:** publish the file in `inbox/data/` to the Will project with `publish-datasource`, then profile it into `data-profile.md`.
- **Remake:** download the `.twbx` with the Public MCP and unpack it. Extract the data, publish it and profile it. If the data can't be extracted (no extract, or a live connection), and no file was supplied with the item, **mark the item `skipped` with the reason and move on**.

### 6.4 Topic check (on the inbox, not global)
**No political or sensitive topics.** This includes elections, parties and policy debates, conflict, religion, crime and victims, health conditions, and anything about identifiable private people. The series is Will's creative work, and these are topics he wouldn't publish.

The rule applies to **the planned work in the inbox**, not to every session. It is **not** in `CLAUDE.md`.

- **Scan when items are added:** a GitHub Action runs whenever `inbox/index.md` or `inbox/data/` changes. A short Sonnet check reads each new row's title, source, brief and data headers and fills in the **Topic check** column:
  - `ok`
  - `flagged: <reason>`, plus a **suggested neutral angle** where one exists, or a suggested replacement dataset.

  A neutral angle focuses on the data mechanics and design rather than the subject. For example, "Olympic marathon pacing" is fine. A dataset on a contested event could become "how the data was collected" or a different public dataset with the same structure.
- **Only `ok` items are built.** The coordinator just reads the column, with no topic logic of its own.
- **Flagged items wait for Will.** He can replace the item, rewrite it using the suggested angle (which triggers a fresh scan), or delete it. Will can't override a flag to `ok` himself, which keeps the rule meaning "nothing sensitive".
- The check's prompt and examples live in `inbox/topic-check.md`. Monday refresh sessions can propose sharper wording, but never a looser rule.

---

## 7. Build loop

### 7.1 Sequence
1. **Brief:** coordinator writes `brief.md` (title, route, credit, goal). The goal is only to improve the given viz or visualise the given dataset as well as possible; the Builder decides how. For a remake, a Critic then scores the original, so the design starts from its shortcomings. Builds never read `harness/learnings.md`: it feeds the weekly refresh only.
2. **Fetch Tableau Public details** (`tools/tableau-public.ts`) into the run's `scratchpad/`, then **Builder, design only** → `style-guide.md` and `references/`. The coordinator checks it before any code is written.
3. **Same Builder** → scaffold, build, package and publish to the Will project, then `build-log.md`
4. **Timing** → `performance-NN.json`, then **screenshots** (§7.4) → `screenshots/loop-NN/`
5. **Critic** → `critique-NN.json`. This is **for generating fixes only; its score is not the score of record.** Timing, tests and critique then go into `loop-log.md`, which the Builder reads.
6. **Decide:**
   - The stopping rule lives in `.claude/commands/data-app.md` (section 6), and the targets in `harness/config.yaml`.
7. **Finish (always):** publish the **best version found** whether or not it passed. Then write the handover, `stats.json` and `run.json`, and update the inbox row.

### 7.2 Agents (`.claude/agents/`, all `model: sonnet`)
| Agent | Tools | Inputs | Outputs |
|---|---|---|---|
| `builder` | Read, Write, Edit, Bash, Tableau MCP | goal, profile, mode, saved Tableau Public details, the original's critique, latest critique, `loop-log.md` | `scratchpad/notes.md`, `style-guide.md`, `references/`, `app/`, `.twbx`, published URL, `build-log.md` |
| `critic` | Read, Write, Tableau MCPs, VizCritique; **no Edit** | goal, profile, style guide, screenshots, previous critique | `critique-NN.json` |

- A **new** Critic is started each loop, so each critique starts from scratch.
- The **same** Builder is resumed between loops, so it keeps its context and cache.

### 7.3 Critique format
The output follows VizCritique Pro's `viz_critique_report/1` handoff schema, plus:
- `fixes[]`: severity, location in the app code, and a suggested code-level fix
- `previous_fixes_verified[]`
- `regressions[]`

### 7.4 Screenshots
1. Use a **headless browser (Playwright)**: `get-view-image` returns Tableau's sign-in page for a Data App. Details: `harness/contracts.md`, "Screenshots".
2. **The first thing v0.1 proves is that this works**, because the critic, the scoring session and the social images all depend on it.

### 7.5 Cache settings (subagents waiting between loops)
- `.claude/settings.json`: `"subagentPromptCacheTtl": "1h"` (needs Claude Code v2.1.242+), or per agent via `experimental.cacheTtl` (v2.1.248+) on `builder` and `critic` only.
- Keep the large, stable content (rubric, rules, tool definitions) in agent prompts and skills, so it's cached. Content that changes goes at the end and is passed by file path, not pasted in.
- The resumed Builder can reuse its earlier cache. The Critic starts fresh on purpose.

---

## 8. Independent scoring

- The build session **never** produces the score of record.
- The score of record comes from the **social repo's scoring session**. That's a fresh session that sees only the published app, its screenshots and `brief.md`, and runs the shared VizCritique Pro.
- The score is written in the social repo as `score/<run-id>.json` and the harness reads it.
- Will's own rating goes in his refresh-session commentary.

---

## 9. VizCritique Pro (shared, unattended)

**Upstream:** `viz-critique-pro-studio` in `tableau/tableau-ai-utilities` (`tableau-studio-skills/tableau-agent/build-and-design/`), Apache 2.0, written by Adam. It scores 7 areas plus an ethics check that caps the score, with deterministic scoring. Bands: 90+ Showcase-Ready, 80–89 Vizzy Good, 70–79 On the Right Track.

**Our version:** a thin wrapper that makes it run unattended. The rubric and the `skill-expertise/` files stay **byte-identical** to upstream. The wrapper only changes four things:
1. It uses harness screenshots instead of asking for one, in Image Only mode, with multi-image stitching when there are several screenshots.
2. It writes the report automatically, with no confirmation step.
3. It outputs JSON (`viz_critique_report/1` plus the fields in §7.3).
4. It writes fixes against Data App code instead of steps in Tableau Desktop.

**Sharing:** one package (a git submodule or a small repo) used by both the harness and the social repo. It has one version number, and every score records which version produced it.

**Keeping up to date (CI):** a weekly job compares the upstream rubric with our copy. If it has changed, the job opens a PR that updates our copy and **reruns scoring on every historical app** (pulled through the Tableau Public MCP, with saved screenshots as backup).

**Giving back:** anything we learn about the rubric (for example, gaps when scoring Data Apps) is raised **upstream as GitHub issues** rather than changed in our copy.

---

## 10. Stats and logs

`/usage` only works when someone types it, so every run records the same numbers itself:

- A **`SessionEnd` hook** reads the session transcript(s) and writes `runs/<id>/stats.json`:
  - tokens in, out, cache read and cache write, per agent and per loop
  - cache hit rate
  - **estimated API-equivalent cost** at Sonnet prices, labelled as an estimate
  - **elapsed time** per phase and per agent, measured from transcript timestamps rather than estimated
- The full Claude transcripts are copied to `runs/<id>/logs/`.
- `run.json` holds the route, loops, the critic's in-loop scores (not of record), published URL, publish time, week (ISO week or pilot), harness version (git SHA and tag) and VizCritique version.

Scorecards are built from these stats (§11).

---

## 11. Interface with the social repo

The social repo has its own PRD. The harness only promises these files.

### Harness writes (social repo reads)
**`runs/<id>/handover.md`**
```markdown
# Handover: <run-id>
- App title / URL / harness version
- Route (fresh / remake / style-transfer) and source credit
- Audience and the question the app answers
- The one insight (one sentence) + 3 supporting findings with numbers
- Story arc: hook → tension → reveal
- Design choices worth showing (from style-guide.md)
- What's improving the score (strengths the critic found, with evidence)
- What's holding the score back (open issues, by severity)
- For a remake: the original's score and shortcomings, and what the app did about each
- What we'd do with more time
- Screenshots: screenshots/final/*.png
- Data source and caveats
- Inspiration credits (reference vizzes and authors)
```
**`runs/<id>/stats.json`**: as in §10. **`brief.md`**: for the scoring session.
**`runs/<id>/harness-map.json`**: the harness setup at build time, used for the "how it was built" image:
```json
{
  "harness_version": "v0.1.3",
  "coordinator": {"model": "sonnet", "skills": [], "mcps": []},
  "agents": [
    {"name": "builder", "model": "sonnet", "skills": ["build-data-app"], "mcps": ["tableau"], "tokens": 0, "elapsed_s": 0},
    {"name": "critic",  "model": "sonnet", "skills": ["vizcritique-pro"], "mcps": ["tableau", "tableau-public"], "tokens": 0, "elapsed_s": 0}
  ],
  "loops": 2
}
```
The `SessionEnd` hook writes it, reading agent frontmatter and transcript totals.
**Notes for the social repo:** `retro/social-notes/<YYYY-Www>.md` (or `pilot.md`), written by the weekly refresh session.

### Social repo writes (harness reads)
- `score/<run-id>.json`: independent VizCritique score of record and its version
- `scorecard/<run-id>.png` + `.md`: a shareable scorecard showing score and band, the 7 area scores, loops, time, tokens, cache hit rate, estimated cost, harness version, what's improving the score and what's holding it back. Will can add his estimate of how long a person would take, as a comparison line.
- `performance/<run-id>.md`: engagement metrics and comments. To start with, these come from browser or manual exports (LinkedIn's post analytics download and Instagram insights). A paid connector can be considered later if exporting gets tedious.

---

## 12. Weekly refresh session (`/refresh --week <YYYY-Www>`)

### 12.1 Weekly rhythm (UK time)

| Day | Harness | Social repo | Will |
|---|---|---|---|
| **Mon** | Weekly refresh covers last week's 3 runs → **one PR, max 3 changes** → merged → new version tag. That version is **frozen** for the week. | `/social-retro` for the week | Reviews and merges both PRs, adds commentary, queues 3 inbox items |
| **Tue** | 06:00: build item 1 | Score, scorecard and post kit by late morning; posts at 17:00 | Approves the post |
| **Wed** | 06:00: build item 2 | Same | Approves the post |
| **Thu** | 06:00: build item 3 | Same | Approves the post |
| **Fri** | No builds | Tue's post reaches +72h (17:00): capture performance | Free for other projects |
| **Sat** | — | Wed's post reaches +72h: capture performance | — |
| **Sun** | — | Thu's post reaches +72h: capture performance | — |

**Rules**
- **No harness merges from Tue to Thu**, so all 3 apps in a week are built on the same version. Fixes found midweek wait for Monday.
- **Every post is measured at the same point, +72 hours**, even though Tue's post has been up longer by Monday. That keeps the three comparable.
- If a build fails or is skipped, the week continues with the remaining items. The refresh still runs with whatever was posted.
- **Pilot (inbox 001):** build, post, capture at +72h, then a single-app refresh and harness PR. The first full week starts the Monday after.

### 12.2 Keeping one post from skewing the results
- **Topic check:** inbox items about political or sensitive topics are flagged when added and never built (§6.4). That removes the main cause of engagement driven by the subject rather than the work.
- The refresh separates two kinds of signal:
  - **Harness quality:** independent score, loops, tokens, cost, time, gap between the in-loop critic and the independent score, and Will's rating
  - **Audience response:** engagement and comments
- **Audience response alone can't justify a harness change.** It has to show up in at least 2 of the 3 posts, or match a harness-quality signal.
- Comments are read for what they say about the *viz* (clarity, design, accuracy, interaction), not for reactions to the subject.
- Medians across the three are used rather than totals, so one outlier post doesn't dominate.

### 12.3 Session

**Inputs** (for each of the week's runs, or the single pilot run)
1. The independent VizCritique score (`score/<run-id>.json`)
2. Stats: tokens, cost, cache, time (`stats.json`)
3. Social performance and comments (`performance/<run-id>.md`)
4. Will's commentary, given in the PR thread or `runs/<id>/commentary.md`
5. Claude logs of the build (`runs/<id>/logs/`)

**Process**
1. Compare the in-loop critic's last score with the independent score for each run. A large gap means the critic needs work.
2. Build a **weekly summary table**: one row per run, with the harness-quality and audience-response signals side by side. It's saved as `retro/weeks/<YYYY-Www>.md`.
3. Find patterns **across the 3 runs** and against earlier weeks, applying the §12.2 rules.
4. Link each pattern to one place in the harness: an agent prompt, a routing rule, a style default, `config.yaml` thresholds, cache settings or the screenshot step.
5. Write the social repo's notes for the week to `retro/social-notes/<YYYY-Www>.md`.
6. Open **one PR with at most 3 changes**, each with evidence and the effect it's expected to have. A PR may also remove rules, to stop prompts growing without limit.
7. Update `harness/learnings.md`. Anything learned about the rubric becomes a draft upstream issue for Adam, not a change in our copy.

**CI on each PR (GitHub Actions)**
- Agent, skill and config files are valid (frontmatter and schema)
- VizCritique rubric files match the shared package
- No secrets in the diff
- **Merge freeze:** the merge is blocked Tue–Thu (UK time) unless it's marked as an emergency fix

**Inbox topic scan (separate workflow, `inbox-topic-check.yml`):** runs on every push that changes `inbox/` and fills in the Topic check column (§6.4).
- No test build runs in CI. The next inbox build is the test.

**On merge:** CI adds a version tag (v0.1.1 …) and updates `harness/CHANGELOG.md`.

---

## 13. Repository layout

```
tableau-data-app-harness/
├── CLAUDE.md
├── .claude/
│   ├── settings.json          # model: sonnet, subagentPromptCacheTtl, hooks
│   ├── agents/  builder.md  critic.md
│   ├── commands/ data-app.md  refresh.md
│   └── hooks/   save-stats.sh
├── vendor/vizcritique-pro/    # shared package (submodule)
├── harness/ config.yaml  learnings.md  CHANGELOG.md
├── inbox/   index.md  data/
├── tools/   screenshot.ts     # Playwright fallback
├── .github/workflows/  pr-checks.yml  tag-on-merge.yml  vizcritique-sync.yml
└── runs/<run-id>/
    brief.md data-profile.md style-guide.md references/
    scratchpad/ app/ <app>.twbx build-log.md loop-log.md critique-NN.json
    screenshots/ handover.md stats.json run.json logs/ commentary.md
```

`harness/config.yaml` (starting values): `pass_threshold: 95`, `max_loops: 3`, `target_query_s: 1`, `target_load_s: 5`, `cloud_project: Will`, `site: tilpulsebeta`.

---

## 14. Build plan

| Version | Scope | Done when |
|---|---|---|
| **v0.1** | Repo, secrets, network allow list, both MCPs connected in a cloud session. **Screenshot proof (§7.4).** `/data-app` for the **remake** route on inbox item 001, with handover and stats. | Marathon remake published on tilpulsebeta, with screenshots, handover and stats |
| **v0.2** | Full loop logic, fresh and style-transfer routes, data publishing step, skip handling, Tue/Wed/Thu scheduled builds | First full week: 3 items built without Will |
| **v0.3** | Shared VizCritique package, social repo interface live (score, scorecard, performance) | First independent score read back by the harness |
| **v0.4** | `/refresh` (pilot single-app mode + weekly mode), CI checks including the Tue–Thu merge freeze, tagging on merge, VizCritique upstream sync and historical rescoring | First merged harness PR from a weekly refresh |
| **v0.5+** | Move to Tableau Public, connector for social metrics, evals built from accumulated runs | — |

---

## 15. Risks and open items

| Item | Notes |
|---|---|
| **Data Apps on Tableau Public are unconfirmed** | Check when Public launches. If they aren't supported, publish a static dashboard to Public that links to the app, and keep rescoring on screenshots. |
| Server-side images blank for extensions | Playwright fallback (§7.4), proved first in v0.1 |
| Data Apps beta changes | Only the Builder uses the Tableau MCP; record MCP versions in `run.json` |
| Remake data can't be extracted | Skip and log; optionally attach a data file to the inbox item |
| In-loop critic drifts from the score of record | Refresh session compares the two every time |
| Harness rules pile up over time | Max 3 changes per PR, removals encouraged, watch the token trend |
| Copying other authors' styles too closely | The design step takes principles, not designs; credits go in the handover |
| PAT scope | Use the narrowest permissions possible on tilpulsebeta, keep it as a secret only, and rotate it regularly |

---

## Appendix: decision log (grilling session, 12 Dec 2026)

| # | Decision |
|---|---|
| 1 | Tableau Cloud `tilpulsebeta` now; Tableau Public when available |
| 2 | Social uses screenshots for now; the social agent is a separate repo with its own PRD; refresh results can feed back to it |
| 3 | Portfolio work on public-domain data only |
| 4 | The harness publishes the data itself |
| 5 | VizCritique Pro = `viz-critique-pro-studio` from `tableau-ai-utilities` |
| 6 | Fully unattended; Will is involved only in social posting and refresh sessions |
| 7 | GitHub repo, runs in Claude Code cloud |
| 8 | Inbox table, worked through in order; item 001 is the USA 2012 Olympic Marathon 1-mile splits remake |
| 9 | PAT supplied by Will |
| 10 | Aim for 100: stop early only at 95+ with no ethics cap, interactions passing, queries under 1 s and data drawn within 5 s; otherwise use all 3 loops |
| 11 | Tableau Public MCP: `wjsutton/tableau-public-mcp`, assumed working |
| 12 | Will project on tilpulsebeta; only one app there at a time |
| 13 | Each repo reads the other and never writes to it |
| 14 | No self-scoring: the score of record comes from the social repo's independent session |
| 15 | No fixed benchmark set yet; evals develop over time |
| 16 | ~~Refresh per app~~ → **Weekly batches (decided 12 Dec, later in the day):** the pilot app first, then 3 apps a week (Tue/Wed/Thu builds and 17:00 posts). Performance captured at +72h for each. **Monday** weekly refresh → one harness PR, with the version frozen Tue–Thu. Friday free. Audience response alone can't drive harness changes. |
| 24 | **Topic check on the inbox:** no political or sensitive topics. Will wouldn't publish them, and putting them through AI would pull the series away from him as a creator. The rule is applied to planned work only (not in `CLAUDE.md`): a scan runs when items are added, sets the Topic check column to ok or flagged (with a neutral angle suggested where possible), and only `ok` items are built (§6.4). |
| 17 | Record tokens, cost and time for comparisons and social scorecards |
| 18 | Social metrics: browser or manual exports first (Windsor.ai free plan covers 1 source only) |
| 19 | Harness changes go through PRs with CI checks and a version tag on merge |
| 20 | Track VizCritique upstream; rescore historical apps when it changes; give feedback to Adam upstream |
| 21 | Always publish the best version at the end of the loops; handover covers what's improving the score, what's holding it back, and what we'd do with more time |
| 22 | One shared VizCritique package across both repos |
| 23 | First app ships in the next few days; later builds wait for Tableau Public |
