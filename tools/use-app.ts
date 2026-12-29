// Use a loop's app as a reader does: scroll it, point at it, click it. For the Critics and the Checker, who otherwise see only pictures.
//   npx tsx tools/use-app.ts <run-id> <NN> <seat> ['<steps as JSON>'] [--phone]
// Runs the saved, tested copy in tmp/loop-NN/app/ on the run's own data. Nothing is published, and nobody else's visit is changed: each
// call starts the app afresh, so put a whole visit in one call. With no steps it lists the beats and the controls.
// Steps: {"beat": "late"} (goes there as a reader does: scrolls, or presses Next and Back), {"scroll": "down"|"up"|"top"|"end"}, and those of interactions.json:
// {"click"|"tap"|"hover": <control>, "at": [x, y]}, {"select"|"fill": <control>, "value": "..."}, {"focus": <control or mark>}, {"key": "Tab"}.
// Add "film": true to any step for frames taken while it moves, on one picture.
// After each step: a picture in use-NN/<seat>/, the words that appeared or went, and "NOTHING CHANGED" when the screen is the same.
// It isn't inside Tableau, so it can't show load speed. Exit codes: 0 ok; 1 error; 3 a step couldn't be done, or the app threw an error.
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import type { Browser, Frame, Locator, Page } from 'playwright';
import { tryApp, withApp } from './local-app.ts';
import { fail, runMain } from './lib/cli.ts';
import { contentDir } from './lib/content-dir.ts';
import { control, runStep, waitForData, type Step } from './lib/embed-session.ts';
import { runFolder } from './lib/run-folder.ts';
import { beatsOf, goToBeat, sideBySide } from './lib/story-shots.ts';

export type Move = (Step | { beat: string } | { scroll: 'down' | 'up' | 'top' | 'end' }) & { film?: boolean };

const MOST = 30; // steps in a call
const REST_MS = 1_500; // the kit moves for 0.8 s and recolours by 0.8 s
const STEP_MS = 5_000; // longest wait for a control
const FRAMES = 8;
const KINDS = ['beat', 'scroll', 'click', 'tap', 'hover', 'focus', 'select', 'fill', 'key'];

export function readMoves(text: string): Move[] {
  let moves: any;
  try {
    moves = JSON.parse(text);
  } catch (err) {
    fail(`the steps aren't JSON: ${(err as Error).message}`);
  }
  if (!Array.isArray(moves)) fail('the steps are a JSON list: [{"beat": "late"}, {"hover": "Age 41"}]');
  if (moves.length > MOST) fail(`${moves.length} steps; at most ${MOST} in a call`);
  for (const m of moves) {
    const kinds = KINDS.filter((k) => typeof m?.[k] === 'string');
    if (kinds.length !== 1) fail(`${JSON.stringify(m)} needs exactly one of ${KINDS.join(', ')}`);
    if (['select', 'fill'].includes(kinds[0]) && typeof m.value !== 'string') fail(`${JSON.stringify(m)} needs a "value"`);
    if (m.scroll && !['down', 'up', 'top', 'end'].includes(m.scroll)) fail(`"scroll" is down, up, top or end, not "${m.scroll}"`);
  }
  return moves;
}

async function move(app: Frame, m: Move): Promise<void> {
  if ('beat' in m) {
    const beats = await beatsOf(app);
    const at = beats.indexOf(m.beat);
    if (at < 0) fail(`no beat "${m.beat}"; the beats are ${beats.join(', ') || '(none: this app has no story)'}`);
    await goToBeat(app, at);
  } else if ('scroll' in m) {
    await app.evaluate(async (way) => {
      const from = scrollY, end = document.documentElement.scrollHeight - innerHeight;
      const to = Math.max(0, Math.min(end, way === 'top' ? 0 : way === 'end' ? end : from + (way === 'down' ? 0.8 : -0.8) * innerHeight));
      for (let k = 1; k <= 10; k++) { scrollTo(0, from + ((to - from) * k) / 10); await new Promise((r) => setTimeout(r, 40)); }
    }, m.scroll);
  } else await work(app, m as Step);
}

/** Critics name a control by part of what they read on a picture. Where that isn't a control's name, press the text itself. */
async function work(app: Frame, step: Step): Promise<void> {
  const name = 'click' in step ? step.click : 'tap' in step ? step.tap : 'hover' in step ? step.hover : null;
  if (name === null) return runStep(app, step, STEP_MS);
  const known = control(app, name).filter({ visible: true }).first();
  if (await known.count()) return runStep(app, step, STEP_MS).catch((err: Error) => {
    if (!/Timeout/.test(err.message)) throw err;
    return press(app, known, step); // something lies over it, such as the chart's own touch layer
  });
  const text = app.getByText(name).filter({ visible: true }).first();
  if (await text.count()) return press(app, text, step);
  const words = name.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [];
  const near = (await controlsOf(app)).filter((c) => words.some((w) => c.toLowerCase().includes(w))).slice(0, 5);
  fail(`nothing on show is called "${name}"${near.length ? `; near it: ${near.join(', ')}` : '; call with no steps for the list of controls'}`);
}

/** Press the spot where the reader sees it, whatever is on top. */
async function press(app: Frame, target: Locator, step: Step): Promise<void> {
  const page = app.page();
  await target.scrollIntoViewIfNeeded({ timeout: STEP_MS });
  const box = await target.boundingBox({ timeout: STEP_MS });
  if (!box) return fail('it is no longer on show');
  const at = ('at' in step && step.at) || [0.5, 0.5];
  const [x, y] = [box.x + box.width * at[0], box.y + box.height * at[1]];
  if ('tap' in step) await page.touchscreen.tap(x, y);
  else if ('hover' in step) await page.mouse.move(x, y);
  else await page.mouse.click(x, y);
}

