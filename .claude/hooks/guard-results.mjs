// PreToolUse hook on Write, Edit and Bash, set in .claude/agents/builder.md so it applies to that agent only.
// The Builder mustn't change what is tested or what was found: interactions.json, the timings, the query and publish
// logs, screenshots/ and the Gate reports in gates/. The tools and the coordinator write those.
// The Bash check reads the command's words and catches the usual ways to write a file. It is not a sandbox: a script
// (node, python), a variable, a link or a less usual command could still get round it.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const { tool_name, cwd, tool_input = {} } = JSON.parse(readFileSync(0, 'utf8'));
let dir = cwd ?? root;

// Lower case, forward slashes, ".." resolved, and without the trailing dots and spaces that Windows ignores.
const full = (p) => resolve(dir, p.replaceAll('\\', '/')).replaceAll('\\', '/').toLowerCase().replace(/[. ]+(?=\/|$)/g, '');
const NAMES = ['interactions.json', 'performance.json', 'performance-01.json', 'vds-queries.jsonl', 'publishes.jsonl', 'screenshots', 'gates'];
const isProtected = (p) => /\/runs\/[^/]+\/((interactions|performance(-[^/]*)?)\.json|vds-queries\.jsonl|publishes\.jsonl|(screenshots|gates)(\/.*)?)$/.test(full(p));
const isRunFolder = (p) => /\/runs(\/[^/]+)?$/.test(full(p));
// A wildcard in the last part counts if it could match one of the names, or is inside a protected folder.
const hits = (p) => {
  const [, head, last] = /^(.*?)([^/\\]*)$/.exec(p);
  if (!/[*?]/.test(last) || isProtected(head)) return isProtected(p);
  const pattern = new RegExp(`^${last.replace(/[.+^${}()|[\]]/g, '\\$&').replaceAll('*', '.*').replaceAll('?', '.')}$`, 'i');
  return NAMES.some((n) => pattern.test(n) && isProtected(head + n));
};

// The command as a list of simple commands, each with its words and the files it redirects output to.
function parse(command) {
  const commands = [{ words: [], outputs: [] }];
  let redirect = false;
  for (const [token] of command.replace(/\\\r?\n/g, ' ').matchAll(/\d*>>?[|&]?|&>>?|[;&|\n()<]|(?:"(?:\\.|[^"\\])*"|'[^']*'|[^\s"'<>;&|()])+/g)) {
    if (token.includes('>') && /^[\d&]*>/.test(token)) redirect = true;
    else if (/^[;&|\n()<]$/.test(token)) commands.push({ words: [], outputs: [] });
    else {
      const word = token.replace(/"((?:\\.|[^"\\])*)"|'([^']*)'/g, (_, a, b) => a ?? b);
      commands.at(-1)[redirect ? 'outputs' : 'words'].push(word);
      redirect = false;
    }
  }
  return commands;
}

function writesResults({ words, outputs }) {
  if (outputs.some(hits)) return true;
  let i = 0;
  while (i < words.length && /^(\w+=.*|env|nohup|time|timeout|command|xargs|\d+[smh]?)$/.test(words[i])) i++;
  const [first = '', ...args] = words.slice(i);
  const name = first.split(/[/\\]/).at(-1).toLowerCase();
  const files = args.filter((a) => !a.startsWith('-'));
  if (name === 'cd') dir = resolve(dir, files[0] ?? root);
  if (/truth-checks(\.ts)?$/i.test(first) || (/^(npx|npm|node|tsx)$/.test(name) && args.some((a) => /truth-checks/i.test(a)))) return true;
  if (/^(rm|mv)$/.test(name)) return files.some((f) => hits(f) || isRunFolder(f));
  if (/^(tee|touch|truncate)$/.test(name)) return files.some(hits);
  if (name === 'sed') return args.some((a) => /^(-[a-z]*i|--in-place)/i.test(a)) && files.some(hits);
  if (name !== 'cp') return false;
  const t = args.findIndex((a) => a === '-t' || a.startsWith('--target-directory'));
  const to = t < 0 ? files.at(-1) : args[t].split('=')[1] ?? args[t + 1];
  if (!to) return false;
  // Into a run folder, a copy keeps its name.
  return hits(to) || (isRunFolder(to) && files.some((f) => f !== to && NAMES.includes(f.split(/[/\\]/).at(-1).toLowerCase())));
}

const denied = tool_name === 'Bash' ? parse(tool_input.command ?? '').some(writesResults) : isProtected(tool_input.file_path ?? '');
if (denied) {
  const reason = 'The tests and their results are not yours to change: interactions.json, performance*.json, vds-queries.jsonl, publishes.jsonl, screenshots/ and gates/ in a run folder, and tools/truth-checks.ts. You can read them. If a test is wrong or missing, say so in your reply.';
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }));
}
