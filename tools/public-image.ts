// Save a Tableau Public view for critique: the whole view in readable tiles, then the live view after chosen interactions.
// The Tableau Public MCP's get_workbook_image caps height at 2400px, which makes tall vizzes illegible.
//   npx tsx tools/public-image.ts --viz <Tableau Public URL> --out runs/<id>/references/original
//       [--states states.json]
// Without --states: writes <out>/full.png, <out>/tile-01.png ... (top to bottom, each at most 1000px high) and manifest.json.
// With --states: opens the live view, writes <out>/state-<name>.png for each entry and adds them to manifest.json.
// Each entry starts from a fresh load; after one that fails, the rest aren't tried. A target is [x, y] in full.png pixels, or text on the page:
//   [{"name": "tooltip", "steps": [{"hover": [500, 900]}]},
//    {"name": "women", "steps": [{"click": [790, 565]}, {"click": "Female"}]}]
// The image is up to 1000px of the view around the last [x, y]. "changed": false in the manifest means it looks the same as before.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { chromium, type Page } from 'playwright';
import { PNG } from 'pngjs';
import { checkPng, type BlankCheck } from './lib/blank-check.ts';

const TILE_HEIGHT = 1000;
const TIMEOUT_MS = 90_000;

type Target = string | [number, number];
type Step = { click: Target } | { hover: Target };
export interface State { name: string; steps: Step[] }
interface Entry { file: string; method: 'view-image' | 'playwright'; filters: Step[] | null; blank_check: BlankCheck; changed?: boolean }

const isTarget = (t: unknown): t is Target =>
  (typeof t === 'string' && t.trim() !== '') || (Array.isArray(t) && t.length === 2 && t.every((n) => typeof n === 'number' && n >= 0));

/** The workbook and view in a Tableau Public URL: /app/profile/<author>/viz/<workbook>/<view>, /views/... or /vizhome/... */
export function parseVizUrl(url: string): { workbook: string; view: string } {
  const u = new URL(url);
  const m = `${u.pathname}${u.hash}`.match(/\/(?:viz|views|vizhome)\/([^/?#]+)\/([^/?#]+)/);
  if (u.hostname !== 'public.tableau.com' || !m) throw new Error(`not a Tableau Public viz URL: ${url}`);
  return { workbook: decodeURIComponent(m[1]), view: decodeURIComponent(m[2]) };
}

/** The view's own address. Its name comes from the URL: the title as shown ("USA 2012 ...", with spaces) never loads. */
export function viewUrl(viz: string): string {
  const { workbook, view } = parseVizUrl(viz);
  return `https://public.tableau.com/views/${encodeURIComponent(workbook)}/${encodeURIComponent(view)}`;
}

export function parseStates(json: string): State[] {
  const list: unknown = JSON.parse(json);
  if (!Array.isArray(list) || !list.length) throw new Error('--states must be a JSON array with at least one entry');
  const names = new Set<string>();
  return list.map((e, i) => {
    const steps = e?.steps;
    const ok = Array.isArray(steps) && steps.length > 0 && steps.every((s) => s && Object.keys(s).length === 1 && isTarget(s.click ?? s.hover));
    if (typeof e?.name !== 'string' || !ok) throw new Error(`--states entry ${i} needs a "name" and "steps", each {"click"|"hover": [x, y] or "text"}`);
    const name = e.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (!name || names.has(name)) throw new Error(`--states entry ${i} needs a name that is not already used`);
    names.add(name);
    return { name, steps };
  });
}

/** Wait until the page has looked the same for 4.5 s: a chart inside a tooltip is a still grey box for the first 2 s or so. */
async function settled(page: Page): Promise<Buffer> {
  let last = await page.screenshot();
  let same = 0;
  for (const end = Date.now() + 30_000; Date.now() < end; ) {
    await page.waitForTimeout(1500);
    const now = await page.screenshot();
    same = now.equals(last) ? same + 1 : 0;
    if (same === 3) return now;
    last = now;
  }
  return last;
}

function crop(buf: Buffer, top: number): Buffer {
  const img = PNG.sync.read(buf);
  const height = Math.min(TILE_HEIGHT, img.height);
  const y = Math.max(0, Math.min(Math.round(top), img.height - height));
  const out = new PNG({ width: img.width, height });
  PNG.bitblt(img, out, 0, y, img.width, height, 0, 0);
  return PNG.sync.write(out);
}

export async function saveImage(view: string, out: string): Promise<void> {
  const url = `${view}.png?:display_static_image=y&:showVizHome=n`;
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const img = PNG.sync.read(buf);

  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'full.png'), buf);
  const manifest: Entry[] = [];
  for (let y = 0; y < img.height; y += TILE_HEIGHT) {
    const tile = new PNG({ width: img.width, height: Math.min(TILE_HEIGHT, img.height - y) });
    PNG.bitblt(img, tile, 0, y, img.width, tile.height, 0, 0);
    const file = `tile-${String(manifest.length + 1).padStart(2, '0')}.png`;
    const png = PNG.sync.write(tile);
    fs.writeFileSync(path.join(out, file), png);
    manifest.push({ file, method: 'view-image', filters: null, blank_check: checkPng(png) });
  }
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`${img.width}x${img.height}, ${manifest.length} tile(s) in ${out}`);
}

