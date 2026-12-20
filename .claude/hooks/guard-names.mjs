// PreToolUse hook on publish-workbook and publish-datasource: refuses the names in HARNESS_PROTECT (separated by ";"),
// so a trial build can't replace a live app or its data. Does nothing unless HARNESS_PROTECT is set.
import { readFileSync } from 'node:fs';

const plain = (name) => String(name ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase(); // Tableau ignores case
const names = (process.env.HARNESS_PROTECT ?? '').split(';').map((n) => n.trim()).filter(Boolean);
if (names.length) {
  let name = '';
  try {
    name = plain(JSON.parse(readFileSync(0, 'utf8')).tool_input?.name);
  } catch { /* unreadable input has no name, so it is refused */ }
  if (!name || names.some((n) => plain(n) === name)) {
    console.error(`Don't publish: ${name ? `"${name}" is protected for this run` : 'the publish has no name'}. Never replace these: ${names.map((n) => `"${n}"`).join(', ')}. Publish under another name, and use it for the whole run.`);
    process.exitCode = 2;
  }
}
