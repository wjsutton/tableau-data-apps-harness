import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { FACES, fontsCss, installFonts } from '../tools/fonts.ts';
import { judgeFiles } from '../tools/style-check.ts';
import { tmpDir, useBrowser } from './helpers.ts';

const browser = useBrowser();

test('every face loads from the stylesheet alone, and carries its licence', async () => {
  const page = await browser().newPage();
  await page.route('**/*', (r) => r.abort());
  for (const f of FACES) {
    const css = fontsCss({ [f.for[0]]: f.name });
    assert.match(css, /SIL OPEN FONT LICENSE/);
    assert.match(css, /Copyright \d{4}/);
    assert.doesNotMatch(css, /with Reserved Font Name/, `${f.name} reserves its name, and the files here are cut down`);
    await page.setContent(`<style>${css}</style><p style="font:${f.weight.split(' ').at(-1)} 40px '${f.name}'">Caf\u00e9 1964</p>`);
    const loaded = await page.evaluate(async (name) => { await document.fonts.ready; return [...document.fonts].filter((x) => x.family.replace(/"/g, '') === name && x.status === 'loaded').length; }, f.name);
    assert.equal(loaded, 1, f.name);
  }
  await page.close();
});

test('the app gets them after the kit and before its own styles, once, and the style check skips the file', () => {
  const content = tmpDir('fonts-');
  fs.mkdirSync(path.join(content, 'src'));
  fs.writeFileSync(path.join(content, 'index.html'), '<head><link rel="stylesheet" href="src/kit.css">\n<link rel="stylesheet" href="src/styles.css"></head>');
  installFonts(content, { head: 'Oswald' });
  installFonts(content, { head: 'zilla slab', read: 'Inter', label: 'Oswald' });
  const html = fs.readFileSync(path.join(content, 'index.html'), 'utf8');
  assert.deepEqual(html.match(/src\/\w+\.css/g), ['src/kit.css', 'src/fonts.css', 'src/styles.css']);
  const css = fs.readFileSync(path.join(content, 'src', 'fonts.css'), 'utf8');
  assert.match(css, /--head: "Zilla Slab", Rockwell/);
  assert.match(css, /--label: "Oswald"/);
  assert.doesNotMatch(css, /--head: "Oswald"/);
  fs.appendFileSync(path.join(content, 'src', 'fonts.css'), 'a{height:5vh}');
  assert.deepEqual(judgeFiles(content), []);
  assert.throws(() => fontsCss({ read: 'Oswald' }), /not read/);
  assert.throws(() => fontsCss({ head: 'Papyrus' }), /There are: Zilla/);
  assert.throws(() => fontsCss({}), /at least one/);
});
