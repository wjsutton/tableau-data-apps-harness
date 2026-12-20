// The Accessibility Gate's checks on one app, as it looks now: axe-core on the page, then what axe can't judge about charts
// (PRD §8). What it measures comes from a11y-page.ts. Contract: harness/contracts.md "Accessibility Gate".
import AxeBuilder from '@axe-core/playwright';
import type { Frame, Page } from 'playwright';
import { PHONE, smallTargets } from '../phone.ts';
import { readBars, readCharts, readReflow, skipRepeats, type BarFacts, type ChartFacts, type MarkGroup } from './a11y-page.ts';
import { colourBlindDistance, isScale } from './colours.ts';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const SKIP = 'data-a11y-gate-skip';
const FRAME = 'data-a11y-gate-frame';
const PALE_END = 'the pale end of a colour scale';
const CHART_TEXT = '1.4.3 contrast of chart text';
const BARS = 'bars from zero'; // not WCAG: the critic caps an app's score for it, so it is cheaper to catch here
const ALIKE = 7; // colours closer than this look much the same; black to white is 100. Okabe and Ito's safe palette starts at 7.6
const REFLOW = { width: 320, height: 640 };

export interface A11yIssue {
  element: string;
  rule: string; // "1.4.11 contrast of marks", or axe's own name for it
  measured: string;
  fix: string; // none of these ends in a full stop: formatA11y adds them
  blocks: boolean;
  states: string[]; // where it was seen: "full", "full at 390px", "filter-men"
}
type Found = Omit<A11yIssue, 'states'>;

/** Everything wrong in this state. `unread` gets what no check could judge. */
export async function auditState(page: Page, app: Frame, unread: Set<string> = new Set()): Promise<Found[]> {
  const charts = await app.evaluate(readCharts);
  for (const c of charts) for (const what of c.unread) unread.add(`${c.element}: ${what}`);
  const small = (await app.evaluate(smallTargets)).map((t): Found => ({
    element: t.element, rule: '2.5.8 target size', measured: `${t.width} x ${t.height} px, needs 24 x 24`, fix: t.inChart ? 'Give it a bigger transparent hit area if it can be tapped' : 'Make it bigger, or give it padding',
    blocks: !t.inChart, // WCAG exempts targets whose place and size are the data
  }));
  const bars = (await app.evaluate(readBars)).map(judgeBars);
  const axe = await runAxe(page, app, unread);
  return [...axe, ...charts.flatMap((c) => judgeChart(c, axe)), ...bars, ...small];
}

/** The app at 320 CSS px wide, as a desktop browser shows it at 400% zoom. The caller sets the size. */
export async function auditReflow(app: Frame): Promise<Found[]> {
  const { page, unlabelled } = await app.evaluate(readReflow);
  const rule = '1.4.10 reflow';
  return [
    ...(page ? [{ element: 'the page', rule, measured: `scrolls sideways at 320 px: it is ${page}`, fix: 'Stack or shrink what is too wide, or put it in its own labelled scroll box', blocks: true }] : []),
    ...unlabelled.map((element) => ({ element, rule, measured: 'scrolls sideways at 320 px with no name', fix: 'Give the scroll box an aria-label, role="region" and tabindex="0"', blocks: true })),
  ];
}

