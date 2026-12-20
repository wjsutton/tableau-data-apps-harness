// Version and changelog helpers for tag-on-merge and vizcritique-sync.

const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
const parse = (v) => {
  const m = String(v).trim().match(/^v?(\d+)\.(\d+)\.(\d+)$/);
  return m ? m.slice(1).map(Number) : null;
};

/**
 * Harness versions are vMAJOR.MINOR.PATCH. v1.0.0 is the first release. The highest tag moves on by
 * one minor (a round of weekly improvements or user feedback: v1.0.0 -> v1.1.0), or by one patch
 * when level is 'patch' (a fix between rounds: v1.1.0 -> v1.1.1). Major bumps are tagged by hand.
 * Tags that are not vX.Y.Z (such as the early v1) are ignored.
 */
export function nextVersionTag(tags, level = 'minor') {
  const vs = tags.map((t) => [String(t).trim(), parse(t)]).filter(([t, v]) => v && t.startsWith('v')).map(([, v]) => v);
  if (!vs.length) return 'v1.0.0';
  const [maj, min, pat] = vs.sort(cmp).at(-1);
  return level === 'patch' ? `v${maj}.${min}.${pat + 1}` : `v${maj}.${min + 1}.0`;
}

/** 0.1.3 -> 0.2.0 */
export function bumpMinor(version) {
  const v = parse(version);
  if (!v) throw new Error(`not a semver version: ${version}`);
  return `${v[0]}.${v[1] + 1}.0`;
}

const toLines = (text) => String(text ?? '').split(/\r*\n/);

/** Level 1 and 2 headings outside fenced code, as {line, level, text}. `fence` is set if a block is left open. */
function headings(lines) {
  const found = [];
  let fence = null;
  lines.forEach((l, line) => {
    const f = l.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      if (f && f[1].startsWith(fence) && !f[2].trim()) fence = null;
      return;
    }
    if (f && !(f[1][0] === '`' && f[2].includes('`'))) { fence = f[1]; return; }
    const h = l.match(/^ {0,3}(#{1,2})(?:[ \t]+(.*))?$/);
    if (h) found.push({ line, level: h[1].length, text: (h[2] ?? '').replace(/[ \t]+#+[ \t]*$/, '').trim() });
  });
  return { found, fence };
}

/** Lines from `from` up to `to`, without blank lines at either end. */
function trimmed(lines, from, to) {
  while (from < to && !lines[from].trim()) from++;
  while (to > from && !lines[to - 1].trim()) to--;
  return lines.slice(from, to);
}

/** The "## Changelog" section of a PR body, as written, with LF line endings. '' if there is none or it is empty. */
export function changelogSection(body) {
  const lines = toLines(body);
  const { found } = headings(lines);
  const i = found.findIndex((h) => h.level === 2 && h.text.toLowerCase() === 'changelog');
  if (i < 0) return '';
  const section = trimmed(lines, found[i].line + 1, found[i + 1]?.line ?? lines.length);
  if (!section.join('\n').replace(/<!--[\s\S]*?-->/g, '').trim()) return '';
  const { fence } = headings(section);
  if (fence) section.push(fence); // an open code block would swallow the rest of the changelog
  return section.join('\n');
}

/** Where the "## <tag>" section starts and ends, or null. */
function findVersion(lines, tag) {
  const found = headings(lines).found.filter((h) => h.level === 2);
  const i = found.findIndex((h) => h.text.split(/\s+/)[0] === tag);
  return i < 0 ? null : { start: found[i].line, end: found[i + 1]?.line ?? lines.length, text: found[i].text };
}

/** The text of one version's section, without its heading. null if the version is not there. */
export function versionNotes(text, tag) {
  const lines = toLines(text);
  const v = findVersion(lines, tag);
  return v && trimmed(lines, v.start + 1, v.end).join('\n');
}

/**
 * Add a changelog entry for `tag`: the "## Changelog" section of the PR body, or the PR title.
 * Newest version goes first, after the intro. A version that already has a section gets the entry
 * at its end, and "(unreleased)" in its heading becomes the date.
 */
export function addChangelogEntry(text, { tag, title, number, mergedDate, body }) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const safeTitle = String(title).replace(/\s+/g, ' ').trim();
  const section = changelogSection(body);
  const entry = section
    ? ['', `PR #${number}, merged ${mergedDate}: ${safeTitle}`, '', ...section.split('\n')]
    : [`- ${safeTitle} (#${number}), merged ${mergedDate}`];
  const heading = `## ${tag} — ${mergedDate}`;
  const lines = toLines(text.trimEnd());
  const existing = findVersion(lines, tag);
  if (existing) {
    const old = trimmed(lines, existing.start + 1, existing.end);
    const gap = !section && old.length && !/^\s*- /.test(old.at(-1)) ? [''] : [];
    const tail = existing.end < lines.length ? [''] : [];
    const top = existing.text === `${tag} (unreleased)` ? heading : lines[existing.start];
    const lead = lines[existing.start + 1]?.trim() === '' && old.length ? [''] : [];
    lines.splice(existing.start, existing.end - existing.start, top, ...lead, ...old, ...gap, ...entry, ...tail);
  } else {
    const first = headings(lines).found.find((h) => h.level === 2)?.line;
    if (first === undefined) lines.push('', heading, ...entry);
    else lines.splice(first, 0, heading, ...entry, '');
  }
  return lines.join(eol).trimEnd() + eol;
}
