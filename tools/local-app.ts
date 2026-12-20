// Try the app in app/ before publishing: the real code on the run's own data, no Tableau page around it.
//   npx tsx tools/local-app.ts --run <run-id> [--filters <file>] [--datasource <LUID>] [--engine hyper|vds] [--width 1600] [--height 1000]
// Stands in for Tableau's Extensions API and answers every queryAsync from the published extract, in a local Hyper, which
// costs no VDS quota. A query Hyper can't translate goes to the data source in queries.json, or --datasource; --engine vds
// sends Tableau them all. If the app has a queries.json, it first brings src/queries.js up to date, then dry-runs every query
// and stops if one is wrong (Data Gate tier 3). Always runs the run's interactions.json; --filters adds the builder's own file
// in the same format. In a run with a facts.json, a number stated on the first screen that is in neither it nor
// data-profile.md fails. Every state also goes through the Accessibility Gate's checks, at its own size and a phone's, and the
// result is kept in gates/ (tools/a11y-gate.ts accepts a pass from here). Fails if interactions.json leaves a dropdown or the chart
// tooltips untested (lib/untested.ts). Lists words that read as AI's, claims to count, and what
// the Data card says not to say (lib/ai-tells.ts). Writes full.png and one image per entry to
// runs/<id>/tmp/local/. It can't show speed, or problems that only happen inside Tableau.
// Exit codes: 0 ok; 1 error; 3 a check failed (images are still written, unless the dry run stopped it).
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright';
import { syncQueries } from './data-layer.ts';
import { aiTells, bigClaims, cardWords, readWords } from './lib/ai-tells.ts';
import { readCard } from './lib/card.ts';
import { numbersAreFacts, recordErrors, type CheckResult } from './lib/checks.ts';
import { contentDir } from './lib/content-dir.ts';
import { dryRun, formatIssues } from './lib/dry-run.ts';
import { fail, RUN_ID_RE, waitForData } from './lib/embed-session.ts';
import { readFacts, type Fact } from './lib/facts.ts';
import { Audit, formatA11y } from './lib/gate/a11y.ts';
import { buildLoop, readA11yReports, writeReport, type A11yReport } from './lib/gate/report.ts';
import { openVds } from './lib/gate/source.ts';
import { CannotTranslate, findExtract, HyperEngine, isNumberType, type HyperTable } from './lib/hyper-query.ts';
import { PHONE } from './lib/phone.ts';
import { appHash, type Ask, type Options, type QueriesFile } from './lib/queries.ts';
import { scrub } from './lib/secrets.ts';
import { chartTooltip, dropdowns, untested } from './lib/untested.ts';
import { recordVds } from './lib/vds-log.ts';
import { readFiltersFile, runSteps, shotHeight } from './screenshot.ts';

export { contentDir };

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };

// A string, so tsx leaves it alone. Locked, so Tableau's own library can't replace it if the app inlines it.
// The id looks like Tableau's, which is not the LUID.
const fakeApi = (sourceName: string) => `(() => {
  const answer = async (reply) => {
    const r = await reply;
    if (r.error) throw new Error(r.error);
    return r;
  };
  const ds = {
    id: 'sqlproxy.local',
    name: ${JSON.stringify(sourceName)},
    queryAsync: (query, options) => answer(__query(query, options)),
    readMetadataAsync: () => answer(__metadata()),
  };
  const sources = async () => [ds];
  const worksheet = { name: 'local', getDataSourcesAsync: sources };
  const extensions = { initializeAsync: async () => {}, workbook: { getAllDataSourcesAsync: sources }, worksheetContent: { worksheet } };
  Object.defineProperty(window, 'tableau', { get: () => ({ extensions }), set: () => {} });
})()`;

/** The plain load, the run's own interactions.json if the coordinator has written it, then the builder's --filters file. */
export function localShots(runDir: string, filters?: string): ReturnType<typeof readFiltersFile> {
  const interactions = path.join(runDir, 'interactions.json');
  const files = [...(fs.existsSync(interactions) ? [interactions] : []), ...(filters && path.resolve(filters) !== path.resolve(interactions) ? [filters] : [])];
  const shots: ReturnType<typeof readFiltersFile> = [{ name: 'full', steps: [] }];
  for (const shot of files.flatMap(readFiltersFile)) {
    let name = shot.name;
    for (let n = 2; shots.some((s) => s.name === name); n++) name = `${shot.name}-${n}`; // each entry keeps its own image
    shots.push({ ...shot, name });
  }
  return shots;
}

