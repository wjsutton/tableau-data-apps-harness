// PostToolUse hook on Write, set in .claude/agents/critic.md so it applies to that agent only.
// Checks the format of a critique as it is saved, that each domain's anchor names its score row and fits the score, and,
// for a critique of a build, that it says whether the headline is true, that every domain below 10 has a fix or a ceiling,
// and that a domain score a point or more below the previous critique's has a regression or a reason. Exit 2 hands the
// errors to the Critic, which has no shell to check for itself.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readInput, root } from './gate-run.mjs';

const { cwd, tool_input } = readInput();
const file = resolve(cwd ?? root, tool_input?.file_path ?? '');
if (/^runs\/[^/]+\/(critique-\d\d|references\/original\/critique)\.json$/.test(relative(root, file).replaceAll('\\', '/'))) {
  const validator = fileURLToPath(new URL('../../vendor/vizcritique-pro/scripts/validate-critique.mjs', import.meta.url));
  const { status, stdout, stderr } = spawnSync(process.execPath, [validator, file], { encoding: 'utf8', timeout: 20_000 });
  if (status !== 0) {
    console.error(`The critique was saved, but its format is wrong. Fix it and write the file again, with the same scores:\n${`${stdout ?? ''}${stderr ?? ''}`.trim()}`);
    process.exitCode = status === null ? 1 : 2;
  } else {
    const critique = JSON.parse(readFileSync(file, 'utf8'));
    const problems = anchorProblems(critique);
    if (/critique-\d\d\.json$/.test(file)) {
      if (!/Headline check:[^]*\b(true|false)\b/i.test(critique.notes ?? ''))
        problems.push('`notes` has no "Headline check:" with `true` or `false`. Take the main heading literally, count who it fits and who it leaves out with a query, and add the result. If it is false, add a `high` fix and score Message Alignment again.');
      problems.push(...gapProblems(critique));
      for (const { name, before, now } of unexplainedDrops(file, critique))
        problems.push(`${name} fell from ${before} to ${now}. Keep the score. If something got worse, add a \`regressions\` entry that names ${name}, as severe as its fix. If nothing did, add "No regression: ${name}: <why the score is lower>" to \`notes\`.`);
    }
    if (problems.length) {
      console.error(`The critique was saved, but it isn't finished. Put this right and write the file again:\n${problems.map((p) => `- ${p}`).join('\n')}`);
      process.exitCode = 2;
    }
  }
}

/** Each scored domain's `anchor_matched` starts with the anchor's score or row ("9: Example 1.1", "8-9: score table"), and the score is within half a point of it. */
function anchorProblems({ domains }) {
  const unnamed = [];
  const misfits = domains.filter((d) => typeof d.score === 'number').flatMap(({ domain_name: name, score, anchor_matched }) => {
    const row = /^\s*(\d+(?:\.5)?)\s*(?:-\s*(\d+(?:\.5)?)\s*)?:\s*\S/.exec(anchor_matched ?? '');
    if (!row) return unnamed.push(name) && [];
    const [low, high] = [Number(row[1]), Number(row[2] ?? row[1])];
    return score < low - 0.5 || score > high + 0.5
      ? [`${name} scored ${score} against an anchor of ${row[2] ? `${low}-${high}` : low}. If the app matches that anchor, score it within half a point of it; if it doesn't, name the anchor it does match.`]
      : [];
  });
  return [
    ...(unnamed.length ? [`\`anchor_matched\` doesn't name the score row in ${unnamed.join(', ')}. Start it with the anchor's score or row, then the anchor: "9: Example 1.1", "8-9: score table", "10: Story 3".`] : []),
    ...misfits,
  ];
}

/** Every domain below 10 says what a 10 would look like for this app, and has a fix in its area or a `ceiling` saying why no change would help. */
function gapProblems({ domains, fixes }) {
  return domains.filter((d) => typeof d.score === 'number' && d.score < 10).flatMap(({ domain_name: name, score, ten_looks_like, ceiling }) => [
    ...(String(ten_looks_like ?? '').trim() ? [] : [`${name} scored ${score}: add \`ten_looks_like\` to the domain, one line on what a 10 would look like for this app.`]),
    ...(fixes.some((f) => f.area === name) || String(ceiling ?? '').trim() ? [] : [`${name} scored ${score} but has no fix. Make each gap between this app and its \`ten_looks_like\` a fix with \`area\` "${name}". If no change would help this app's reader, add \`ceiling\` to the domain saying why.`]),
  ]);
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
