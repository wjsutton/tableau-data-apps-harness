// Phone and screen-reader evidence for tools/screenshot.ts: layout problems that can be measured in the page,
// a capture of the whole app, and the accessibility tree as text.
import type { Frame, Page } from 'playwright';

// The screens every check and every picture uses, so that a loop is judged on the layout its checks measured.
export const DESKTOP = { width: 1440, height: 900 };
/** The device. For tools that open the published app: Tableau puts its own margin round it. */
export const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
/** What Tableau leaves the app on that phone (harness/tableau-notes.md). For tools that open the app without Tableau. */
export const PHONE_APP = { ...PHONE, viewport: { width: 382, height: 836 } };
const MAX_HEIGHT = 8_000; // chromium can't capture more than 16,384 device pixels
const MAX_LISTED = 10;
const MAX_TREE = 75_000; // characters: an agent can read this much in one go
const MAX_DESCRIBED = 50;
const MAX_FULL_HEIGHT = 12_000;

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

/** Make the screen as tall as the app, so one image shows it all. Returns the height, and how much still doesn't fit. */
export async function fitHeight(page: Page, app: Frame, width: number, height: number): Promise<{ height: number; hidden: number }> {
  // Measured inside the app's frame, which is shorter than the capture: Tableau leaves a margin around it.
  const below = () => app.evaluate(() => Math.max(0, document.documentElement.scrollHeight - innerHeight));
  const start = { height, hidden: await below() };
  let { hidden } = start;
  let grows = 0; // how much taller the app gets for each pixel of screen: 0.7 if part of it is 70vh
  for (let i = 0; i < 4 && hidden > 0 && height < MAX_FULL_HEIGHT; i++) {
    const before = { height, hidden };
    height = Math.min(Math.ceil(height + hidden / (1 - grows)), MAX_FULL_HEIGHT);
    await resize(page, width, height);
    hidden = await below();
    grows = Math.max(0, 1 + (hidden - before.hidden) / (height - before.height));
    if (grows > 0.95) { // it would never fit, so leave the app as a reader sees it
      await resize(page, width, start.height);
      return start;
    }
  }
  return { height, hidden };
}

/** Cut an ARIA snapshot to size: of each list, the first few of every role, as many as fit, and how many were left out. */
export function trimTree(tree: string, limit = MAX_TREE): string {
  if (tree.length <= limit) return tree;
  interface Node { line: string; role: string; children: Node[] }
  const top: Node = { line: '', role: '', children: [] };
  const open: { indent: number; node: Node }[] = [{ indent: -1, node: top }];
  for (const line of tree.split('\n')) {
    const indent = line.search(/\S/);
    if (indent < 0) continue;
    while (open.at(-1)!.indent >= indent) open.pop();
    const node: Node = { line, role: line.match(/^\s*- '?([\w/-]+)/)?.[1] ?? 'line', children: [] };
    open.at(-1)!.node.children.push(node);
    open.push({ indent, node });
  }
  const render = ({ children }: Node, keep: number): string[] => {
    const seen = new Map<string, number>();
    const kept = children.filter((c) => {
      seen.set(c.role, (seen.get(c.role) ?? 0) + 1);
      return seen.get(c.role)! <= keep;
    });
    const more = [...seen].filter(([, n]) => n > keep).map(([role, n]) => `${n - keep} more ${role}`);
    return [...kept.flatMap((c) => [c.line, ...render(c, keep)]), ...(more.length ? [`${children[0].line.match(/^\s*/)![0]}# and ${more.join(', ')}`] : [])];
  };
  const note = '# Shortened: long lists show only their first items, and "# and N more" says how many are left out.';
  let out = '';
  for (const keep of [200, 100, 50, 20, 10, 5, 3, 1]) {
    out = [note, ...render(top, keep)].join('\n');
    if (out.length <= limit) return out;
  }
  return `${out.slice(0, out.lastIndexOf('\n', limit - 60))}\n# Cut off here: the rest did not fit.`;
}

/** The app's accessibility tree, plus what ariaSnapshot leaves out: descriptions, and canvases named without a role. */
export async function ariaTree(app: Frame): Promise<string> {
  const tree = await app.locator('body').ariaSnapshot();
  const extra: string[] = [];
  const described = app.locator('[aria-describedby], [aria-description]').filter({ visible: true });
  const count = await described.count();
  for (let i = 0; i < Math.min(count, MAX_DESCRIBED); i++) {
    const el = described.nth(i);
    const text = await el.evaluate((e) =>
      (e.getAttribute('aria-describedby')?.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? `(no element with id "${id}")`).join(' ') ||
        e.getAttribute('aria-description') || '').replace(/\s+/g, ' ').trim());
    const line = (await el.ariaSnapshot({ depth: 0 })).split('\n')[0].replace(/^- |:$/g, '') || (await el.evaluate((e) => e.tagName.toLowerCase()));
    extra.push(`# ${line} is described by: ${text || '(empty)'}`);
  }
  if (count > MAX_DESCRIBED) extra.push(`# and ${count - MAX_DESCRIBED} more with a description`);
  for (const label of await app.locator('canvas[aria-label]:not([role])').evaluateAll((all) => all.map((e) => e.getAttribute('aria-label'))))
    extra.push(`# canvas "${label}" has no role`);
  const rest = extra.length ? ['', '# Not in the tree above:', ...extra].join('\n') : '';
  return `${trimTree(tree, Math.max(MAX_TREE - rest.length, MAX_TREE / 2))}${rest && `\n${rest}`}\n`;
}

/** Waits until nothing is moving, 3 s at most (motion without end is not waited for). A mark still on its way after a resize looks like a fault: a bar under a label. */
export async function atRest(page: Page): Promise<void> {
  await page.evaluate(() => {
    const moving = document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().endTime !== Infinity);
    return Promise.race([Promise.allSettled(moving.map((a) => a.finished)), new Promise((done) => setTimeout(done, 3000))]).then(() => {});
  });
}
