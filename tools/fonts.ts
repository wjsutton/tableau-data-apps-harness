// Put Google fonts into the app: src/fonts.css, with the faces inside it and the kit's --head, --read and --label set to them.
//   npx tsx tools/fonts.ts --run <run-id> [--head "Zilla Slab"] [--read "Inter"] [--label "Oswald"]     no face named: lists them
//   npx tsx tools/fonts.ts --out runs/<run-id>/concepts/<letter>/fonts.css --head ...   for a sketch, which links fonts.css
// Inside the stylesheet, because font files in a package failed to load in Tableau (harness/tableau-notes.md). Faces and their licences:
// tools/app/fonts/: none may reserve its name, because these files are cut down to Western European letters. A role left out keeps the kit's own face.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { runMain } from './lib/cli.ts';
import { contentDir } from './lib/content-dir.ts';
import { RUN_ID_RE } from './lib/run-folder.ts';

const HOME = fileURLToPath(new URL('app/fonts/', import.meta.url));
interface Face { name: string; file: string; weight: string; fallback: string; for: Role[]; feel: string }
const ROLES = ['head', 'read', 'label'] as const;
type Role = (typeof ROLES)[number];
export const FACES: Face[] = JSON.parse(fs.readFileSync(path.join(HOME, 'fonts.json'), 'utf8'));
const text = (f: Face) => fs.readFileSync(path.join(HOME, `${f.file}.OFL.txt`), 'utf8').replace(/\r\n/g, '\n').trim();

/** The stylesheet: licence, faces, tokens. The Open Font License asks for its text and each copyright line in every copy. */
export function fontsCss(want: Partial<Record<Role, string>>): string {
  const chosen = ROLES.flatMap((role) => {
    const name = want[role];
    if (!name) return [];
    const face = FACES.find((f) => f.name.toLowerCase() === name.toLowerCase());
    if (!face) throw new Error(`no face called "${name}". There are: ${FACES.map((f) => f.name).join(', ')}`);
    if (!face.for.includes(role)) throw new Error(`${face.name} is for ${face.for.join(' and ')}, not ${role}. For ${role}: ${FACES.filter((f) => f.for.includes(role)).map((f) => f.name).join(', ')}`);
    return [{ role, face }];
  });
  if (!chosen.length) throw new Error('name at least one face: --head, --read or --label');
  const faces = [...new Set(chosen.map((c) => c.face))];
  return [
    `/* Made by tools/fonts.ts: run it again to change a face, never edit.\n${faces.map((f) => `${f.name}: ${text(f).split('\n')[0]}`).join('\n')}\n\n${text(faces[0]).split('\n').slice(1).join('\n').trim()} */`,
    ...faces.map((f) => `@font-face { font-family: "${f.name}"; font-weight: ${f.weight}; font-display: swap; src: url(data:font/woff2;base64,${fs.readFileSync(path.join(HOME, `${f.file}.woff2`)).toString('base64')}) format("woff2"); }`),
    `:root { ${chosen.map(({ role, face }) => `--${role}: "${face.name}", ${face.fallback};`).join(' ')} }`,
  ].join('\n') + '\n';
}

export function installFonts(content: string, want: Partial<Record<Role, string>>): string {
  const page = path.join(content, 'index.html');
  let html = fs.readFileSync(page, 'utf8');
  const kit = '<link rel="stylesheet" href="src/kit.css">';
  if (!html.includes(kit)) throw new Error("index.html doesn't load src/kit.css: run kit.ts install first");
  const css = fontsCss(want);
  fs.writeFileSync(path.join(content, 'src', 'fonts.css'), css);
  // After the kit, whose tokens it sets, and before the app's own styles.
  if (!html.includes('src/fonts.css')) html = html.replace(kit, `${kit}\n  <link rel="stylesheet" href="src/fonts.css">`);
  fs.writeFileSync(page, html);
  return `wrote src/fonts.css, ${Math.round(css.length / 1024)} KB. Use var(--head), var(--read) and var(--label)`;
}

runMain(import.meta.url, () => {
  const { values: a } = parseArgs({ options: { run: { type: 'string' }, out: { type: 'string' }, head: { type: 'string' }, read: { type: 'string' }, label: { type: 'string' } } });
  const want = { head: a.head, read: a.read, label: a.label };
  if (!a.head && !a.read && !a.label) return FACES.map((f) => `${f.name}: ${f.for.join(', ')}. ${f.feel}`).join('\n');
  if (a.out) {
    if (!/^runs\/[^/]+\/concepts\/[a-z]\/fonts\.css$/.test(a.out.replaceAll('\\', '/'))) throw new Error('--out is runs/<run-id>/concepts/<letter>/fonts.css');
    fs.writeFileSync(a.out, fontsCss(want));
    return `wrote ${a.out}`;
  }
  if (!a.run || !RUN_ID_RE.test(a.run)) throw new Error('usage: fonts.ts --run <run-id> [--head <face>] [--read <face>] [--label <face>]');
  return installFonts(contentDir(path.join('runs', a.run)), want);
});