const wordsOn = (app: Frame) => app.evaluate(() => document.body.innerText.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean));

/** What a reader could work, by the names the steps use. */
const controlsOf = (app: Frame) => app.evaluate(() => [...new Set([...document.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,summary,[tabindex],[role=button]')]
  .filter((e) => e.checkVisibility() && !e.matches('.kit-go')).map((e) => `${e.getAttribute('role') ?? e.tagName.toLowerCase()} "${(e.getAttribute('aria-label') ?? (e as HTMLInputElement).labels?.[0]?.textContent ?? e.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 80)}"`))]);

/** Do the moves on an app that has loaded. Returns the lines to print, and whether a step couldn't be done. */
export async function visit(browser: Browser, page: Page, app: Frame, moves: Move[], out: string): Promise<{ lines: string[]; stuck: boolean }> {
  fs.mkdirSync(out, { recursive: true });
  const device = page.viewportSize()!.width < 600 ? 'phone' : 'desktop'; // check-critique.mjs looks for a visit on each
  const call = `${device}-${String(fs.readdirSync(out).reduce((most, f) => Math.max(most, Number(f.match(/^[a-z]+-(\d+)-/)?.[1] ?? 0)), 0) + 1).padStart(2, '0')}`;
  const lines: string[] = [];
  const shown = (f: string) => path.join(out, f).replaceAll('\\', '/');
  if (!moves.length) {
    const beats = await beatsOf(app), controls = await controlsOf(app);
    await page.screenshot({ path: path.join(out, `${call}-00-opening.png`) });
    lines.push(shown(`${call}-00-opening.png`), `Beats: ${beats.join(', ') || 'none'}`, `Controls (${controls.length}):`, ...controls.slice(0, 80).map((c) => `  ${c}`), ...(controls.length > 80 ? [`  and ${controls.length - 80} more`] : []));
    return { lines, stuck: false };
  }
  let words = await wordsOn(app);
  let last = await page.screenshot();
  for (const [i, m] of moves.entries()) {
    const { film, ...step } = m;
    const [kind, what] = Object.entries(step)[0];
    const name = `${call}-${String(i + 1).padStart(2, '0')}-${kind}-${String(what).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30)}`;
    const frames: Buffer[] = [];
    let failed: Error | undefined;
    const doing = move(app, step as Move).then(() => waitForData(app, 30_000)).catch((err: Error) => { failed = err; });
    if (film) for (let f = 0; f < FRAMES; f++) { frames.push(await page.screenshot()); await page.waitForTimeout(80); }
    await doing;
    if (failed) {
      lines.push(`${i + 1}. ${JSON.stringify(step)}: COULDN'T BE DONE: ${failed.message.split('\n')[0]}. Stopped here`);
      await page.screenshot({ path: path.join(out, `${name}.png`) });
      lines.push(`   ${shown(`${name}.png`)}`);
      return { lines, stuck: true };
    }
    await page.waitForTimeout(REST_MS);
    const now = await page.screenshot({ path: path.join(out, `${name}.png`) });
    const after = await wordsOn(app);
    const came = after.filter((w) => !words.includes(w)), went = words.filter((w) => !after.includes(w));
    const list = (l: string[]) => l.slice(0, 6).join(' | ').slice(0, 400);
    lines.push(`${i + 1}. ${JSON.stringify(step)}${came.length || went.length ? '' : now.equals(last) ? ': NOTHING CHANGED' : ': no words changed; compare the pictures'}`, `   ${shown(`${name}.png`)}`);
    if (came.length) lines.push(`   appeared: ${list(came)}`);
    if (went.length) lines.push(`   went: ${list(went)}`);
    if (film) {
      await sideBySide(browser, frames, path.join(out, `${name}-film.png`));
      lines.push(`   as it moved: ${shown(`${name}-film.png`)}`);
    }
    words = after;
    last = now;
  }
  return { lines, stuck: false };
}

runMain(import.meta.url, async () => {
  const { values: a, positionals: [run, loop, seat, steps = '[]'] } = parseArgs({ allowPositionals: true, options: { phone: { type: 'boolean', default: false } } });
  if (!/^\d\d$/.test(loop ?? '') || !/^(?:[a-h]|verify|triage)$/.test(seat ?? '')) fail(`usage: use-app.ts <run-id> <NN> <seat: a to h, verify or triage> '[{"beat": "late"}, {"hover": "Age 41"}]' [--phone]`);
  const moves = readMoves(steps);
  if (!a.phone && moves.some((m) => 'tap' in m)) fail('"tap" needs --phone; use "click" on a desktop');
  const runDir = runFolder(run);
  const content = contentDir(path.join(runDir, 'tmp', `loop-${loop}`));
  const out = path.join(path.relative(process.cwd(), runDir), `use-${loop}`, seat!);
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'use-app-'));
  return withApp(runDir, content, { tool: 'use-app', loop, say: () => {} }, async (app, clean) => {
    let seen: { lines: string[]; stuck: boolean } = { lines: [], stuck: true };
    const [{ checks }] = await tryApp({
      ...app, outDir: scratch,
      shots: [{ name: 'visit', steps: [], expect: [], ...(a.phone && { device: 'phone' as const }) }],
      onShot: async (page, _shot, before) => {
        if (before.some((c) => !c.ok)) return;
        seen = await visit(app.browser, page, page.mainFrame(), moves, out);
      },
    });
    const bad = checks.filter((c) => !c.ok);
    console.log(await clean([...seen.lines, ...bad.map((c) => `The app: ${c.found}`)].join('\n')));
    return bad.length || seen.stuck ? 3 : 0;
  }).finally(() => fs.rmSync(scratch, { recursive: true, force: true }));
});
