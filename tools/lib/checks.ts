// Interaction checks for tools/screenshot.ts: what the app shows, selects, focuses and announces after a step,
// and errors thrown in the app's own frame.
import type { Frame, Page } from 'playwright';
import { control, NAME_SHIM } from './embed-session.ts';
import type { Fact } from './facts.ts';
import { around, unknownNumbers } from './known-numbers.ts';
import { closest, matchesValue, numbersIn } from './numbers.ts';
import { DESKTOP } from './phone.ts';

export type Check =
  | { text: string }
  | { no_text: string }
  | { announced: string }
  | { pressed: string }
  | { not_pressed: string }
  | { focused: string }
  | { in_view: string }
  | { value: string; is: string }
  | { number: number; unit?: string | null };

export interface CheckResult {
  check: unknown; // the check, the step that could not be done, {"no_errors": true} or {"numbers_are_facts": true}
  ok: boolean;
  found: string;
}

const KINDS = ['text', 'no_text', 'announced', 'pressed', 'not_pressed', 'focused', 'in_view'];
const POLL_MS = 5_000;

export function isCheck(c: any): c is Check {
  const keys = Object.keys(c ?? {});
  if (keys.includes('number')) return Number.isFinite(c.number) && keys.every((k) => ['number', 'unit'].includes(k)) && (c.unit == null || typeof c.unit === 'string');
  if (keys.includes('value')) return keys.length === 2 && [c.value, c.is].every((v) => typeof v === 'string' && !!v.trim());
  return keys.length === 1 && KINDS.includes(keys[0]) && typeof c[keys[0]] === 'string' && !!c[keys[0]].trim();
}

/** Poll until the check holds, or report what was there instead. */
export async function runCheck(app: Frame, check: Check, pollMs = POLL_MS): Promise<CheckResult> {
  const deadline = Date.now() + pollMs;
  for (;;) {
    const r = await look(app, check).catch((err: Error) => ({ ok: false, found: err.message.split('\n')[0] }));
    if (r.ok || Date.now() > deadline) return { check, ...r };
    await app.waitForTimeout(200);
  }
}

async function look(app: Frame, check: Check): Promise<{ ok: boolean; found: string }> {
  if ('text' in check || 'no_text' in check) {
    const want = 'text' in check ? check.text : check.no_text;
    const shown = matchText(await app.evaluate(visibleText, {}), want);
    const named = shown.ok ? null : await app.evaluate(nameWith, want);
    const there = shown.ok || named !== null;
    const found = named ?? shown.found;
    return 'text' in check ? { ok: there, found } : there ? { ok: false, found } : { ok: true, found: 'not on screen' };
  }
  if ('number' in check) {
    const text = await app.evaluate(visibleText, { spaced: true });
    const shown = numbersIn(text);
    const hit = shown.find((n) => matchesValue(n, check.number, check.unit));
    if (hit) return { ok: true, found: around(text, hit) };
    const near = closest(shown, check.number, check.unit);
    return { ok: false, found: near ? `closest number: ${around(text, near)}` : 'no numbers on screen' };
  }
  if ('announced' in check) {
    const said = await app.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[aria-live]:not([aria-live="off"]),[role=status],[role=alert],[role=log],output')]
        .filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('[aria-hidden="true"]'))
        .map((e) => e.innerText).join(' '));
    return matchText(said, check.announced);
  }
  if ('in_view' in check) {
    const first = await inView(app, check.in_view);
    if (!first.ok) return first;
    await app.waitForTimeout(200); // a smooth scroll can pass the target on its way elsewhere
    const then = await inView(app, check.in_view);
    return then.ok && then.found !== first.found ? { ok: false, found: `still moving: ${then.found}` } : then;
  }
  if ('value' in check) {
    const dropdown = app.getByLabel(check.value).and(app.locator('select')).filter({ visible: true }).first();
    if (!(await dropdown.count())) return { ok: false, found: 'no dropdown on show with that label' };
    const selected = await dropdown.evaluate((s) => [...(s as HTMLSelectElement).selectedOptions].map((o) => o.label).join(', '));
    const flat = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
    return { ok: flat(selected) === flat(check.is), found: selected ? `"${selected}" is selected` : 'nothing is selected' };
  }
  const name = 'focused' in check ? check.focused : 'pressed' in check ? check.pressed : check.not_pressed;
  const all = control(app, name);
  const count = await all.count();
  if (!count) return { ok: false, found: 'no control with that name' };
  // The first one on show. A hidden checkbox or radio counts if its label shows.
  const shown = await all.evaluateAll((els) => els.findIndex((el) =>
    [el, ...((el as HTMLInputElement).labels ?? [])].some((e) => e.checkVisibility({ visibilityProperty: true }) && e.getClientRects().length)));
  if (shown < 0) return { ok: false, found: `only hidden elements match (${count})` };
  const target = all.nth(shown);
  if ('focused' in check) {
    return target.evaluate((found) => {
      const el = found.closest('label')?.control ?? found;
      const a = document.activeElement;
      const label = a && a !== document.body ? `${a.tagName.toLowerCase()} "${(a.getAttribute('aria-label') ?? a.textContent ?? '').trim().slice(0, 80)}"` : 'nothing in the app';
      return { ok: a === el, found: `focus is on ${label}` };
    });
  }
  const state = await target.evaluate((el) => {
    const e = (el.closest('label')?.control ?? el).closest('[aria-pressed],[aria-selected],[aria-checked],input[type=checkbox],input[type=radio]');
    const attr = ['aria-pressed', 'aria-selected', 'aria-checked'].find((n) => e?.hasAttribute(n));
    if (attr) return { on: e!.getAttribute(attr) === 'true', found: `${attr}="${e!.getAttribute(attr)}"` };
    return e ? { on: (e as HTMLInputElement).checked, found: `checked is ${(e as HTMLInputElement).checked}` } : null;
  });
  if (!state) return { ok: false, found: 'the control has no aria-pressed, aria-selected or checked state' };
  return { ok: state.on === 'pressed' in check, found: state.found };
}

