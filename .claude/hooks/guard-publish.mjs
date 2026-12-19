// PreToolUse hook on publish-workbook: a build may publish only a .twbx whose app passed the Data Gate and the
// Accessibility Gate.
// The check is tools/publish-check.ts. If it can't run, the publish is refused too.
import { buildRun, readInput, runTool } from './gate-run.mjs';

const { session_id, tool_input } = readInput();
const run = buildRun(session_id);
if (run) {
  const { status, said } = runTool('publish-check.ts', '--run', run, '--twbx', String(tool_input?.workbookFilePath ?? ''));
  if (status !== 0) {
    const permissionDecisionReason = said || `Don't publish: the check could not run. Run npx tsx tools/publish-check.ts --run ${run} --twbx <file> to see why.`;
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason } }));
  }
}
