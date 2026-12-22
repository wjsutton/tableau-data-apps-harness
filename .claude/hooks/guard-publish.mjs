// PreToolUse hook on publish-workbook: a build may publish only a .twbx whose app passed the Data Gate and the
// Accessibility Gate.
// The check is tools/publish-check.ts. If it can't run, the publish is refused too. So is one the hook can't tell is from
// a build: a hook that throws exits 1, which blocks nothing.
let run = '';
let no = '';
try {
  const { buildRun, readInput, runTool } = await import('./gate-run.mjs'); // in here, so that a failed import is caught too
  const { session_id, tool_input } = readInput();
  run = buildRun(session_id);
  if (run) {
    const { status, said } = runTool('publish-check.ts', '--run', run, '--twbx', String(tool_input?.workbookFilePath ?? ''));
    if (status !== 0) no = said || couldNot();
  }
} catch (err) {
  no = couldNot(err);
}
// Written out, not deny(): gate-run.mjs may be what failed.
if (no) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: no } }));

function couldNot(err) {
  return `Don't publish: the check could not run${err ? ` (${err.message.split('\n')[0]})` : ''}. Run npx tsx tools/publish-check.ts --run ${run || '<run-id>'} --twbx <file> to see why.`;
}
