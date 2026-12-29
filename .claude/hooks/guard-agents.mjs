// PreToolUse hook on Agent: stop a build starting the wrong agent.
// Agent has no `to`: it ignores one and starts a new general-purpose agent with none of the Builder's
// instructions or memory (run 2026-12-15-001 lost its Builder this way in every loop).
// Applies only to sessions listed in the current run's sessions.txt, so other sessions here are left alone.
import { readdirSync } from 'node:fs';
import { buildRun, deny, readInput } from './gate-run.mjs';

const { session_id, agent_id, tool_input = {} } = readInput();
if (buildRun(session_id)) {
  if (agent_id) deny('Subagents never start other agents. Do the job yourself, or say in your reply what is left.');
  else {
    let agents = []; // unreadable: refuse, never let any agent through
    try { agents = readdirSync(new URL('../agents/', import.meta.url)).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)); } catch { /* none */ }
    if (tool_input.to || !agents.includes(tool_input.subagent_type))
      deny(`Agent always starts a NEW agent. To continue one, load SendMessage with ToolSearch ("select:SendMessage") and send to its agent ID. To start one, set subagent_type to one of: ${agents.join(', ') || '(.claude/agents could not be read)'}.`);
  }
}
