// Find generic craft faults before the Critic does, in every state interactions.json reaches, desktop and phone (lib/phone.ts),
//   npx tsx tools/craft-check.ts --run <run-id> [--filters <file>]
// and on every beat of a story. Runs the app as local-app.ts does, on the run's own extract. What it measures is in lib/craft-page.ts; this file walks the
// states, merges what they share and says what to do. A fault lists all its instances, so that one fix can cover them.
// It advises and never blocks a publish: a finding the Builder has looked at and wants to keep may stay.
// Unlabelled colours are not here: the Accessibility Gate's "use of colour" already reports them.
// Writes runs/<id>/tmp/craft.json. Exit codes: 0 nothing found; 1 error; 3 findings.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import type { Page } from 'playwright';
import { syncQueries } from './data-layer.ts';
import { freshStory } from './story.ts';
import { runMain } from './lib/cli.ts';
import { contentDir } from './lib/content-dir.ts';
import { countControls, readCraft, tipCover, type Craft } from './lib/craft-page.ts';
import { NAME_SHIM } from './lib/embed-session.ts';
import { writeJson } from './lib/files.ts';
import { atRest, DESKTOP, PHONE_APP } from './lib/phone.ts';
import { runFolder } from './lib/run-folder.ts';
import { storyShots } from './lib/story-shots.ts';
import { localShots, missedStep, tryApp, withApp, type LocalOptions, type Vds } from './local-app.ts';
import type { Shot } from './screenshot.ts';

const MAX_JUMP_CONTROLS = 24;
const MAX_SCROLLS = 90;

const FIX: Record<string, string> = {
  'text-overlap': 'Move or drop one, or keep labels apart with a collision pass; end a line before the word, or give the word a halo and draw it last',
  'label-crowd': 'Give them more room, set one on another line, or name fewer',
  'tip-cover': 'Put the tip beside its mark, or where it covers nothing a reader is using',
  'text-clipped': 'Leave room for the longest label, wrap it, or anchor it from the other side',
  'font-floor': 'Draw it at 12px or more. An svg that shrinks takes its text with it: size it from its real width',
  'orphan-word': 'Add text-wrap: balance to headings, or reword it',
  'mark-overlap': 'Stack, dodge or shrink them, or give the axis more room, so that each can be counted',
  'first-screen': 'Shorten what comes before it, so the headline and part of a chart show without scrolling',
  'dead-space': 'Let the panel end with its content (align-items: start), or give the room to the chart',
  'repeat-number': 'Say it once, where it matters most',
  'sticky-cover': 'Give what stays on the screen a solid background, or keep text out of its way',
  'state-jump': 'Keep room for what appears (min-height, or visibility: hidden), so the page stays still',
  'invisible-toggle': "Keep the summary's triangle (display: list-item), or add a + or an underline",
};

type Viewport = 'desktop' | 'phone';

export interface Finding {
  rule: string;
  kind: string; // "text.name", what its instances share
  viewports: Viewport[];
  instances: { selector: string; text: string; measured: string; states: string[] }[]; // "full", "phone", "filter-men at 382px"
  fix: string;
}

/** The findings of one app over all its states. */
export class CraftAudit {
  private found = new Map<string, Finding & { sizes: number[] }>();
  controls: Partial<Record<Viewport, ReturnType<typeof countControls>>> = {};
  states: string[] = [];
  notReached: string[] = [];
  scrolled = new Set<string>(); // the sets of stuck elements that scrollThrough has seen

