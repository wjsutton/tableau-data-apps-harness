// Screenshot a published Tableau view (Data App) for the critic, scoring and social images.
// Contract: harness/contracts.md "Screenshots"; design: PRD §7.4.
//
//   npx tsx tools/screenshot.ts --run <run-id> --loop <NN|final> --view-url <url> [--view-id <luid>]
//       [--filters filters.json] [--embed-token <jwt>] [--method auto|view-image|playwright]
//       [--width 1600] [--height 1000] [--settle-ms 5000] [--timeout-ms 90000] [--verbose]
//
// 1. Signs in with the PAT (TABLEAU_SERVER, TABLEAU_SITE, TABLEAU_PAT_NAME, TABLEAU_PAT_VALUE).
// 2. Tries REST "Query View Image" per shot; checks it for blank / half-drawn output.
// 3. Falls back to Playwright chromium for shots that fail the check. Auth, in order of preference:
//    a. --embed-token (or TABLEAU_EMBED_TOKEN): a connected-app JWT, e.g. from the Tableau MCP's
//       get-embed-token. Rendered with the Embedding API v3 <tableau-viz> on a local page at
//       http://localhost:<port>/ (the connected app's domain allowlist must allow localhost).
//    b. otherwise the REST session token as the workgroup_session_id cookie, loading the view URL directly.
// 4. Writes runs/<id>/screenshots/<loop-NN|final>/{full,filter-<name>}.png + manifest.json. Signs out.
//
// filters.json: [{"name": "east", "filters": {"Region": "East"}}, {"name": "2024", "filters": {"Year": ["2024"]}}]
// Exit codes: 0 ok; 1 error (reason on stderr); 2 images written but the full screenshot still looks blank.

import * as fs from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { checkPng, type BlankCheck } from './lib/blank-check.ts';
import { scrub } from './lib/secrets.ts';
import { parseViewUrl, readTableauEnv, TableauRest, type Filters, type ViewRef } from './lib/tableau-rest.ts';

interface Shot {
  name: string; // file stem
  filters: Filters | null;
}

interface ManifestEntry {
  file: string;
  method: 'view-image' | 'playwright';
  filters: Filters | null;
  blank_check: BlankCheck;
  fallback_reason?: string;
}

const RUN_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

let verbose = false;
const secrets: string[] = [];
const say = (m: string) => process.stderr.write(`[screenshot] ${scrub(m, secrets)}\n`);
const debug = (m: string) => verbose && say(m);

function fail(msg: string): never {
  throw Object.assign(new Error(msg), { userFacing: true });
}

export function loopDirName(loop: string): string {
  if (loop === 'final') return 'final';
  const m = loop.match(/^(?:loop-)?(\d{1,2})$/);
  if (!m) fail(`--loop must be NN (e.g. 01) or "final", got "${loop}"`);
  return `loop-${m[1].padStart(2, '0')}`;
}

export function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'filter';
}

