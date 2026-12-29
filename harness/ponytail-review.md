# Ponytail review: complexity and reuse

Branch `harness-cleanup` (after commits 0d96d8d and 37a6dec). Read-only review in three parts: orchestration, tools, and setup/CI. I spot-checked the starred items against the code. The rest is reviewer evidence I did not re-verify.

## Do first: small, low risk

| # | Change | Evidence | Saves |
|---|---|---|---|
| 1* | Delete `session-start.sh`, `load-env.sh` and `with-env.mjs --export`. They put the PAT into every Bash shell, and no prompt or Bash step reads `TABLEAU_*`. The TS tools load `.env` themselves. | `settings.json` SessionStart, `load-env.sh:6` | ~25 lines, 1 hook, smaller secret exposure |
| 2* | Replace the `vizcritique-rubric` CI job and `vizcritique-compare.mjs` with one check in `validate-config.mjs`: `git rev-parse HEAD:vendor/vizcritique-pro/upstream` == `UPSTREAM.json tree_sha`. They match today. | `pr-checks.yml:39-72` | 1 job, 1 script, a network clone |
| 3 | Bug: `vizcritique-sync.mjs:84-93` lists runs to rescore from `runs/`, which git ignores, so in CI the list is always empty. | `.gitignore:12` | fix |
| 4 | Remove dead ignore and filter rules for `runs/`. | `.gitignore:6-7`, `tag-on-merge.yml:14-16`, `pre-commit:5` | 5 min |
| 5 | `save-stats.sh` only wraps `npx tsx`. Call the TS directly, and move the stdin guard into TS. | `contracts.md:37` | 37 lines |
| 6 | Drop `site` from `config.yaml` (code reads only the env), and keep one naming scheme for `.env` keys. | `config.yaml:14`, `with-env.mjs:14-24` | drift |

## Do next: move deterministic work out of prompts

The LLM does work that code should do, and code then checks it.

- **`run.ts record` / `run.ts finish`:** derive `run.json` (sha, tag, versions, `published_at`) from files and git, then run save-stats and check-run. Today the model writes it (`data-app.md:233`), and `check-run.ts` checks it.
- **`loop-log.ts --best`:** pick the best loop and apply the decide rules (`data-app.md:155, 184-186`). That is model arithmetic over JSON.
- **Run ID, eligible inbox rows, set row to `building`:** these are scripts, not prose (`data-app.md:53-61`). The run ID rule is stated 3 times.

Together these cut about 50-70 prompt lines from `data-app.md`, where model arithmetic errors would otherwise land.

## Tools: make components visible

*Tools import other tools.* `local-app.ts` imports `screenshot.ts`, `a11y-gate`/`data-gate`/`local-app` import `data-layer.ts`, and `check-run.ts` and `lib/untested.ts` import `screenshot.ts`. Rule to adopt: a command imports only from `lib/`.

1. **`lib/shots.ts`:** `screenshot.ts:210-300` and `local-app.ts tryApp` are the same shot runner with different `open()`. Extract it, ~100 lines.
2. *`a11y-gate.ts:38-41` scrapes `local-app` printed text by regex. Have `local-app` export a function returning `{audit, checks}`, ~15 lines.
3. **One Tableau Public client:** `tableau-public.ts` and `twbx.py` both fetch and unzip the same workbook. Move `styleOf` into `twbx.py`, and fold `zip.ts` into `twbx-hash.ts`, ~70 lines.
4. **Finish the first pass:** 7 tools still hand-check run IDs instead of `runFolder`, and the loop number is parsed 6 ways. Add `parseLoop` to `run-folder.ts` and put `--help` in `runLiveMain`, ~40 lines.
5. **One `tableauEnv()`** with no `Object.assign(process.env, …)` (`embed-session.ts:39`, `gate/source.ts:23`). One `lib/browser.ts launch()` for the 4 launch sites.
6. **One Python helper** for "open the one table in a .hyper", which exists 3 times, and for delimiter sniffing, which exists 2 times.

Leave alone: merging perf with screenshot, publish-check with tested-check, or the three facts tools. They have different callers and jobs.

## Orchestration

- **Merge `guard-names` into `guard-publish`.** Both hook the same publish call.
- **Delete the subagent branch of `guard-agents.mjs:9`.** No agent's `tools:` includes Agent, so frontmatter already enforces it.
- **Port `keep-running.sh` to node,** so hooks are one language.
- **`guard-results.mjs:25-59`** is a 35-line shell parser that is "not a sandbox". You could keep only the Write/Edit path check, because tested-check and app_hash catch tampering. This is medium risk: it loses a deterrent.
- **Rules stated in 3-6 places:** the headline rule, test publish names, perf timeouts and exit codes, the READY FOR CRITIC protocol, what the Critic must not see, and "rate is total over total". State each once, in the file of the agent that acts on it, and link to it from the others.
- **`contracts.md` (570 lines):** keep the ~200 lines of real interfaces (run folder, inbox, run.json, facts, queries, card, gate reports, Builder replies). Move tool semantics, a11y thresholds, perf and stats to `--help` or code, ~250-300 lines. This is medium risk: agents are told to read named sections (`detective.md:15`).

## Deployment and reuse

