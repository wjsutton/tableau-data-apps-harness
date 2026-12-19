// Phone and screen-reader evidence for tools/screenshot.ts: layout problems that can be measured in the page,
// a capture of the whole app, and the accessibility tree as text.
import type { Frame, Page } from 'playwright';

export const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const MAX_HEIGHT = 8_000; // chromium can't capture more than 16,384 device pixels
const MAX_LISTED = 10;

/** Runs in the page. Controls under 24 x 24 CSS px, but not links inside a sentence, which WCAG exempts. */
export function smallTargets(): { element: string; width: number; height: number; inChart: boolean }[] {
  const name = (e: Element) => {
    const label = (e.getAttribute('aria-label') ?? (e.textContent || e.getAttribute('title') || '')).replace(/\s+/g, ' ').trim().slice(0, 60);
    const cls = e.getAttribute('class')?.trim().split(/\s+/)[0];
    return `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : cls ? `.${cls}` : ''}${label ? ` "${label}"` : ''}`;
  };
  const controls = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[tabindex]:not([tabindex^="-"]),' +
    ['button', 'link', 'tab', 'checkbox', 'radio', 'switch', 'slider', 'option', 'menuitem'].map((r) => `[role=${r}]`).join();
  return [...document.body.querySelectorAll<HTMLElement>(controls)].flatMap((e) => {
    if (!e.checkVisibility({ visibilityProperty: true })) return [];
    const scrollBox = !e.getAttribute('role') && e.matches('div,section,figure') && /auto|scroll/.test(getComputedStyle(e).overflow);
    if (scrollBox || e.matches('[role=region],[role=group]')) return []; // takes focus only so the keyboard can scroll it
    const inText = getComputedStyle(e).display === 'inline' && [...(e.parentElement?.childNodes ?? [])].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
    if (e.matches('a') && inText) return [];
    const boxes = [e, ...((e as HTMLInputElement).labels ?? [])].map((b) => b.getBoundingClientRect()); // a label is part of its input's target
    const w = Math.max(...boxes.map((b) => b.width)), h = Math.max(...boxes.map((b) => b.height));
    if (w <= 1 || h <= 1 || (w > 23.9 && h > 23.9)) return []; // 1px: hidden until focused, such as a skip link
    return [{ element: name(e), width: Math.round(w * 10) / 10, height: Math.round(h * 10) / 10, inChart: !!e.closest('svg') && !e.matches('svg') }];
  });
}

/** Horizontal overflow, content that can't be scrolled to, and controls under 24 x 24 CSS px (WCAG 2.2, 2.5.8). */
export async function layoutWarnings(app: Frame, width: number): Promise<string[]> {
  const { wide, stuck } = await app.evaluate((deviceWidth) => {
    const name = (e: Element) => {
      const label = (e.getAttribute('aria-label') ?? (e.textContent || e.getAttribute('title') || '')).replace(/\s+/g, ' ').trim().slice(0, 60);
      const cls = typeof e.className === 'string' && e.className.trim() ? `.${e.className.trim().split(/\s+/)[0]}` : '';
      return `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : cls}${label ? ` "${label}"` : ''}`;
    };
    const root = document.documentElement, body = document.body;
    const screenWidth = Math.min(root.clientWidth, deviceWidth); // Tableau can frame the app narrower or wider than the phone
    const appWidth = Math.max(root.scrollWidth, body.scrollWidth);
    const widest = [...body.querySelectorAll('*')].find((e) => e.checkVisibility() && Math.abs(e.getBoundingClientRect().right + scrollX - appWidth) <= 1);
    const hidden = [root, body].some((e) => /hidden|clip/.test(getComputedStyle(e).overflowY));
    return {
      wide: appWidth > screenWidth + 1 ? `the app is ${appWidth}px wide on a ${screenWidth}px screen${widest ? ` (reaches the edge: ${name(widest)})` : ''}` : null,
      stuck: hidden && Math.max(root.scrollHeight, body.scrollHeight) > innerHeight + 1,
    };
  }, width);
  const small = (await app.evaluate(smallTargets)).map((t) => `${t.element} is ${t.width} x ${t.height}`);
  return [
    ...(wide ? [`horizontal overflow: ${wide}`] : []),
    ...(stuck ? ['content below the first screen cannot be scrolled to: the page has overflow hidden'] : []),
    ...small.slice(0, MAX_LISTED).map((s) => `control smaller than 24 x 24 CSS px: ${s}`),
    ...(small.length > MAX_LISTED ? [`${small.length - MAX_LISTED} more controls smaller than 24 x 24 CSS px`] : []),
  ];
}