  /** One finding per rule and kind of element, so that a fault five charts share is one line and gets one fix. */
  add(crafts: Craft[], viewport: Viewport, state: string): void {
    const still = (s: string) => s.replace(/[\d.]+/g, '#');
    for (const c of crafts) {
      const kind = ['orphan-word', 'repeat-number', 'state-jump'].includes(c.rule) ? '' : c.selector.split(' in ')[0].replace(/#.*/, '');
      const key = `${c.rule}|${kind}`;
      const f = this.found.get(key) ?? { rule: c.rule, kind, viewports: [], instances: [], fix: FIX[c.rule], sizes: [] };
      this.found.set(key, f);
      if (!f.viewports.includes(viewport)) f.viewports.push(viewport);
      const at = f.instances.findIndex((i) => i.selector === c.selector && i.text === c.text && still(i.measured) === still(c.measured));
      if (at < 0) {
        f.instances.push({ selector: c.selector, text: c.text, measured: c.measured, states: [state] });
        f.sizes.push(c.size);
        continue;
      }
      if (!f.instances[at].states.includes(state)) f.instances[at].states.push(state);
      if (c.size > f.sizes[at]) [f.sizes[at], f.instances[at].measured] = [c.size, c.measured]; // the worst of its states
    }
  }

  get findings(): Finding[] {
    const rules = Object.keys(FIX);
    return [...this.found.values()].map(({ sizes, ...f }) => f).sort((a, b) => rules.indexOf(a.rule) - rules.indexOf(b.rule));
  }
}

/** Everything about the page as it is now. */
async function look(page: Page, audit: CraftAudit, viewport: Viewport, state: string, how: { first?: boolean; pointing?: boolean } = {}): Promise<void> {
  audit.add(await page.evaluate(readCraft, how), viewport, state);
  audit.states.push(state);
}

/** Scroll down the page, for what a sticky or fixed element does to the text that passes it. Once per set of stuck elements: most states share theirs. */
async function scrollThrough(page: Page, audit: CraftAudit, viewport: Viewport, state: string): Promise<void> {
  const { stuck, screens } = await page.evaluate(() => ({
    stuck: [...document.body.querySelectorAll('*')].filter((e) => /sticky|fixed/.test(getComputedStyle(e).position) && e.checkVisibility({ opacityProperty: true })).map((e) => `${e.tagName}#${e.id}.${e.classList[0]}`).sort().join(),
    screens: document.documentElement.scrollHeight / innerHeight,
  }));
  if (!stuck || audit.scrolled.has(`${viewport} ${stuck}`)) return;
  audit.scrolled.add(`${viewport} ${stuck}`);
  const stops = Math.min(MAX_SCROLLS, Math.ceil(screens * 2.5));
  for (let i = 1; i < stops; i++) {
    await page.evaluate((share) => scrollTo({ top: share * (document.documentElement.scrollHeight - innerHeight), behavior: 'instant' }), i / (stops - 1));
    await page.waitForTimeout(100);
    audit.add(await page.evaluate(readCraft, { scrolled: true }), viewport, state);
  }
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
}

/** The states above see a story's first screen only. This reads each beat as style-check.ts does, and points at its marks. */
async function walkBeats(page: Page, audit: CraftAudit, viewport: Viewport, out: string): Promise<void> {
  await storyShots(page, page.mainFrame(), out, viewport, 24, async (name) => {
    if (name === 'opening' || name === 'screen') return;
    const beat = `beat ${name}`;
    await look(page, audit, viewport, beat);
    audit.add(await page.evaluate(readCraft, { scrolled: true }), viewport, beat);
    const spots = await page.evaluate(() => {
      const marks = [...document.querySelectorAll('.kit-stage :is([tabindex],[role=button],[role=img][aria-label])')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 2 && r.top > 0 && r.bottom < innerHeight && r.width < innerWidth * 0.5);
      return marks.filter((_, n) => n % Math.max(1, Math.floor(marks.length / 12)) === 0).slice(0, 12).map((r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 }));
    });
    const tips: { covers: string | null }[] = [];
    for (const { x, y } of spots) {
      await (viewport === 'phone' ? page.touchscreen.tap(x, y) : page.mouse.move(x, y));
      await page.waitForTimeout(180);
      const tip = await page.evaluate(tipCover);
      if (tip) tips.push(tip);
    }
    if (viewport === 'phone') await page.keyboard.press('Escape');
    else await page.mouse.move(1, 1);
    const covers = tips.filter((t) => t.covers);
    if (covers.length > 1 && covers.length >= tips.length / 2) audit.add([{ rule: 'tip-cover', selector: covers[0].covers!, text: '', measured: `${covers.length} of the ${tips.length} tips tried cover it`, size: covers.length }], viewport, beat);
  });
}

