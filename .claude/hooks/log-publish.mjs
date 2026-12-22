// PostToolUse hook on publish-workbook, which runs only after a publish that worked: adds the time, the loop, the
// workbook's name and the app's hash to the run's publishes.jsonl. So run.json's published_at is copied from a record, not
// remembered (tools/check-run.ts compares the two), and tools/tested-check.ts can say if what was published was tested.
// Contract: harness/contracts.md "Publishing".
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildRun, readInput, root, runTool } from './gate-run.mjs';

const { session_id, tool_input } = readInput();
const run = buildRun(session_id);
if (run) {
  const file = String(tool_input?.workbookFilePath ?? '');
  const [, loop = null] = file.match(/[\\/]tmp[\\/]loop-(\d\d)[\\/]/) ?? [];
  const at = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const { status, said } = runTool('publish-check.ts', '--hash', '--twbx', file);
  appendFileSync(join(root, 'runs', run, 'publishes.jsonl'), JSON.stringify({ at, loop, workbook: tool_input?.name ?? null, app_hash: status === 0 ? said : null }) + '\n');
}
