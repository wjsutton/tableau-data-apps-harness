// Shoot a concept sketch: every story step, desktop and phone, so it can be judged as pictures.
//   npx tsx tools/sketch.ts --run <run-id> --concept <letter>
// Reads runs/<id>/concepts/<letter>/sketch.html, with the kit beside it (../kit.css, ../kit.js work too) and the concept's own fonts.css, and writes shots/.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { fail, runMain } from './lib/cli.ts';
import { DESKTOP, PHONE_APP } from './lib/phone.ts';
import { runFolder } from './lib/run-folder.ts';
import { storyShots } from './lib/story-shots.ts';

const KIT = fileURLToPath(new URL('app/kit/', import.meta.url));

runMain(import.meta.url, async () => {
  const { values: a } = parseArgs({ options: { run: { type: 'string' }, concept: { type: 'string' } } });
  if (!/^[a-z]$/.test(a.concept ?? '')) fail('usage: sketch.ts --run <run-id> --concept <letter>');
  const dir = path.join(runFolder(a.run), 'concepts', a.concept!);
  const file = path.join(dir, 'sketch.html');
  if (!fs.existsSync(file)) fail(`no ${file}`);
  const out = path.join(dir, 'shots');
  fs.rmSync(out, { recursive: true, force: true });
  const browser = await chromium.launch();
  const lines: string[] = [];
  try {
    await Promise.all((['desktop', 'phone'] as const).map(async (device) => {
      const context = await browser.newContext(device === 'phone' ? PHONE_APP : { viewport: DESKTOP });
      const page = await context.newPage();
      page.on('pageerror', (e) => lines.push(`${device}: ${e.message}`));
      await page.route('**/*', (r) => {
        const name = path.basename(new URL(r.request().url()).pathname);
        if (name === 'sketch.html') return r.fulfill({ contentType: 'text/html', body: fs.readFileSync(file) });
        if (/^kit\.(js|css)$/.test(name)) return r.fulfill({ contentType: name.endsWith('js') ? 'text/javascript' : 'text/css', body: fs.readFileSync(path.join(KIT, name)) });
        if (name === 'fonts.css' && fs.existsSync(path.join(dir, name))) return r.fulfill({ contentType: 'text/css', body: fs.readFileSync(path.join(dir, name)) });
        return r.fulfill({ status: 404 });
      });
      await page.goto('http://sketch.localhost/sketch.html');
      await page.waitForTimeout(1200);
      const shots = await storyShots(page, page.mainFrame(), out, device);
      lines.push(`${device}: ${shots.length} pictures`);
    }));
  } finally {
    await browser.close();
  }
  return `${lines.join('\n')}\nin ${out.replaceAll('\\', '/')}`;
});