/** axe's rules, in the app's own frame only: Tableau's page around a published app is not ours to fix. */
async function runAxe(page: Page, app: Frame, unread: Set<string>): Promise<Found[]> {
  const at: unknown[] = [];
  const tagged: Awaited<ReturnType<Frame['frameElement']>>[] = [];
  for (let f: Frame | null = app; f?.parentFrame(); f = f.parentFrame()) {
    const frame = await f.frameElement();
    tagged.push(frame);
    const hosts = await frame.evaluate((node, attribute) => { // the iframe may be inside a web component
      const e = node as Element;
      e.setAttribute(attribute, '');
      const path = [`iframe[${attribute}]`];
      for (let r = e.getRootNode(); r instanceof ShadowRoot; r = r.host.getRootNode()) {
        r.host.setAttribute(attribute, '');
        path.unshift(`${r.host.tagName.toLowerCase()}[${attribute}]`);
      }
      return path;
    }, FRAME);
    at.unshift(hosts.length > 1 ? { fromShadowDom: hosts } : hosts[0]);
  }
  await app.evaluate(skipRepeats, SKIP);
  try {
    const axe = new AxeBuilder({ page }).options({ resultTypes: ['violations', 'incomplete'], preload: false, runOnly: { type: 'tag', values: TAGS }, rules: { 'target-size': { enabled: false } } }); // A11 is stricter
    const inApp = (selector: string) => (at.length ? { fromFrames: [...at, selector] } : selector) as any;
    if (at.length) axe.include(inApp('html'));
    axe.exclude(inApp(`[${SKIP}]`));
    const { violations, incomplete } = await axe.analyze();
    // Text inside an svg is measured by readCharts, which can see the shapes behind it.
    const own = (id: string, nodes: { html: string }[]) => nodes.filter((n) => id !== 'color-contrast' || !/^<(text|tspan)\b/.test(n.html));
    for (const rule of incomplete) {
      const n = own(rule.id, rule.nodes).length;
      if (n) unread.add(`axe could not decide "${rule.help}"`);
    }
    return violations.flatMap((rule) => {
      const groups = new Map<string, Found & { n: number }>();
      for (const n of own(rule.id, rule.nodes) as (typeof rule.nodes)) {
        const data = n.any[0]?.data;
        const measured = rule.id === 'color-contrast' && data?.contrastRatio
          ? `${data.fgColor} on ${data.bgColor} is ${data.contrastRatio}:1, needs ${data.expectedContrastRatio}`
          : firstLine([...n.any, ...n.all, ...n.none][0]?.message ?? rule.help);
        const key = `${measured}|${rule.id === 'color-contrast' ? '' : n.html}`;
        const seen = groups.get(key);
        if (seen) seen.n++;
        else groups.set(key, {
          n: 1, element: elementOf(n.html), rule: `${rule.id}${criterion(rule.tags)}`, measured,
          fix: rule.id === 'color-contrast' ? `Use a ${data?.contrastRatio && isDark(data.bgColor) ? 'lighter' : 'darker'} text colour` : rule.help, blocks: rule.impact === 'critical' || rule.impact === 'serious',
        });
      }
      return [...groups.values()].map(({ n, ...f }) => ({ ...f, element: n > 1 ? `${f.element} and others` : f.element }));
    });
  } finally {
    await app.evaluate((attribute) => document.querySelectorAll(`[${attribute}]`).forEach((e) => e.removeAttribute(attribute)), SKIP);
    for (const f of tagged) await f.dispose();
  }
}

const firstLine = (s: string) => s.split('\n')[0].trim().replace(/\.$/, '');
const isDark = (hex: string) => [1, 3, 5].reduce((sum, i) => sum + parseInt(hex.slice(i, i + 2), 16), 0) < 384;
const criterion = (tags: string[]) => {
  const n = tags.find((t) => /^wcag\d{3,4}$/.test(t))?.slice(4);
  return n ? ` (${n[0]}.${n[1]}.${n.slice(2)})` : '';
};
/** "span.note "Axis starts near"" from an element's HTML. */
function elementOf(html: string): string {
  const tag = html.match(/^<([\w-]+)/)?.[1] ?? 'element';
  const id = html.match(/^<[^>]*?\sid="([^"]+)"/)?.[1];
  const cls = html.match(/^<[^>]*?\sclass="\s*([^"\s]+)/)?.[1];
  const label = html.match(/^<[^>]*?\saria-label="([^"]+)"/)?.[1] ?? html.replace(/<[^>]*>/g, ' ').replace(/&\w+;/g, ' ').replace(/\s+/g, ' ').trim();
  return `${tag}${id ? `#${id}` : cls ? `.${cls}` : ''}${label ? ` "${label.slice(0, 40)}"` : ''}`;
}

const round = (ratio: number) => Math.floor(ratio * 100) / 100; // never round a fail up to a pass
const times = (n: number, what: string) => (n > 1 ? `${n} x ${what}` : what);

