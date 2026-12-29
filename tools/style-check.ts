// The general rules of layout, type, colour, words and motion (harness/style-rules.yaml), measured on every beat, desktop and phone.
//   npx tsx tools/style-check.ts --run <run-id>
// tested-check.ts sends a loop back while a rule is broken without a reason. A piece may break one on purpose: a line in style-guide.md,
// "Style exception: <rule> @ <beat>: <why>". Beats are data-step names, "opening" or "screen" (after the story); without one it covers every beat. Writes runs/<id>/tmp/style.json and one picture per beat in tmp/style/.
// What it only advises on is printed too, and never sends a loop back.
// Exit codes: 0 every rule kept or excepted; 1 error; 3 broken rules.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { parse } from 'yaml';
import { syncQueries } from './data-layer.ts';
import { freshStory } from './story.ts';
import { runMain } from './lib/cli.ts';
import { contentDir } from './lib/content-dir.ts';
import { NAME_SHIM } from './lib/embed-session.ts';
import { readJson, readText, writeJson } from './lib/files.ts';
import { appHash } from './lib/queries.ts';
import { quoteProblems, readQuotes, shownProblems } from './lib/quotes.ts';
import { storyDir, storyFiles } from './lib/story-source.ts';
import { runFolder } from './lib/run-folder.ts';
import { storyShots } from './lib/story-shots.ts';
import { readStyle, type BeatStyle } from './lib/style-page.ts';
import { missedStep, tryApp, withApp } from './local-app.ts';

type Device = 'desktop' | 'phone';
export interface Broken { rule: string; where: string; found: string; advice?: true }
export interface StyleReport { at: string; app_hash: string; broken: Broken[]; advice: Broken[]; excepted: (Exception & { hid: string[] })[]; beats: number }
export interface Exception { rule: string; beats: string[] | null; why: string }

export const RULES = parse(fs.readFileSync(new URL('../harness/style-rules.yaml', import.meta.url), 'utf8'));
const FIX: Record<string, string> = {
  'script-error': 'Find what throws, or is refused, and mend it',
  'broken-mark': 'A sum lacks a number, often a name that a later edit removed: find it and draw the mark where its data says',
  'read-size': 'Set reading text inside the range', 'line-height': 'Give the text room', measure: 'Narrow the words, not the chart', 'headline-size': 'Make the headline the loud voice',
  families: 'One face each for headlines, reading and labels', 'type-sizes': 'Fold near sizes into one step of the ladder', 'paragraph-words': 'Cut, or split at the second thought', 'beat-words': 'One beat says one thing: cut the rest',
  'story-words': 'Cut a beat before you cut words', beats: 'Merge beats, or move one to the end', hues: 'Grey for all but what the words are about', 'heading-words': 'State the finding, not the topic', transition: 'Shorten the move',
  'white-page': 'Use an off-white or a near-black', 'brand-lookalike': 'Change the page or the accent: near-black, white and orange together are an adult site\'s branding', 'unkeyed-colour': 'Name it on this beat: a .kit-key word, a label in that colour, or c.key()', 'loose-number': 'Say what it counts, in a caption beside it or in the heading, or drop it',
  'big-numbers': 'Keep the two where the number is the picture, and let the marks show the rest',
  'phone-stage': 'Lower it, so that the words under it can be read: the kit gives it 62svh',
  'chart-description': 'Give c.describe() the finding with its number, for a reader who can\'t see the chart', 'dropped-names': 'Give c.labels fewer names, or more room',
  'tilted-text': 'Turn the chart on its side, or shorten the names, so they lie flat', decimals: 'Round to the fewest digits that keep the sentence true', 'colour-moved': 'Give a name one colour for the whole story',
  'title-screen': 'Give the story a header.kit-title: name, hook, one picture and a link down, one full screen (harness/kit.md)', hook: 'Open the gap the story closes; a number goes in the line under it (viz-scroll-story, "Title screen"). Part of a name (007, Apollo 13)? Except it and say so', 'title-words': 'Leave the name, the hook and the way down', quote: 'Copy the words and the credit from quotes.json, letter for letter, or cut the quote (viz-quote)', 'dead-link': 'Give the target that id, or drop the link',
  'one-screen': 'Fit it: fewer or smaller panels, or let a long table scroll inside its own (.kit-panel-body.scrolls)', 'dash-parts': 'Keep what the main question needs (viz-dashboard, "Budget")',
  'viewport-units': "Use svh or lvh: a phone's address bar resizes vh", 'endless-motion': 'Stop it by five seconds, or add a pause button',
};
export const RULE_NAMES = Object.keys(FIX);

