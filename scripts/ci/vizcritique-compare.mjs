// Byte-compare two directory trees (ours vs an upstream checkout). Used by vizcritique-sync.mjs.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, sep } from 'node:path';

export const listFiles = (dir) => readdirSync(dir, { recursive: true })
  .map((p) => p.split(sep).join('/'))
  .filter((p) => !p.split('/').includes('.git') && !statSync(join(dir, p)).isDirectory())
  .sort();

export function compareDirs(ours, upstream) {
  const a = new Set(listFiles(ours));
  const b = new Set(listFiles(upstream));
  const missing = [...b].filter((f) => !a.has(f)); // in upstream, not ours
  const extra = [...a].filter((f) => !b.has(f)); // in ours, not upstream
  const different = [...a].filter((f) => b.has(f) && !readFileSync(join(ours, f)).equals(readFileSync(join(upstream, f))));
  return { missing, extra, different, identical: !missing.length && !extra.length && !different.length };
}