/** 12. Work each control that isn't there to open something, and see whether it, or what is just below it, moves. */
async function workControls(page: Page, audit: CraftAudit, viewport: Viewport, state: string): Promise<void> {
  const JUMP = 24, OPENS = 120; // more than this is a panel that opened, not a slip
  const count = await page.evaluate((most) => {
    const taken = new Map<Element, number>();
    const all = [...document.querySelectorAll<HTMLElement>('button,select,input[type=radio],input[type=checkbox]')].filter((e) => {
      if (e.closest('svg,nav,details,dialog,[role=dialog]') || e.matches('[aria-expanded],[aria-haspopup],[aria-controls],:disabled,[aria-disabled="true"]') || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false;
      const n = (taken.get(e.parentElement!) ?? 0) + 1;
      taken.set(e.parentElement!, n);
      return n <= 3; // three of a set show what the set does
    });
    (window as any).__craft = all.slice(0, most);
    return Math.min(all.length, most);
  }, MAX_JUMP_CONTROLS);
  for (let i = 0; i < count; i++) {
    const place = () => page.evaluate((at) => {
      const control = (window as any).__craft[at] as HTMLElement;
      const y = (e: Element) => e.getBoundingClientRect().top + scrollY;
      const later = [...document.querySelectorAll('h1,h2,h3,svg,canvas,p')].filter((e) => !e.parentElement!.closest('svg') && e.getBoundingClientRect().width > 2 && control.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING);
      (window as any).__later ??= later.filter((e) => e.checkVisibility() && y(e) >= control.getBoundingClientRect().bottom + scrollY - 2 && y(e) < y(control) + innerHeight).slice(0, 12);
      const named = (e: Element) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : e.classList[0] ? `.${e.classList[0]}` : ''}`;
      const label = (control.getAttribute('aria-label') ?? (control as HTMLInputElement).labels?.[0]?.textContent ?? (control.matches('select') ? '' : control.textContent) ?? '').replace(/\s+/g, ' ').trim();
      return { here: control.isConnected && control.checkVisibility() ? y(control) : null, name: named(control), label, below: ((window as any).__later as Element[]).map((e) => ({ name: named(e), y: e.isConnected && e.checkVisibility() ? y(e) : null })) };
    }, i);
    await page.evaluate(() => { delete (window as any).__later; });
    const before = await place();
    if (before.here === null) continue;
    await page.evaluate((at) => {
      const control = (window as any).__craft[at] as HTMLElement;
      if (!(control instanceof HTMLSelectElement)) return control.click();
      control.selectedIndex = (control.selectedIndex + 1) % control.options.length;
      for (const type of ['input', 'change']) control.dispatchEvent(new Event(type, { bubbles: true }));
    }, i);
    await page.waitForTimeout(350);
    const after = await place();
    const moved = [{ name: 'the control itself', from: before.here, to: after.here }, ...before.below.map((b, n) => ({ name: b.name, from: b.y, to: after.below[n]?.y ?? null }))]
      .flatMap(({ name, from, to }) => (from === null || to === null ? [] : [{ name, by: Math.round(to - from) }])).filter(({ by }) => Math.abs(by) > JUMP);
    if (moved.length && Math.abs(moved[0].by) <= OPENS) audit.add([{ rule: 'state-jump', selector: before.name, text: before.label.slice(0, 60), measured: `moves ${moved[0].name} by ${moved[0].by}px`, size: Math.abs(moved[0].by) }], viewport, state);
  }
}

/** Walks the app through its shots: each desktop state is also seen at phone width, and the plain load gets a phone of its own. */
export async function craftCheck(options: Omit<LocalOptions, 'onShot' | 'shots' | 'width' | 'height'>, shots: Shot[]): Promise<CraftAudit> {
  const audit = new CraftAudit();
  const acts = (s: Shot) => s.steps.some((step) => !('expect' in step));
  // Its checks are local-app.ts's business, and a failed one would wait 5 s. Entries that then only load the app are the plain load again.
  const states = [{ name: 'full', steps: [] }, { name: 'phone', steps: [], device: 'phone' as const }, ...shots.filter(acts).map(({ expect, live, ...s }) => ({ ...s, steps: s.steps.filter((step) => !('expect' in step)) }))];
  const onShot: LocalOptions['onShot'] = async (page, shot, checks) => {
    if (missedStep(checks)) return void audit.notReached.push(shot.name);
    const viewport = shot.device ? 'phone' : 'desktop';
    await page.evaluate(NAME_SHIM);
    const plain = !shot.steps.length;
    await look(page, audit, viewport, shot.name, { first: plain, pointing: shot.steps.some((s) => 'hover' in s || 'tap' in s) });
    await scrollThrough(page, audit, viewport, shot.name);
    if (plain) {
      await walkBeats(page, audit, viewport, path.join(options.outDir, `beats-${viewport}`));
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      audit.controls[viewport] = await page.evaluate(countControls);
      await workControls(page, audit, viewport, shot.name);
    } else if (!shot.device && !shot.steps.some((s) => 'hover' in s)) {
      await page.setViewportSize(PHONE_APP.viewport);
      await page.waitForTimeout(500);
      await atRest(page);
      const narrow = `${shot.name} at ${PHONE_APP.viewport.width}px`;
      await look(page, audit, 'phone', narrow);
      await scrollThrough(page, audit, 'phone', narrow);
    }
  };
  await tryApp({ parallel: 6, ...options, shots: states, onShot, ...DESKTOP });
  return audit;
}

const MAX_SAID = 25;
const states = (all: string[]) => (all.length > 3 ? `${all.slice(0, 2).join(', ')} and ${all.length - 2} more` : all.join(', '));

/** One line per finding, with all its instances. */
export function craftLine(f: Finding): string {
  const seen = states([...new Set(f.instances.flatMap((i) => i.states))]);
  // Instances with one measurement share it: "text.name in div#network: "Tanglewood", "Fairway": 10.4px as drawn".
  const groups = new Map<string, string[]>();
  for (const i of f.instances.slice(0, MAX_SAID)) {
    const key = `${i.selector}\n${i.measured}`;
    groups.set(key, [...(groups.get(key) ?? []), ...(i.text ? [`"${i.text}"`] : [])]);
  }
  const what = [...groups].map(([key, texts]) => { const [selector, measured] = key.split('\n'); return `${selector}${texts.length ? ` ${texts.join(', ')}` : ''}: ${measured}`; }).join('; ');
  const more = f.instances.length > MAX_SAID ? `; and ${f.instances.length - MAX_SAID} more in craft.json` : '';
  return `- ${f.rule} [${f.viewports.join(' and ')}; ${seen}] ${f.instances.length > 1 ? `${f.instances.length} instances: ` : ''}${what}${more}. ${f.fix}.`;
}

export async function main(argv = process.argv.slice(2), { root = process.cwd(), say = console.log, connect }: { root?: string; say?: (m: string) => void; connect?: (luid: string) => Promise<Vds> } = {}): Promise<number> {
  const { values: a } = parseArgs({ args: argv, options: { run: { type: 'string' }, filters: { type: 'string' } } });
  const runDir = runFolder(a.run, root);
  const content = contentDir(runDir);
  const shots = localShots(runDir, a.filters);
  freshStory(content);
  if (fs.existsSync(path.join(content, 'queries.json'))) syncQueries(content);
  return withApp(runDir, content, { tool: 'craft-check', say, connect }, async (app, clean) => {
    const audit = await craftCheck({ ...app, outDir: path.join(runDir, 'tmp', 'craft') }, shots);
    if (['full', 'phone'].some((s) => audit.notReached.includes(s))) throw new Error('the app did not load: run local-app.ts, which says why');
    const { findings, controls } = audit;
    writeJson(path.join(runDir, 'tmp', 'craft.json'), { at: new Date().toISOString(), findings, controls, states: audit.states, not_reached: audit.notReached });
    for (const f of findings) say(await clean(craftLine(f)));
    for (const [viewport, c] of Object.entries(controls)) if (c.groups > 6) say(`info control-count [${viewport}] ${c.total} controls in ${c.groups} groups, ${c.early} of them in the first two screens. A public app needs one main control: cut the rest, or put them behind it.`);
    if (audit.notReached.length) say(`Not checked, because a step failed: ${audit.notReached.join(', ')}`);
    say(findings.length ? `${findings.length} craft finding(s) over ${audit.states.length} states. They don't block: fix each, or say in build-log.md why it stays.` : `No craft findings over ${audit.states.length} states`);
    return findings.length ? 3 : 0;
  });
}

runMain(import.meta.url, main);