/** What one beat breaks. */
export function judge(s: BeatStyle, device: Device): Omit<Broken, 'where'>[] {
  const out: Omit<Broken, 'where'>[] = [];
  const add = (rule: string, found: string) => out.push({ rule, found });
  const quote = (t: string) => `"${t.slice(0, 50)}${t.length > 50 ? '...' : ''}"`;
  const [low, high] = RULES['read-size'][device];
  for (const p of s.paragraphs) {
    if (p.px < low - 0.1 || p.px > high + 0.1) add('read-size', `${quote(p.text)} is ${p.px}px, not ${low} to ${high}`);
    if (p.ratio && (p.ratio < RULES['line-height'][0] || p.ratio > RULES['line-height'][1])) add('line-height', `${quote(p.text)} is ${p.ratio.toFixed(2)}, not ${RULES['line-height'].join(' to ')}`);
    if (p.width > RULES.measure) add('measure', `${quote(p.text)} runs ${p.width}px wide, over ${RULES.measure}`);
    if (p.words > RULES['paragraph-words']) add('paragraph-words', `${quote(p.text)} has ${p.words} words, over ${RULES['paragraph-words']}`);
  }
  if (s.words > RULES['beat-words']) add('beat-words', `${s.words} words, over ${RULES['beat-words']}`);
  const h1Least = s.dash ? RULES['dash-parts'].headline : RULES['headline-size'][device];
  if (s.h1 !== null && s.h1 < h1Least) add('headline-size', `the h1 is ${s.h1}px, under ${h1Least}`);
  if (s.dash) {
    if (device === 'desktop' && s.dash.over > 2) add('one-screen', `the page runs ${s.dash.over}px past the screen`);
    for (const p of s.dash.cut) add('one-screen', `the panel ${quote(p)} cuts off what is in it`);
    for (const part of ['panels', 'tiles', 'controls'] as const) if (s.dash[part] > RULES['dash-parts'][part]) add('dash-parts', `${s.dash[part]} ${part}, over ${RULES['dash-parts'][part]}`);
    if (!s.dash.reset) add('dash-parts', 'nothing puts everything back: no .kit-reset');
  }
  if (s.families.length > RULES.families) add('families', `${s.families.length}: ${s.families.join(', ')}`);
  if (s.sizes.length > RULES['type-sizes']) add('type-sizes', `${s.sizes.length} sizes: ${s.sizes.join(', ')}px`);
  if (s.heading && s.heading.words < RULES['heading-words']) add('heading-words', `${quote(s.heading.text)} names a topic`);
  if (/^#f{6}$/.test(s.page)) add('white-page', 'the page is pure white');
  const channels = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const spread = (c: number[]) => Math.max(...c) - Math.min(...c);
  const orange = s.paints.find(({ colour }) => { const [r, g, b] = channels(colour); const hue = (60 * (g - b)) / (spread([r, g, b]) || 1); return r > 200 && r >= g && g > b && hue >= 22 && hue <= 48 && spread([r, g, b]) > 120; });
  if (Math.max(...channels(s.page)) < 48 && spread(channels(s.page)) <= 10 && orange) add('brand-lookalike', `${orange.colour} on a ${s.page} page`);
  const hues = new Set([...s.paints.map((p) => p.colour), ...s.scales.map((x) => `the scale "${x.name}"`)]);
  if (hues.size > RULES.hues) add('hues', `${hues.size} strong colours in the marks: ${[...hues].join(', ')}`);
  for (const p of s.paints) if (!p.keyed) add('unkeyed-colour', `${p.outline ? 'hollow' : 'solid'} ${p.colour}, on ${p.marks} mark(s), has no name on this beat`);
  for (const x of s.scales) if (x.key !== 'named') add('unkeyed-colour', `the scale "${x.name}", on ${x.marks} mark(s), ${x.key === 'none' ? `has no key: .kit-ramp[data-scale="${x.name}"]` : 'has a key that does not name both ends'}`);
  for (const m of s.brokenMarks) add('broken-mark', m);
  if (device === 'phone' && s.stage !== null && s.stage * 100 > RULES['phone-stage'] + 0.5) out.push({ rule: 'phone-stage', found: `the pinned chart takes ${Math.round(s.stage * 100)}% of the screen, over ${RULES['phone-stage']}`, advice: true });
  for (const n of s.numbers) add('loose-number', `${n} is set large, and nothing beside it, in the heading or in the words says what it counts`);
  for (const c of s.wordless) out.push({ rule: 'chart-description', found: `"${c}" is described without a number`, advice: true });
  if (s.dropped) out.push({ rule: 'dropped-names', found: `${s.dropped} name(s) found no room and aren't drawn`, advice: true });
  for (const t of s.title) add('title-screen', t);
  const count = s.hook.match(/\d+(?:[.,]\d+)*/)?.[0];
  if (count) add('hook', `${quote(s.hook)} states a number (${count}), so it tells instead of sells`);
  if (s.titleWords > RULES['title-words']) add('title-words', `${s.titleWords} words, over ${RULES['title-words']}`);
  for (const h of s.deadLinks) add('dead-link', `a link goes to ${h}, and nothing on the page has that id`);
  for (const t of s.shutLinks) add('dead-link', `"${t}" has tabindex="-1", so nobody can reach it`);
  for (const t of s.tilted) add('tilted-text', `${quote(t)} lies at an angle`);
  for (const n of s.figures) if (n.split('.')[1].length > RULES.decimals) add('decimals', `${n} has more than ${RULES.decimals} decimal places`);
  return out;
}

/** Names that change colour between beats. `seen` holds each name's first colour, and is added to. */
export function moved(names: BeatStyle['names'], where: string, seen: Map<string, { colour: string; where: string }>): Broken[] {
  const out: Broken[] = [];
  for (const { name, colour } of names) {
    const first = seen.get(name);
    if (!first) seen.set(name, { colour, where });
    else if (apart(colour, first.colour) >= 40) out.push({ rule: 'colour-moved', where, found: `"${name}" is ${colour}, but ${first.colour} in ${first.where}` });
  }
  return out;
}

const NEUTRAL = /^(?:the |all |every ?)*(?:others?|rest|thing|one|remaining|not|no|none|unknown|missing)\b/; // grey is also the colour of what a beat isn't about
const apart = (a: string, b: string) => { const [p, q] = [a, b].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))); return Math.hypot(...p.map((v, i) => v - q[i])); };

