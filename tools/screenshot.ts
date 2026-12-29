// Screenshot a published Tableau Data App for the critic, scoring and social images.
// Contract: harness/contracts.md "Screenshots"; design: PRD §7.4.
//
//   npx tsx tools/screenshot.ts --run <run-id> --loop <NN|final> --view-url <url> [--filters filters.json] [--all]
//       [--width 1440] [--height <px>] [--settle-ms 5000] [--timeout-ms 90000] [--verbose]
//
// Signs in with the PAT to look up the user, then for each shot signs an embed token with the connected app
// (lib/embed-session.ts) and renders the view in Playwright chromium with the Embedding API v3 <tableau-viz> on
// http://localhost:8765/, which the connected app's domain allowlist must allow.
// Writes runs/<id>/screenshots/<loop-NN|final>/{full,filter-<name>}.png + manifest.json, and <image>.aria.yml (the
// accessibility tree) for full and each phone shot, in place of what an earlier run left there. Adds the VDS queries its
// loads made to runs/<id>/vds-queries.jsonl, and its own start and end to phases.log.
// A loop gets test_attempts finished runs (exit 0 or 3; harness/config.yaml), then
// this refuses to start: it counts them in vds-queries.jsonl, with the app each one looked at. `final` has no limit.
//
// Why not Tableau's own "Query View Image"? For a Data App it returned Tableau's sign-in page as a valid image.
//
// A loop runs the critic set (criticSet): full, entries with no steps, the first entry with each of hover, select, tap
// and key, and any marked "live": true. --all, and always --loop final, runs every entry. local-app.ts runs every entry
// each loop; this full live run is the safety net, once for the app that is published (run.ts final-from, check-run.ts).
// filters.json drives the app's own controls, found by their accessible name. Tableau's applyFilterAsync has no
// effect on an app that runs its own queries. An entry with no steps changes nothing, so it shares the plain load of full.
// Other desktop entries run on full's page too, after the embed's revertAllAsync, which makes Tableau build the app a new
// frame (Tableau's own stays loaded): that starts the app afresh in about 5 s, against about 9 s for a fresh load. A reload
// of the app's frame alone hangs in initializeAsync (harness/tableau-notes.md). Phone entries, entries with in_view and
// entries whose first step is a key get a fresh load: a new page size, a screen-high page, and the focus a new page gives.
// If a revert doesn't work, the rest load full's page again in the same browser context (about 6 s).
// The images are as tall as the app, unless --height says otherwise.
// A kit story also gets one picture per beat, desktop and phone, at rest (lib/story-shots.ts), as local-shots.ts takes them: full.png
// stops at the first screen of an app that scrolls. A beat that can't be reached is a failed check.
// An entry with steps must have a check of what they did.
//   [{"name": "men", "steps": [{"select": "Gender", "value": "Male"}], "expect": [{"text": "111 men"}]},
//    {"name": "late miles", "steps": [{"click": "Miles 20-26"}], "expect": [{"pressed": "Miles 20-26"}]},
//    {"name": "meb", "steps": [{"fill": "Find a runner", "value": "Keflezighi"}], "expect": [{"text": "2:09:08"}]},
//    {"name": "tooltip", "steps": [{"hover": "Heatmap", "at": [0.5, 0.2]}], "expect": [{"text": "Mile 5"}]},  at (also on click): fractions of its size
//    {"name": "arrows", "steps": [{"focus": "Mile 5"}, {"key": "ArrowRight"}], "expect": [{"text": "Mile 6"}]},   a control or a mark by its name, however many Tab stops come first
//    {"name": "phone", "device": "phone"},                                         390 x 844, touch; steps optional
//    {"name": "phone row", "device": "phone", "steps": [{"tap": "Heatmap", "at": [0.5, 0.2]}], "expect": [{"text": "Mile 5"}]},
//    {"name": "pin", "steps": [{"click": "Heatmap"}, {"expect": [{"text": "Clear"}]}, {"key": "Escape"}],
//     "expect": [{"no_text": "Clear"}]}]
// Checks: text, no_text, announced (aria-live), pressed, not_pressed, focused, in_view (on the screen without
// scrolling; the entry is shot at most 900 high, so a capture of the whole app can't pass it), and
// {"number": 7748, "unit": "seconds"} in any usual form, and {"value": "Gender", "is": "Male"}, what a dropdown has selected. An error in the app's own frame is a failed check too, and
// so, in a run with a facts.json, is a number stated on the first screen of full that is in neither it nor
// data-profile.md. A phone shot is the whole app if it can be captured without changing the layout, otherwise one
// image per screen (-screen-2, -screen-3 ...); phone layout problems are warnings, and so is what the Accessibility Gate's
// checks (lib/gate/a11y.ts) find on full and the phone shots.
// Exit codes: 0 ok; 1 error (reason on stderr); 2 images written but the full screenshot still looks blank;
// 3 images written but a check failed.

