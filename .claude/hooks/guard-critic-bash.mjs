// PreToolUse hook on Bash, set in .claude/agents/critic.md so it applies to that agent only.
// The Critic must stay read-only, so Bash runs two commands: tools/csv_sql.py, which reads the run's CSVs and can't write, and
// tools/use-app.ts, which uses a copy of the app and writes only its own pictures.
// Anything else is refused, and so is anything this hook can't read for certain (fail closed).
import { deny, readInput } from './gate-run.mjs';

const COMMANDS = ['python3 tools/csv_sql.py', 'npx tsx tools/use-app.ts'];
const ALLOWED = 'The Critic can run only: python3 tools/csv_sql.py <run-id> "<one SELECT>" [--limit N], '
  + 'or npx tsx tools/use-app.ts <run-id> <NN> <seat> \'<steps as JSON>\' [--phone], '
  + 'as one plain command from the repo root, with the SQL in double quotes (no $, `, \\ or ! in it) '
  + 'or single quotes (no \' in it), and the steps in single quotes (part of a name is enough: "Connell" for O\'Connell). No pipes, redirects, ; or &&.';

/** One shell word: plain, or one quoted string bash would pass on unchanged. */
const WORD = /^(?:[A-Za-z0-9._\/=-]+|'[^'\n]*'|"[^"$`\\!\n]*")/;

export function allowed(command) {
  if (typeof command !== 'string') return false;
  let rest = command.replace(/^[ \t]+|[ \t]+$/g, '');
  const start = COMMANDS.find((c) => rest.startsWith(c));
  if (!start) return false;
  rest = rest.slice(start.length);
  let words = 0;
  while (rest) {
    const gap = rest.match(/^[ \t]+/);
    if (!gap) return false; // words must be apart, and the script name must end where it ends
    rest = rest.slice(gap[0].length);
    const word = rest.match(WORD);
    if (!word) return false;
    rest = rest.slice(word[0].length);
    words++;
  }
  return words >= 2;
}

let ok = false;
try {
  const { tool_name, tool_input = {} } = readInput();
  ok = tool_name === 'Bash' && allowed(tool_input.command);
} catch { /* unreadable input: refuse */ }
if (!ok) deny(ALLOWED);