/** Returns how many states failed, those not tried included. */
export async function saveStates(view: string, out: string, states: State[]): Promise<number> {
  const manifestPath = path.join(out, 'manifest.json');
  if (!fs.existsSync(manifestPath)) throw new Error(`no manifest.json in ${out}: run this without --states first`);
  const manifest: Entry[] = JSON.parse(fs.readFileSync(manifestPath, 'utf8')).filter((e: Entry) => !e.filters);
  const { width, height } = PNG.sync.read(fs.readFileSync(path.join(out, 'full.png')));
  const browser = await chromium.launch();
  let failed = 0;
  try {
    for (const [i, { name, steps }] of states.entries()) {
      // As tall as the whole view, so nothing scrolls and full.png pixels are page pixels. The extra width leaves room for tooltips.
      const page = await browser.newPage({ viewport: { width: width + 100, height } });
      page.setDefaultTimeout(15_000);
      let loaded = false;
      try {
        await page.goto(`${view}?:embed=y&:showVizHome=n&:toolbar=n&:tabs=n`, { waitUntil: 'load', timeout: TIMEOUT_MS });
        await page.locator('.tab-zone').first().waitFor({ state: 'attached', timeout: TIMEOUT_MS });
        loaded = true;
        const before = await settled(page);
        let y = 0;
        let after = before;
        for (const step of steps) {
          const [act, target] = 'click' in step ? (['click', step.click] as const) : (['hover', step.hover] as const);
          if (typeof target === 'string') await page.getByText(target, { exact: true }).locator('visible=true').first()[act]();
          else {
            y = target[1];
            await page.mouse.move(target[0], target[1], { steps: 5 });
            if (act === 'click') await page.mouse.click(target[0], target[1]);
          }
          after = await settled(page);
        }
        const png = crop(after, y - TILE_HEIGHT / 2);
        const file = `state-${name}.png`;
        fs.writeFileSync(path.join(out, file), png);
        manifest.push({ file, method: 'playwright', filters: steps, blank_check: checkPng(png), changed: !after.equals(before) });
        console.log(`${file}${after.equals(before) ? ' (nothing changed)' : ''}`);
      } catch (err) {
        failed++;
        console.error(`${name}: ${(err as Error).message.split('\n')[0]}`);
        if (!loaded) { // each would wait up to 90 s for the same view
          failed += states.length - i - 1;
          console.error(`the live view didn't load, so no more states were tried (${failed} of ${states.length} failed): ${view}`);
          break;
        }
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  return failed;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values: a } = parseArgs({
    options: { viz: { type: 'string' }, out: { type: 'string' }, states: { type: 'string' } },
  });
  if (!a.viz || !a.out) throw new Error('needs --viz <Tableau Public URL> and --out');
  const view = viewUrl(a.viz);
  if (a.states) process.exitCode = (await saveStates(view, a.out, parseStates(fs.readFileSync(a.states, 'utf8')))) ? 1 : 0;
  else await saveImage(view, a.out);
}
