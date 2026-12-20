// Turn every .svg in a folder into a .png beside it, so an agent can look at it.
//   npx tsx tools/svg-png.ts <folder>
import * as fs from 'node:fs';
import * as path from 'node:path';
import { chromium } from 'playwright';
import { runMain } from './lib/cli.ts';

/** Returns the images written. Throws, naming the file, if one isn't a drawing with a size. */
export async function svgToPng(dir: string): Promise<string[]> {
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.svg'));
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext({ javaScriptEnabled: false, offline: true })).newPage();
    const written: string[] = [];
    for (const file of files) {
      await page.setContent(`<body style="margin:0;background:#fff">${fs.readFileSync(path.join(dir, file), 'utf8').replace(/^\s*<\?xml[^>]*>/, '')}`);
      const svg = page.locator('svg').first();
      if (!(await svg.count()) || !(await svg.boundingBox())?.height) throw new Error(`${file} has no <svg> with a size`);
      const png = file.replace(/\.svg$/, '.png');
      await svg.screenshot({ path: path.join(dir, png) });
      written.push(png);
    }
    return written;
  } finally {
    await browser.close();
  }
}

runMain(import.meta.url, async () => {
  if (!process.argv[2]) throw new Error('usage: svg-png.ts <folder>');
  const written = await svgToPng(process.argv[2]);
  return `${written.length} image(s): ${written.join(', ')}`;
});
