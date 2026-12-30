---
description: Run only the Researcher and the Story Detective on an earlier run's data, in a new run folder, and stop so the documents can be reviewed. Builds and publishes nothing
argument-hint: "<run-id>"
---

Run the Researcher and the Story Detective by themselves on the data of `$ARGUMENTS`, then stop. You are the coordinator: hand the agents paths, never pasted content. Don't build, query Tableau, publish, commit, or touch the inbox. Stay in the repo root and run one plain command per call.

1. If `runs/<run-id>/data/` doesn't exist, say so and stop. If `runs/.current` exists, a build may be in progress: say which, and stop.
2. Make a new run folder, so the earlier run stays as it was and its findings stay out of sight. Its ID is `<UK date>-<inbox id>-<slug>-story` (`TZ=Europe/London date +%F`; inbox id and slug from the earlier run ID). If that exists, add `-2`, `-3` and so on; don't read or change the folder that is there. Run `npx tsx tools/run.ts start <new-id>`, then `npx tsx tools/run.ts copy-data <run-id>`. If that brought a `data/card.json`, it holds what the earlier run decided, so draft it again: `python3 tools/clean_csv.py runs/<new-id>/data/source/<file> --out runs/<new-id>/data --name <name of the CSV in data/>`, with `--source` as in the card if its `source.status` is `supplied`.
3. Write the new folder's `data-profile.md` from the earlier run's, with **only**: app title, source and credit, published data source (name and LUID), row count, what was cleaned, and the field table without ranges or values. Leave out everything that run found: subject facts, caveats, findings. If you aren't sure whether a line is a finding, leave it out.
4. `npx tsx tools/run.ts phase START story`. Start one `researcher` agent and, when it has finished, one `detective` agent, each with this prompt and nothing else (leave out the last sentence if there is no `data/source/unpacked/`):

   > Run folder: `runs/<new-id>`. Goal: find the stories in this dataset that the general public would care about most. The original viz is unpacked in `data/source/`; its subject sets the scope. <If there is one: "The Data card is `runs/<new-id>/data/card.json`."> <For each file in `data/background/`: "Background from the user, read it first: `runs/<new-id>/data/background/<file>`.">

   If the researcher fails, start the detective anyway: it works from the data alone.

5. Run `npx tsx tools/check-facts.ts --run <new-id> --story` yourself. If it fails, send the detective its output once, with SendMessage (load it with ToolSearch, `select:SendMessage`). Then `npx tsx tools/run.ts phase END story`.
6. `npx tsx tools/stats/save-stats.ts < /dev/null`, then `npx tsx tools/run.ts finish`. Do this even if the detective failed. It adds The subject, Caveats and Findings to `data-profile.md`: that is its job, so leave them.

Reply with the new folder, the Audience summary, the stories in order, what `check-facts.ts` says, the time and estimated cost from `stats.json`, and the paths of the documents to review, `story/06_story_brief.md` first.
