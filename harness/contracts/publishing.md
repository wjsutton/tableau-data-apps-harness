# Publishing

## Publish check

```
npx tsx tools/publish-check.ts --run <run-id> --twbx <file>
```

Run it on the `.twbx` before every `publish-workbook`. Exit 0 if `gates/` has a tier 4 pass of the Data Gate and a pass of the Accessibility Gate with the `app_hash` of the app inside the file, 1 with the reason if not. Any loop's pass counts, so an earlier loop can be published again. A change after the pass, however small, needs a new pass and a new package. For a `.twbx` in `tmp/loop-NN/`, it also refuses an app that loop can no longer test (Live tests). `--hash --twbx <file>` only prints the app's hash.

## Live tests

The Builder times and tests its own published app, in the same job as the fixes. The coordinator writes `interactions.json`, and runs the live tools only for loop `00`, `--loop final` and a test it has corrected. The Builder ends a loop's job with one of:

| Reply | Means |
|---|---|
| `TESTS NEEDED` | `interactions.json` is missing or no longer fits the app. Nothing is published yet. The Builder names `tmp/tests-NN.json`, the tests it proposes (`--filters` format, passing in `local-app.ts`); the coordinator checks every expected value itself, merges them into `interactions.json` and continues the Builder. Always in loop 01, and again whenever a change needs a new test: a feature or fix is never dropped or cut to avoid one |
| `READY FOR CRITIC` | The last publish is tested and is the loop's work |
| `NOT PUBLISHED` | A Gate said `STOP`. An earlier publish of the loop, if it was tested, is the loop's work |

A live test is one `screenshot.ts` run that finished: exit 0 or 3, the app not blank, and the computer awake throughout. With `live_smoke: on`, local loop `01` has one too, on `Data App test`; its work is still the app in its local pictures, so the smoke never stops that app being saved or published later. A loop gets `test_attempts` of them; `screenshot.ts` then refuses to start, except for `--loop final`. The Builder keeps the last one for the repairs that the readers ask for. Each `screenshot` line in `vds-queries.jsonl` has `finished`, and `app_hash`, the app that was live when the run began (from the last line of `publishes.jsonl`; null if that has none).

Once a loop has used its tests, `save-loop` and the publish check refuse any app but the one the last test looked at, so nothing untested can become that loop's work. If nothing recorded which app that was, they don't refuse. `tmp/loop-NN/final/` is exempt: it holds the Final repair, which both Gates still check and `--loop final` tests live.

```
npx tsx tools/tested-check.ts --run <run-id> --loop <NN>
```

The coordinator runs it before it sends a loop to the Critic. Exit 0 if the run's last publish is from that loop, the loop's last test finished on that same app, and `tmp/loop-NN/` still holds it (`app/` and the `.twbx`). Otherwise it prints `Not ready: <reason>` and exits 1. If the app is the tested one but the Builder didn't finish the loop, it lists what is left and exits 2: `scratchpad/notes.md` not changed since the loop's `START build NN` in `phases.log`, or no `tmp/loop-NN/humanized.json`, or the tested app's words differ from it, or a fix in the last critique with no row or no pictures in `fixes-NN.md` (`critique.md`). This proves a record was made after the last change of words, not that the humanizer pass was good, nor that one ran: the Builder could run `humanized.ts` alone. A one-word label ("Men") isn't counted as words, and a two-word selector is.

## Gate hooks

Registered in `.claude/settings.json`, except `guard-results.mjs`, which is in `.claude/agents/builder.md` and so acts on the Builder only. `guard-bash.mjs` (all agents) and `guard-critic-bash.mjs` (Critic only) guard Bash, not publishing: see `harness/components.md`. Like the agent guard, they act only in sessions listed in the current run's `sessions.txt`; subagents share their session's ID.

| Hook | Fires on | Does |
|---|---|---|
| `data-gate-save.mjs` | after Write or Edit of `queries.json` or a `.js` file in the run's `app/.../content/`, or a `.svelte` or `.js` file in its `story/` | Runs the Data Gate with `--trigger save` (tiers 1 and 2). Issues go to the agent that saved (exit 2). If the Gate can't run, the agent carries on |
| `guard-names.mjs` | before `publish-workbook` and `publish-datasource` | With `HARNESS_PROTECT` set, denies the names in it (separated by `;`, ignoring case and spacing), and a publish with no name, in every session. In a test run (`test-mode` in the run folder), denies every workbook name but `Data App test`, and every data source name that doesn't end in ` test data` |
| `guard-publish.mjs` | before `publish-workbook` | Runs the publish check on `workbookFilePath` and denies the call with its reason. If the check can't run, or the hook can't tell whether this is a build, it denies too |
| `log-publish.mjs` | after a `publish-workbook` that worked | Adds `{"at": "<ISO time>", "loop": "03", "workbook": "Data App", "app_hash": "<hash>"}` to `publishes.jsonl`. `loop` comes from `tmp/loop-NN/` in the path, and is null without it; `app_hash` is null if the file can't be read |
| `guard-results.mjs` | before the Builder's Write, Edit and Bash | In any run folder, denies writing `interactions.json`, `performance*.json`, `vds-queries.jsonl`, `publishes.jsonl`, `screenshots/` and `gates/`, and running `tools/truth-checks.ts`. Reading and copying from them are allowed. A script could still get round the Bash check. It doesn't look at `sessions.txt` |

Changes made through Bash don't fire the save hook. The publish hook still catches them.
