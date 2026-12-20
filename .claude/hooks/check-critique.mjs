// PostToolUse hook on Write, set in .claude/agents/critic.md so it applies to that agent only.
// Checks the format of a critique as it is saved, that a critique of a build says whether the headline is true, and that a
// domain score a point or more below the previous critique's has a regression or a reason. Exit 2 hands the errors to the
// Critic, which has no shell to check for itself.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const { cwd, tool_input } = JSON.parse(readFileSync(0, 'utf8'));
const file = resolve(cwd ?? root, tool_input?.file_path ?? '');
if (/^runs\/[^/]+\/(critique-\d\d|references\/original\/critique)\.json$/.test(relative(root, file).replaceAll('\\', '/'))) {
  const validator = fileURLToPath(new URL('../../vendor/vizcritique-pro/scripts/validate-critique.mjs', import.meta.url));
  const { status, stdout, stderr } = spawnSync(process.execPath, [validator, file], { encoding: 'utf8', timeout: 20_000 });
  if (status !== 0) {
    console.error(`The critique was saved, but its format is wrong. Fix it and write the file again, with the same scores:\n${`${stdout ?? ''}${stderr ?? ''}`.trim()}`);
    process.exitCode = status === null ? 1 : 2;
  } else if (/critique-\d\d\.json$/.test(file)) {
    const critique = JSON.parse(readFileSync(file, 'utf8'));
    const problems = [];
    if (!/Headline check:[^]*\b(true|false)\b/i.test(critique.notes ?? ''))
      problems.push('`notes` has no "Headline check:" with `true` or `false`. Take the main heading literally, count who it fits and who it leaves out with a query, and add the result. If it is false, add a `high` fix and score Message Alignment again.');
    for (const { name, before, now } of unexplainedDrops(file, critique))
      problems.push(`${name} fell from ${before} to ${now}. Keep the score. If something got worse, add a \`regressions\` entry that names ${name}, as severe as its fix. If nothing did, add "No regression: ${name}: <why the score is lower>" to \`notes\`.`);
    if (problems.length) {
      console.error(`The critique was saved, but it isn't finished. Put this right and write the file again:\n${problems.map((p) => `- ${p}`).join('\n')}`);
      process.exitCode = 2;
    }
  }
}

/** Domains scored at least a point below the latest earlier critique, with neither a regression nor a reason that names them. */
function unexplainedDrops(file, { domains, regressions, notes }) {
  const earlier = readdirSync(dirname(file)).filter((f) => /^critique-\d\d\.json$/.test(f) && f < basename(file)).sort().at(-1);
  if (!earlier) return [];
  let before;
  try {
    before = new Map(JSON.parse(readFileSync(join(dirname(file), earlier), 'utf8')).domains.map((d) => [d.domain_id, d.score]));
  } catch {
    return []; // an earlier critique that can't be read was a failed loop, not this Critic's to mend
  }
  return domains
    .map((d) => ({ name: d.domain_name, before: before.get(d.domain_id), now: d.score }))
    .filter(({ name, before, now }) => before - now >= 1
      && !regressions.some((r) => r.description.toLowerCase().includes(name.toLowerCase()))
      && !new RegExp(`No regression:\\s*${name}\\s*:\\s*\\w`, 'i').test(notes ?? ''));
}