/**
 * Is a visible match inside the app frame's own viewport, and not covered? A heading beats other matches and a link
 * within the page comes last, so a jump link can't stand in for the section it should have scrolled to.
 */
async function inView(app: Frame, name: string): Promise<{ ok: boolean; found: string }> {
  return control(app, name).or(app.getByRole('heading', { name })).evaluateAll((els, want) => {
    const textOf = (e: Element) => (e.getAttribute('aria-label') ?? e.textContent ?? '').replace(/\s+/g, ' ').trim();
    const describe = (e: Element) => `${e.tagName.toLowerCase()}${textOf(e) ? ` "${textOf(e).slice(0, 60)}"` : ''}`;
    const rank = (e: Element) =>
      e.matches('h1,h2,h3,h4,h5,h6,[role=heading]') ? (textOf(e).toLowerCase() === want.trim().toLowerCase() ? 0 : 1) : e.closest('a[href^="#"]') ? 3 : 2;
    const visible = els.filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getClientRects().length);
    if (!visible.length) return { ok: false, found: els.length ? `only hidden elements match (${els.length})` : 'nothing with that name or text' };
    const best = Math.min(...visible.map(rank));

    const look = (e: Element): { ok: boolean; found: string } => {
      const box = e.getBoundingClientRect();
      const what = describe(e);
      if (box.bottom <= 0) return { ok: false, found: `${what} is above the screen` };
      if (box.top >= innerHeight) return { ok: false, found: `${what} is below the screen` };
      const l = Math.max(box.left, 0), t = Math.max(box.top, 0), r = Math.min(box.right, innerWidth), b = Math.min(box.bottom, innerHeight);
      const enough = Math.min(box.width * box.height, innerWidth * innerHeight) / 2; // half of it, or half a screen of something big
      if (r <= l || b <= t || (r - l) * (b - t) < enough) return { ok: false, found: `${what} is mostly off the screen` };
      const top = document.elementFromPoint((l + r) / 2, (t + b) / 2);
      if (top && e.contains(top)) return { ok: true, found: `${what} is in view, ${Math.round(box.top)}px down a ${innerHeight}px screen` };
      return { ok: false, found: `${what} is covered by ${top ? describe(top) : 'something'}, or scrolled out of sight inside a box` };
    };
    // elementFromPoint ignores anything with pointer-events: none, such as many chart labels.
    const seen = visible.filter((e) => rank(e) === best).map((e) => {
      const style = e.getAttribute('style');
      if (getComputedStyle(e).pointerEvents === 'none') (e as HTMLElement).style.setProperty('pointer-events', 'auto', 'important');
      const result = look(e);
      if (style === null) e.removeAttribute('style');
      else if (e.getAttribute('style') !== style) e.setAttribute('style', style);
      return result;
    });
    return seen.find((s) => s.ok) ?? seen[0];
  }, name);
}

