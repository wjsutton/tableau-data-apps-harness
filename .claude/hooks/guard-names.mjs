// PreToolUse hook on publish-workbook and publish-datasource: refuses the names in HARNESS_PROTECT (separated by ";"),
// so a trial build can't replace a live app or its data. And in a test run (runs/<run-id>/test-mode, made by
// `run.ts start <run-id> --test`), refuses every name but the test ones.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { buildRun, readInput, root } from './gate-run.mjs';

const plain = (name) => String(name ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase(); // Tableau ignores case
const names = (process.env.HARNESS_PROTECT ?? '').split(';').map((n) => n.trim()).filter(Boolean);
let input = {};
try {
  input = readInput();
} catch { /* unreadable input has no name, so it is refused where names matter */ }
const name = plain(input.tool_input?.name);
const run = buildRun(input.session_id);
let no = '';
if (names.length && (!name || names.some((n) => plain(n) === name)))
  no = `${name ? `"${name}" is protected for this run` : 'the publish has no name'}. Never replace these: ${names.map((n) => `"${n}"`).join(', ')}. Publish under another name, and use it for the whole run.`;
else if (run && existsSync(join(root, 'runs', run, 'test-mode'))) {
  const isData = String(input.tool_name).endsWith('publish-datasource');
  if (isData ? !/\S test data$/.test(name) : name !== 'data app test')
    no = `this is a test run, so ${isData ? 'name the data source "<slug> test data"' : 'name the workbook "Data App test"'}, not "${input.tool_input?.name ?? ''}".`;
}
if (no) {
  console.error(`Don't publish: ${no}`);
  process.exitCode = 2;
}
