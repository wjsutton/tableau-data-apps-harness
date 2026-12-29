# Harness contracts

The shared interfaces every part of the harness relies on. These files say *exactly what*; "PRD §n" in a comment points to a private planning document that is not in the repo. If a component needs to change one of these, change its file in the same PR.

Each section is its own file, so an agent reads only the ones its job needs. Code comments name a section, such as `harness/contracts.md` "Screenshots": find its file here.

| Section | File |
|---|---|
| Run ID and run folder | `harness/contracts/run-folder.md` |
| Run tools | `harness/contracts/run-tools.md` |
| Inbox | `harness/contracts/inbox.md` |
| Environment (cloud environment secrets / variables) | `harness/contracts/environment.md` |
| run.json | `harness/contracts/run-json.md` |
| critique-NN.json | `harness/contracts/critique.md` |
| stats.json (written by the SessionEnd hook) | `harness/contracts/stats-json.md` |
| harness-map.json | `harness/contracts/harness-map-json.md` |
| Screenshots | `harness/contracts/screenshots.md` |
| Local app | `harness/contracts/local-app.md` |
| Data card | `harness/contracts/data-card.md` |
| queries.json | `harness/contracts/queries-json.md` |
| facts.json | `harness/contracts/facts-json.md` |
| story/ | `harness/contracts/story.md` |
| Data Gate | `harness/contracts/data-gate.md` |
| Accessibility Gate | `harness/contracts/a11y-gate.md` |
| Publishing | `harness/contracts/publishing.md` |
| Tableau Public workbook | `harness/contracts/tableau-public.md` |
| Tableau Public details | `harness/contracts/tableau-public.md` |
| Original viz images | `harness/contracts/tableau-public.md` |
| Performance | `harness/contracts/performance.md` |
| Loop log | `harness/contracts/loop-log.md` |
