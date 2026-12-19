// PreToolUse hook on Agent: stop a build starting the wrong agent.
// Agent has no `to`: it ignores one and starts a new general-purpose agent with none of the Builder's
// instructions or memory (run 2026-12-15-001 lost its Builder this way in every loop).
// Applies only to sessions listed in the current run's sessions.txt, so other sessions here are left alone.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const read = (...p) => (existsSync(join(root, ...p)) ? readFileSync(join(root, ...p), 'utf8') : '');

const { session_id, agent_id, tool_input = {} } = JSON.parse(readFileSync(0, 'utf8'));
const run = read('runs', '.current').trim();
if (run && read('runs', run, 'sessions.txt').split(/\r?\n/).includes(session_id)) {
  const type = tool_input.subagent_type;
  let reason;
  if (agent_id) reason = 'Subagents never start other agents. Do the job yourself, or say in your reply what is left.';
  else if (tool_input.to || !['researcher', 'detective', 'builder', 'critic'].includes(type))
    reason = 'Agent always starts a NEW agent. To continue one, load SendMessage with ToolSearch ("select:SendMessage") and send to its agent ID. To start one, set subagent_type to "researcher", "detective", "builder" or "critic".';
  if (reason)
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }));
}
