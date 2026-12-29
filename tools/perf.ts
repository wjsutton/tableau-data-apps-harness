// Time a published Tableau Data App: page load, query and one click. The build compares it with the targets in harness/config.yaml; ratings never change the exit code.
// Contract: harness/contracts.md "Performance". Metrics, thresholds and sources: lib/perf-metrics.ts.
//
//   npx tsx tools/perf.ts --run <run-id> --view-url <url> [--loop NN|final] [--samples 5] [--click "Women" | --select "Gender=Women"]
//       [--width 1600] [--height 1000] [--timeout-ms 90000] [--verbose]
//
// Each sample is a cold load in a new browser context (empty cache, no cookies). Tableau's own server caches can't be
// cleared, so they may be warm. Times are taken inside the page's frames, not from this script's polling.
// --click names a button, tab or text that changes the view; --select a dropdown, by its label, and the option to choose. Without
// either, the two interaction metrics are left out.
// This is a lab test on one machine and network. Core Web Vitals are defined on real users' visits at p75.
// Writes runs/<id>/performance.json, and with --loop the same file as performance-<loop>.json. Adds the VDS queries its loads made
// to runs/<id>/vds-queries.jsonl, and its own start and end to phases.log. Exit codes: 0 measured, whatever the ratings; 1 error (reason on stderr).

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import type { Frame, Page } from 'playwright';
import { fail, runLiveMain } from './lib/cli.ts';
import { APP_PATH, isSettled, NAME_SHIM, openApp, openEmbedSession, runStep, type EmbedSession } from './lib/embed-session.ts';
import { clsOf, firstViewQueries, PHASES, summarise, tbtOf, type Sample } from './lib/perf-metrics.ts';
import { runFolder } from './lib/run-folder.ts';
import { scrub } from './lib/secrets.ts';
import { watchSleep } from './lib/sleep-watch.ts';
import { parseViewUrl } from './lib/tableau-rest.ts';
import { countVds, recordVds } from './lib/vds-log.ts';
import { recordPhase } from './stats/phases.ts';

let verbose = false;
const secrets: string[] = [];
const say = (m: string) => process.stderr.write(`[perf] ${scrub(m, secrets)}\n`);
const debug = (m: string) => verbose && say(m);

/** What recorder() leaves in each frame. Times are ms since the epoch, so frames can be compared. */
interface Recording {
  start: number;
  ttfb: number;
  fcp: number | null;
  lcp: { t: number; size: number } | null;
  shifts: { t: number; value: number }[];
  longTasks: { t: number; duration: number }[];
  sent: { id: string; verb: string; t: number }[]; // Extensions API calls reaching Tableau's frame
  answered: Record<string, number>; // call id -> when the answer reached the app's frame
  title: number | null; // when the first visible h1 reached the screen
  drawn: number | null; // when the app's data reached the screen
  click: number | null; // or the choice in a dropdown
  inp: number | null;
  changed: number; // last DOM change
  painted: number | null; // when the last DOM change after the click reached the screen
  downloads: { t: number; firstByte: number; end: number; bytes: number }[];
}

