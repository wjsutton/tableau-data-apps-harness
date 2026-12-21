// PreToolUse hook on Bash: refuse, up front and with the exact rewrite, the command shapes an unattended build can't run.
// Nobody can approve a command in an unattended build, so one the permission system won't allow is refused with only
// "requires approval", which doesn't say what to do instead. In run 2026-12-21 about 14 calls went that way.
// Refused here: cd, $VAR paths, globs, heredocs, sed -i, and a chain or pipeline with a command not on the allow list.
// Everything else is left to the permission system. Acts only in the unattended build (HARNESS_UNATTENDED=1) or a
// session in the current run's sessions.txt. On its own error it lets the call through: it must never wedge a run.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildRun, deny, readInput, root } from './gate-run.mjs';

const ROOT = 'Stay in the repo root and run one plain command per call: nobody can approve a refused command.';

/**
 * The command as simple commands, split on ; && || | & ( ) and new lines outside quotes.
 * Each word keeps whether it has a glob or a $ expansion that the shell would act on.
 */
function parse(command) {
  const commands = [{ words: [], targets: [] }];
  const found = { heredoc: false };
  let word = null; // { text, glob, vars }
  let target = false; // the next word is a redirect's file
  const end = () => {
    if (word) commands.at(-1)[target ? 'targets' : 'words'].push(word);
    if (word) target = false;
    word = null;
  };
  const split = () => {
    end();
    if (commands.at(-1).words.length || commands.at(-1).targets.length) commands.push({ words: [], targets: [] });
  };
  const add = (c) => { (word ??= { text: '', glob: false, vars: [] }).text += c; };
  const s = command.replace(/\\\r?\n/g, ' ');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "'") { // literal to the next quote
      const j = s.indexOf("'", i + 1);
      const k = j < 0 ? s.length : j;
      add(''); word.text += s.slice(i + 1, k);
      i = k;
    } else if (c === '"') { // $ still expands inside double quotes
      add('');
      for (i++; i < s.length && s[i] !== '"'; i++) {
        if (s[i] === '\\' && i + 1 < s.length) { word.text += s[++i]; continue; }
        const v = /^\$(\{?)([A-Za-z_]\w*)/.exec(s.slice(i));
        if (v) word.vars.push(v[0] + (v[1] ? '}' : ''));
        word.text += s[i];
      }
    } else if (c === '\\' && i + 1 < s.length) add(s[++i]);
    else if (c === '#' && !word) { const j = s.indexOf('\n', i); i = (j < 0 ? s.length : j) - 1; }
    else if (/\s/.test(c)) { if (c === '\n') split(); else end(); }
    else if (c === '<' && s[i + 1] === '<' && s[i + 2] !== '<') { found.heredoc = true; break; }
    else if (c === '<' || c === '>') {
      if (word && /^\d+$/.test(word.text)) word = null; // a file descriptor, as in 2>
      else end();
      let j = i + 1;
      while (j < s.length && /[<>&|]/.test(s[j])) j++;
      const fd = /^\d+|^-/.exec(s.slice(j));
      if (s[j - 1] === '&' && fd) j += fd[0].length; // 2>&1, >&-
      else target = true;
      i = j - 1;
    } else if (/[;&|()]/.test(c)) split();
    else {
      if (c === '*') add(c), word.glob = true;
      else if (c === '$') {
        const v = /^\$(\{?)([A-Za-z_]\w*)/.exec(s.slice(i));
        if (v) add(''), word.vars.push(v[0] + (v[1] ? '}' : ''));
        add(c);
      } else add(c);
    }
  }
  end();
  return { commands: commands.filter((c) => c.words.length), heredoc: found.heredoc };
}

/** Commands the settings allow, as a test on a simple command's words. */
function allowList() {
  const rules = JSON.parse(readFileSync(join(root, '.claude', 'settings.json'), 'utf8')).permissions?.allow ?? [];
  const bash = rules.map((r) => /^Bash\((.*)\)$/.exec(r)?.[1]).filter(Boolean);
  return (text) => bash.some((r) => (r.endsWith(':*') ? text === r.slice(0, -2) || text.startsWith(`${r.slice(0, -2)} `) : text === r));
}
// Safe in a chain whatever the allow list says. When unsure, a command is left to the permission system.
const SAFE = new Set(['echo', 'pwd', 'true', 'false']);

/** Why the build can't run this command, with what to do instead, or '' to leave it to the permission system. */
function why(command, allowed) {
  const { commands, heredoc } = parse(command);
  const no = [];
  if (heredoc)
    no.push('No heredocs (<<). Write the file with the Write tool, into your folder in the run (scratchpad/, tmp/ or story/analysis/), then run it: `python3 <path>`.');
  const cd = commands.find((c) => /^(cd|pushd|popd)$/.test(c.words[0].text));
  if (cd) {
    const dir = cd.words[1]?.text.replace(/\/+$/, '');
    const eg = dir && !/[*$]/.test(dir) && !dir.startsWith('..') ? ` For example \`cat ${dir}/<file>\`, not \`cd ${dir}\` then \`cat <file>\`.` : '';
    no.push(`Don't cd. Run from the repo root with the full relative path of each file.${eg} To read a file, use the Read tool; to search, the Grep or Glob tool.`);
  }
  if (commands.some((c) => c.words[0].text === 'sed' && c.words.some((w) => /^(-[a-zA-Z]*i|--in-place)/.test(w.text))))
    no.push('No sed -i. Use the Edit tool to change a file.');
  // sort and uniq are allowed for reading; these are the ways they write a file.
  const operands = (words) => words.slice(1).filter((w, i, a) => !w.text.startsWith('-') && !/^(-[fsw]|--(skip-fields|skip-chars|check-chars))$/.test(a[i - 1]?.text ?? ''));
  if (commands.some((c) => (c.words[0].text === 'sort' && c.words.some((w) => /^(-[a-zA-Z]*o|--output)/.test(w.text))) || (c.words[0].text === 'uniq' && operands(c.words).length > 1)))
    no.push('sort and uniq may only print: no `sort -o`, and give `uniq` one file at most. To save the result, write it with the Write tool.');
  const vars = [...new Set(commands.flatMap((c) => [...c.words, ...c.targets].flatMap((w) => w.vars)))];
  if (vars.length)
    no.push(`No shell variables (${vars.join(', ')}). Put the literal value in the command: the run ID itself, as in \`runs/2026-12-21-001/...\`, and the URL itself in quotes.`);
  if (commands.some((c) => [...c.words, ...c.targets].some((w) => w.glob)))
    no.push('No globs (*). Find the files with the Glob tool, then use each full path. To search inside files, use the Grep tool.');
  if (!no.length && commands.length > 1) {
    const out = commands.map((c) => c.words.map((w) => w.text).join(' ')).filter((t) => !allowed(t) && !SAFE.has(t.split(' ')[0]));
    if (out.length)
      no.push(`\`${out[0].split(' ')[0]}\` is not on the allow list, so this chain will be refused. Run each allowed command in its own call. For the rest use the Read, Grep or Glob tool, or write a script with the Write tool and run \`python3 <path>\`.`);
  }
  return no.length ? `${ROOT} ${no.join(' ')}` : '';
}

try {
  const { session_id, tool_input = {} } = readInput();
  const command = String(tool_input.command ?? '');
  if (command && (process.env.HARNESS_UNATTENDED === '1' || buildRun(session_id))) {
    const reason = why(command, allowList());
    if (reason) deny(reason);
  }
} catch { /* a bug here must not block the build: the permission system still decides */ }