import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import type { Frame, Page } from 'playwright';
import { checkPng, type BlankCheck } from './lib/blank-check.ts';
import { isCheck, numbersAreFacts, recordErrors, runCheck, type Check, type CheckResult } from './lib/checks.ts';
import { fail, runLiveMain } from './lib/cli.ts';
import { APP_PATH, openApp, openEmbedSession, runStep, waitForData, type Step } from './lib/embed-session.ts';
import { readFacts } from './lib/facts.ts';
import { readText, writeJson } from './lib/files.ts';
import { Audit, a11yLine } from './lib/gate/a11y.ts';
import { lastPublish, testAttempts, testsUsed } from './lib/live-tests.ts';
import { ariaTree, capturePhone, DESKTOP, fitHeight, layoutWarnings, PHONE } from './lib/phone.ts';
import { runFolder } from './lib/run-folder.ts';
import { scrub } from './lib/secrets.ts';
import { beatsNotShown, beatsOf, storyShots } from './lib/story-shots.ts';
import { watchSleep } from './lib/sleep-watch.ts';
import { countVds, recordVds } from './lib/vds-log.ts';
import { recordPhase } from './stats/phases.ts';

const RELOAD_MS = 15_000; // longest wait for the app's new frame after a revert (seen: 4.7-5.4 s), before the entries reload the page
const DETACH_MS = 5_000; // longest wait for Tableau to replace the app's frame after a revert (seen: under 2 s)
const QUIET_MS = 250; // the gap between two captures that settle compares

export interface Shot {
  name: string; // file stem
  steps: (Step | { expect: Check[] })[];
  device?: 'phone';
  expect?: Check[]; // run after the steps
  live?: true; // always in the critic set
}

export type Suite = 'critic' | 'all';

interface ManifestEntry {
  file: string;
  taken_at: string; // ISO time
  method: 'playwright';
  filters: Shot['steps'] | null;
  blank_check: BlankCheck;
  checks: CheckResult[];
  suite: Suite; // which entries the run took: the critic set or all of them
  device?: 'phone';
  what?: string; // which beat of the story a desktop-NN or phone-NN picture shows
  screens?: string[]; // the rest of a phone shot that needs more than one image
  aria?: string;
  layout_warnings?: string[];
  accessibility?: { blocks: boolean; issue: string }[]; // the Accessibility Gate's checks, on the published app
}

let verbose = false;
const secrets: string[] = [];
const say = (m: string) => process.stderr.write(`[screenshot] ${scrub(m, secrets)}\n`);
const debug = (m: string) => verbose && say(m);

export function loopDirName(loop: string): string {
  if (loop === 'final') return 'final';
  const m = loop.match(/^(?:loop-)?(\d{1,2})$/);
  if (!m) fail(`--loop must be NN (e.g. 01) or "final", got "${loop}"`);
  return `loop-${m[1].padStart(2, '0')}`;
}

export function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'filter';
}

const isExpect = (e: any): e is Check[] => Array.isArray(e) && e.length > 0 && e.every(isCheck);

function isStep(s: any): s is Shot['steps'][number] {
  const actions = ['select', 'fill', 'click', 'tap', 'hover', 'focus', 'key', 'expect'].filter((k) => s?.[k] !== undefined);
  if (actions.length !== 1) return false;
  if (actions[0] === 'expect') return isExpect(s.expect);
  if (typeof s[actions[0]] !== 'string' || !s[actions[0]]) return false;
  if (s.at !== undefined) {
    const inside = Array.isArray(s.at) && s.at.length === 2 && s.at.every((n: unknown) => typeof n === 'number' && n >= 0 && n <= 1);
    if (!inside || !['click', 'tap', 'hover'].includes(actions[0])) return false;
  }
  return !['select', 'fill'].includes(actions[0]) || typeof s.value === 'string';
}

