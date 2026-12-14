# Agent tool audit

2026-12-15. Which tools the `builder` and `critic` used in past runs, and what was trimmed.

| Agent | Tools before | Tools after | `maxTurns` |
|---|---|---|---|
| builder | 17 | 15 | 100 (most seen: 48) |
| critic | 11 | 6 | 30 (most seen: 12) |

## Evidence, and its limits

- `runs/*/logs/` has subagent transcripts for one run only (`2026-12-13-001-marathon-mile-splits-2`): 1 Builder and 3 Critics. `2026-12-14-001` has an empty `logs/`, and `2026-12-13-001` has none.
- So the counts also use this project's own Claude Code transcripts (`~/.claude/projects/`), where the hook copies `logs/` from. Together: 4 Builders and 14 Critics, including trials, two scorings of the original, one interrupted Critic and one connection test. The run in `logs/` is in both places and is counted once.
- **Zero MCP calls doesn't mean a tool isn't needed.** The `tableau` MCP server didn't load in either full build, so the Builder called the same server from Bash scripts (`tmp/mcp-call.mjs`, `tmp/tableau-mcp.mjs`). Those calls are counted in "via Bash" and treated as use.
- Most transcripts are older than the current prompts, and no full run has used the current ones.
- `SubagentHandback` also appears in the transcripts. Claude Code adds it itself, so it isn't in `tools:`.

## builder

| Tool | Calls across all runs (in `logs/`) | Named in a skill or prompt | Keep/drop |
|---|---|---|---|
| Read | 78 (7) | y | Keep: reads the brief, critiques and images |
| Write | 12 (5) | y | Keep: writes the app and run files |
| Edit | 0 | n | Keep: file tool; it has edited through Bash so far |
| Bash | 201 (50) | y | Keep: unzip, package, test |
| Glob | 0 | n | Keep: file tool |
| Grep | 0 | n | Keep: file tool |
| Skill | 0 | y | Keep: `builder.md` tells it to use three skills. All three are preloaded, so this is a candidate for next time |
| `mcp__tableau__list-projects` | 0, 2 via Bash (1) | y | Keep: `build-data-app` step 5 |
| `mcp__tableau__list-datasources` | 0, 2 via Bash (1) | y | Keep: step 2 |
| `mcp__tableau__get-datasource-metadata` | 0, 3 via Bash (1) | y | Keep: step 2 |
| `mcp__tableau__query-datasource` | 0, 7 via Bash (3) | y | Keep: step 2 |
| `mcp__tableau__scaffold-data-app` | 0, 4 via Bash (3) | y | Keep: step 1 |
| `mcp__tableau__publish-workbook` | 0, 8 via Bash (3) | y | Keep: step 5 |
| `mcp__tableau__list-views` | 0, 6 via Bash (3) | y | Keep: step 5, finds the view LUID after publishing |
| `mcp__tableau__list-workbooks` | 0, 1 via Bash (0) | n | Keep: called once, to find the published `Data App` |
| `mcp__tableau__get-workbook` | 0 | n | **Drop**: never called, never named |
| `mcp__tableau__get-view` | 0 | n | **Drop**: never called, never named; `list-views` gives the LUID |

Skills invoked through `Skill`: none.

## critic

| Tool | Calls across all runs (in `logs/`) | Named in a skill or prompt | Keep/drop |
|---|---|---|---|
| Read | 279 (61) | y | Keep: rubric, screenshots, app code |
| Write | 17 (4) | y | Keep: writes the critique |
| Glob | 22 (3) | n | Keep: used in almost every critique |
| Grep | 27 (10) | n | Keep: finds the code for each fix, and rows in the CSV |
| Skill | 0 | n | **Drop**: `vizcritique-pro` is preloaded through `skills:`, and it forbids calling other skills |
| `mcp__tableau__query-datasource` | 1 (0) | y | Keep: Method step 2. The one call was a connection test, which failed to sign in |
| `mcp__tableau__get-datasource-metadata` | 0 | n | Keep, in doubt: `query-datasource`'s own description says to check field metadata first |
| `mcp__tableau__list-views` | 0 | n | **Drop**: never called, never named |
| `mcp__tableau__get-view` | 0 | n | **Drop**: never called, never named |
| `mcp__tableau-public__get_workbook_details` | 0 | n | **Drop**: the coordinator saves the original's details |
| `mcp__tableau-public__get_workbook_image` | 0 | n | **Drop**: the coordinator saves the original's images |

Skills invoked through `Skill`: none.

`Edit` isn't in the Critic's list, but three Critics tried it 8 times (refused each time) to correct their own JSON, then rewrote the file with `Write`. Not added: this change only trims.

## Turns

A turn is one model reply, usually with tool calls. An invocation runs from the agent being started or resumed to its reply.

| Agent | Turns per invocation | Most |
|---|---|---|
| builder | Full builds: 28, 7, 19, 16, 40, 48 and 28, 21, 9 (the second set is in `logs/`). Design trials: 10, 7, 11 | 48 |
| critic | Full critiques: 8 to 12. Format corrections: 3 and 5 | 12 |

`maxTurns` isn't the number of build/critique loops. That is `max_loops: 3` in `harness/config.yaml`, unchanged.

Tested with a throwaway agent (Claude Code 2.1.209, `maxTurns: 4`, a preloaded skill, no `Skill` tool):

- The count starts again each time an agent is resumed, so the cap applies to each design or loop, not to the whole run.
- An agent that reaches the cap stops **without an error**: the coordinator gets its last bit of text, not a report. A missing critique file or published URL is the sign.
- `skills:` still preloads the skill when `Skill` isn't in `tools:`.

## Critic independence

Nothing in the Critic's Method or in `vizcritique-pro` needs `build-log.md`; the skill already tells it not to read it. No past Critic opened `build-log.md`, `loop-log.md` or the run's `scratchpad/` with Read. The new line under Inputs also says that format files are fine: Critics read `vendor/vizcritique-pro/VERSION`, the schema and `harness/contracts.md`, and a guessed version is one reason `critique-01.json` once failed validation.

## Tableau's own skill

Tableau publishes [tableau-data-app-authoring](https://github.com/tableau/tableau-plugin/blob/main/src/plugin/skills/tableau-data-app-authoring/SKILL.md) (Apache-2.0). Not adopted here, because this change leaves the skills and `.mcp.json` alone. If it is adopted later:

- **Worth taking:** its scripts `apply_plan.py`, `wire_datasource.py` and `package_twbx.py`. They replace steps the Builder does by hand (the scaffold's edits, the `<datasources>` XML, the zip layout) and stop with an error instead of producing a broken workbook. The scripts themselves haven't been read or run yet.
- **Doesn't fit an unattended run as written:** it asks the user questions, defaults to Personal Space, and stops unless `request-workbook-upload` is available, which `.mcp.json` doesn't expose.
- **Tools:** it names `get-workbook` only for reusing another workbook's data source, which no harness route does. Put it back if that changes.

## Verify on next run

- The `tableau` MCP server loads for the subagents. Until it does, the MCP entries in `tools:` are untested and the Builder can only publish through a script.
- The Critic scores normally without the `Skill` tool, and its file passes validation first time.
- The Critic can run `query-datasource`, and whether it ever needs `get-datasource-metadata`.
- Neither agent reaches its `maxTurns`. The Builder's design and build prompts have grown since most of these transcripts.
- The Critic doesn't open `scratchpad/`, `loop-log.md` or `build-log.md`. This is a prompt rule; `Read` can still reach them.
