// Version and changelog helpers for tag-on-merge and vizcritique-sync.

const parse = (v) => {
  const m = String(v).trim().match(/^v?(\d+)\.(\d+)\.(\d+)$/);
  return m ? m.slice(1).map(Number) : null;
};

/** Harness versions are whole numbers: v1, v2, v3. Highest vN tag + 1; v1 when there are none. Other tags are ignored. */
export function nextVersionTag(tags) {
  const ns = tags.map((t) => String(t).trim().match(/^v(\d+)$/)).filter(Boolean).map((m) => Number(m[1]));
  return `v${ns.length ? Math.max(...ns) + 1 : 1}`;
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