export function readFiltersFile(p: string): Shot[] {
  let j: unknown;
  try {
    j = JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (err) {
    fail(`could not read --filters ${p}: ${(err as Error).message}`);
  }
  if (!Array.isArray(j)) fail(`--filters must be a JSON array of {"name": "...", "filters": {"Field": "value" | ["v1","v2"]}}`);
  const seen = new Set<string>();
  return j.map((e: any, i: number) => {
    const filters = e?.filters;
    if (!filters || typeof filters !== 'object' || Array.isArray(filters)) fail(`--filters entry ${i} needs a "filters" object`);
    let name = `filter-${slug(String(e.name ?? Object.entries(filters).map(([k, v]) => `${k}-${v}`).join('-')))}`;
    while (seen.has(name)) name += '-x';
    seen.add(name);
    return { name, filters: filters as Filters };
  });
}

// ---------- Playwright fallback ----------

interface Browser {
  shoot(shot: Shot, file: string): Promise<void>;
  close(): Promise<void>;
}

function embedPage(server: string, src: string, token: string, w: number, h: number): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#fff}</style>
<script type="module" src="${esc(server)}/javascripts/api/tableau.embedding.3.latest.min.js"></script></head>
<body><tableau-viz id="viz" src="${esc(src)}" token="${esc(token)}" toolbar="hidden" hide-tabs width="${w}" height="${h}"></tableau-viz>
<script>
  const viz = document.getElementById('viz');
  viz.addEventListener('firstinteractive', () => { window.__vizReady = true; });
  viz.addEventListener('vizloaderror', (e) => { window.__vizError = String(e.detail && (e.detail.message || e.detail.errorCode) || 'vizloaderror'); });
</script></body></html>`;
}

async function launchBrowser(opts: {
  rest: TableauRest;
  ref: ViewRef;
  embedToken: string | null;
  width: number;
  height: number;
  settleMs: number;
  timeoutMs: number;
}): Promise<Browser> {
  let chromium: typeof import('playwright').chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch {
    fail('playwright is not installed: run `npm install` and `npx playwright install chromium`');
  }
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch (err) {
    fail(`could not launch chromium (${(err as Error).message.split('\n')[0]}); run \`npx playwright install --with-deps chromium\``);
  }
  const context = await browser.newContext({ viewport: { width: opts.width, height: opts.height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.setDefaultTimeout(opts.timeoutMs);
  if (verbose) {
    page.on('console', (m) => debug(`browser console ${m.type()}: ${m.text().slice(0, 300)}`));
    page.on('pageerror', (e) => debug(`browser page error: ${e.message.slice(0, 300)}`));
    page.on('requestfailed', (r) => debug(`request failed: ${r.url().slice(0, 200)} ${r.failure()?.errorText ?? ''}`));
  }
  const serverHost = new URL(opts.rest.env.server).host;
  const viewUrl = opts.rest.viewPageUrl(opts.ref);
  let server: http.Server | null = null;

  /** Wait until an extension iframe (not Tableau's own host, not blank) exists, then let it settle. */
  async function waitForRender() {
    const deadline = Date.now() + Math.min(opts.timeoutMs, 60_000);
    let ext: string | null = null;
    while (Date.now() < deadline) {
      const f = page.frames().find((fr) => {
        const u = fr.url();
        if (!/^https?:/.test(u)) return false;
        const h = new URL(u).host;
        return h !== serverHost && !h.startsWith('localhost') && !h.startsWith('127.0.0.1');
      });
      if (f) {
        ext = f.url();
        try {
          await f.waitForLoadState('load', { timeout: 15_000 });
        } catch {
          /* keep going */
        }
        break;
      }
      await page.waitForTimeout(500);
    }
    debug(ext ? `extension frame found: ${ext.slice(0, 150)}` : 'no extension iframe seen (plain viz, or extension did not load)');
    try {
      await page.waitForLoadState('networkidle', { timeout: 15_000 });
    } catch {
      debug('network did not go idle within 15s; continuing');
    }
    await page.waitForTimeout(opts.settleMs);
  }

  let mode: 'embed' | 'cookie';
  if (opts.embedToken) {
    mode = 'embed';
    const html = embedPage(opts.rest.env.server, viewUrl, opts.embedToken, opts.width, opts.height);
    server = http.createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(html);
    });
    await new Promise<void>((r) => server!.listen(0, '127.0.0.1', () => r()));
    const port = (server.address() as { port: number }).port;
    debug(`embed page on http://localhost:${port}/ (connected app must allow this origin)`);
    await page.goto(`http://localhost:${port}/`, { waitUntil: 'domcontentloaded' });
    const t0 = Date.now();
    while (Date.now() - t0 < opts.timeoutMs) {
      const st = await page.evaluate(() => ({ ready: (window as any).__vizReady === true, err: (window as any).__vizError ?? null }));
      if (st.err) fail(`embedded viz failed to load: ${st.err} (check the embed token, its scopes, and the connected app's domain allowlist)`);
      if (st.ready) break;
      await page.waitForTimeout(500);
    }
    if (Date.now() - t0 >= opts.timeoutMs) fail(`embedded viz did not reach firstinteractive within ${opts.timeoutMs} ms`);
    debug('viz firstinteractive');
  } else {
    mode = 'cookie';
    await context.addCookies([
      { name: 'workgroup_session_id', value: opts.rest.token!, domain: serverHost, path: '/', secure: true, httpOnly: true, sameSite: 'None' },
    ]);
    debug('using REST session token as workgroup_session_id cookie');
  }

  const cookieUrl = (filters: Filters | null) => {
    const q = new URLSearchParams({ ':embed': 'y', ':showVizHome': 'no', ':toolbar': 'no', ':tabs': 'no', ':refresh': 'yes' });
    for (const [k, v] of Object.entries(filters ?? {})) q.set(k, (Array.isArray(v) ? v : [v]).map(String).join(','));
    return `${viewUrl}?${q}`;
  };

  let first = true;
  return {
    async shoot(shot, file) {
      if (mode === 'cookie') {
        const u = cookieUrl(shot.filters);
        debug(`goto ${u}`);
        const resp = await page.goto(u, { waitUntil: 'domcontentloaded' });
        const finalUrl = page.url();
        if (resp && resp.status() >= 400) fail(`view page returned HTTP ${resp.status()} (${finalUrl})`);
        if (/\/(signin|login)|sso\.online\.tableau\.com/i.test(finalUrl))
          fail(`redirected to sign-in (${finalUrl.split('?')[0]}): the session cookie was not accepted; pass --embed-token instead`);
        await waitForRender();
        await page.screenshot({ path: file, fullPage: true });
        return;
      }
      // embed mode
      if (first) {
        await waitForRender();
        first = false;
      }
      if (shot.filters) {
        const result = await page.evaluate(async (filters) => {
          const viz: any = document.getElementById('viz');
          const sheet = viz.workbook.activeSheet;
          const sheets = sheet.sheetType === 'dashboard' ? sheet.worksheets : [sheet];
          const errors: string[] = [];
          let applied = 0;
          for (const ws of sheets) {
            // Clear previous shot's filters, then apply this one's.
            for (const [field, v] of Object.entries(filters as Record<string, unknown>)) {
              const values = (Array.isArray(v) ? v : [v]).map(String);
              try {
                await ws.applyFilterAsync(field, values, 'replace');
                applied++;
              } catch (e: any) {
                errors.push(`${ws.name}: ${field}: ${e?.message ?? e}`);
              }
            }
          }
          return { applied, errors };
        }, shot.filters);
        debug(`filters applied to ${result.applied} worksheet field(s)${result.errors.length ? `; errors: ${result.errors.join(' | ')}` : ''}`);
        if (!result.applied) fail(`no filter in ${shot.name} could be applied: ${result.errors.join(' | ')}`);
        await page.waitForTimeout(opts.settleMs);
      }
      await page.locator('#viz').screenshot({ path: file });
      if (shot.filters) {
        // Reset so the next shot starts from the published state.
        await page.evaluate(async (fields) => {
          const viz: any = document.getElementById('viz');
          const sheet = viz.workbook.activeSheet;
          for (const ws of sheet.sheetType === 'dashboard' ? sheet.worksheets : [sheet])
            for (const f of fields) await ws.clearFilterAsync(f).catch(() => {});
        }, Object.keys(shot.filters));
      }
    },
    async close() {
      await browser.close().catch(() => {});
      server?.close();
    },
  };
}

