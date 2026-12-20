// PostToolUse hook on publish-workbook, which runs only after a publish that worked: adds the time, the loop and the
// workbook's name to the run's publishes.jsonl, so run.json's published_at is copied from a record, not remembered.
// tools/check-run.ts compares the two. Contract: harness/contracts.md "Publishing".
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildRun, readInput, root } from './gate-run.mjs';

const { session_id, tool_input } = readInput();
const run = buildRun(session_id);
if (run) {
  const [, loop = null] = String(tool_input?.workbookFilePath ?? '').match(/[\\/]tmp[\\/]loop-(\d\d)[\\/]/) ?? [];
  const at = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  appendFileSync(join(root, 'runs', run, 'publishes.jsonl'), JSON.stringify({ at, loop, workbook: tool_input?.name ?? null }) + '\n');
}