/** Runs in the page. The element that scrolls the app: the page, or else its largest scrolling box. */
function scrollState(top: number | null): { top: number; view: number; content: number } {
  const root = document.documentElement;
  let box: Element = root;
  if (root.scrollHeight <= root.clientHeight + 1) {
    const area = (e: Element) => e.clientWidth * e.clientHeight;
    const inner = [...document.querySelectorAll('body, body *')]
      .filter((e) => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY))
      .sort((a, b) => area(b) - area(a))[0];
    if (inner && area(inner) > (innerWidth * innerHeight) / 2) box = inner;
  }
  if (top !== null) box.scrollTo({ top, behavior: 'instant' });
  return { top: box.scrollTop, view: box.clientHeight, content: box.scrollHeight };
}

/** Where every element sits in the document, to tell whether a resize moved anything. */
const layoutOf = (app: Frame) =>
  app.evaluate(() =>
    [...document.querySelectorAll('body *')].map((e) => {
      const r = e.getBoundingClientRect();
      return r.width && r.height ? [r.x + scrollX, r.y + scrollY, r.width, r.height].map(Math.round).join() : '-';
    }).join(' '));

async function resize(page: Page, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.locator('tableau-viz').evaluate((viz, h) => viz.setAttribute('height', String(h)), height);
  await page.waitForTimeout(1_500);
}

/**
 * The first image is the whole app if it can be made to fit without moving anything (media queries and height-based
 * layouts can react to a taller screen). Otherwise it is asLeft, the screen as the steps left it (resizing or scrolling
 * can close a tooltip), followed by one per screen.
 */
export async function capturePhone(page: Page, app: Frame, asLeft: Buffer): Promise<Buffer[]> {
  const { width, height } = PHONE.viewport;
  const shoot = () => page.locator('tableau-viz').screenshot();
  const { top, view, content } = await app.evaluate(scrollState, null);
  if (content <= view + 1) return [asLeft];

  const tall = height + content - view;
  if (tall <= MAX_HEIGHT) {
    const before = await layoutOf(app);
    const innerBefore = await app.evaluate(() => innerHeight); // less than the screen: Tableau leaves a margin around the app
    await resize(page, width, tall);
    const fits = (await app.evaluate(() => innerHeight)) === innerBefore + content - view && (await layoutOf(app)) === before;
    if (fits) return [await shoot()];
    await resize(page, width, height);
  }
  const images = [asLeft];
  for (let y = 0; ; y += view) {
    const now = await app.evaluate(scrollState, y);
    await page.waitForTimeout(500);
    if (y !== top) images.push(await shoot());
    if (now.top + now.view >= now.content - 1) return images;
  }
}

/** The app's accessibility tree, plus what ariaSnapshot leaves out: descriptions, and canvases named without a role. */
export async function ariaTree(app: Frame): Promise<string> {
  const tree = await app.locator('body').ariaSnapshot();
  const extra: string[] = [];
  for (const el of await app.locator('[aria-describedby], [aria-description]').filter({ visible: true }).all()) {
    const text = await el.evaluate((e) =>
      (e.getAttribute('aria-describedby')?.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? `(no element with id "${id}")`).join(' ') ||
        e.getAttribute('aria-description') || '').replace(/\s+/g, ' ').trim());
    const line = (await el.ariaSnapshot({ depth: 0 })).split('\n')[0].replace(/^- |:$/g, '') || (await el.evaluate((e) => e.tagName.toLowerCase()));
    extra.push(`# ${line} is described by: ${text || '(empty)'}`);
  }
  for (const label of await app.locator('canvas[aria-label]:not([role])').evaluateAll((all) => all.map((e) => e.getAttribute('aria-label'))))
    extra.push(`# canvas "${label}" has no role`);
  return [tree, ...(extra.length ? ['', '# Not in the tree above:', ...extra] : [])].join('\n') + '\n';
}