/** Runs in every frame before any page script. */
function recorder(appPath: string): void {
  const epoch = (t: number) => performance.timeOrigin + t;
  const r: Recording = {
    start: performance.timeOrigin, ttfb: 0, fcp: null, lcp: null, shifts: [], longTasks: [], sent: [], answered: {},
    title: null, drawn: null, click: null, inp: null, changed: 0, painted: null, downloads: [],
  };
  (window as any).__perf = r;
  const watch = (type: string, each: (e: any) => void, extra = {}) =>
    new PerformanceObserver((l) => l.getEntries().forEach(each)).observe({ type, buffered: true, ...extra });
  watch('paint', (e) => { if (e.name === 'first-contentful-paint') r.fcp = epoch(e.startTime); });
  watch('largest-contentful-paint', (e) => { r.lcp = { t: epoch(e.startTime), size: e.size }; });
  watch('layout-shift', (e) => { if (!e.hadRecentInput) r.shifts.push({ t: epoch(e.startTime), value: e.value }); });
  watch('longtask', (e) => { if (e.name === 'self') r.longTasks.push({ t: epoch(e.startTime), duration: e.duration }); });
  const input = (e: any) => { if (e.interactionId) r.inp = Math.max(r.inp ?? 0, e.duration); };
  watch('event', input, { durationThreshold: 16 });
  watch('first-input', input); // also reports clicks faster than 16 ms

  // The app asks Tableau's frame for data with postMessage; commandGuid ties each answer to its call.
  addEventListener('message', (e) => {
    const t = epoch(performance.now());
    const m = e.data;
    if (!m || typeof m !== 'object') return;
    if (m.msgType === 'command-response') r.answered[m.commandGuid] = t;
    else if ((m.msgType === 'command' || m.msgType === 'initialize') && (e.source as unknown) !== window.parent) r.sent.push({ id: m.msgGuid, verb: m.verbId ?? m.msgType, t });
  }, true);

  if (!location.href.includes(appPath)) return;
  for (const type of ['click', 'input']) addEventListener(type, (e) => { r.click ??= epoch(e.timeStamp); }, true); // a dropdown sends no click
  // When the current DOM reaches the screen. requestAnimationFrame fires before the frame is presented, so add a 1px
  // marker to the same frame and let Element Timing report its presentation time. It sits outside <body>.
  const markers = new Map<string, (t: number) => void>();
  let marked = 0;
  const onScreen = (fn: (t: number) => void) => {
    const m = document.createElement('i');
    m.textContent = '.';
    m.style.cssText = 'position:fixed;left:0;top:0;font-size:1px;line-height:1px;pointer-events:none';
    const id = `perf-marker-${++marked}`; // not the time: title and data can arrive in one change
    m.setAttribute('elementtiming', id);
    markers.set(id, (t) => { m.remove(); fn(t); });
    document.documentElement.append(m);
  };
  watch('element', (e) => { markers.get(e.identifier)?.(epoch(e.renderTime)); markers.delete(e.identifier); });
  let was = false;
  let titled = false;
  new MutationObserver((records) => {
    const ours = (n: Node) => n instanceof Element && !!n.getAttribute('elementtiming')?.startsWith('perf-marker-');
    if (records.every((m) => m.type === 'childList' && [...m.addedNodes, ...m.removedNodes].every(ours))) return;
    const h1 = titled ? null : document.querySelector('h1');
    if (h1?.textContent?.trim() && h1.checkVisibility()) {
      titled = true;
      onScreen((t) => { r.title = t; });
    }
    r.changed = epoch(performance.now());
    const change = r.changed;
    if (r.click) return onScreen((t) => { if (r.changed === change) r.painted = t; });
    const is = (window as any).__isSettled();
    if (is && !was) onScreen((t) => { r.drawn = t; });
    was = is;
  }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
}

const read = async (f: Frame): Promise<Recording | null> =>
  f.evaluate(() => {
    const r: Recording | undefined = (window as any).__perf;
    if (!r) return null;
    r.ttfb = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming)?.responseStart ?? 0;
    r.downloads = (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
      .filter((e) => new URL(e.name).pathname.endsWith('/query-datasource') && e.responseStart)
      .map((e) => ({ t: performance.timeOrigin + e.startTime, firstByte: performance.timeOrigin + e.responseStart, end: performance.timeOrigin + e.responseEnd, bytes: e.encodedBodySize }));
    return r;
  }).catch(() => null);

/** Extensions API calls that return rows, as opposed to setup calls such as get-all-data-sources. */
export const isQuery = (verb: string) =>
  /^(query-datasource|get-datasource-data|get-data-service|get-(summary|underlying|underlying-table|logical-table)-data(-reader)?|get-data-table-reader-page)$/.test(verb);

async function readAll(page: Page, app: Frame) {
  const frames = (await Promise.all(page.frames().map(read))).filter((r) => r !== null);
  const own = await read(app);
  const top = await read(page.mainFrame());
  if (!own || !top) return fail('the page recorder is missing from the app or the embed page');
  const sent = frames.flatMap((r) => r.sent).sort((a, b) => a.t - b.t);
  const queries = sent.filter((c) => isQuery(c.verb)).map((c) => ({ sent: c.t, answered: own.answered[c.id] as number | undefined }));
  return { frames, own, top, sent, queries };
}

/** Wait up to 15 s for the earliest-sent query to be answered, even after the app drew. */
async function firstAnsweredQuery(page: Page, app: Frame): Promise<{ sent: number; answered: number } | null> {
  for (let i = 0; i < 60; i++) {
    const { queries } = await readAll(page, app);
    const first = [...queries].sort((a, b) => a.sent - b.sent)[0];
    if (first?.answered !== undefined) return { sent: first.sent, answered: first.answered };
    await page.waitForTimeout(250);
  }
  return null;
}

/** "<label>=<option>" */
export function parseSelect(text: string): Action {
  const [label, ...rest] = text.split('=');
  const value = rest.join('=').trim();
  if (!label.trim() || !value) fail('--select needs "<the dropdown\'s label>=<option>", such as "Gender=Women"');
  return { select: label.trim(), value };
}

type Action = { click: string } | { select: string; value: string };
const inWords = (a: Action) => ('click' in a ? `the click on "${a.click}"` : `choosing "${a.value}" in "${a.select}"`);

/** One cold load, and the action if there is one. prepare() runs before the page opens: to count queries, or to let a check slow something down on purpose. */
export async function measure(
  session: EmbedSession,
  o: { width: number; height: number; timeoutMs: number; action?: Action; prepare?: (page: Page) => Promise<void>; inspect?: (page: Page) => Promise<void> },
): Promise<{ sample: Sample; warnings: string[]; idleClick: boolean }> {
  const context = await session.browser.newContext({ viewport: { width: o.width, height: o.height }, deviceScaleFactor: 1 });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(o.timeoutMs);
    await page.addInitScript(`${NAME_SHIM}; window.__isSettled = ${isSettled}`);
    await page.addInitScript(recorder, APP_PATH);
    await o.prepare?.(page);
    const app = await openApp(page, o.timeoutMs, 2_000);

    const { frames, own, top, sent, queries } = await readAll(page, app);
    if (!own.drawn) return fail('the app never signalled that its data was drawn');
    const { start: t0 } = top;
    const { drawn } = own;
    const warnings: string[] = [];
    const metrics: Sample['metrics'] = {};
    const phases: Sample['phases'] = {};
    const secs = (from: number, to: number) => (to - from) / 1000;

    metrics.data_ready = secs(t0, drawn);
    metrics.tableau_load = phases.tableau_load = secs(t0, own.start);
    metrics.app_ttfb = own.ttfb / 1000;
    const lcp = frames.flatMap((r) => r.lcp ?? []).sort((a, b) => b.size - a.size)[0];
    if (lcp) metrics.page_lcp = secs(t0, lcp.t);
    if (own.lcp) metrics.app_lcp = secs(own.start, own.lcp.t);
    if (own.fcp) {
      metrics.app_fcp = secs(own.start, own.fcp);
      metrics.app_tbt = tbtOf(own.longTasks, own.fcp, drawn) / 1000;
    }
    if (own.title) metrics.app_title = secs(own.start, own.title);
    metrics.app_cls = clsOf(own.shifts);

    const initial = firstViewQueries(queries, drawn);
    let queryKb: number | null = null;
    if (!initial) {
      // The app drew before any query came back (it fetches after drawing). Time the first query anyway.
      const late = await firstAnsweredQuery(page, app);
      if (late) {
        metrics.query_time = phases.query = secs(late.sent, late.answered);
        warnings.push('the app signalled ready before its first query came back; query_time is that query, measured after drawing');
      } else warnings.push('no query came back within 15 s of the app signalling ready, so query time is left out and data_ready may be too early');
    } else {
      const { sent: first, answered: last } = initial;
      metrics.query_time = phases.query = secs(first, last);
      phases.app_files = secs(own.start, sent[0].t);
      phases.api_setup = secs(sent[0].t, first);
      phases.render = secs(last, drawn);
      const downloads = frames.flatMap((r) => r.downloads).filter((d) => d.end <= drawn);
      if (downloads.length) queryKb = Math.round(downloads.reduce((n, d) => n + d.bytes, 0) / 1024);
      if (downloads.length === 1) { // parallel queries overlap, so they don't split cleanly
        phases.query_wait = secs(downloads[0].t, downloads[0].firstByte);
        phases.query_download = secs(downloads[0].firstByte, downloads[0].end);
      }
    }
    await o.inspect?.(page);

    let idleClick = false;
    if (o.action) {
      await runStep(app, o.action).catch((err: Error) => {
        throw Object.assign(new Error(`${inWords(o.action!)} failed: ${err.message.split('\n')[0]}`), { userFacing: true, noControl: true });
      });
      // Done once nothing has changed for 1 s and no query is still running.
      const giveUp = Date.now() + o.timeoutMs;
      let after: Awaited<ReturnType<typeof readAll>>;
      let quiet = false;
      do {
        await page.waitForTimeout(250);
        after = await readAll(page, app);
        const last = Math.max(after.own.click ?? Infinity, after.own.changed, ...after.queries.map((q) => q.answered ?? Infinity));
        quiet = Date.now() - last > 1_000;
      } while (!quiet && Date.now() < giveUp);
      const { click, inp, changed, painted } = after.own;
      if (inp !== null) metrics.interaction_inp = inp / 1000;
      if (quiet && click && painted && changed > click) metrics.interaction_update = Math.max(secs(click, painted), (inp ?? 0) / 1000);
      else idleClick = quiet;
      if (metrics.interaction_update === undefined) warnings.push(`${inWords(o.action)} ${quiet ? 'changed nothing in the DOM' : 'never settled'}, so its update time is left out`);
    }
    return { sample: { metrics, phases, queries: initial?.count ?? 0, query_kb: queryKb }, warnings, idleClick };
  } finally {
    await context.close();
  }
}