// ---------- main ----------

export async function main(argv = process.argv.slice(2)): Promise<number> {
  const { values: a } = parseArgs({
    args: argv,
    options: {
      run: { type: 'string' },
      loop: { type: 'string' },
      'view-url': { type: 'string' },
      'view-id': { type: 'string' },
      filters: { type: 'string' },
      'embed-token': { type: 'string' },
      method: { type: 'string', default: 'auto' },
      width: { type: 'string', default: '1600' },
      height: { type: 'string', default: '1000' },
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
  if (!a['view-url'] && !a['view-id']) fail('--view-url is required (or --view-id with --method view-image)');
  const method = a.method!;
  if (!['auto', 'view-image', 'playwright'].includes(method)) fail('--method must be auto, view-image or playwright');
  const width = Number(a.width), height = Number(a.height), settleMs = Number(a['settle-ms']), timeoutMs = Number(a['timeout-ms']);

  const env = readTableauEnv();
  secrets.push(env.patValue);
  const embedToken = a['embed-token'] ?? process.env.TABLEAU_EMBED_TOKEN ?? null;
  if (embedToken) secrets.push(embedToken);

  const root = process.cwd();
  const outDir = path.join(root, 'runs', a.run, 'screenshots', loopDirName(a.loop));
  const debugDir = path.join(root, 'runs', a.run, 'tmp', 'screenshots'); // gitignored
  fs.mkdirSync(outDir, { recursive: true });

  const shots: Shot[] = [{ name: 'full', filters: null }, ...(a.filters ? readFiltersFile(a.filters) : [])];
  const ref = a['view-url'] ? parseViewUrl(a['view-url']) : null;
  if (ref?.site && ref.site !== env.site) say(`warning: view URL is on site "${ref.site}" but TABLEAU_SITE is "${env.site}"`);

  const rest = new TableauRest(env, debug);
  const manifest: ManifestEntry[] = [];
  let browser: Browser | null = null;
  try {
    await rest.signIn();
    if (rest.token) secrets.push(rest.token);
    let viewId = a['view-id'] ?? null;
    if (!viewId && method !== 'playwright') {
      viewId = await rest.resolveViewId(ref!);
      say(`view id ${viewId}`);
    }

    for (const shot of shots) {
      const file = path.join(outDir, `${shot.name}.png`);
      let fallbackReason: string | undefined;
      if (method !== 'playwright') {
        try {
          const png = await rest.viewImage(viewId!, shot.filters ?? undefined);
          const check = checkPng(png);
          debug(`${shot.name}: view-image ${check.width}x${check.height}, ${check.reason}`);
          if (check.ok || method === 'view-image') {
            fs.writeFileSync(file, png);
            manifest.push({ file: path.basename(file), method: 'view-image', filters: shot.filters, blank_check: check });
            say(`${shot.name}.png via view-image (${check.reason})`);
            continue;
          }
          fallbackReason = `view-image ${check.blank ? 'blank' : 'half-drawn'}: ${check.reason}`;
          fs.mkdirSync(debugDir, { recursive: true });
          fs.writeFileSync(path.join(debugDir, `${shot.name}.view-image-rejected.png`), png);
        } catch (err) {
          if (method === 'view-image') throw err;
          fallbackReason = `view-image failed: ${(err as Error).message}`;
        }
        say(`${shot.name}: ${fallbackReason}; falling back to Playwright`);
      }
      if (!ref) fail('Playwright fallback needs --view-url');
      browser ??= await launchBrowser({ rest, ref, embedToken, width, height, settleMs, timeoutMs });
      await browser.shoot(shot, file);
      const check = checkPng(fs.readFileSync(file));
      manifest.push({ file: path.basename(file), method: 'playwright', filters: shot.filters, blank_check: check, ...(fallbackReason ? { fallback_reason: fallbackReason } : {}) });
      say(`${shot.name}.png via playwright (${check.reason})`);
    }
  } finally {
    if (manifest.length) fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    await browser?.close();
    await rest.signOut();
  }

  const full = manifest.find((m) => m.file === 'full.png');
  const bad = manifest.filter((m) => !m.blank_check.ok).map((m) => m.file);
  if (bad.length) say(`warning: still blank or half-drawn: ${bad.join(', ')}`);
  say(`wrote ${manifest.length} screenshot(s) + manifest.json to ${path.relative(root, outDir)}`);
  return full && !full.blank_check.ok ? 2 : 0;
}

const isEntry = !!process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntry) {
  main()
    .then((code) => process.exit(code))
    .catch((err) => {
      say(`error: ${err?.message ?? err}`);
      if (verbose && !err?.userFacing && err?.stack) say(err.stack);
      process.exit(1);
    });
}