type LocalShot = ReturnType<typeof readFiltersFile>[number];

export interface LocalOptions {
  browser: Browser;
  content: string;
  shots: ReturnType<typeof readFiltersFile>;
  query: (query: unknown, options?: unknown) => Promise<unknown>; // both arguments of queryAsync
  metadata?: () => Promise<unknown>; // answers readMetadataAsync
  sourceName?: string;
  facts?: Fact[] | null; // with these, every number the first screen states must be one of them, or in profileText
  profileText?: string;
  onShot?: (page: Page, shot: LocalShot, checks: CheckResult[]) => Promise<void>; // after its image is saved, so it may resize the page
  parallel?: number; // shots at a time
  outDir: string;
  width?: number;
  height?: number;
  settleMs?: number;
  timeoutMs?: number;
}

/** Load the app afresh for each shot, do its steps and checks, and save an image. */
export async function tryApp({ browser, content, shots, query, metadata = async () => ({ data: [] }), sourceName = 'local', facts, profileText = '', onShot, parallel = 1, outDir, width = 1600, height = 1000, settleMs = 500, timeoutMs = 60_000 }: LocalOptions): Promise<{ file: string; checks: CheckResult[] }[]> {
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  const root = path.resolve(content);
  const results: { file: string; checks: CheckResult[] }[] = [];
  const one = async (shot: LocalShot, at: number) => {
    const context = await browser.newContext(shot.device ? PHONE : { viewport: { width, height: shotHeight(shot, height) } });
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(timeoutMs);
      const errorsIn = await recordErrors(page);
      const refused: string[] = [];
      const expose = (name: string, what: string, answer: (...args: any[]) => Promise<unknown>) => page.exposeFunction(name, async (...args: unknown[]) => {
        try {
          return await answer(...args);
        } catch (err) {
          const error = (err as Error).message;
          refused.push(`${what} refused: ${error}`);
          return { error };
        }
      });
      await expose('__query', 'query', query);
      await expose('__metadata', 'metadata', metadata);
      await page.addInitScript(fakeApi(sourceName));
      await page.route('http://app.local/**', (r) => {
        const rel = decodeURIComponent(new URL(r.request().url()).pathname);
        const file = path.join(root, rel);
        if (/tableau\.extensions[^/]*\.js$/.test(rel)) return r.fulfill({ contentType: 'text/javascript', body: '' });
        if (rel === '/favicon.ico') return r.fulfill({ status: 204 });
        if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return r.fulfill({ status: 404 });
        return r.fulfill({ contentType: TYPES[path.extname(file)] ?? 'application/octet-stream', body: fs.readFileSync(file) });
      });
      await page.goto('http://app.local/index.html');
      const app = page.mainFrame();
      const checks: CheckResult[] = [];
      try {
        await waitForData(app, timeoutMs);
        checks.push(...await runSteps(app, shot, timeoutMs, settleMs));
        if (facts && shot.name === 'full') checks.push(await numbersAreFacts(app, facts, profileText));
      } catch (err) {
        checks.push({ check: { loads_and_runs: true }, ok: false, found: (err as Error).message });
      }
      await page.waitForTimeout(settleMs);
      const errors = [...new Set([...refused, ...await errorsIn(app)])];
      if (errors.length) checks.push({ check: { no_errors: true }, ok: false, found: errors.join(' | ') });
      await page.screenshot({ path: path.join(outDir, `${shot.name}.png`), fullPage: !shot.steps.length && !shot.expect });
      results[at] = { file: `${shot.name}.png`, checks };
      await onShot?.(page, shot, checks);
    } finally {
      await context.close();
    }
  };
  const queue = [...shots.entries()];
  await Promise.all(Array.from({ length: parallel }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) await one(next[1], next[0]);
  }));
  return results;
}

/** The extract's columns as readMetadataAsync gives them, with only the keys dataLayer.js reads. Tableau calls every number a measure. */
const hyperMetadata = ({ columns }: HyperTable) => ({
  data: columns.map((c) => ({ fieldCaption: c.name, fieldRole: isNumberType(c.type) ? 'MEASURE' : 'DIMENSION' })),
});

