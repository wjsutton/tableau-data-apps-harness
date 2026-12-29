// Put the story kit into the app: src/kit.css and src/kit.js, loaded before the app's own styles and scripts. A new app also gets
// story/, to be written in Svelte (tools/story.ts). An app that already has a script of its own stays as it is.
//   npx tsx tools/kit.ts install --run <run-id> [--plain] [--form dashboard]   --plain: a new app in plain JavaScript, without story/
// Run it after `data-layer.ts install`. Running it again updates the kit and changes nothing else. How to use it: harness/kit.md.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { STUB } from './data-layer.ts';
import { runMain } from './lib/cli.ts';
import { contentDir } from './lib/content-dir.ts';
import { RUN_ID_RE } from './lib/run-folder.ts';
import { storyDir } from './lib/story-source.ts';
import { installStory } from './story.ts';

const KIT = fileURLToPath(new URL('app/kit/', import.meta.url));

export function installKit(content: string): string {
  fs.mkdirSync(path.join(content, 'src'), { recursive: true });
  for (const f of ['kit.css', 'kit.js']) fs.writeFileSync(path.join(content, 'src', f), fs.readFileSync(path.join(KIT, f), 'utf8').replace(/\r\n/g, '\n'));
  const file = path.join(content, 'index.html');
  let html = fs.readFileSync(file, 'utf8');
  if (!html.includes('src/kit.css')) {
    const link = '<link rel="stylesheet" href="src/kit.css">';
    // Before the app's own stylesheet, so its tokens win.
    html = /<link\b[^>]*stylesheet/i.test(html) ? html.replace(/<link\b[^>]*stylesheet/i, (m) => `${link}\n  ${m}`) : html.replace(/<\/head>/i, `  ${link}\n</head>`);
  }
  if (!html.includes('src/kit.js')) {
    const after = /<script\b[^>]*src\s*=\s*["'](?:\.\/)?src\/dataLayer\.js["'][^>]*><\/script>/i;
    if (!after.test(html)) throw new Error("index.html doesn't load src/dataLayer.js: run data-layer.ts install first");
    html = html.replace(after, (m) => `${m}\n  <script src="src/kit.js"></script>`);
  }
  fs.writeFileSync(file, html);
  return 'installed src/kit.css and src/kit.js. How to use it: harness/kit.md';
}

const NOT_THE_APPS = /(^|\/)(tableau\.extensions[^/]*|queries|dataLayer|kit)\.js$/;
const code = (js: string) => js.replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/[^\n]*/g, '$1').trim();

/** The scripts of index.html that are the app's own, and whether each holds any code yet. */
function ownScripts(content: string) {
  const html = fs.readFileSync(path.join(content, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].flatMap(([tag, attributes, inline]) => {
    const src = attributes.match(/\bsrc\s*=\s*["']?([^"'\s>]+)/i)?.[1].replace(/^\.\//, '');
    if (src && NOT_THE_APPS.test(src)) return [];
    const file = src && path.join(content, src);
    const text = file ? (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '') : inline;
    return [{ tag, file, text, written: code(text) !== '' }];
  });
}

/** The kit and, for a new app, story/. An app with code of its own and no story/ was made in plain JavaScript and stays so. */
export function installApp(content: string, plain = false, dashboard = false): string {
  const said = [installKit(content)];
  const own = ownScripts(content);
  if (storyDir(content)) said.push(installStory(content));
  else if (plain || own.some((s) => s.written)) said.push('plain JavaScript, no story/. The page to start from: tools/app/kit/starter.html, or starter-dashboard.html');
  else {
    // story.js takes the place of the stub that data-layer.ts left.
    for (const s of own.filter((o) => o.file && o.text.replace(/\r\n/g, '\n') === STUB)) {
      const page = path.join(content, 'index.html');
      fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replace(s.tag, ''));
      fs.rmSync(s.file!);
    }
    said.push(installStory(content, dashboard));
  }
  return said.join('\n');
}

runMain(import.meta.url, () => {
  const { values: a, positionals } = parseArgs({ allowPositionals: true, options: { run: { type: 'string' }, plain: { type: 'boolean' }, form: { type: 'string', default: 'story' } } });
  if (positionals.join() !== 'install' || !a.run || !RUN_ID_RE.test(a.run) || !['story', 'dashboard'].includes(a.form)) throw new Error('usage: kit.ts install --run <run-id> [--plain] [--form dashboard]');
  return installApp(contentDir(path.join('runs', a.run)), a.plain, a.form === 'dashboard');
});
