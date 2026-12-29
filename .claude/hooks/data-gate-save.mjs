// PostToolUse hook on Write and Edit: when a build saves its app's queries.json or code (story/ too), run Data Gate tiers 1 and 2.
// They only read files. Exit 2 hands the issues to the agent that saved, so it fixes them in the same turn.
import { relative, resolve } from 'node:path';
import { buildRun, readInput, root, runTool } from './gate-run.mjs';

const { session_id, tool_input } = readInput();
const saved = relative(root, resolve(root, tool_input?.file_path ?? '')).replaceAll('\\', '/');
const [, run] = saved.match(/^runs\/([^/]+)\/app\/(?:.+\/content\/(?:queries\.json|.+\.m?js)|[^/]+\/story\/.+\.(?:svelte|m?js))$/) ?? [];
if (run && run === buildRun(session_id)) {
  const { status, said, error } = runTool('data-gate.ts', '--run', run, '--trigger', 'save');
  if (status === 3) {
    console.error(said);
    process.exitCode = 2;
  } else if (status !== 0) {
    console.error(error || 'the Data Gate could not run'); // not the app's fault, so it doesn't go to the agent
    process.exitCode = 1;
  }
}
