// Screenshot a published Tableau Data App for the critic, scoring and social images.
// Contract: harness/contracts.md "Screenshots"; design: PRD §7.4.
//
//   npx tsx tools/screenshot.ts --run <run-id> --loop <NN|final> --view-url <url> [--filters filters.json]
//       [--width 1600] [--height <px>] [--settle-ms 5000] [--timeout-ms 90000] [--verbose]
//
// Signs in with the PAT to look up the user, then for each shot signs an embed token with the connected app
// (lib/embed-session.ts) and renders the view in Playwright chromium with the Embedding API v3 <tableau-viz> on
// http://localhost:8765/, which the connected app's domain allowlist must allow.
// Writes runs/<id>/screenshots/<loop-NN|final>/{full,filter-<name>}.png + manifest.json, and <image>.aria.yml (the
// accessibility tree) for full and each phone shot. Adds the VDS queries its loads made to runs/<id>/vds-queries.jsonl,
// and its own start and end to phases.log. A loop gets test_attempts finished runs (exit 0 or 3; harness/config.yaml), then
// this refuses to start: it counts them in vds-queries.jsonl, with the app each one looked at. `final` has no limit.
//
// Why not Tableau's own "Query View Image"? For a Data App it returned Tableau's sign-in page as a valid image.
//
// filters.json drives the app's own controls, found by their accessible name. Tableau's applyFilterAsync has no
// effect on an app that runs its own queries. Each shot starts from a fresh load, except an entry with no steps, which
// changes nothing and so shares the plain load of full. The images are as tall as the app, unless --height says otherwise.
//   [{"name": "men", "steps": [{"select": "Gender", "value": "Male"}]},
//    {"name": "late miles", "steps": [{"click": "Miles 20-26"}]},
//    {"name": "meb", "steps": [{"fill": "Find a runner", "value": "Keflezighi"}]},
//    {"name": "tooltip", "steps": [{"hover": "Heatmap", "at": [0.5, 0.2]}]},       at (also on click): fractions of its size
//    {"name": "phone", "device": "phone"},                                         390 x 844, touch; steps optional
//    {"name": "phone row", "device": "phone", "steps": [{"tap": "Heatmap", "at": [0.5, 0.2]}]},
//    {"name": "pin", "steps": [{"click": "Heatmap"}, {"expect": [{"text": "Clear"}]}, {"key": "Escape"}],
//     "expect": [{"no_text": "Clear"}]}]
// Checks: text, no_text, announced (aria-live), pressed, not_pressed, focused, in_view (on the screen without
// scrolling; the entry is shot at most 1000 high, so a capture of the whole app can't pass it), and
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
import { fileURLToPath } from 'node:url';
import type { Frame } from 'playwright';
import { checkPng, type BlankCheck } from './lib/blank-check.ts';
import { isCheck, numbersAreFacts, recordErrors, runCheck, type Check, type CheckResult } from './lib/checks.ts';
import { fail, openApp, openEmbedSession, RUN_ID_RE, runStep, waitForData, type Step } from './lib/embed-session.ts';
import { readFacts } from './lib/facts.ts';
import { Audit, a11yLine } from './lib/gate/a11y.ts';
import { lastPublish, testAttempts, testsUsed } from './lib/live-tests.ts';
import { ariaTree, capturePhone, fitHeight, layoutWarnings, PHONE } from './lib/phone.ts';
import { scrub } from './lib/secrets.ts';
import { watchSleep } from './lib/sleep-watch.ts';
import { countVds, recordVds } from './lib/vds-log.ts';
import { recordPhase } from './stats/phases.ts';

const SCREEN_HEIGHT = 1000;

interface Shot {
  name: string; // file stem
  steps: (Step | { expect: Check[] })[];
  device?: 'phone';
  expect?: Check[]; // run after the steps
}

interface ManifestEntry {
  file: string;
  taken_at: string; // ISO time
  method: 'playwright';
  filters: Shot['steps'] | null;
  blank_check: BlankCheck;
  checks: CheckResult[];
  device?: 'phone';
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
  const actions = ['select', 'fill', 'click', 'tap', 'hover', 'key', 'expect'].filter((k) => s?.[k] !== undefined);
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
  if (!Array.isArray(j)) fail('--filters must be a JSON array of {"name": "...", "steps": [{"select": "Gender", "value": "Male"}]}');
  const seen = new Set<string>();
  return j.map((e: any, i: number) => {
    const steps = e?.steps ?? [];
    if (!e?.name || !Array.isArray(steps) || !steps.every(isStep) || (!steps.length && !e.device && !e.expect))
      fail(`--filters entry ${i} needs a "name" and "steps" (or a "device" or "expect"); each step is {"select"|"fill": <control>, "value": "..."}, {"click"|"tap"|"hover": <control>, "at": [x, y]} with x and y from 0 to 1, {"key": "Enter"} or {"expect": [<check>]}`);
    if (e.device !== undefined && e.device !== 'phone') fail(`--filters entry ${i} (${e.name}): "device" can only be "phone"`);
    if (e.expect !== undefined && !isExpect(e.expect))
      fail(`--filters entry ${i} (${e.name}): "expect" must be a list of {"text"|"no_text"|"announced"|"pressed"|"not_pressed"|"focused"|"in_view": "..."}, {"value": <dropdown>, "is": <option>} or {"number": 7748, "unit": "seconds"}`);
    if (!e.device && steps.some((s: object) => 'tap' in s)) fail(`--filters entry ${i} (${e.name}): "tap" needs a touch screen; add "device": "phone", or use "click"`);
    let name = `filter-${slug(String(e.name))}`;
    while (seen.has(name)) name += '-x';
    seen.add(name);
    return { name, steps, ...(e.device && { device: e.device }), ...(e.expect && { expect: e.expect }) };
  });
}

