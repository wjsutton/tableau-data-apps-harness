// PostToolUse hook on Write, set in .claude/agents/critic.md so it applies to that agent only.
// Checks the format of a critique as it is saved, and that a critique of a build says whether the headline is true. Exit 2 hands the errors to the Critic, which has no shell to check for itself.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const { cwd, tool_input } = JSON.parse(readFileSync(0, 'utf8'));
const file = resolve(cwd ?? root, tool_input?.file_path ?? '');
if (/^runs\/[^/]+\/(critique-\d\d|references\/original\/critique)\.json$/.test(relative(root, file).replaceAll('\\', '/'))) {
  const validator = fileURLToPath(new URL('../../vendor/vizcritique-pro/scripts/validate-critique.mjs', import.meta.url));
  const { status, stdout, stderr } = spawnSync(process.execPath, [validator, file], { encoding: 'utf8', timeout: 20_000 });
  if (status !== 0) {
    console.error(`The critique was saved, but its format is wrong. Fix it and write the file again, with the same scores:\n${`${stdout ?? ''}${stderr ?? ''}`.trim()}`);
    process.exitCode = status === null ? 1 : 2;
  } else if (/critique-\d\d\.json$/.test(file) && !/Headline check:[^]*\b(true|false)\b/i.test(JSON.parse(readFileSync(file, 'utf8')).notes ?? '')) {
    console.error('The critique was saved, but `notes` has no "Headline check:" with `true` or `false`. Take the main heading literally, count who it fits and who it leaves out with a query, add the result, and write the file again. If it is false, add a `high` fix and score Message Alignment again.');
    process.exitCode = 2;
  }
}
