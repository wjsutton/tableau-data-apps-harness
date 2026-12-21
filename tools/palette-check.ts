// Check the style guide's colours before any app code: the sums the Accessibility Gate does on the finished app, done once on the palette.
//   npx tsx tools/palette-check.ts --run <run-id>
// Reads the "## Colours" section of runs/<id>/style-guide.md. Each bullet's #rrggbb colours take their role from the words just
// before them in the bullet (since the last colour, full stop, semicolon, colon or bracket; a colon right before the colour, as in
// "Page background: #FAF8F5", keeps the label), or from a "Role:" at the bullet's start:
//   background (page, background, panel, tint, card, surface), text (text, labels, headings, titles), decoration (rules, gridlines, borders, dividers:
//   not checked), ui (focus: 3:1 only), and anything else is a data colour. A colour the bullet only mentions ("never paler
//   than #x", "changed from #x", "instead of #x", "#x is no longer used") is skipped.
// Checks every text colour on every background at 4.5:1 (WCAG 1.4.3), every data and ui colour on every background at 3:1
// (1.4.11), and every pair of data colours under protanopia, deuteranopia and tritanopia (1.4.1), with the Gate's own maths
// and thresholds (lib/gate/colours.ts). For each failure it suggests the nearest colour that passes.
// Exit codes: 0 passed; 1 error; 3 a check failed.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { fail, runMain } from './lib/cli.ts';
import { ALIKE, colourBlindDistance, contrastRatio, CONTRAST, type Sight } from './lib/gate/colours.ts';
import { runFolder } from './lib/run-folder.ts';

export type Role = 'background' | 'text' | 'data' | 'ui' | 'decoration';
export interface Swatch { hex: string; role: Role; label: string }

const SIGHTS: Sight[] = ['protanopia', 'deuteranopia', 'tritanopia'];
const HEX = /#([0-9a-f]{6}|[0-9a-f]{3})\b/gi;
const MENTION_BEFORE = /never (paler|darker|lighter) than|changed from|instead of/i; // "never paler than #767676"
const MENTION_AFTER = /^[`*_\s]*(\([^)]*\)\s*)?(is|are|was|were)?\s*(no longer|not) used|^[`*_\s]*(is|was)?\s*(replaced|retired)/i; // "#B5252D is no longer used"
const ROLE_PREFIX = /^\s*(background|text|data|ui|decoration)s?\s*:/i;
const ROLES: [Role, RegExp][] = [
  ['text', /\b(text|labels?|headings?|titles?)\b/i],
  ['background', /\b(page|backgrounds?|panels?|tint|cards?|surface)\b/i],
  ['decoration', /\b(rules?|gridlines?|grid lines?|borders?|dividers?)\b/i],
  ['ui', /\bfocus\b/i],
];

const full = (hex: string) => (hex.length === 4 ? `#${[...hex.slice(1)].map((c) => c + c).join('')}` : hex).toUpperCase();

