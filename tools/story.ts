// The Svelte way to build an app: Svelte 5, D3 and SveltePlot on top of the story kit, built into one plain script, because a
// Data App's sandbox refuses ES modules. How to use it: .claude/skills/svelte-story/SKILL.md.
//   npx tsx tools/story.ts install --run <run-id>   app/<App Name>/story/ from tools/app/svelte/, and its tags in index.html
//   npx tsx tools/story.ts build --run <run-id>     story/ -> content/src/story.js and story.css
// story/ sits outside Packages/, so it is saved with each loop but never shipped. The checks rebuild it when it has changed.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { runMain } from './lib/cli.ts';
import { contentDir } from './lib/content-dir.ts';
import { RUN_ID_RE } from './lib/run-folder.ts';
import { storyDir, storyFiles, storySources } from './lib/story-source.ts';
import { svelteFaults } from './lib/svelte-faults.ts';

const TEMPLATE = fileURLToPath(new URL('app/svelte/', import.meta.url));
const DASHBOARD = fileURLToPath(new URL('app/svelte-dash/', import.meta.url)); // its lib/ is the story's
const STAMP = /^\/\* story ([0-9a-f]{16}) \*\//;

const sourceHash = (story: string) => {
  const h = createHash('sha256');
  for (const f of storySources(story)) {
    const bytes = fs.readFileSync(path.join(story, f));
    h.update(`${f}\0`).update(bytes.includes(0) ? bytes : bytes.toString('utf8').replace(/\r\n/g, '\n')).update('\0'); // a picture as it is, text whatever its line ends
  }
  return h.digest('hex').slice(0, 16);
};

/** Has story/ changed since story.js was built? False for an app without one. */
export function storyStale(content: string): boolean {
  const story = storyDir(content);
  if (!story) return false;
  const out = path.join(content, 'src', 'story.js');
  return !fs.existsSync(out) || STAMP.exec(fs.readFileSync(out, 'utf8'))?.[1] !== sourceHash(story);
}

const LONGEST = 150;

/** What makes story/ hard for a person to find their way in. lib/ is the harness's, so it is left out. */
export function hardToFollow(story: string): string[] {
  const readme = path.join(story, 'README.md');
  const map = fs.existsSync(readme) ? fs.readFileSync(readme, 'utf8') : null;
  const own = storyFiles(story).filter((f) => !f.startsWith('lib/') && f !== 'main.js');
  return [
    ...(map === null ? ['README.md is missing: say which file to open for which change'] : own.filter((f) => !map.includes(`\`${f}\``)).map((f) => `README.md does not say what ${f} is for`)),
    ...own.flatMap((f) => {
      const lines = fs.readFileSync(path.join(story, f), 'utf8').trimEnd().split('\n').length;
      return lines > LONGEST ? [`${f} is ${lines} lines, over ${LONGEST}: split it by job`] : [];
    }),
  ];
}

/** Build it if it changed. Throws what the compiler said. */
export function freshStory(content: string): void {
  if (!storyStale(content)) return;
  const r = spawnSync(process.execPath, ['--import', 'tsx', fileURLToPath(import.meta.url), 'build', '--content', content], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`story/ does not build:\n${`${r.stdout}${r.stderr}`.trim()}`);
}

export function installStory(content: string, dashboard = false): string {
  const story = path.resolve(content, '..', '..', '..', 'story');
  const first = !fs.existsSync(story);
  // The app's own files are never overwritten; lib/ is the harness's.
  if (first) fs.cpSync(dashboard ? DASHBOARD : TEMPLATE, story, { recursive: true });
  fs.cpSync(path.join(TEMPLATE, 'lib'), path.join(story, 'lib'), { recursive: true });
  const file = path.join(content, 'index.html');
  let html = fs.readFileSync(file, 'utf8');
  if (!html.includes('src/kit.js')) throw new Error("index.html doesn't load src/kit.js: run kit.ts install first");
  // From the first moment, so no check takes the title screen for a finished page. main.js or dataLayer.js moves it on.
  if (!/<html\b[^>]*data-app-state/i.test(html)) html = html.replace(/<html\b/i, '<html data-app-state="loading"');
  if (!html.includes('id="app"')) html = html.replace(/<body([^>]*)>/i, '<body$1>\n  <main id="app"></main>');
  if (!html.includes('src/story.css')) html = html.replace(/<\/head>/i, '  <link rel="stylesheet" href="src/story.css">\n</head>');
  if (!html.includes('src/story.js')) html = html.replace('<script src="src/kit.js"></script>', '<script src="src/kit.js"></script>\n  <script src="src/story.js"></script>');
  fs.writeFileSync(file, html);
  return `${first ? 'installed story/ (what is where: story/README.md)' : 'updated story/lib/'}. Write the app there, not in content/src/. How to use it: .claude/skills/svelte-story/SKILL.md`;
}

export async function buildStory(content: string): Promise<string> {
  const story = storyDir(content);
  if (!story) throw new Error('this app has no story/: run story.ts install first');
  const [{ build }, { svelte }] = await Promise.all([import('vite'), import('@sveltejs/vite-plugin-svelte')]);
  const hash = sourceHash(story);
  const warnings: string[] = [];
  const out = await build({
    configFile: false, root: story, publicDir: false, logLevel: 'silent',
    plugins: [svelte({ configFile: false, onwarn: (w) => { warnings.push(`${path.relative(story, w.filename ?? '')}:${w.start?.line ?? '?'} ${w.message.split('\n')[0]}`); } })],
    define: { 'process.env.NODE_ENV': '"production"' },
    build: { write: false, target: 'es2022', lib: { entry: path.join(story, 'main.js'), formats: ['iife'], name: 'Story', fileName: () => 'story.js', cssFileName: 'story' } },
  });
  const files = (Array.isArray(out) ? out : [out]).flatMap((o) => ('output' in o ? o.output : []));
  const js = files.find((f) => f.type === 'chunk');
  const css = files.find((f) => f.type === 'asset' && f.fileName.endsWith('.css'));
  if (js?.type !== 'chunk') throw new Error('the build made no script');
  const faults = storyFiles(story).filter((f) => f.endsWith('.svelte') && !f.startsWith('lib/')).flatMap((f) => svelteFaults(fs.readFileSync(path.join(story, f), 'utf8')).map((said) => `${f}:${said}`));
  fs.writeFileSync(path.join(content, 'src', 'story.css'), css?.type === 'asset' ? css.source : '');
  fs.writeFileSync(path.join(content, 'src', 'story.js'), `/* story ${hash} */\n${js.code}`);
  return [`built src/story.js, ${Math.round(js.code.length / 1024)} KB`, ...warnings, ...faults, ...hardToFollow(story)].join('\n');
}

runMain(import.meta.url, async () => {
  const { values: a, positionals: [command, ...rest] } = parseArgs({ allowPositionals: true, options: { run: { type: 'string' }, content: { type: 'string' } } });
  if (rest.length || !['install', 'build'].includes(command) || (!a.content && !(a.run && RUN_ID_RE.test(a.run)))) throw new Error('usage: story.ts install|build --run <run-id>');
  const content = a.content ?? contentDir(path.join('runs', a.run!));
  return command === 'install' ? installStory(content) : buildStory(content);
});
