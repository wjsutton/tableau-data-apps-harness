// PostToolBatch hook: after each turn that used a tool, tells the agent, and the person watching, in one line how much
// context it has used and has left. An agent can't see this for itself. Builds only; says nothing if it can't work it out.
// A subagent's hook gets the main session's transcript_path: its own transcript is in <session>/subagents/.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { buildRun, readInput } from './gate-run.mjs';

// Claude Code sums up a 1M-token conversation at about 367k by default (code.claude.com/docs/en/model-config, 26 Dec 2026).
// Changed the auto-compact setting? Change this.
const COMPACTS_AT = 367_000;
const k = (n) => `${Math.round(n / 1000)}k`;

try {
  const { session_id, transcript_path, agent_id, context_window } = readInput();
  if (buildRun(session_id)) {
    const file = agent_id ? join(dirname(transcript_path), session_id, 'subagents', `agent-${agent_id}.jsonl`) : transcript_path;
    const usage = new Map(); // by response: a response is written once per content block
    for (const line of readFileSync(file, 'utf8').split('\n')) {
      if (!line.includes('"usage"')) continue;
      try {
        const { type, message } = JSON.parse(line);
        if (type === 'assistant' && message.usage) usage.set(message.id, message.usage);
      } catch { /* a line still being written */ }
    }
    const last = [...usage.values()].at(-1);
    if (last) {
      const used = ['input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens', 'output_tokens'].reduce((sum, key) => sum + (last[key] ?? 0), 0);
      const limit = Math.min(context_window?.context_window_size ?? COMPACTS_AT, COMPACTS_AT);
      const written = [...usage.values()].reduce((sum, u) => sum + (u.output_tokens ?? 0), 0);
      const said = `Tokens: ${k(used)} of ${k(limit)} context used, ${k(Math.max(0, limit - used))} left; ${k(written)} written so far.`;
      console.log(JSON.stringify({ systemMessage: said, hookSpecificOutput: { hookEventName: 'PostToolBatch', additionalContext: said } }));
    }
  }
} catch { /* a missing count must never stop a build */ }