/** The colours in a style guide's "## Colours" section, each once, with its role. `skipped` are the ones only mentioned. */
export function parsePalette(markdown: string): { swatches: Swatch[]; skipped: string[] } {
  const section = markdown.match(/^##[^\S\n]+[^\n]*(colou?rs?|palette)[^\n]*\n([\s\S]*?)(?=^##[^#]|$(?![\s\S]))/im)?.[2];
  if (section === undefined) fail('style-guide.md has no "## Colours" section');
  const swatches: Swatch[] = [];
  const skipped = new Set<string>();
  for (const bullet of section.split('\n').filter((l) => /^\s*[-*]\s/.test(l)).map((l) => l.replace(/^\s*[-*]\s+/, ''))) {
    const fixed = bullet.match(ROLE_PREFIX)?.[1].toLowerCase() as Role | undefined;
    const found = [...bullet.matchAll(HEX)];
    found.forEach((m, i) => {
      const hex = full(m[0]);
      const start = i ? found[i - 1].index! + found[i - 1][0].length : 0;
      // A label written just before its colour, as in "Page background: #FAF8F5", keeps its words: drop the colon first.
      const lead = bullet.slice(start, m.index).replace(/[`*_]/g, '').replace(/[\s:=\u2013\u2014-]+$/, '');
      const before = lead.split(/[.;:(]\s*|\)\s*/).at(-1)!.trim();
      const after = bullet.slice(m.index! + m[0].length, found[i + 1]?.index ?? bullet.length);
      if (MENTION_BEFORE.test(bullet.slice(start, m.index)) || MENTION_AFTER.test(after)) return void skipped.add(hex);
      const role = fixed ?? ROLES.find(([, re]) => re.test(before))?.[0] ?? 'data';
      if (!swatches.some((s) => s.hex === hex && s.role === role)) swatches.push({ hex, role, label: before });
    });
  }
  for (const s of swatches) skipped.delete(s.hex); // used somewhere else
  return { swatches, skipped: [...skipped] };
}

/** Mix towards black (t > 0) or white (t < 0), as a share from 0 to 1. */
function shade(hex: string, t: number): string {
  const to = t > 0 ? 0 : 255;
  const mix = (i: number) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - Math.abs(t)) + to * Math.abs(t));
  return `#${[1, 3, 5].map((i) => mix(i).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/** The fewest 1% steps darker or lighter that make ok() true, or null. */
function nearest(hex: string, ok: (h: string) => boolean): string | null {
  for (let step = 1; step <= 100; step++) for (const sign of [1, -1]) {
    const h = shade(hex, (sign * step) / 100);
    if (ok(h)) return h;
  }
  return null;
}

export interface PaletteIssue { kind: 'contrast' | 'alike'; text: string }

/** Every check, with the Gate's thresholds. Without a background colour, white is assumed. */
export function checkPalette(swatches: Swatch[]): { issues: PaletteIssue[]; backgrounds: string[] } {
  const of = (role: Role) => [...new Set(swatches.filter((s) => s.role === role).map((s) => s.hex))];
  const backgrounds = of('background').length ? of('background') : ['#FFFFFF'];
  const data = of('data');
  const issues: PaletteIssue[] = [];
  const passesOn = (needs: number) => (h: string) => backgrounds.every((b) => contrastRatio(h, b) >= needs);
  const ratio = (r: number) => Math.floor(r * 100) / 100; // never round a fail up to a pass
  for (const [role, needs, rule] of [['text', CONTRAST.text, '1.4.3'], ['data', CONTRAST.marks, '1.4.11'], ['ui', CONTRAST.marks, '1.4.11']] as const) {
    for (const hex of of(role)) for (const bg of backgrounds) {
      const r = contrastRatio(hex, bg);
      if (r >= needs) continue;
      const fix = nearest(hex, passesOn(needs));
      issues.push({ kind: 'contrast', text: `${role} ${hex} on ${bg} is ${ratio(r)}:1, needs ${needs}:1 (${rule})${fix ? `. Nearest that passes on every background: ${fix}` : ''}` });
    }
  }
  for (const [i, a] of data.entries()) for (const b of data.slice(i + 1)) {
    const { distance, sight } = colourBlindDistance(a, b, SIGHTS);
    if (distance >= ALIKE) continue;
    const others = data.filter((h) => h !== b);
    const fix = nearest(b, (h) => passesOn(CONTRAST.marks)(h) && others.every((o) => colourBlindDistance(o, h, SIGHTS).distance >= ALIKE));
    issues.push({ kind: 'alike', text: `data ${a} and ${b} look alike with ${sight} (${Math.round(distance)} apart, want ${ALIKE}) (1.4.1)${fix ? `. Nearest that passes: ${b} to ${fix}` : '. Change the hue, or label the series directly'}` });
  }
  return { issues, backgrounds };
}

export async function main(argv = process.argv.slice(2), { root = process.cwd(), say = console.log as (m: string) => void } = {}): Promise<number> {
  const { values: a } = parseArgs({ args: argv, options: { run: { type: 'string' } } });
  const runDir = runFolder(a.run, root);
  const file = path.join(runDir, 'style-guide.md');
  if (!fs.existsSync(file)) fail(`no style guide at runs/${a.run}/style-guide.md`);
  const { swatches, skipped } = parsePalette(fs.readFileSync(file, 'utf8'));
  const { issues, backgrounds } = checkPalette(swatches);
  const list = (role: Role) => swatches.filter((s) => s.role === role).map((s) => s.hex).join(', ') || 'none';
  say([
    issues.length ? `FAIL palette: ${issues.length} issue${issues.length > 1 ? 's' : ''}` : 'PASS palette',
    ...issues.map((i) => `- ${i.text}`),
    `Read from runs/${a.run}/style-guide.md: backgrounds ${list('background')}${list('background') === 'none' ? ` (so ${backgrounds[0]})` : ''}; text ${list('text')}; data ${list('data')}; ui ${list('ui')}; not checked: decoration ${list('decoration')}${skipped.length ? `, only mentioned ${skipped.join(', ')}` : ''}.`,
    ...(issues.length ? ['Change style-guide.md, then run this again. If a colour has the wrong role, start its bullet with "Background:", "Text:", "Data:", "UI:" or "Decoration:".'] : []),
  ].join('\n'));
  return issues.length ? 3 : 0;
}

runMain(import.meta.url, main);