const judgeBars = ({ element, count, off }: BarFacts): Found => (off
  ? { element, rule: BARS, measured: off, fix: "Start the scale at zero, or use dots or a line. Bars from an average: data-bar-value is the gap from it", blocks: true }
  : { element, rule: BARS, measured: `${times(count, 'bar')} with no data-bar-value, so nothing checked that they start at zero`, fix: 'Put data-bar-value="<the number its length shows>" on each', blocks: false });

/** PRD A5 to A9 for one chart. What axe has already said about a table's text isn't said again. */
export function judgeChart(c: ChartFacts, axe: Found[] = []): Found[] {
  const found: Found[] = [];
  const add = (rule: string, measured: string, fix: string, blocks: boolean, element = c.element) => found.push({ element, rule, measured, fix, blocks });

  // A7 and A9
  const canvas = c.kind === 'canvas' ? ' (a canvas shows a screen reader nothing)' : '';
  if (!c.named) add('1.1.1 chart name', `the chart has no name${canvas}`, c.kind === 'table' ? 'Give it a caption or an aria-label' : 'Put role="img" and an aria-label on it, or role="group" if parts of it take focus, or put it in a figure with a figcaption', true);
  if (!c.alternative) add('1.1.1 text alternative', `the chart has no data table or summary${canvas}`, 'Point aria-describedby at a sentence or two that says what it shows, or add a table of its data in the same section', true);

  // A5
  const families = new Map<string, MarkGroup[]>();
  for (const m of c.marks) families.set(m.family, [...(families.get(m.family) ?? []), m]);
  const contrast = '1.4.11 contrast of marks';
  for (const [family, marks] of families) {
    const pale = marks.filter((m) => m.ratio < 3).sort((a, b) => a.ratio - b.ratio);
    if (!pale.length) continue;
    const where = `${family} in ${c.element}`;
    const worst = ({ colour, background, ratio }: MarkGroup) => `${colour} on ${background} is ${round(ratio)}:1`;
    for (const reason of new Set(pale.flatMap((m) => m.context ?? []))) {
      const own = pale.filter((m) => m.context === reason);
      add(contrast, `${times(total(own), 'mark')} under 3:1, marked as context: "${reason}"`, 'Fine only if a reader can follow the chart without them', false, where);
    }
    const plain = pale.filter((m) => !m.context);
    if (!plain.length) continue;
    if (isScale(marks.filter((m) => !m.context).map((m) => m.colour))) add(contrast, `${PALE_END}: ${worst(plain[0])}`, 'WCAG allows it in a heat map; a thin darker outline would help', false, where);
    else for (const m of plain) add(contrast, `${times(m.count, 'mark')}: ${worst(m)}, needs 3:1`, 'Use a stronger colour or outline, or data-a11y-context="why" if it is only background', true, where);
  }

  // A6
  const faint = c.text.filter((t) => t.ratio < t.needs && !axe.some((a) => a.measured.startsWith(`${t.colour} on ${t.background} `))).sort((a, b) => a.ratio - b.ratio);
  for (const element of new Set(faint.map((t) => t.element))) {
    const [worst, ...rest] = faint.filter((t) => t.element === element);
    const count = [worst, ...rest].reduce((n, t) => n + t.count, 0);
    add(CHART_TEXT, `${times(count, 'label')}: ${worst.colour} on ${worst.background} is ${round(worst.ratio)}:1, needs ${worst.needs}:1${rest.length ? `, and ${rest.length} more colour pair${rest.length > 1 ? 's' : ''}` : ''}`, rest.length ? 'Use black or white on each, whichever has more contrast' : 'Use a stronger text colour', true, `${element} in ${c.element}`);
  }

  // A8
  const series = [...new Set(c.marks.filter((m) => !m.context).map((m) => m.colour))];
  if (series.length < 2 || series.length > 8 || isScale(series)) return found;
  const colour = '1.4.1 use of colour';
  const bare = c.unlabelled.filter((u) => series.includes(u));
  if (bare.length) add(colour, `nothing but colour says what ${bare.join(', ')} mean${bare.length > 1 ? '' : 's'}`, 'Label the series directly, or name them in the legend', false);
  for (const [i, a] of series.entries()) for (const b of series.slice(i + 1)) {
    const { distance, sight } = colourBlindDistance(a, b);
    if (distance < ALIKE) add(colour, `${a} and ${b} look alike with ${sight} (${Math.round(distance)} apart, want ${ALIKE})`, 'Make one lighter or darker, or add a pattern or label', false);
  }
  return found;
}

