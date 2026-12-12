// Version and changelog helpers for tag-on-merge and vizcritique-sync.

const parse = (v) => {
  const m = String(v).trim().match(/^v?(\d+)\.(\d+)\.(\d+)$/);
  return m ? m.slice(1).map(Number) : null;
};
const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** Highest vX.Y.Z tag + 1 patch; v0.1.0 when there are none. */
export function nextPatchTag(tags) {
  const vs = tags.map((t) => [t, parse(t)]).filter(([t, v]) => v && t.startsWith('v')).map(([, v]) => v);
  if (!vs.length) return 'v0.1.0';
  const [maj, min, pat] = vs.sort(cmp).at(-1);
  return `v${maj}.${min}.${pat + 1}`;
}

/** 0.1.3 -> 0.2.0 */
export function bumpMinor(version) {
  const v = parse(version);
  if (!v) throw new Error(`not a semver version: ${version}`);
  return `${v[0]}.${v[1] + 1}.0`;
}

/**
 * Add a changelog entry for `tag`. Newest section goes first, after the intro.
 * An existing "## <tag> (unreleased)" heading is finalised instead of duplicated.
 */
export function addChangelogEntry(text, { tag, title, number, mergedDate }) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const safeTitle = String(title).replace(/\s+/g, ' ').trim();
  const entry = `- ${safeTitle} (#${number}), merged ${mergedDate}`;
  const lines = text.replace(/\s+$/, '').split(/\r?\n/);
  const unreleased = lines.findIndex((l) => l.trim() === `## ${tag} (unreleased)`);
  if (unreleased >= 0) {
    lines[unreleased] = `## ${tag} — ${mergedDate}`;
    let end = unreleased + 1;
    while (end < lines.length && !lines[end].startsWith('## ')) end++;
    while (end > unreleased + 1 && lines[end - 1].trim() === '') end--;
    lines.splice(end, 0, entry);
    return lines.join(eol) + eol;
  }
  const firstSection = lines.findIndex((l) => l.startsWith('## '));
  const block = [`## ${tag} — ${mergedDate}`, entry, ''];
  if (firstSection === -1) {
    if (lines.length && lines.at(-1).trim() !== '') lines.push('');
    lines.push(...block);
  } else {
    lines.splice(firstSection, 0, ...block);
  }
  return lines.join(eol).replace(/\s+$/, '') + eol;
}