/** What only the whole story shows. `big`: the numbers each beat sets large. `greys`: what its keys call each grey. */
export function judgeStory(s: Pick<BeatStyle, 'beats' | 'storyWords'>, big: { device: Device; beat: string; shown: string[] }[], greys: BeatStyle['greys'] = []): Broken[] {
  const out: Broken[] = [];
  const add = (rule: string, found: string) => out.push({ rule, where: 'the story', found });
  if (s.storyWords > RULES['story-words']) add('story-words', `${s.storyWords} words, over ${RULES['story-words']}`);
  if (s.beats && (s.beats < RULES.beats[0] || s.beats > RULES.beats[1])) add('beats', `${s.beats}, not ${RULES.beats.join(' to ')}`);
  for (const device of ['desktop', 'phone'] as const) {
    const on = new Map(big.filter((b) => b.device === device && b.shown.length).map((b) => [b.beat, b.shown]));
    if (on.size <= RULES['big-numbers']) continue;
    add('big-numbers', `${on.size} beats set a number large, over ${RULES['big-numbers']}: ${[...on].map(([beat, shown]) => `${beat} (${shown.join(', ')})`).join(', ')}`);
    break; // the phone draws the same beats
  }
  const shades: { colour: string; names: Set<string> }[] = [];
  for (const { name, colour } of greys.filter((g) => !NEUTRAL.test(g.name))) {
    const shade = shades.find((x) => apart(x.colour, colour) < 20);
    if (shade) shade.names.add(name);
    else shades.push({ colour, names: new Set([name]) });
  }
  const about = (n: string) => n.match(/[\p{L}\d]{3,}|\d+/gu) ?? [] as string[];
  const unlike = (all: string[]) => all.some((a, i) => all.slice(i + 1).some((b) => !about(a).some((w) => about(b).includes(w)))); // "before 60" and "before age 60" are one thing
  for (const { colour, names } of shades) if (unlike([...names])) out.push({ rule: 'colour-moved', where: 'the story', found: `one grey, ${colour}, stands for ${[...names].slice(0, 6).map((n) => `"${n}"`).join(', ')}${names.size > 6 ? ` and ${names.size - 6} more` : ''}`, advice: true });
  return out;
}

