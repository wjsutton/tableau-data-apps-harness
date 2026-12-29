// One picture per beat of a story, as a reader meets it: the opening, each .kit-step at rest, then the rest of the page a screen at
// a time, and all of them on one sheet-<device>.png. A page without kit steps is taken a screen at a time. Used for concept sketches and for the Critic's pictures, local and live.
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Browser, Frame, Page } from 'playwright';

const REST_MS = 1500; // the kit moves for 0.8 s and recolours by 0.8 s; a little stillness after

export interface StoryShot { file: string; what: string }

/** The names of the story's beats, in order; none for an app that isn't a kit story. */
export const beatsOf = (frame: Frame): Promise<string[]> =>
  frame.evaluate(() => [...document.querySelectorAll('.kit-story:not(.still) .kit-step')].map((s) => (s as HTMLElement).dataset.step ?? ''));

/** Beats of the manifest's story with no picture, on either device. `what` is storyShots' own wording. */
export function beatsNotShown(manifest: { file: string; what?: string }[]): string[] {
  const seen = manifest.flatMap((m) => {
    const [, at, of] = m.what?.match(/^story step (\d+) of (\d+)/) ?? [];
    return at ? [{ device: m.file.split('-')[0], at: Number(at), of: Number(of) }] : [];
  });
  const steps = Math.max(0, ...seen.map((s) => s.of));
  return ['desktop', 'phone'].flatMap((device) => Array.from({ length: steps }, (_, i) => i + 1)
    .filter((at) => !seen.some((s) => s.device === device && s.at === at)).map((at) => `${device} step ${at}`));
}

/** Scroll a kit story to a beat in small moves, as a reader does, so every trigger on the way fires. */
async function scrollToBeat(frame: Frame, i: number): Promise<void> {
  await frame.evaluate(async (at) => {
    const s = document.querySelectorAll('.kit-story:not(.still) .kit-step')[at];
    const words = s.querySelector('.kit-step-words') ?? s;
    const box = words.getBoundingClientRect();
    const stage = document.querySelector('.kit-stage')!.getBoundingClientRect();
    const beside = stage.width < innerWidth * 0.9; // on a phone the words sit under the pinned chart
    let to = scrollY + (beside ? box.top + box.height / 2 - innerHeight / 2 : box.top - stage.height - 24);
    const from = scrollY;
    if (!at && beside) to = Math.max(to, scrollY + s.closest('.kit-story')!.getBoundingClientRect().top); // never before its chart is pinned
    for (let k = 1; k <= 10; k++) { scrollTo(0, from + ((to - from) * k) / 10); await new Promise((r) => setTimeout(r, 40)); }
  }, i);
}

/** Go to a beat as a reader does: by Next and Back in the step form, by scrolling in the other. */
export async function goToBeat(frame: Frame, i: number): Promise<void> {
  const at = await frame.evaluate(() => {
    const story = document.querySelector<HTMLElement>('.kit-story:not(.still)')!;
    return story.dataset.form === 'step' ? [...story.querySelectorAll<HTMLElement>('.kit-step')].findIndex((s) => !s.hidden) : null;
  });
  if (at === null) return scrollToBeat(frame, i);
  const button = frame.locator(`.kit-story:not(.still) button${i > at ? '.kit-next' : '.kit-back'}`).first();
  for (let k = 0; k < Math.abs(i - at); k++) await button.click({ timeout: 5_000 });
}

/** Pictures side by side on one, numbered from 1: how something moved, or how a story is paced. */
export async function sideBySide(browser: Browser, pictures: Buffer[], file: string, across = 4): Promise<void> {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  try {
    await page.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${across},1fr);gap:8px;background:#fff">${pictures.map((p, i) => `<figure style="margin:0;font:14px sans-serif">${i + 1}<img style="display:block;width:100%;outline:1px solid #999" src="data:image/png;base64,${p.toString('base64')}"></figure>`).join('')}`);
    await page.locator('img').last().evaluate((i) => (i as HTMLImageElement).decode());
    await page.screenshot({ path: file, fullPage: true });
  } finally {
    await page.close();
  }
}

/** The sheet is for the Art Director's view of the pacing. It isn't in what this returns, so it never reaches the Critics' manifest. */
export async function storyShots(page: Page, frame: Frame, out: string, device: 'desktop' | 'phone', most = 24, look?: (name: string) => Promise<void>): Promise<StoryShot[]> {
  const shots = await takeAll(page, frame, out, device, most, look);
  await sideBySide(page.context().browser()!, shots.map((s) => fs.readFileSync(path.join(out, s.file))), path.join(out, `sheet-${device}.png`), device === 'phone' ? 8 : 4);
  return shots;
}

async function takeAll(page: Page, frame: Frame, out: string, device: 'desktop' | 'phone', most: number, look?: (name: string) => Promise<void>): Promise<StoryShot[]> {
  fs.mkdirSync(out, { recursive: true });
  const shots: StoryShot[] = [];
  const take = async (name: string, what: string) => {
    if (shots.length >= most) return;
    const file = `${device}-${String(shots.length + 1).padStart(2, '0')}-${name.replace(/[^\w-]+/g, '-').slice(0, 30)}.png`;
    await page.waitForTimeout(REST_MS);
    await page.screenshot({ path: path.join(out, file) });
    shots.push({ file, what });
    await look?.(name);
  };
  const screens = async (from: number, to = Infinity) => {
    const { height, view } = await frame.evaluate(() => ({ height: document.documentElement.scrollHeight, view: innerHeight }));
    for (let y = from; y < Math.min(height, to) - view * 0.15 && shots.length < most; y += Math.round(view * 0.9)) {
      await frame.evaluate((to) => scrollTo(0, to), y);
      await take('screen', `scrolled to ${y}px of ${height}`);
    }
  };
  await take('opening', 'first screen, untouched');
  const steps = await beatsOf(frame);
  if (!steps.length) {
    // A dashboard with something picked: do its panels still agree, and fit?
    const pick = frame.locator('.kit-dash .kit-panel [role=button][aria-label]').first();
    if (await pick.count()) {
      await pick.dispatchEvent('click');
      await take('picked', `after picking "${await pick.getAttribute('aria-label')}"`);
      if (await frame.locator('.kit-reset').count()) await frame.locator('.kit-reset').first().click();
      await frame.evaluate(() => scrollTo(0, 0));
    }
    await screens(Math.round((await frame.evaluate(() => innerHeight)) * 0.9));
    return shots;
  }
  const form = await frame.evaluate(() => (document.querySelector('.kit-story') as HTMLElement).dataset.form);
  // Anything between the title screen and the story.
  const { view, top } = await frame.evaluate(() => ({ view: innerHeight, top: Math.round(document.querySelector('.kit-story')!.getBoundingClientRect().top + scrollY) }));
  if (top > view * 1.2) await screens(view, top);
  if (form === 'step') await frame.evaluate(() => document.querySelector('.kit-story')!.scrollIntoView());
  for (const [i, step] of steps.entries()) {
    await goToBeat(frame, i);
    await take(step || `step-${i + 1}`, `story step ${i + 1} of ${steps.length}: ${step}`);
  }
  const end = await frame.evaluate(() => Math.round(document.querySelector('.kit-story')!.getBoundingClientRect().bottom + scrollY));
  await screens(end);
  return shots;
}