const usesInView = (shot: Shot) => [...shot.steps.flatMap((s) => ('expect' in s ? s.expect : [])), ...(shot.expect ?? [])].some((c) => 'in_view' in c);

/** In a capture of the whole app everything is in view, so in_view gets a normal screen. */
export const shotHeight = (shot: Shot, height: number): number => (usesInView(shot) ? Math.min(height, SCREEN_HEIGHT) : height);

/** Entries that only look at the app as it loads can share the load of full, the first shot. */
export const sharesLoad = (shot: Shot): boolean => shot.name !== 'full' && !shot.device && !usesInView(shot) && shot.steps.every((s) => 'expect' in s);

/** Do the steps and checks in order. A step that can't be done stops the run, unless the entry has checks to fail. */
export async function runSteps(app: Frame, shot: Shot, timeoutMs: number, settleMs: number): Promise<CheckResult[]> {
  const steps: Shot['steps'] = [...shot.steps, ...(shot.expect ? [{ expect: shot.expect }] : [])];
  const hasChecks = steps.some((s) => 'expect' in s);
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
        if (!hasChecks) fail(`${shot.name}: ${(err as Error).message}`);
        results.push({ check: step, ok: false, found: (err as Error).message });
        broken = true;
      }
    }
  }
  return results;
}

