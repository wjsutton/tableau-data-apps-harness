# Inbox

- File: `inbox/index.md`. Markdown table; columns in this order:
  `ID | Week | Type | Source | Brief | Topic check | Status | Run ID | Published URL | Posted | Notes`
- Statuses: `queued` → `building` → `published` → `posted` → `reviewed`, or `skipped` (reason in Notes), or `blocked` (built, but no loop passed the Gates, so nothing was published; what still fails in Notes). This supersedes PRD §6.1's `retro-due`/`done`.
- Topic check: `ok` or `flagged: <reason> — suggested angle: <angle or "none">; suggested replacement: <x>`. Written only by the topic-check workflow, which tracks what it wrote in `inbox/.topic-check-state.json` (workflow-only; never edit it). Any hand edit to a Topic check cell is reset and rescanned. The coordinator builds only rows whose cell is exactly `ok`. Edits to Type, Source, Brief or Notes trigger a rescan; Status edits don't.
- Source is a Tableau Public URL (`remake`), a URL and a data file (`style-transfer`) or a data file (`fresh`). `tools/inbox-add.ts` decides which from what it is given, and refuses the rest with what to do instead. A data file is a CSV or TSV (`.csv`, `.tsv`, `.txt`), and must pass `python3 tools/clean_csv.py <file> --check` before its row is added. `--source "<web address or credit line>"` is kept in Notes as `source: ...`.
- Data files stay on the computer they were added on: git ignores `inbox/data/`, because the repo is public. So a row with a data file can only be built there, and the topic-check workflow leaves it as it is when it can't see the file.
- The build picks the **first** row with `Status = queued` and `Topic check = ok`.
- The harness writes Status, Run ID and Published URL. The social repo's workflow (via Will) sets `posted`.