- **Release machinery is too big for one user,** and has drifted: README says v1.1.0, but the only tags are `v1` and `v1.0.0`. Use manual `git tag` + `gh release create --generate-notes`, and drop `tag-on-merge`, `release.mjs` and `RELEASE_TOKEN`. `run.json` already records sha and `git describe`.
- **`requirements.txt`** for the Python packages; today README is unpinned and CI pins one. Add an `npm run doctor` that checks Node, Python packages, chromium, `.env` key names (never values) and the config. Missing Hyper silently skips tests (`helpers.ts:66`).
- **Several versions side by side:** add `app_name` to `config.yaml`, used by the prompts and `guard-names`, so worktrees stop sharing the `Data App` workbook.
- **Topic-check workflow:** make it read-only (fail on blank or flagged rows) instead of bot commits plus a state file.

### Plugin split: revised (see the next section)

The four-plugin split below is **not recommended**. The section "Plugins vs token cost" explains why. This was the original proposal:

```
plugins (each: .claude-plugin/plugin.json, agents/, skills/, commands/, hooks/hooks.json)
  unattended-run      run.ts, phases, keep-running, save-stats, guard-agents
  fact-checked-story  researcher, detective, facts tools
  vizcritique         critic, vizcritique-pro skill, check-critique, vendor rubric
  tableau-data-app    builder, build-data-app, gates, publish guards, dataLayer
tools/ grouped: run/ data/ facts/ app/ gates/ browser/ live/ stats/ env/
project (user state): .claude/settings.json, harness/config.yaml, .env, inbox/, runs/
```

What blocks plugins today:

- **Paths:** `$CLAUDE_PROJECT_DIR/.claude/hooks` and relative `tools/`/`vendor/` paths (58 references). These need `${CLAUDE_PLUGIN_ROOT}` or a `tdah` bin.
- **Hooks in agent frontmatter** (`builder.md:8`, `critic.md:7`, `researcher.md:7`). Plugin agents may ignore them; this is unverified.
- **Personal specifics in generic code:** "Open questions for Will" (`check-facts.ts:22`), and `tilpulsebeta`/`Will` in `config.yaml`.
- **Project-only settings:** `permissions`/`env` in `settings.json` can't ship in a plugin.

## Plugins vs token cost

The goal is narrow subagents, so each one loads only what its job needs. Plugins don't help with that:

- **A plugin agent loads the same prompt as a project agent.** Packaging saves no tokens.
- **Plugin agents ignore `hooks:` and `mcpServers:` frontmatter** (docs: plugins/components, sub-agents). The Builder, Critic and Researcher guards would move to one plugin `hooks.json` that filters on `agent_type`. That works, because hook input carries `agent_type`, but the docs don't say whether the value is `plugin:builder` or `builder`. Test it first.
- **Everything gets namespaced.** Agents become `plugin:builder`, and Tableau tools become `mcp__plugin_<p>_tableau__*`. That touches every `tools:` list, every hook matcher and `guard-agents.mjs`.
- **`permissions` and `env` can't ship in a plugin.** The project still needs its own `settings.json`.
- **The four parts aren't independent.**
  - `run.ts` and `check-facts.ts` are used by the command, the Detective and the Builder's skill.
  - Facts use Hyper and the VDS query shape, so "fact-checked-story" is Tableau-specific.
  - Only the Critic stands alone: the agent, the `vizcritique-pro` skill, `check-critique.mjs` and the vendored rubric. Its only input is a screenshots folder with `manifest.json`.

**Recommendation:** keep the harness as a project. If you want reuse, extract one `vizcritique` plugin, and do it after the token work below.

## Where the subagents' tokens actually go

Sizes are bytes; divide by about 4 for tokens. Each of these is paid again on every job, and up to 3 loops plus fix jobs.

| Agent | Loads at start or reads every job | Size | Cut |
|---|---|---|---|
| Builder | `humanizer` preloaded (`builder.md:7`), used at one step | 34 KB, ~8.5k tokens | Stop preloading it. Have the Builder call the Skill only in jobs that change words. `tools/lib/ai-tells.ts` already checks the same habits in code. |
| Critic | upstream `SKILL.md` 38 KB, 2 expertise files 13 KB, schema 11 KB, own skill 11 KB | ~73 KB, ~18k tokens | Distil the upstream rules the harness actually uses into the skill. Keep the full upstream for `/refresh` and CI. Risk: drift from the rubric, so diff it at each `vizcritique-sync`. |
| Detective, Builder, Critic | "read `contracts.md` section X", and a Read loads the whole 61 KB file | ~15k tokens each time | Split it into `harness/contracts/<section>.md`. Same words, and each agent reads only its own sections. |
| Coordinator | `data-app.md` 34 KB, in context for the whole run | ~8.5k tokens on every turn, cached | Script the deterministic steps (above) to shrink it. |

Done: the `contracts.md` split. The Coordinator now reads about 25 KB of contracts at the start instead of 61 KB. The Detective, Builder and Critic open only the files named in their prompts.

Done 26 Dec 2026, at Will's request: the Builder reads the humanizer skill when it writes words. The reasoning below is why it was left until then.

Was not done: the humanizer row. (Since 21 Dec 2026 a new Builder starts each loop, so it now pays for the skill once per loop; still preloaded, because every loop writes words.) It writes words in its first job, so loading the skill on demand would save only a few early turns. `tests/ai-tells.test.ts` also expects the skill to be preloaded, on purpose.

`vizcritique-pro` is untouched. It is the scoring judge, so it stays as it is.

## Not checked

- Agents skimmed or did not read: `stats/*` internals, `gate/schema|card-rules|reconcile|report`, `dataLayer.js`, `topic-check.mjs`, `validate-config.mjs`, and most individual test cases.
- Not run: `typecheck`. `npm test` passed (365 tests, 36 s, offline).
- The claim that plugin agents ignore `hooks` frontmatter is from memory, not the docs.
