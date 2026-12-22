// PreToolUse hook on Agent: stop a build starting the wrong agent.
// Agent has no `to`: it ignores one and starts a new general-purpose agent with none of the Builder's
// instructions or memory (run 2026-12-15-001 lost its Builder this way in every loop).
// Applies only to sessions listed in the current run's sessions.txt, so other sessions here are left alone.
import { buildRun, deny, readInput } from './gate-run.mjs';

const { session_id, agent_id, tool_input = {} } = readInput();
if (buildRun(session_id)) {
  if (agent_id) deny('Subagents never start other agents. Do the job yourself, or say in your reply what is left.');
  else if (tool_input.to || !['researcher', 'detective', 'builder', 'critic'].includes(tool_input.subagent_type))
    deny('Agent always starts a NEW agent. To continue one, load SendMessage with ToolSearch ("select:SendMessage") and send to its agent ID. To start one, set subagent_type to "researcher", "detective", "builder" or "critic".');
}