type Report = ReturnType<typeof summarise>;

export function table({ overall, metrics, phases }: Report): string {
  const num = (n: number, unit: string) => n.toFixed(unit ? 2 : 3);
  const row = (label: string, m: { median: number; p75: number; min: number; max: number }, unit: string, rest = '') =>
    `${label.padEnd(38)}${[m.median, m.p75, m.min, m.max].map((n) => num(n, unit).padStart(8)).join('')}  ${rest}`.trimEnd();
  return [
    `${'Seconds, except CLS'.padEnd(38)}${['median', 'p75', 'min', 'max'].map((h) => h.padStart(8)).join('')}  rating at p75 (good / poor)  who can fix it`,
    ...metrics.map((m) => row(m.label, m, m.unit, `${m.rating} (<=${m.good} / >${m.poor}${m.basis === 'own' ? ', our own' : ''})  ${m.owner === 'both' ? 'app and Tableau' : m.owner}`)),
    '',
    'Where the time goes (not rated)',
    ...phases.map((p) => row(p.id.startsWith('query_') ? `  ${p.id}` : p.id, p, 's', PHASES[p.id].trim())),
    '',
    `Overall: ${overall.rating} (${overall.because.join(', ')}). App: ${overall.by_owner.app}. Tableau: ${overall.by_owner.tableau}. Both: ${overall.by_owner.both}.`,
  ].join('\n');
}