// Data and controls, not statements. An "axis-note" is a statement, so only names that end in axis or legend, or name a part of one, count.
const NOT_WORDS = 'svg,canvas,table,[role=grid],[role=table],[role=img],[role=figure],[role=listbox],select,datalist,input,option,textarea,code,pre,style,script';
const AXIS_OR_LEGEND = '(axis|axes|legend)([-_]{0,2}(labels?|ticks?|items?))?$';

/** Is every number the first screen states in words in a Fact, or in data-profile.md? */
export async function numbersAreFacts(app: Frame, facts: Fact[], profileText: string): Promise<CheckResult> {
  const text = await app.evaluate(visibleText, { spaced: true, firstScreen: true, screenHeight: DESKTOP.height, notWords: NOT_WORDS, axisOrLegend: AXIS_OR_LEGEND });
  const { shown, unknown: wrong } = unknownNumbers(text, facts, profileText);
  const list = wrong.slice(0, 10).map((n) => around(text, n)).join(' | ') + (wrong.length > 10 ? ` | and ${wrong.length - 10} more` : '');
  return { check: { numbers_are_facts: true }, ok: !wrong.length, found: wrong.length ? `not in facts.json or data-profile.md: ${list}` : `${shown} numbers, all known` };
}

/** Case-insensitive, with whitespace collapsed. On a miss, quote the closest text: "Fade +12" finds "Fade +14 s". */
export function matchText(shown: string, want: string): { ok: boolean; found: string } {
  const text = shown.replace(/\s+/g, ' ').trim();
  const low = text.toLowerCase();
  const w = want.replace(/\s+/g, ' ').trim().toLowerCase();
  const ok = low.includes(w);
  let n = w.length;
  while (n > 2 && !low.includes(w.slice(0, n))) n--;
  const at = n > 2 ? Math.max(0, low.indexOf(w.slice(0, n))) : 0;
  return { ok, found: text ? `${ok ? '' : n > 2 ? 'closest text: ' : 'nothing like it; the visible text starts: '}"${text.slice(at, at + Math.max(120, w.length))}"` : 'no text' };
}

/** Runs in the page: something on show whose accessible name has this in it, such as an icon button's. Says so, as it isn't text a sighted user can read. */
function nameWith(want: string): string | null {
  const flat = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
  const low = flat(want).toLowerCase();
  const textOf = (ids: string | null) => flat(ids?.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' '));
  const content = (e: Element): string => { // a control is named by what is inside it, text for screen readers only included
    if (!e.matches(controls)) return '';
    const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    const parts: string[] = [];
    while (walk.nextNode()) if (walk.currentNode.parentElement!.checkVisibility({ visibilityProperty: true }) && !walk.currentNode.parentElement!.closest('[aria-hidden="true"]')) parts.push(walk.currentNode.textContent!);
    return flat(parts.join(' '));
  };
  const controls = 'button,a[href],summary,[role=button],[role=link],[role=tab]';
  for (const e of document.body.querySelectorAll(`[aria-label],[aria-labelledby],[alt],[title],${controls}`)) {
    const name = textOf(e.getAttribute('aria-labelledby')) || flat(e.getAttribute('aria-label')) || flat(e.getAttribute('alt')) || content(e) || flat(e.getAttribute('title'));
    if (!name.toLowerCase().includes(low) || e.closest('[aria-hidden="true"]')) continue;
    const box = e.getBoundingClientRect();
    if (box.width > 1 && box.height > 1 && e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return `the accessible name of ${e.getAttribute('role') ?? e.tagName.toLowerCase()} "${name.slice(0, 120)}"`;
  }
  return null;
}

interface TextOptions {
  spaced?: boolean; // put a space where a gap on screen separates two texts, so "Men" beside "111" isn't a name, "Men111"
  screenHeight?: number;
  firstScreen?: boolean; // only text that starts above the bottom of the viewport, or of a normal screen when a capture is sized to fit the whole app
  notWords?: string; // a selector to leave out
  axisOrLegend?: string; // a pattern for class names and IDs to leave out
}

/** The text a sighted user can see now. */
export const shownText = (app: Frame): Promise<string> => app.evaluate(visibleText, {});

