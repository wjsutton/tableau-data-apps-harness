// What an app offers that its interactions.json never tests: a dropdown, or the text its charts show on hover.
// "25 of 25 checks passed" means little if the controls that matter have no check. Used by tools/local-app.ts.
import type { Frame, Page } from 'playwright';
import type { readFiltersFile } from '../screenshot.ts';
import { shownText } from './checks.ts';

export interface Offered {
  dropdowns: string[]; // their labels, in page order
  tooltip: string | null; // the first chart that shows text on hover
}

const MAX_CHARTS = 12, MAX_MARKS = 12;

/** The labels of the dropdowns (`<select>`) on show. */
export const dropdowns = (app: Frame): Promise<string[]> => app.evaluate(() => {
  const flat = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
  const labelText = (label: Element) => {
    const copy = label.cloneNode(true) as Element;
    copy.querySelectorAll('select').forEach((s) => s.remove()); // a label around its dropdown holds every option too
    return copy.textContent;
  };
  return [...document.querySelectorAll('select')]
    .filter((s) => s.checkVisibility({ visibilityProperty: true }) && s.getClientRects().length)
    .map((s) => flat(s.getAttribute('aria-labelledby')?.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' '))
      || flat(s.getAttribute('aria-label')) || flat([...s.labels].map(labelText).join(' ')));
});

/** Moves the mouse over the charts until one of them shows text, and names that chart. Leaves the page scrolled. */
export async function chartTooltip(page: Page, app: Frame): Promise<string | null> {
  const charts = app.locator('svg, canvas, table:has([data-bar-value]), [role=grid], :not(svg, svg *):has(> [data-bar-value])');
  let tried = 0;
  for (let i = 0; i < await charts.count() && tried < MAX_CHARTS; i++) {
    const chart = charts.nth(i);
    const points = await chart.evaluate((el, most) => {
      const size = el.getBoundingClientRect();
      if (size.width < 80 || size.height < 40 || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return []; // an icon
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      const box = el.getBoundingClientRect();
      const marks = [...el.querySelectorAll('path,rect,circle,ellipse,polygon,[data-bar-value],[role=gridcell]')].map((m) => m.getBoundingClientRect()).filter((b) => b.width && b.height);
      const some = marks.filter((_, n) => n % Math.ceil(marks.length / most) === 0).map((b) => [b.x + b.width / 2, b.y + b.height / 2]);
      const grid = [0.25, 0.5, 0.75].flatMap((y) => [0.25, 0.5, 0.75].map((x) => [box.x + x * box.width, box.y + y * box.height]));
      return [...some, ...grid].filter(([x, y]) => x > 0 && y > 0 && x < innerWidth && y < innerHeight);
    }, MAX_MARKS);
    if (!points.length) continue;
    tried++;
    await page.mouse.move(0, 0);
    await page.waitForTimeout(100);
    const before = await shownText(app);
    for (const [x, y] of points) {
      await page.mouse.move(x, y);
      await page.waitForTimeout(50);
      if ((await shownText(app)) === before) continue;
      return chart.evaluate((el) => {
        const around = el.closest('figure, section, [role=group], [role=img]');
        const name = el.getAttribute('aria-label') || el.querySelector(':scope > title')?.textContent || around?.getAttribute('aria-label') || around?.querySelector('figcaption, h2, h3, h4')?.textContent;
        return (name || el.tagName.toLowerCase()).replace(/\s+/g, ' ').trim().slice(0, 80);
      });
    }
  }
  return null;
}

/**
 * One line for each dropdown and for the tooltips that no entry tests. Working a control isn't a test of it: a check has to
 * come next, before another control is worked. A `value` check tests the dropdown it names, wherever it is.
 */
export function untested(entries: ReturnType<typeof readFiltersFile>, { dropdowns: labels, tooltip }: Offered): string[] {
  const flat = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
  const tested = new Set<string | undefined>();
  const check = (name: string) => tested.add(labels.find((l) => flat(l).includes(flat(name)))); // part of the label is enough, and the first match is the one worked
  let hovered = false;
  for (const { steps, expect } of entries) {
    let last: object = {};
    for (const step of [...steps, ...(expect ? [{ expect }] : [])]) {
      if (!('expect' in step)) {
        last = step;
        continue;
      }
      for (const c of step.expect) if ('value' in c) check(c.value);
      if ('select' in last) check(last.select as string);
      if ('hover' in last) hovered = true;
    }
  }
  return [
    ...[...new Set(labels)].filter((l) => !tested.has(l)).map((l) => `the dropdown ${l ? `"${l}"` : 'with no label'}: no entry selects an option and then checks what changed`),
    ...(tooltip !== null && !hovered ? [`chart tooltips, such as on "${tooltip}": no entry has a "hover" step and then a check`] : []),
  ];
}
