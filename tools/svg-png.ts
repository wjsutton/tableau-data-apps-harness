// Turn every .svg in a folder into a .png beside it, so an agent can look at it.
//   npx tsx tools/svg-png.ts <folder>
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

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

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2];
  Promise.resolve(dir ?? Promise.reject(new Error('usage: svg-png.ts <folder>'))).then(svgToPng).then((w) => console.log(`${w.length} image(s): ${w.join(', ')}`)).catch((err: Error) => {
    console.error(`[svg-png] ${err.message}`);
    process.exitCode = 1;
  });
}
