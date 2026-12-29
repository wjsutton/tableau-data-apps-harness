// PreToolUse hook on Read and Write, set in .claude/agents/researcher.md so it applies to that agent only.
// The researcher reads web pages, and a page can carry instructions meant for it. So it can write its notes and its quotes and answers (quotes.json, claims.json),
// and read only the run in progress, the config, and the copies WebFetch saves of PDFs and long pages.
import { homedir } from 'node:os';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { currentRun, deny, readInput, root } from './gate-run.mjs';

const { tool_name, cwd, tool_input = {} } = readInput();
const run = currentRun();
const file = resolve(cwd ?? root, tool_input.file_path ?? '');
const is = (...p) => relative(resolve(root, ...p), file) === '';
const inside = (dir) => {
  const r = relative(dir, file);
  return r !== '' && r !== '..' && !r.startsWith('..' + sep) && !isAbsolute(r);
};

const notes = run && (is('runs', run, 'story', '00_research.md') || is('runs', run, 'claims.json') || is('runs', run, 'quotes.json'));
const readable = (run && inside(resolve(root, 'runs', run))) || is('harness', 'config.yaml')
  || (inside(join(homedir(), '.claude', 'projects')) && file.split(sep).includes('tool-results'));
if (!(tool_name === 'Read' ? readable : notes))
  deny(`The researcher can write only runs/${run || '<run in progress>'}/story/00_research.md, quotes.json and claims.json, and read only that run folder and harness/config.yaml.`);