export async function main(argv = process.argv.slice(2)): Promise<number> {
  const { values: a } = parseArgs({
    args: argv,
    options: {
      run: { type: 'string' },
      loop: { type: 'string' },
      'view-url': { type: 'string' },
      filters: { type: 'string' },
      width: { type: 'string', default: '1600' },
      height: { type: 'string' },
      'settle-ms': { type: 'string', default: '5000' },
      'timeout-ms': { type: 'string', default: '90000' },
      verbose: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  });
  verbose = !!a.verbose;
  if (a.help) {
    process.stdout.write(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n') + '\n');
    return 0;
  }
  if (!a.run || !RUN_ID_RE.test(a.run)) fail('--run <run-id> is required');
  if (!a.loop) fail('--loop <NN|final> is required');
  if (!a['view-url']) fail('--view-url is required');
  const width = Number(a.width), settleMs = Number(a['settle-ms']), timeoutMs = Number(a['timeout-ms']);
  const runDir = path.join(process.cwd(), 'runs', a.run), loopDir = loopDirName(a.loop);
  const outDir = path.join(runDir, 'screenshots', loopDir);
  const shots: Shot[] = [{ name: 'full', steps: [] }, ...(a.filters ? readFiltersFile(a.filters) : [])];

  const loop = loopDir.replace('loop-', '');
  if (loop !== 'final' && testsUsed(runDir, loop))
    fail(`loop ${loop} has used its ${testAttempts()} live tests, so this one wasn't started. The app the last one looked at is the loop's work: publish nothing more in it, and keep what is left to fix for the next loop`);
  const appHash = lastPublish(runDir)?.app_hash ?? null; // the app that is live now

  const facts = readFacts(runDir); // before signing in, so a broken file stops here
  const profile = path.join(runDir, 'data-profile.md');
  const profileText = fs.existsSync(profile) ? fs.readFileSync(profile, 'utf8') : '';

  let slept = false;
  watchSleep((m) => { // stops on exit
    slept = true;
    say(`warning: ${m}`);
  });
  const started = new Date();
  const session = await openEmbedSession({ viewUrl: a['view-url'], secrets, say, debug });
  const manifest: ManifestEntry[] = [];
  let fullPng: Buffer | null = null;
  let queries = 0;
  let finished = false;
  let height = Number(a.height ?? SCREEN_HEIGHT);
  const load = async (shot: Shot) => {
    const context = await session.browser.newContext(shot.device ? PHONE : { viewport: { width, height: shotHeight(shot, height) }, deviceScaleFactor: 1 });
    countVds(context, () => queries++);
    const page = await context.newPage();
    page.setDefaultTimeout(timeoutMs);
    page.on('console', (m) => debug(`browser console ${m.type()}: ${m.text().slice(0, 300)}`));
    page.on('pageerror', (e) => debug(`browser page error: ${e.message.slice(0, 300)}`));

    const errorsIn = await recordErrors(page);
    const app = await openApp(page, timeoutMs, settleMs);
    if (shot.name === 'full') {
      const fitted = a.height ? { height, hidden: 0 } : await fitHeight(page, app, width, height);
      height = fitted.height; // the later shots open at this height
      if (fitted.hidden) say(`warning: ${fitted.hidden}px of the app is below the capture, because it grows with the screen or is very tall`);
      await waitForData(app, timeoutMs);
    }
    return { context, page, app, errorsIn };
  };
  let shared: Awaited<ReturnType<typeof load>> | undefined; // full's
  const seenErrors = new Set<string>(); // on the shared load, so each is reported once
  try {
    fs.mkdirSync(outDir, { recursive: true });
    for (const shot of [...shots.filter((s) => s.name === 'full' || sharesLoad(s)), ...shots.filter((s) => s.name !== 'full' && !sharesLoad(s))]) {
      const share = shot.name === 'full' || sharesLoad(shot);
      if (!share && shared) {
        await shared.context.close();
        shared = undefined;
      }
      const loaded = shared ?? (await load(shot));
      if (share) shared = loaded;
      const { context, page, app, errorsIn } = loaded;
      const shoot = () => page.locator('tableau-viz').screenshot();
      const last = shot.steps.filter((s): s is Step => !('expect' in s)).at(-1);
      const hasChecks = !!shot.expect || shot.steps.some((s) => 'expect' in s);
      let before = fullPng;
      let checks: CheckResult[];
      if (shot.device && last && !hasChecks) { // full.png is another size, so compare with the phone just before the last step
        await runSteps(app, { ...shot, steps: shot.steps.slice(0, -1) }, timeoutMs, settleMs);
        await runStep(app, last, true).catch(() => {}); // scroll first, so scrolling doesn't count as a change
        before = await shoot();
        checks = await runSteps(app, { ...shot, steps: [last] }, timeoutMs, settleMs);
      } else checks = await runSteps(app, shot, timeoutMs, settleMs);
      // Some apps close a tooltip after a few seconds, so don't wait long after the step that opened it.
      if (last) await page.waitForTimeout('tap' in last || 'hover' in last ? Math.min(settleMs, 1_000) : settleMs);

      if (facts && shot.name === 'full') checks.push(await numbersAreFacts(app, facts, profileText));
      // Read everything before capturePhone, which can resize and scroll the app.
      const aria = shot.device || shot.name === 'full' ? await ariaTree(app) : null;
      const layout = shot.device ? await layoutWarnings(app, PHONE.viewport.width) : null;
      // The embed can differ from local-app.ts, which has been through every state. Nothing here stops the run (PRD decision 5).
      const audit = new Audit();
      const audited = shot.device || shot.name === 'full';
      const errors = (await errorsIn(app)).filter((e) => !share || !seenErrors.has(e));
      if (share) errors.forEach((e) => seenErrors.add(e));
      if (errors.length) checks.push({ check: { no_errors: true }, ok: false, found: [...new Set(errors)].join(' | ') });
      const now = await shoot();
      if (audited) await audit.checkFrame(page, app, shot.name).catch((err: Error) => say(`warning: ${shot.name}: no accessibility check: ${err.message.split('\n')[0]}`));
      if (last && !hasChecks && before?.equals(now)) fail(`${shot.name}: the steps changed nothing on screen`);
      const [png, ...screens] = shot.device ? await capturePhone(page, app, now) : [now];
      const takenAt = new Date().toISOString();
      if (shot.name === 'full') fullPng = png;
      const check = checkPng(png);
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
      if (!share) await context.close();
    }
    finished = !slept && manifest[0].blank_check.ok; // full comes first
  } finally {
    const order = (m: ManifestEntry) => shots.findIndex((s) => `${s.name}.png` === m.file);
    manifest.sort((x, y) => order(x) - order(y));
    if (manifest.length) fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    await session.close();
    recordVds(runDir, { tool: 'screenshot', loop, queries, finished, app_hash: appHash });
    recordPhase(runDir, 'screenshots', loop, started);
  }

  const bad = manifest.filter((m) => !m.blank_check.ok).map((m) => m.file);
  if (bad.length) say(`warning: still blank or half-drawn: ${bad.join(', ')}`);
  say(`wrote ${manifest.length} screenshot(s) + manifest.json to ${path.relative(process.cwd(), outDir)}; ${queries} VDS queries`);
  const checks = manifest.flatMap((m) => m.checks);
  const failed = checks.filter((c) => !c.ok).length;
  if (checks.length) say(`checks: ${checks.length - failed} passed, ${failed} failed`);
  if (!manifest[0].blank_check.ok && failed) say(`${failed} check(s) also failed (see above); exit 2 takes precedence`);
  if (loop !== 'final')
    say(!finished ? "this run doesn't count as one of the loop's live tests: put right what stopped it, then run it again"
      : testsUsed(runDir, loop) ? `that was loop ${loop}'s last live test: publish nothing more in it`
      : `loop ${loop} has another live test left`);
  return !manifest[0].blank_check.ok ? 2 : failed ? 3 : 0;
}

const isEntry = !!process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntry) {
  main()
    .then((code) => process.exit(code))
    .catch((err) => {
      say(`error: ${(err as Error).message}`);
      if (!(err as any).userFacing) debug((err as Error).stack ?? '');
      process.exit(1);
    });
}