/** The rules that show in the files, not on a beat. */
export function judgeFiles(content: string): Broken[] {
  const out: Broken[] = [];
  const files = fs.readdirSync(content, { recursive: true, encoding: 'utf8' }).filter((f) => /\.(css|html|js)$/.test(f) && !/(kit|fonts)\.(css|js)$|dataLayer|queries\.js|\.min\.js$|story\.js$/.test(f)); // story.js is Svelte's own code and the app's: its styles are in story.css
  const read = (file: string) => fs.readFileSync(file, 'utf8').replace(/\/\*[^]*?\*\//g, '');
  // The button and the animation are often in different files. A Svelte app's button is in story/: story.js has Svelte's own "pause" in it.
  const story = storyDir(content);
  const pauses = [...files.map((f) => path.join(content, f)), ...(story ? storyFiles(story).filter((f) => !f.startsWith('lib/')).map((f) => path.join(story, f)) : [])].some((f) => /pause/i.test(read(f)));
  for (const f of files) {
    const text = read(path.join(content, f));
    const where = f.replaceAll('\\', '/');
    const vh = text.match(/[^\w-](\d*\.?\d+vh)\b/);
    if (vh && !f.endsWith('.js')) out.push({ rule: 'viewport-units', where, found: vh[1] });
    for (const m of text.matchAll(/transition(?:-duration)?\s*:\s*([^;}]+)/g)) {
      const longest = Math.max(0, ...[...m[1].matchAll(/(\d*\.?\d+)(ms|s)\b/g)].map(([, n, unit]) => Number(n) / (unit === 'ms' ? 1000 : 1)));
      if (longest > RULES.transition) out.push({ rule: 'transition', where, found: `${longest}s, over ${RULES.transition}` });
    }
    if (/animation[^;}]*\binfinite\b|<(?:video|audio)[^>]*\bautoplay\b/.test(text) && !pauses) out.push({ rule: 'endless-motion', where, found: 'plays by itself without end, and nothing on the page pauses it' });
  }
  return out;
}

const NEVER: Record<string, string> = { quote: 'nobody may be quoted wrongly, for any reason', 'broken-mark': 'a mark drawn in the wrong place says something false', 'script-error': 'the app must run' };

/** "Style exception: <rule> @ <beat>, <beat>: <why>" lines. A rule nobody knows, or no reason, is an error: it would hide nothing and look as if it did. */
export function exceptions(guide: string): Exception[] {
  const out: Exception[] = [];
  for (const [, rule, at, why] of guide.matchAll(/^[\s*-]*Style exception:\s*`?([\w-]+)`?(?:[ \t]*@[ \t]*([^:\n]+))?[ \t]*:?[ \t]*(.*)$/gim)) {
    if (!RULE_NAMES.includes(rule)) throw new Error(`style-guide.md excepts "${rule}", which is no rule. Rules: ${RULE_NAMES.join(', ')}`);
    if (why.split(/\s+/).length < 4) throw new Error(`style-guide.md excepts "${rule}" without saying why this piece is better for it`);
    if (NEVER[rule]) throw new Error(`style-guide.md excepts "${rule}": ${NEVER[rule]}`);
    out.push({ rule, beats: at ? at.split(',').map((b) => b.replaceAll('`', '').trim()) : null, why: why.trim() });
  }
  return out;
}

/** What keeps this app from being tidy, for tested-check.ts. Null if nothing does. */
export function untidy(runDir: string, app: string): string | null {
  const report: StyleReport | null = readJson(path.join(runDir, 'tmp', 'style.json'));
  if (report?.app_hash !== app) return 'style-check.ts has not looked at this app. Run it, and fix what it names';
  return report.broken.length ? `style-check.ts found ${report.broken.length} broken rule(s) (${[...new Set(report.broken.map((b) => b.rule))].join(', ')}). Fix them, or give the reason in style-guide.md: "Style exception: <rule> @ <beat>: <why>"` : null;
}