const total = (marks: MarkGroup[]) => marks.reduce((n, m) => n + m.count, 0);

/** Collects the issues of one app over all its states. */
export class Audit {
  issues: A11yIssue[] = [];
  states: string[] = [];
  notReached: string[] = [];
  unread = new Set<string>();

  add(found: Found[], state: string): void {
    // Labels and counts change from state to state. Controls need their labels: several can share a class.
    const ratio = (f: Found) => Number(f.measured.match(/ is ([\d.]+):1/)?.[1]);
    const same = (f: Found) => f.rule === CHART_TEXT ? '' : f.rule === BARS ? String(f.blocks) : (f.measured.startsWith(PALE_END) ? PALE_END : f.measured.replace(/^(\d+ x )?(mark|label)\b/, ''));
    const key = (f: Found) => `${f.rule}|${f.rule.startsWith('2.5.8') ? f.element : f.element.replace(/ "[^"]*"| and others$/g, '')}|${same(f)}`;
    for (const f of found) {
      const seen = this.issues.find((i) => key(i) === key(f));
      if (seen && ratio(f) < ratio(seen)) seen.measured = f.measured; // the worst of its states
      if (!seen) this.issues.push({ ...f, states: [state] });
      else if (!seen.states.includes(state)) seen.states.push(state);
    }
  }

  /** One state, wherever the app is and at the size it has. */
  async checkFrame(page: Page, app: Frame, state: string): Promise<void> {
    this.add(await auditState(page, app, this.unread), state);
    this.states.push(state);
  }

  /** The app on its own page (local-app.ts), as it is now and then at phone width; the default load at 320 px too (PRD A3, A10). */
  async check(page: Page, state: string, { phone = false, reflow = false, settleMs = 500 } = {}): Promise<void> {
    const app = page.mainFrame();
    await this.checkFrame(page, app, state);
    if (phone) return;
    await page.setViewportSize(PHONE.viewport);
    await page.waitForTimeout(settleMs);
    this.add(await auditState(page, app, this.unread), `${state} at ${PHONE.viewport.width}px`);
    if (!reflow) return;
    await page.setViewportSize(REFLOW);
    await page.waitForTimeout(settleMs);
    this.add(await auditReflow(app), `${state} at ${REFLOW.width}px`);
  }

  get blocking() { return this.issues.filter((i) => i.blocks); }
  get feedback() { return this.issues.filter((i) => !i.blocks); }
  get passed() { return !this.blocking.length; }
}

const MAX_LINES = 10;
const seenIn = (states: string[]) => (states.length > 2 ? `${states.slice(0, 2).join(', ')} and ${states.length - 2} more` : states.join(', '));

/** One line per issue: element, rule, measured value, fix (PRD A13). */
export const a11yLine = (i: A11yIssue) => `- ${i.element}: ${i.rule}: ${i.measured}. ${i.fix}. [${seenIn(i.states)}]`;

export function formatA11y(blocking: A11yIssue[], feedback: A11yIssue[]): string {
  const list = (all: A11yIssue[]) => [...all.slice(0, MAX_LINES).map(a11yLine), ...(all.length > MAX_LINES ? [`and ${all.length - MAX_LINES} more, in the report`] : [])];
  return [
    blocking.length ? `FAIL accessibility: ${blocking.length} issue${blocking.length === 1 ? '' : 's'}` : 'PASS accessibility',
    ...list(blocking),
    ...(feedback.length ? ['Worth fixing, but not blocking:', ...list(feedback)] : []),
  ].join('\n');
}