export type Vds = Awaited<ReturnType<typeof openVds>>;

/** Says which interactions.json an Accessibility Gate report went through. */
export function interactionsHash(runDir: string): string | null {
  const file = path.join(runDir, 'interactions.json');
  return fs.existsSync(file) ? createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 16) : null;
}

/** Put what the Audit found in gates/. Only a11y-gate.ts's own runs are attempts. */
function reportA11y(runDir: string, loop: string, trigger: A11yReport['trigger'], app_hash: string, audit: Audit): void {
  const earlier = readA11yReports(runDir, loop).filter((r) => r.trigger === 'run').length;
  writeReport(runDir, {
    gate: 'a11y', loop, attempt: earlier + (trigger === 'run' ? 1 : 0), trigger, at: new Date().toISOString(), app_hash, interactions_hash: interactionsHash(runDir),
    passed: audit.passed, issues: audit.blocking, feedback: audit.feedback, states: audit.states, not_reached: audit.notReached, not_checked: [...audit.unread], reused: null,
  });
}

interface MainOptions { root?: string; say?: (m: string) => void; connect?: typeof openVds; trigger?: A11yReport['trigger']; loop?: string }

export async function main(argv = process.argv.slice(2), { root = process.cwd(), say = console.log, connect = openVds, trigger = 'check', loop }: MainOptions = {}): Promise<number> {
  const { values: a } = parseArgs({
    args: argv,
    options: { run: { type: 'string' }, engine: { type: 'string', default: 'hyper' }, datasource: { type: 'string' }, filters: { type: 'string' }, width: { type: 'string', default: '1600' }, height: { type: 'string', default: '1000' } },
  });
  if (!a.run || !RUN_ID_RE.test(a.run)) fail('--run <run-id> is required');
  if (a.engine !== 'hyper' && a.engine !== 'vds') fail('--engine is hyper or vds');
  const runDir = path.join(root, 'runs', a.run);
  const content = contentDir(runDir);
  const queriesFile = path.join(content, 'queries.json');
  const app: QueriesFile | null = fs.existsSync(queriesFile) ? JSON.parse(fs.readFileSync(queriesFile, 'utf8')) : null;
  const luid = a.datasource ?? app?.datasource?.luid;
  if (luid ? !/^[0-9a-f-]{36}$/i.test(luid) : a.engine === 'vds') fail('--datasource needs the LUID of the published data source (data-profile.md), or set datasource.luid in queries.json');
  const shots = localShots(runDir, a.filters);
  const facts = readFacts(runDir);
  const profile = path.join(runDir, 'data-profile.md');
  const card = readCard(runDir);
  const profileText = fs.existsSync(profile) ? fs.readFileSync(profile, 'utf8') : '';

  let vds: Promise<Vds> | undefined; // sign in only if a query needs Tableau
  const tableau = () => (vds ??= connect(luid!));
  let live = 0;
  const askTableau: Ask = async (q, options) => {
    const { ask } = await tableau();
    live++;
    return ask(q, options);
  };
  const hyper = a.engine === 'hyper' ? await HyperEngine.open(findExtract(runDir)) : null;
  const askHyper: Ask = (q, options) => hyper!.query(q, options).catch((err: Error) => {
    if (!(err instanceof CannotTranslate) || !luid) throw err;
    say(`${err.message}; asked Tableau instead`);
    return askTableau(q, options);
  });
  const answers = new Map<string, ReturnType<Ask>>(); // every shot reloads the app, so ask once per query
  const query: Ask = async (q, options) => {
    const { rowLimit, ...rest } = (options ?? {}) as Options;
    // dataLayer.js adds a rowLimit where there is a maxRows. The dry run already got the whole answer, so don't ask twice.
    const whole = answers.get(JSON.stringify([q, rest]));
    if (whole && rowLimit !== undefined) return { data: (await whole).data.slice(0, rowLimit) };
    const key = JSON.stringify([q, options ?? {}]);
    if (!answers.has(key)) answers.set(key, (hyper ? askHyper : askTableau)(q, options));
    return answers.get(key)!;
  };
  let roles: Promise<unknown> | undefined;
  const metadata = () => (roles ??= hyper ? Promise.resolve(hyperMetadata(hyper.table)) : tableau().then((t) => t.metadata()));
  const clean = async (m: string) => scrub(m, [(await vds?.catch(() => undefined))?.secret ?? '']);

  let browser: Browser | undefined;
  try {
    if (app) {
      syncQueries(content);
      const issues = await dryRun(app.queries, query);
      if (issues.length) {
        say(await clean(formatIssues(issues, 3)));
        return 3;
      }
    }
    browser = await chromium.launch();
    const audit = new Audit();
    const hash = appHash(content); // before the run: a save while it goes makes another app
    const words = new Set<string>();
    // A Gate run leaves this out: the Builder can't edit interactions.json, so it must not cost it a try.
    const interactions = path.join(runDir, 'interactions.json');
    const tests = trigger === 'check' && fs.existsSync(interactions) ? readFiltersFile(interactions) : null;
    const offered = new Map<string, string[]>(); // dropdowns, by shot
    let tooltip: string | null = null;
    const onShot = async (page: Page, shot: LocalShot, checks: CheckResult[]) => {
      for (const w of await page.evaluate(readWords)) words.add(w);
      const missed = checks.find(({ check, ok }) => !ok && Object.keys(check as object).some((k) => ['loads_and_runs', 'select', 'fill', 'click', 'tap', 'hover', 'key'].includes(k)));
      if (tests) offered.set(shot.name, await dropdowns(page.mainFrame()));
      if (!missed) await audit.check(page, shot.name, { phone: !!shot.device, reflow: shot.name === 'full' });
      else if (shot.name !== 'full') audit.notReached.push(shot.name);
      else audit.add([{ element: 'the app', rule: 'loads', measured: `it did not load, so nothing could be checked: ${missed.found}`, fix: 'Fix that first', blocks: true }], shot.name);
      if (tests && !missed && shot.name === 'full') {
        await page.setViewportSize({ width: Number(a.width), height: Number(a.height) }); // the audit left it narrow
        await page.waitForTimeout(500);
        tooltip = await chartTooltip(page, page.mainFrame());
      }
    };
    const outDir = path.join(runDir, 'tmp', 'local');
    const results = await tryApp({ browser, content, shots, query, metadata, sourceName: app?.datasource?.name, facts, profileText, onShot, parallel: 4, outDir, width: Number(a.width), height: Number(a.height) });
    const checks = results.flatMap((r) => r.checks.map((c) => ({ ...c, file: r.file })));
    const failed = checks.filter((c) => !c.ok);
    for (const c of failed) say(await clean(`failed in ${c.file}: ${JSON.stringify(c.check)}, found ${c.found}`));
    say(`${results.length} image(s) in ${path.relative(root, outDir).replaceAll('\\', '/')}; ${checks.length - failed.length} of ${checks.length} checks passed; ${answers.size} different queries on ${a.engine}, ${live} sent to Tableau`);
    reportA11y(runDir, loop ?? buildLoop(runDir), trigger, hash, audit);
    say(await clean(formatA11y(audit.blocking, audit.feedback)));
    const list = (title: string, lines: string[]) => lines.length && say(`${title}\n${lines.slice(0, 15).map((l) => `- ${l}`).join('\n')}${lines.length > 15 ? `\nand ${lines.length - 15} more` : ''}`);
    list('Reads as AI. Write these again (not blocking):', aiTells([...words]));
    if (card) list('The Data card says to change (not blocking):', cardWords([...words], card));
    list('Says something about everybody else. Count the exceptions to each, or say less:', bigClaims([...words]));
    if (audit.notReached.length) say(`Not checked for accessibility, because a step failed: ${audit.notReached.join(', ')}`);
    const gaps = tests ? untested(tests, { dropdowns: shots.flatMap((s) => offered.get(s.name) ?? []), tooltip }) : [];
    if (gaps.length) say(`FAIL: interactions.json doesn't test\n${gaps.map((g) => `- ${g}`).join('\n')}\nThe coordinator adds these. A Builder leaves the file alone and replies TESTS NEEDED, once a loop.`);
    return failed.length || gaps.length || !audit.passed ? 3 : 0;
  } finally {
    await browser?.close();
    await hyper?.close();
    recordVds(runDir, { tool: 'local-app', loop: null, queries: live });
    await (await vds?.catch(() => undefined))?.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => { process.exitCode = code; }, (err: Error) => {
    console.error(`[local-app] ${scrub(err.message)}`);
    process.exitCode = 1;
  });
}
