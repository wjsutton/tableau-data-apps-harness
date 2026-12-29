// The source of an app built with Svelte (tools/story.ts): app/<App Name>/story/, beside Packages/. In its own file so that the
// checks can read it without loading the build.
import * as fs from 'node:fs';
import * as path from 'node:path';

export const BUNDLE = 'src/story.js';

/** story/ of the app whose content/ this is, or null: a plain app has none. */
export function storyDir(content: string): string | null {
  const dir = path.resolve(content, '..', '..', '..', 'story');
  return fs.existsSync(path.join(dir, 'main.js')) ? dir : null;
}

/** Every file the build may read: data and pictures too, but not notes such as README.md. */
export const storySources = (story: string) => fs.readdirSync(story, { recursive: true, encoding: 'utf8' }).map((f) => f.replaceAll('\\', '/')).filter((f) => !/(^|\/)\.|\.md$/.test(f) && fs.statSync(path.join(story, f)).isFile()).sort();

/** The files a person writes. */
export const storyFiles = (story: string) => storySources(story).filter((f) => /\.(svelte|m?js|css)$/.test(f));

/** The scripts of a .svelte file, each on its own lines, so that line numbers match. */
export function scriptsOf(name: string, text: string): string {
  if (!name.endsWith('.svelte')) return text;
  const blank = (s: string) => s.replace(/[^\n]/g, ' ');
  let out = '', at = 0;
  for (const m of text.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script>/gi)) {
    const start = m.index + m[1].length;
    out += blank(text.slice(at, start)) + m[2];
    at = start + m[2].length;
  }
  return out + blank(text.slice(at));
}