export async function main(argv = process.argv.slice(2), root = process.cwd()): Promise<number> {
  const { values: a } = parseArgs({ args: argv, options: { run: { type: 'string' } } });
  const runDir = runFolder(a.run, root);
  const content = contentDir(runDir);
  freshStory(content);
  syncQueries(content);
  const excepted = exceptions(readText(path.join(runDir, 'style-guide.md')) ?? '').map((e) => ({ ...e, hid: [] as string[] }));
  /** Notes what an exception hides, so that nobody takes the rule for kept. */
  const hidden = (b: Omit<Broken, 'where'>, where: string, beat?: string) => {
    const by = b.advice ? undefined : excepted.find((e) => e.rule === b.rule && (!e.beats || (beat !== undefined && e.beats.includes(beat))));
    by?.hid.push(`${where}: ${b.found}`);
    return !!by;
  };
  const names = new Set<string>();
  const hash = appHash(content);
  const found = new Map<string, Broken>();
  const called = new Map<string, { colour: string; where: string }>();
  const greys: BeatStyle['greys'] = [];
  const big: Parameters<typeof judgeStory>[1] = [];
  let last: BeatStyle | undefined;
  const known = readQuotes(runDir).quotes;
  const unquote = (p: string) => found.set(`quote|${p}`, { rule: 'quote', where: 'the story', found: p });
  const shots = await withApp(runDir, content, { tool: 'style-check', say: console.log }, (app) =>
    tryApp({
      ...app, parallel: 2, outDir: path.join(runDir, 'tmp', 'style'),
      shots: [{ name: 'desktop', steps: [] }, { name: 'phone', steps: [], device: 'phone' }],
      onShot: async (page, shot, checks) => {
        if (missedStep(checks)) throw new Error('the app did not load: run local-app.ts, which says why');
        const device: Device = shot.device ? 'phone' : 'desktop';
        await page.evaluate(NAME_SHIM);
        let told = false; // the story's beats have begun
        await storyShots(page, page.mainFrame(), path.join(runDir, 'tmp', 'style'), device, 24, async (name) => {
          names.add(name);
          const after = told && name === 'screen'; // its last chart scrolls away, and the key above it goes first
          told ||= !['opening', 'screen'].includes(name);
          const s = await page.evaluate(readStyle);
          last = s;
          if (s.beat) big.push({ device, beat: s.beat, shown: s.big });
          const used = known.filter((q) => s.quotes.some((x) => x.id === q.id));
          for (const q of used) if (!q.checked) unquote(`${q.id} was never looked for on its page: run tools/check-quotes.ts`);
          for (const p of [...quoteProblems(used, RULES.quote.words), ...shownProblems(s.quotes, s.looseQuotes, known, RULES.quote.most)]) unquote(p);
          for (const b of judge(s, device)) {
            const where = `${name} (${device})`;
            if ((after && b.rule === 'unkeyed-colour') || hidden(b, where, name)) continue;
            const key = `${b.rule}|${b.found}`;
            const at = found.get(key);
            if (!at) found.set(key, { ...b, where });
            else if (!at.where.includes(where)) at.where += `, ${where}`;
          }
          greys.push(...s.greys);
          for (const b of moved(s.names, `${name} (${device})`, called)) if (!hidden(b, b.where, name)) found.set(`${b.rule}|${b.found}`, b);
        });
      },
    }));
  const lost = excepted.flatMap((e) => e.beats ?? []).filter((b) => !names.has(b));
  if (lost.length) throw new Error(`style-guide.md has a style exception for ${lost.map((b) => `"${b}"`).join(', ')}, which is no beat. Beats: ${[...names].join(', ')}`);
  const errors = shots.flatMap((s) => s.checks.filter((c) => !c.ok).map((c) => ({ rule: 'script-error', where: s.file.replace('.png', ''), found: c.found! })));
  const open: Broken[] = [...errors, ...[...judgeFiles(content), ...judgeStory(last!, big, greys)].filter((b) => !hidden(b, b.where)), ...found.values()].sort((x, y) => RULE_NAMES.indexOf(x.rule) - RULE_NAMES.indexOf(y.rule));
  const broken = open.filter((b) => !b.advice), advice = open.filter((b) => b.advice);
  writeJson(path.join(runDir, 'tmp', 'style.json'), { at: new Date().toISOString(), app_hash: hash, broken, advice, excepted, beats: last!.beats } satisfies StyleReport);
  const list = (all: Broken[], start: string) => {
    for (const rule of new Set(all.map((b) => b.rule))) {
      console.log(`${start}${rule}. ${FIX[rule]}.`);
      for (const b of all.filter((x) => x.rule === rule).slice(0, 8)) console.log(`    ${b.where}: ${b.found}`);
    }
  };
  list(broken, '- ');
  list(advice, 'Worth a look: ');
  for (const { rule, beats, why, hid } of excepted) console.log(`excepted ${rule} ${beats ? `on ${beats.join(', ')}` : hid.some((h) => / \((?:desktop|phone)\): /.test(h)) ? `on EVERY beat (name the ones it is for: "${rule} @ <beat>: ...")` : 'on the whole story'}: ${why}\n    ${hid.length ? `it hid ${hid.length}: ${hid.slice(0, 4).join('; ')}${hid.length > 4 ? '; ...' : ''}` : 'it hid nothing: drop it'}`);
  console.log(broken.length ? `${broken.length} broken rule(s). Fix each, or except it in style-guide.md with the reason.` : 'Every style rule is kept');
  return broken.length ? 3 : 0;
}

runMain(import.meta.url, () => main());
