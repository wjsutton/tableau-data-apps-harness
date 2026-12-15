// Opens a published Data App in headless chromium: PAT sign-in to look up the user, a signed embed token, and an
// Embedding API v3 page on http://localhost:8765/. Shared by tools/screenshot.ts and tools/perf.ts.
import * as http from 'node:http';
import type { Browser, Frame, Locator, Page } from 'playwright';
import { embedToken } from './embed-token.ts';
import { parseViewUrl, readTableauEnv, TableauRest } from './tableau-rest.ts';
import { dotEnvSettings } from '../with-env.mjs';

type At = [number, number]; // a point inside the element, as fractions of its width and height
export type Step =
  | { select: string; value: string }
  | { fill: string; value: string }
  | { click: string; at?: At }
  | { tap: string; at?: At }
  | { hover: string; at?: At }
  | { key: string };

export const RUN_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
export const APP_PATH = '/hosted_external_content/'; // where Tableau serves packaged apps
export const NAME_SHIM = 'globalThis.__name ??= (f) => f'; // tsx wraps named functions in __name(), which browsers don't have
const EMBED_PORT = 8765; // fixed, so the connected app's allowlist can name it
const SIGN_IN_URL = /\/(signin|login)|sso\.online\.tableau\.com/i;

export function fail(msg: string): never {
  throw Object.assign(new Error(msg), { userFacing: true });
}

export interface EmbedSession {
  browser: Browser;
  close(): Promise<void>;
}

export interface EmbedOptions {
  viewUrl: string;
  secrets: string[]; // the PAT, session token and every embed token are added here so the caller can scrub them
  say: (m: string) => void;
  debug: (m: string) => void;
  portWaitMs?: number; // keep retrying this long if another tool is using the port (default: 60 s)
}

/** Look up the user, launch chromium and serve the embed page. Every load of the page gets a fresh token. */
export async function openEmbedSession({ viewUrl, secrets, say, debug, portWaitMs = 60_000 }: EmbedOptions): Promise<EmbedSession> {
  Object.assign(process.env, dotEnvSettings());
  const env = readTableauEnv();
  secrets.push(env.patValue);
  const ref = parseViewUrl(viewUrl);
  if (ref.site && ref.site !== env.site) say(`warning: view URL is on site "${ref.site}" but TABLEAU_SITE is "${env.site}"`);

  const rest = new TableauRest(env, debug);
  let username: string;
  try {
    await rest.signIn();
    if (rest.token) secrets.push(rest.token);
    username = await rest.username();
  } finally {
    await rest.signOut();
  }

  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ headless: true }).catch((err: Error) =>
    fail(`could not launch chromium (${err.message.split('\n')[0]}); run \`npx playwright install --with-deps chromium\``),
  );
  // Each page load gets a newly signed token: Tableau accepts a token only once.
  const server = http.createServer((req, res) => {
    const { pathname, searchParams } = new URL(req.url ?? '/', 'http://localhost');
    if (pathname !== '/') return void res.writeHead(404).end();
    const token = embedToken(username);
    secrets.push(token);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(embedPage(env.server, rest.viewPageUrl(ref), token, Number(searchParams.get('w')), Number(searchParams.get('h'))));
  });
  const close = async () => {
    await browser.close();
    server.close();
  };
  try {
    embedToken(username); // report missing connected app settings before opening anything
    await listen(server, Date.now() + portWaitMs);
  } catch (err) {
    await close();
    throw err;
  }
  return { browser, close };
}

async function listen(server: http.Server, retryUntil: number): Promise<void> {
  for (;;) {
    try {
      return await new Promise<void>((resolve, reject) => server.once('error', reject).listen(EMBED_PORT, '127.0.0.1', resolve));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw err;
      if (Date.now() > retryUntil) fail(`port ${EMBED_PORT} is in use, probably by another screenshot or perf run; wait for it to finish`);
      await new Promise((r) => setTimeout(r, 2_000));
    }
  }
}

function embedPage(server: string, src: string, token: string, w: number, h: number): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0;background:#fff}</style>
<script type="module" src="${esc(server)}/javascripts/api/tableau.embedding.3.latest.min.js"></script></head>
<body><tableau-viz id="viz" src="${esc(src)}" token="${esc(token)}" toolbar="hidden" hide-tabs width="${w}" height="${h}"></tableau-viz>
<script>
  const viz = document.getElementById('viz');
  viz.addEventListener('firstinteractive', () => { window.__vizReady = true; });
  viz.addEventListener('vizloaderror', (e) => { window.__vizError = String(e.detail && (e.detail.message || e.detail.errorCode) || 'vizloaderror'); });
