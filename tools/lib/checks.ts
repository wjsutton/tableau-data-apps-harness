// Interaction checks for tools/screenshot.ts: what the app shows, selects, focuses and announces after a step,
// and errors thrown in the app's own frame.
import type { Frame, Page } from 'playwright';
import { APP_PATH, control, NAME_SHIM } from './embed-session.ts';

export type Check =
  | { text: string }
  | { no_text: string }
  | { announced: string }
  | { pressed: string }
  | { not_pressed: string }
  | { focused: string };

export interface CheckResult {
  check: unknown; // the check, the step that could not be done, or {"no_errors": true}
  ok: boolean;
  found: string;
}

const KINDS = ['text', 'no_text', 'announced', 'pressed', 'not_pressed', 'focused'];
const POLL_MS = 5_000;

export function isCheck(c: any): c is Check {
  const keys = Object.keys(c ?? {});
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
  if ('text' in check) return matchText(await app.evaluate(visibleText), check.text);
  if ('no_text' in check) {
    const r = matchText(await app.evaluate(visibleText), check.no_text);
    return r.ok ? { ok: false, found: r.found } : { ok: true, found: 'not on screen' };
  }
  if ('announced' in check) {
    const said = await app.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[aria-live]:not([aria-live="off"]),[role=status],[role=alert],[role=log],output')]
        .filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('[aria-hidden="true"]'))
        .map((e) => e.innerText).join(' '));
    return matchText(said, check.announced);
  }
  const name = 'focused' in check ? check.focused : 'pressed' in check ? check.pressed : check.not_pressed;
  const target = control(app, name);
  if (!(await target.count())) return { ok: false, found: 'no control with that name' };
  if ('focused' in check) {
    return target.first().evaluate((found) => {
      const el = found.closest('label')?.control ?? found;
      const a = document.activeElement;
      const label = a && a !== document.body ? `${a.tagName.toLowerCase()} "${(a.getAttribute('aria-label') ?? a.textContent ?? '').trim().slice(0, 80)}"` : 'nothing in the app';
      return { ok: a === el, found: `focus is on ${label}` };
    });
  }
  const state = await target.first().evaluate((el) => {
    const e = (el.closest('label')?.control ?? el).closest('[aria-pressed],[aria-selected],[aria-checked],input[type=checkbox],input[type=radio]');
    const attr = ['aria-pressed', 'aria-selected', 'aria-checked'].find((n) => e?.hasAttribute(n));
    if (attr) return { on: e!.getAttribute(attr) === 'true', found: `${attr}="${e!.getAttribute(attr)}"` };
    return e ? { on: (e as HTMLInputElement).checked, found: `checked is ${(e as HTMLInputElement).checked}` } : null;
  });
  if (!state) return { ok: false, found: 'the control has no aria-pressed, aria-selected or checked state' };
  return { ok: state.on === 'pressed' in check, found: state.found };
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

/** Runs in the page: the text a sighted user can see. Playwright's isVisible() and innerText both include sr-only text. */
function visibleText(): string {
  const blockOf = (n: Node) => {
    let e = n.parentElement;
    while (e && getComputedStyle(e).display === 'inline') e = e.parentElement;
    return e;
  };
  const seen = (n: Node): boolean => {
    const parent = n.parentElement;
    if (!parent?.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false;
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
      if (/^rect\(([01]px,? ?){4}\)$/.test(s.clip) || /^inset\((50|100)%/.test(s.clipPath)) return false;
      if (/hidden|clip/.test(s.overflow) && s.display !== 'inline') {
        const c = e.getBoundingClientRect();
        boxes = boxes.map((b) => ({ l: Math.max(b.l, c.left), t: Math.max(b.t, c.top), r: Math.min(b.r, c.right), b: Math.min(b.b, c.bottom) }));
      }
      if (s.position === 'fixed') break;
    }
    return boxes.some((b) => b.r - b.l > 1 && b.b - b.t > 1);
  };
  let out = '';
  let last: Element | null = null;
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (n.nodeName === 'BR') out += ' ';
    if (n.nodeType !== Node.TEXT_NODE) continue;
    if (!n.textContent!.trim()) { out += ' '; continue; }
    if (!seen(n)) continue;
    const block = blockOf(n);
    out += (block === last ? '' : ' ') + n.textContent;
    last = block;
  }
  return out;
}

/** Call before the page loads. Returns a reader for the errors seen in the app's own frame; Tableau's frames are ignored. */
export async function recordErrors(page: Page): Promise<(app: Frame) => Promise<string[]>> {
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
  const missing: string[] = []; // the browser logs these itself, so console.error above doesn't see them
  page.on('console', (m) => {
    const { url } = m.location();
    if (m.type() === 'error' && url.includes(APP_PATH) && /^Failed to load resource/.test(m.text())) missing.push(`${m.text()} ${url.split('?')[0].split('/').pop()}`);
  });
  return async (app) => [...(await app.evaluate(() => (window as any).__appErrors as string[])), ...missing];
}