export function readFiltersFile(p: string): Shot[] {
  let j: unknown;
  try {
    j = JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (err) {
    fail(`could not read --filters ${p}: ${(err as Error).message}`);
  }
  if (!Array.isArray(j)) fail('--filters must be a JSON array of {"name": "...", "steps": [{"select": "Gender", "value": "Male"}], "expect": [{"text": "..."}]}');
  const seen = new Set<string>();
  return j.map((e: any, i: number) => {
    const steps = e?.steps ?? [];
    if (!e?.name || !Array.isArray(steps) || !steps.every(isStep) || (!steps.length && !e.device && !e.expect))
      fail(`--filters entry ${i} needs a "name" and "steps" (or a "device" or "expect"); each step is {"select"|"fill": <control>, "value": "..."}, {"click"|"tap"|"hover": <control>, "at": [x, y]} with x and y from 0 to 1, {"focus": <control or mark>}, {"key": "Enter"} or {"expect": [<check>]}`);
    if (e.live !== undefined && typeof e.live !== 'boolean') fail(`--filters entry ${i} (${e.name}): "live" must be true or false`);
    if (e.device !== undefined && e.device !== 'phone') fail(`--filters entry ${i} (${e.name}): "device" can only be "phone"`);
    if (e.expect !== undefined && !isExpect(e.expect))
      fail(`--filters entry ${i} (${e.name}): "expect" must be a list of {"text"|"no_text"|"announced"|"pressed"|"not_pressed"|"focused"|"in_view": "..."}, {"value": <dropdown>, "is": <option>} or {"number": 7748, "unit": "seconds"}`);
    if (!e.device && steps.some((s: object) => 'tap' in s)) fail(`--filters entry ${i} (${e.name}): "tap" needs a touch screen; add "device": "phone", or use "click"`);
    if (steps.length && !e.expect && !steps.some((s: object) => 'expect' in s))
      fail(`--filters entry ${i} (${e.name}) has steps but no check, so nothing would show if they worked: add "expect": [{"text": "..."}] with something that is on screen only after them`);
    let name = `filter-${slug(String(e.name))}`;
    while (seen.has(name)) name += '-x';
    seen.add(name);
    return { name, steps, ...(e.device && { device: e.device }), ...(e.expect && { expect: e.expect }), ...(e.live === true && { live: true as const }) };
  });
}

/** The images a full live run of the run's interactions.json takes that this manifest lacks: none means it was one. */
export function notShot(runDir: string, manifest: { file: string }[]): string[] {
  const wanted = ['full', ...readFiltersFile(path.join(runDir, 'interactions.json')).map((s) => s.name)].map((n) => `${n}.png`);
  return wanted.filter((f) => !manifest.some((e) => e.file === f));
}

const CRITIC_KINDS = ['hover', 'select', 'tap', 'key'] as const;

/** What the Critic sees of the entries, in file order: those with no steps (the phone view, and desktop ones that share full's
 * load), the first entry that hovers, selects, taps and presses a key, and any marked "live". */
export function criticSet(shots: Shot[]): Shot[] {
  const firsts = CRITIC_KINDS.map((k) => shots.find((s) => s.steps.some((step) => k in step)));
  return shots.filter((s) => s.live || s.steps.every((step) => 'expect' in step) || firsts.includes(s));
}

const usesInView = (shot: Shot) => [...shot.steps.flatMap((s) => ('expect' in s ? s.expect : [])), ...(shot.expect ?? [])].some((c) => 'in_view' in c);

/** In a capture of the whole app everything is in view, so in_view gets a normal screen. */
export const shotHeight = (shot: Shot, height: number): number => (usesInView(shot) ? Math.min(height, DESKTOP.height) : height);

/** Entries that only look at the app as it loads can share the load of full, the first shot. */
export const sharesLoad = (shot: Shot): boolean => shot.name !== 'full' && !shot.device && !usesInView(shot) && shot.steps.every((s) => 'expect' in s);

const firstAction = (shot: Shot) => shot.steps.find((s): s is Step => !('expect' in s));

/** Other desktop entries run on full's page once the app has started again (reloadApp). Not an entry with in_view, which needs a
 * screen-high page, nor one that starts with a key, which needs the focus a new page gives (keys go to the app's first control). */
export const reloadsApp = (shot: Shot): boolean =>
  shot.name !== 'full' && !sharesLoad(shot) && !shot.device && !usesInView(shot) && !(firstAction(shot) && 'key' in firstAction(shot)!);

/** Waits until two captures of the embed in a row match the one before, at least minMs and at most maxMs. Never longer than
 * the fixed wait it replaces; an app that never stops moving (a spinner, say) gets the whole of maxMs. */
export async function settle(page: Page, minMs: number, maxMs: number): Promise<void> {
  const start = Date.now();
  const left = () => maxMs - (Date.now() - start);
  if (left() <= 0) return;
  const capture = () => page.locator('tableau-viz').screenshot();
  let last = await capture();
  let same = 0;
  while (left() > 0) {
    await page.waitForTimeout(Math.min(QUIET_MS, left()));
    const now = await capture();
    same = now.equals(last) ? same + 1 : 0;
    last = now;
    if (same >= 2 && Date.now() - start >= minMs) return;
  }
}

/** So the last entry leaves nothing behind: the mouse goes where a new page's starts, and the app's storage is cleared. */
async function forget(page: Page, app: Frame): Promise<void> {
  await page.mouse.move(0, 0);
  await app
    .evaluate(() => {
      try {
        localStorage.clear();
        sessionStorage.clear();
      } catch { /* a sandboxed app has neither */ }
    })
    .catch(() => {}); // a frame that has gone has nothing to clear
}

/** Starts the app again on the page it is on, and returns its new frame. Reloading the app's frame itself doesn't work: the
 * new copy's initializeAsync never resolves, because Tableau answers it once per frame it builds. So this asks the embed to
 * revert the viz, which makes Tableau build the app a new frame; Tableau's own frame stays. Throws if Tableau keeps the old
 * frame for DETACH_MS, or the new app hasn't loaded its data within timeoutMs. */
export async function reloadApp(page: Page, app: Frame, timeoutMs: number): Promise<Frame> {
  await forget(page, app);
  let failed: Error | undefined;
  page.evaluate(() => (document.querySelector('tableau-viz') as any).revertAllAsync()).catch((err: Error) => (failed = err));
  const deadline = Date.now() + DETACH_MS;
  let next: Frame | undefined;
  while (!(next = page.frames().find((f) => f !== app && !f.isDetached() && f.url().includes(APP_PATH)))) {
    if (failed) throw new Error(`the embed's revertAllAsync failed: ${failed.message.split('\n')[0]}`);
    if (Date.now() > deadline) throw new Error(`Tableau didn't give the app a new frame within ${DETACH_MS} ms of revertAllAsync`);
    await page.waitForTimeout(100);
  }
  await next.waitForLoadState('load', { timeout: timeoutMs });
  await waitForData(next, timeoutMs);
  return next;
}

/** Loads the page again in the same browser context, which keeps the browser's cache of Tableau's files. */
export async function reopenApp(page: Page, app: Frame, timeoutMs: number): Promise<Frame> {
  await forget(page, app);
  return openApp(page, timeoutMs, 0);
}

/** Do the steps and checks in order. A step that can't be done is a failed check, and fails the checks after it. */
export async function runSteps(app: Frame, shot: Shot, timeoutMs: number, settleMs: number): Promise<CheckResult[]> {
  const steps: Shot['steps'] = [...shot.steps, ...(shot.expect ? [{ expect: shot.expect }] : [])];
  const results: CheckResult[] = [];
  let broken = false;
  for (const step of steps) {
    if ('expect' in step) {
      if (!broken) await app.waitForTimeout(Math.min(settleMs, 500)); // so no_text can't pass before the change arrives
      for (const check of step.expect) results.push(broken ? { check, ok: false, found: 'not run: an earlier step failed' } : await runCheck(app, check));
    } else if (!broken) {
      try {
        await runStep(app, step).catch((err: Error) =>
          fail(`could not do ${JSON.stringify(step)}: ${err.message.split('\n')[0]}${'key' in step ? '' : ' (is the control labelled with that name?)'}`),
        );
        await waitForData(app, timeoutMs);
      } catch (err) {
        results.push({ check: step, ok: false, found: (err as Error).message });
        broken = true;
      }
    }
  }
  return results;
}

export async function main(argv = process.argv.slice(2), { root = process.cwd(), open = openEmbedSession } = {}): Promise<number> {
  const { values: a } = parseArgs({
    args: argv,
    options: {
      run: { type: 'string' },
      loop: { type: 'string' },
      'view-url': { type: 'string' },
      filters: { type: 'string' },
      width: { type: 'string', default: String(DESKTOP.width) },
      height: { type: 'string' },
      'settle-ms': { type: 'string', default: '5000' },
      'timeout-ms': { type: 'string', default: '90000' },
      all: { type: 'boolean', default: false },
      verbose: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  });
  verbose = !!a.verbose;
  if (a.help) {
    process.stdout.write(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n') + '\n');
    return 0;
  }
  const runDir = runFolder(a.run, root);
  if (!a.loop) fail('--loop <NN|final> is required');
  if (!a['view-url']) fail('--view-url is required');
  const width = Number(a.width), settleMs = Number(a['settle-ms']), timeoutMs = Number(a['timeout-ms']);
  const loopDir = loopDirName(a.loop);
  const outDir = path.join(runDir, 'screenshots', loopDir);
  const entries = a.filters ? readFiltersFile(a.filters) : [];
  const suite: Suite = a.all || loopDir === 'final' ? 'all' : 'critic';
  const shots: Shot[] = [{ name: 'full', steps: [] }, ...(suite === 'all' ? entries : criticSet(entries))];
  if (suite === 'critic' && shots.length <= entries.length) say(`the critic set: ${shots.length - 1} of ${entries.length} entries (local-app.ts runs them all; --all runs them all here)`);

  const loop = loopDir.replace('loop-', '');
  if (loop !== 'final' && testsUsed(runDir, loop))
    fail(`loop ${loop} has used its ${testAttempts()} live tests, so this one wasn't started. The app the last one looked at is the loop's work: publish nothing more in it, and keep what is left to fix for the next loop`);
  const appHash = lastPublish(runDir)?.app_hash ?? null; // the app that is live now

  const facts = readFacts(runDir); // before signing in, so a broken file stops here
  const profileText = readText(path.join(runDir, 'data-profile.md')) ?? '';

  let slept = false;
  watchSleep((m) => { // stops on exit
    slept = true;
    say(`warning: ${m}`);
  });
  const started = new Date();
  const session = await open({ viewUrl: a['view-url'], secrets, say, debug });
  const manifest: ManifestEntry[] = [];
  let queries = 0;
  let finished = false;
  let height = Number(a.height ?? DESKTOP.height);
  let isStory = false;
  const load = async (shot: Shot, tall = height) => {
    const context = await session.browser.newContext(shot.device ? PHONE : { viewport: { width, height: shotHeight(shot, tall) }, deviceScaleFactor: 1 });
    countVds(context, () => queries++);
    const page = await context.newPage();
    page.setDefaultTimeout(timeoutMs);
    page.on('console', (m) => debug(`browser console ${m.type()}: ${m.text().slice(0, 300)}`));
    page.on('pageerror', (e) => debug(`browser page error: ${e.message.slice(0, 300)}`));

    const errorsIn = await recordErrors(page, APP_PATH);
    // full waits all of settleMs, so errors the app reports late still show on the page the others build on.
    const app = await openApp(page, timeoutMs, shot.name === 'full' ? settleMs : 0);
    if (shot.name === 'full') {
      const fitted = a.height ? { height, hidden: 0 } : await fitHeight(page, app, width, height);
      height = fitted.height; // the later shots open at this height
      if (fitted.hidden) say(`warning: ${fitted.hidden}px of the app is below the capture, because it grows with the screen or is very tall`);
      await waitForData(app, timeoutMs);
    } else await settle(page, Math.min(settleMs, 1_000), settleMs);
    return { context, page, app, errorsIn };
  };
  let shared: Awaited<ReturnType<typeof load>> | undefined; // full's page
  let revert = true; // until a revert fails; then the entries load full's page again
  const seenErrors = new Set<string>(); // on full's page, so each is reported once
  const isFresh = (s: Shot) => s.name !== 'full' && !sharesLoad(s) && !reloadsApp(s);
  try {
    for (const shot of [...shots.filter((s) => s.name === 'full' || sharesLoad(s)), ...shots.filter(reloadsApp), ...shots.filter(isFresh)]) {
      const share = shot.name === 'full' || sharesLoad(shot);
      let onShared = share;
      if (!share && reloadsApp(shot) && shared) {
        const t = Date.now();
        if (revert) {
          try {
            shared.app = await reloadApp(shared.page, shared.app, Math.min(timeoutMs, RELOAD_MS));
          } catch (err) {
            revert = false;
            say(`warning: starting the app again with a revert didn't work (${(err as Error).message.split('\n')[0]}), so the rest load the page again`);
          }
        }
        if (!revert) shared.app = await reopenApp(shared.page, shared.app, timeoutMs);
        await settle(shared.page, Math.min(settleMs, 1_000), settleMs);
        onShared = true;
        debug(`${shot.name}: ${revert ? 'reverted' : 'reloaded'} in ${Date.now() - t} ms`);
      }
      if (!onShared && shared) {
        await shared.context.close();
        shared = undefined;
      }
      const loaded = onShared && shared ? shared : await load(shot); // full makes the shared page
      if (share) shared = loaded;
      const { context, page, app, errorsIn } = loaded;
      const last = shot.steps.filter((s): s is Step => !('expect' in s)).at(-1);
      if (shot.name === 'full') isStory = (await beatsOf(app)).length > 0;
      const checks = await runSteps(app, shot, timeoutMs, settleMs);
      // Some apps close a tooltip after a few seconds, so don't wait long after the step that opened it.
      if (last) await ('tap' in last || 'hover' in last ? settle(page, 0, Math.min(settleMs, 1_000)) : settle(page, Math.min(settleMs, 1_000), settleMs));

      if (facts && shot.name === 'full') checks.push(await numbersAreFacts(app, facts, profileText));
      // Read everything before capturePhone, which can resize and scroll the app.
      const aria = shot.device || shot.name === 'full' ? await ariaTree(app) : null;
      const layout = shot.device ? await layoutWarnings(app, PHONE.viewport.width) : null;
      // The embed can differ from local-app.ts, which has been through every state. Nothing here stops the run (PRD decision 5).
      const audit = new Audit();
      const audited = shot.device || shot.name === 'full';
      // A reload starts the app's own list again, but a file that failed to load is listed for the whole page.
      const errors = (await errorsIn(app)).filter((e) => !onShared || !seenErrors.has(e) || (!share && !/^Failed to load resource/.test(e)));
      if (onShared) errors.forEach((e) => seenErrors.add(e));
      if (errors.length) checks.push({ check: { no_errors: true }, ok: false, found: [...new Set(errors)].join(' | ') });
      const now = await page.locator('tableau-viz').screenshot();
      if (audited) await audit.checkFrame(page, app, shot.name).catch((err: Error) => say(`warning: ${shot.name}: no accessibility check: ${err.message.split('\n')[0]}`));
      const [png, ...screens] = shot.device && !isStory ? await capturePhone(page, app, now) : [now]; // a story's phone screens are its beats, below
      const takenAt = new Date().toISOString();
      const check = checkPng(png);
      if (!manifest.length) { // now there is something to replace an earlier run's images with
        fs.rmSync(outDir, { recursive: true, force: true });
        fs.mkdirSync(outDir, { recursive: true });
      }
      fs.writeFileSync(path.join(outDir, `${shot.name}.png`), png);
      screens.forEach((s, i) => fs.writeFileSync(path.join(outDir, `${shot.name}-screen-${i + 2}.png`), s));
      if (aria) fs.writeFileSync(path.join(outDir, `${shot.name}.aria.yml`), scrub(aria, secrets));
      manifest.push({
        file: `${shot.name}.png`,
        taken_at: takenAt,
        method: 'playwright',
        filters: shot.steps.length ? shot.steps : null,
        blank_check: check,
        checks: checks.map((c) => ({ ...c, found: scrub(c.found, secrets) })),
        suite,
        ...(shot.device && { device: shot.device }),
        ...(screens.length && { screens: screens.map((_, i) => `${shot.name}-screen-${i + 2}.png`) }),
        ...(aria && { aria: `${shot.name}.aria.yml` }),
        ...(layout && { layout_warnings: layout }),
        ...(audit.states.length && { accessibility: audit.issues.map((i) => ({ blocks: i.blocks, issue: a11yLine(i).slice(2) })) }),
      });
      say(`${shot.name}.png (${check.reason})${screens.length ? ` + ${screens.length} more screen(s)` : ''}`);
      layout?.forEach((w) => say(`warning: ${shot.name}: ${w}`));
      audit.blocking.slice(0, 10).forEach((i) => say(`warning: accessibility: ${a11yLine(i).slice(2)}`));
      for (const c of checks.filter((c) => !c.ok)) say(`check failed: ${shot.name}: ${JSON.stringify(c.check)}: ${c.found}`);
      if (!onShared) await context.close();
    }
    if (shared) await shared.context.close();
    if (isStory) for (const device of ['desktop', 'phone'] as const) {
      const checks: CheckResult[] = [];
      const taken: ManifestEntry[] = [];
      try {
        // A name that isn't full, so load() leaves the screen a reader's height.
        const { context, page, app, errorsIn } = await load({ name: device, steps: [], ...(device === 'phone' && { device }) }, DESKTOP.height);
        const beats = await storyShots(page, app, outDir, device, 40);
        taken.push(...beats.map(({ file, what }) => ({ file, what, taken_at: new Date().toISOString(), method: 'playwright' as const, filters: null, blank_check: checkPng(fs.readFileSync(path.join(outDir, file))), checks: [], suite, ...(device === 'phone' && { device }) })));
        const errors = (await errorsIn(app)).filter((e) => !seenErrors.has(e)); // thrown by a beat
        if (errors.length) checks.push({ check: { no_errors: true }, ok: false, found: [...new Set(errors)].join(' | ') });
        await context.close();
      } catch (err) {
        checks.push({ check: { every_beat_has_a_picture: true }, ok: false, found: scrub((err as Error).message.split('\n')[0], secrets) });
      }
      const missing = checks.some((c) => !(c.check as any).no_errors) ? [] : beatsNotShown(taken).filter((b) => b.startsWith(device));
      if (missing.length) checks.push({ check: { every_beat_has_a_picture: true }, ok: false, found: `no picture of ${missing.join(', ')}` });
      for (const c of checks) say(`check failed: ${device} beats: ${c.found}`);
      (taken[0] ?? manifest[0]).checks.push(...checks);
      manifest.push(...taken);
      say(`${taken.length} ${device} pictures, one per beat`);
    }
    finished = !slept && manifest[0].blank_check.ok; // full comes first
  } finally {
    const order = (m: ManifestEntry) => (m.what ? 0.5 : shots.findIndex((s) => `${s.name}.png` === m.file)); // the beats come straight after full
    manifest.sort((x, y) => order(x) - order(y));
    if (manifest.length) writeJson(path.join(outDir, 'manifest.json'), manifest);
    await session.close();
    recordVds(runDir, { tool: 'screenshot', loop, queries, finished, app_hash: appHash });
    recordPhase(runDir, 'screenshots', loop, started);
  }

  const bad = manifest.filter((m) => !m.blank_check.ok).map((m) => m.file);
  if (bad.length) say(`warning: still blank or half-drawn: ${bad.join(', ')}`);
  say(`wrote ${manifest.length} screenshot(s) + manifest.json to ${path.relative(root, outDir)}; ${queries} VDS queries`);
  const checks = manifest.flatMap((m) => m.checks);
  const failed = checks.filter((c) => !c.ok).length;
  if (checks.length) say(`checks: ${checks.length - failed} passed, ${failed} failed`);
  if (!manifest[0].blank_check.ok && failed) say(`${failed} check(s) also failed (see above); exit 2 takes precedence`);
  if (loop !== 'final')
    say(!finished ? "this run doesn't count as one of the loop's live tests: put right what stopped it, then run it again"
      : testsUsed(runDir, loop) ? `that was loop ${loop}'s last live test: publish nothing more in it`
      : `loop ${loop} has another live test left. Keep the last one for the readers' repairs`);
  return !manifest[0].blank_check.ok ? 2 : failed ? 3 : 0;
}

runLiveMain(import.meta.url, main, say, debug);