</script></body></html>`;
}

/** Load the embed page, with the viz filling the page's viewport, and return the Data App's own frame once it has rendered. */
export async function openApp(page: Page, timeoutMs: number, settleMs: number): Promise<Frame> {
  const { width, height } = page.viewportSize()!;
  await page.goto(`http://localhost:${EMBED_PORT}/?w=${width}&h=${height}`, { waitUntil: 'domcontentloaded' });
  const deadline = Date.now() + timeoutMs;
  let app: Frame | undefined;
  let ready = false;
  while (!(ready && app)) {
    const err = await page.evaluate(() => (window as any).__vizError ?? null);
    if (err) fail(`embedded viz failed to load: ${err} (check the connected app is enabled, covers this project, and allows http://localhost:${EMBED_PORT})`);
    const signIn = page.frames().find((f) => SIGN_IN_URL.test(f.url()));
    if (signIn) fail(`Tableau showed its sign-in page instead of the app (${signIn.url().split('?')[0]})`);
    for (const f of page.frames()) {
      const text = await f.locator('body').innerText({ timeout: 1_000 }).catch(() => '');
      if (/Data App couldn.t load/i.test(text)) fail(`Tableau refused to load the Data App: ${text.trim().slice(0, 200)}`);
    }
    ready = await page.evaluate(() => (window as any).__vizReady === true);
    app = page.frames().find((f) => f.url().includes(APP_PATH));
    if (Date.now() > deadline) fail(ready ? 'the Data App frame never appeared; is this view a Data App?' : `the viz did not become interactive within ${timeoutMs} ms`);
    await page.waitForTimeout(500);
  }
  await app.waitForLoadState('load');
  await waitForData(app, timeoutMs);
  await page.waitForTimeout(settleMs);
  return app;
}

/** Runs in the page: <html data-app-state> has left "loading", or the word "Loading" has gone if the app doesn't set it. */
export function isSettled(): boolean {
  const state = document.documentElement.dataset.appState;
  const text = state ? '' : document.body?.innerText ?? '';
  return state ? state !== 'loading' : !!text.trim() && !/\bloading\b/i.test(text);
}

/** A loading skeleton passes the blank check, so wait for the app to say it has drawn its data. */
export async function waitForData(app: Frame, timeoutMs: number): Promise<void> {
  await app.waitForFunction(isSettled, undefined, { timeout: timeoutMs }).catch(() => fail(`the app was still loading its data after ${timeoutMs} ms`));
  if ((await app.evaluate(() => document.documentElement.dataset.appState)) === 'error') fail('the app reports an error state (data-app-state="error")');
}

/** Controls by button, tab or label (part of the name is enough), or by exact text. Can include hidden ones; callers want the first visible match. */
export function control(app: Frame, name: string): Locator {
  return app.getByRole('button', { name }).or(app.getByRole('tab', { name })).or(app.getByLabel(name)).or(app.getByText(name, { exact: true }));
}

/** Works the first visible match. With trial, only scroll to the control and check it can be used. */
export async function runStep(app: Frame, step: Step, trial = false, timeout = 10_000): Promise<void> {
  if ('key' in step) {
    if (trial) return;
    const page = app.page();
    // Until something in the app has focus, keys go to the embed page around it.
    if (await page.evaluate(() => document.activeElement === document.body)) await app.evaluate(() => window.focus());
    await page.keyboard.press(step.key);
    return;
  }
  const isField = 'select' in step || 'fill' in step;
  const name = 'select' in step ? step.select : 'fill' in step ? step.fill : 'tap' in step ? step.tap : 'hover' in step ? step.hover : step.click;
  const all = isField ? app.getByLabel(name) : control(app, name);
  const target = all.filter({ visible: true }).first(); // an unopened list can hold the same text earlier in the page
  try {
    await act(target, step, trial, timeout);
  } catch (err) {
    const hidden = (await target.count()) ? 0 : await all.count();
    throw hidden ? new Error(`only hidden elements match "${name}" (${hidden})`) : err;
  }
}

async function act(target: Locator, step: Exclude<Step, { key: string }>, trial: boolean, timeout: number): Promise<void> {
  const options = { timeout, trial };
  if ('select' in step || 'fill' in step) {
    if (trial) await target.scrollIntoViewIfNeeded({ timeout });
    else if ('select' in step) await target.selectOption({ label: step.value }, { timeout });
    else await target.fill(step.value, { timeout });
  } else {
    let position: { x: number; y: number } | undefined;
    if (step.at) {
      await target.waitFor({ timeout });
      const { width, height } = (await target.boundingBox())!;
      position = { x: Math.min(step.at[0] * width, width - 1), y: Math.min(step.at[1] * height, height - 1) };
    }
    if ('tap' in step) await target.tap({ ...options, position });
    else if ('hover' in step) await target.hover({ ...options, position });
    else await target.click({ ...options, position });
  }
}