/** Runs in the page: the text a sighted user can see. Playwright's isVisible() and innerText both include sr-only text. */
function visibleText({ spaced, firstScreen, notWords, axisOrLegend, screenHeight = Infinity }: TextOptions): string {
  const blockOf = (n: Node) => {
    let e = n.parentElement;
    while (e && getComputedStyle(e).display === 'inline') e = e.parentElement;
    return e;
  };
  const names = axisOrLegend ? new RegExp(axisOrLegend, 'i') : null;
  const leftOut = (n: Node): boolean => {
    for (let e = n.parentElement; e; e = e.parentElement) {
      if ((notWords && e.matches(notWords)) || (names && [...e.classList, e.id].some((name) => names.test(name)))) return true;
    }
    return false;
  };
  const seen = (n: Node): { l: number; t: number; r: number; b: number }[] => {
    const parent = n.parentElement;
    if (!parent?.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return [];
    const range = document.createRange();
    range.selectNodeContents(n);
    let boxes = [...range.getClientRects()].map((r) => ({
      l: Math.max(r.left, -scrollX), t: Math.max(r.top, -scrollY), r: r.right, b: r.bottom, // above or left of the page can't be reached
    }));
    let skipStatic = false; // an absolutely positioned box is not clipped by unpositioned ancestors
    for (let e: Element | null = parent; e && e !== document.body; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (skipStatic && s.position === 'static') continue;
      skipStatic = s.position === 'absolute';
      if (/^rect\(([01]px,? ?){4}\)$/.test(s.clip) || /^inset\((50|100)%/.test(s.clipPath)) return [];
      if (/hidden|clip/.test(s.overflow) && s.display !== 'inline') {
        const c = e.getBoundingClientRect();
        boxes = boxes.map((b) => ({ l: Math.max(b.l, c.left), t: Math.max(b.t, c.top), r: Math.min(b.r, c.right), b: Math.min(b.b, c.bottom) }));
      }
      if (s.position === 'fixed') break;
    }
    return boxes.filter((b) => b.r - b.l > 1 && b.b - b.t > 1);
  };
  let out = '';
  let last: Element | null = null;
  let right = 0;
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (n.nodeName === 'BR') out += ' ';
    if (n.nodeType !== Node.TEXT_NODE) continue;
    if (!n.textContent!.trim()) { out += ' '; continue; }
    if (leftOut(n)) { last = null; continue; }
    const boxes = seen(n);
    if (!boxes.length || (firstScreen && boxes.every((b) => b.t >= Math.min(innerHeight, screenHeight)))) continue;
    const block = blockOf(n);
    out += (block === last && !(spaced && boxes[0].l - right > 1) ? '' : ' ') + n.textContent;
    last = block;
    right = boxes.at(-1)!.r;
  }
  return out;
}

const BROKEN_MARK = /^Error: (<\w+>) attribute (\S+): Expected .*(NaN|undefined)/; // a sum that lacked a number: the mark is drawn at 0, or not at all

/** Call before the page loads. Returns a reader for the errors seen in the app's own frame, its marks with no place, and its files and fonts that didn't load: those with appUrl in their address. Tableau's are ignored. */
export async function recordErrors(page: Page, appUrl: string): Promise<(app: Frame) => Promise<string[]>> {
  await page.addInitScript(NAME_SHIM);
  await page.addInitScript(() => {
    const errors: string[] = ((window as any).__appErrors = []);
    const text = (e: any) => String(e?.message ?? e).slice(0, 300);
    addEventListener('error', (e) => {
      if (!/^ResizeObserver loop/.test(e.message)) errors.push(`uncaught: ${text(e)}`); // harmless browser notice
    });
    addEventListener('unhandledrejection', (e) => errors.push(`unhandled rejection: ${text(e.reason)}`));
    const real = console.error;
    console.error = (...args) => {
      errors.push(`console error: ${args.map(text).join(' ')}`);
      real.apply(console, args);
    };
  });
  const logged = new Set<string>(); // by the browser itself, so console.error above doesn't see them
  page.on('console', (m) => {
    const { url } = m.location();
    if (m.type() !== 'error' || !url.includes(appUrl)) return;
    const mark = BROKEN_MARK.exec(m.text());
    if (mark) logged.add(`broken mark: ${mark[1]} has ${mark[2]}="${mark[3]}", so it isn't where its data says`);
    else if (/^Failed to load resource/.test(m.text())) logged.add(`${m.text()} ${url.split('?')[0].split('/').pop()}`);
  });
  return async (app) => [...(await app.evaluate(() => [
    ...((window as any).__appErrors as string[]),
    ...[...document.fonts].filter((f) => f.status === 'error').map((f) => `font did not load: ${f.family}`), // Tableau blocks font files, and the page only looks a little wrong
  ])), ...logged];
}