export async function main(argv = process.argv.slice(2)): Promise<number> {
  const { values: a } = parseArgs({
    args: argv,
    options: {
      run: { type: 'string' },
      'view-url': { type: 'string' },
      loop: { type: 'string' },
      samples: { type: 'string', default: '5' },
      click: { type: 'string' },
      select: { type: 'string' },
      width: { type: 'string', default: '1600' },
      height: { type: 'string', default: '1000' },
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
  const runDir = runFolder(a.run);
  if (!a['view-url']) fail('--view-url is required');
  if (a.loop && !/^(\d\d|final)$/.test(a.loop)) fail('--loop must be two digits, such as 01, or final');
  const wanted = Number(a.samples);
  if (!Number.isInteger(wanted) || wanted < 1) fail('--samples must be a whole number, 1 or more');
  if (a.click && a.select) fail('give --click or --select, not both');
  const action = a.click ? { click: a.click } : a.select ? parseSelect(a.select) : undefined;
  const width = Number(a.width), height = Number(a.height), timeoutMs = Number(a['timeout-ms']);
  if (!fs.existsSync(runDir)) fail(`no run folder at runs/${a.run}`);

  const slept: string[] = [];
  const stopWatch = watchSleep((m) => {
    slept.push(m);
    say(`warning: ${m}`);
  });
  const started = new Date();
  const session = await openEmbedSession({ viewUrl: a['view-url'], secrets, say, debug, portWaitMs: 300_000 });
  const samples: Sample[] = [];
  let queries = 0;
  const prepare = async (page: Page) => countVds(page, () => queries++);
  const warnings = new Set<string>();
  let stopped = ''; // why the first load's action timed nothing: four more loads wouldn't either
  const measuredAt = new Date().toISOString();
  const chromium = session.browser.version();
  try {
    for (let i = 1; i <= wanted; i++) {
      try {
        const { sample, warnings: w, idleClick } = await measure(session, { width, height, timeoutMs, action, prepare });
        if (idleClick && i === 1) {
          stopped = `${inWords(action!)} changed nothing on the page. Is it already selected? Name a control that changes the view, or leave it out`;
          break;
        }
        samples.push(sample);
        w.forEach((m) => warnings.add(m));
        say(`load ${i}/${wanted}: data drawn after ${sample.metrics.data_ready?.toFixed(2)} s, query ${sample.metrics.query_time?.toFixed(2) ?? '-'} s`);
      } catch (err) {
        if ((err as any).noControl && i === 1) {
          stopped = `${(err as Error).message.replace(/\.$/, '')}. Is that its accessible name${'select' in action! ? ", and the option's exact words" : ''}?`;
          break;
        }
        warnings.add(scrub(`load ${i} failed: ${(err as Error).message.split('\n')[0]}`, secrets));
      }
    }
  } finally {
    await session.close();
    stopWatch();
    recordVds(runDir, { tool: 'perf', loop: a.loop ?? null, queries });
    recordPhase(runDir, 'perf', a.loop ?? null, started);
  }
  if (stopped) fail(`${stopped}; no timings were written, ${queries} VDS queries`);
  warnings.forEach((w) => say(`warning: ${w}`));
  if (!samples.length) fail(`every load failed, so no timings were written; ${queries} VDS queries`);

  const report = summarise(samples);
  const { workbook, sheet } = parseViewUrl(a['view-url']);
  const json = {
    run_id: a.run,
    view: `${workbook}/${sheet}`,
    measured_at: measuredAt,
    test_type: 'lab',
    note: 'Cold loads on one machine and network, through an embed page. Core Web Vitals are assessed on real-user data at p75, so this is an indication, not an assessment.',
    environment: { chromium, platform: process.platform, cpu: os.cpus()[0]?.model.trim() ?? null, viewport: { width, height } },
    samples_requested: wanted,
    click: a.click ?? null,
    select: a.select ?? null,
    warnings: [...slept, ...warnings],
    ...report,
    samples,
  };
  const text = scrub(JSON.stringify(json, (_k, v) => (typeof v === 'number' ? Number(v.toFixed(3)) : v), 2), secrets) + '\n';
  const files = ['performance.json', ...(a.loop ? [`performance-${a.loop}.json`] : [])];
  for (const f of files) fs.writeFileSync(path.join(runDir, f), text);
  process.stdout.write(table(report) + '\n');
  say(`wrote ${files.join(' and ')} in runs/${a.run} from ${samples.length} of ${wanted} loads; ${queries} VDS queries`);
  return 0;
}

runLiveMain(import.meta.url, main, say, debug);
