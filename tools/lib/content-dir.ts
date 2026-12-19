// Where a run keeps its app. In its own file so that data-layer.ts and local-app.ts needn't import each other.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fail } from './embed-session.ts';

/** The folder holding the app's index.html: app/<App Name>/Packages/<id>/content. */
export function contentDir(runDir: string): string {
  // fs.globSync needs Node 22; the harness supports 20.12, so walk the folders.
  const dirs = (d: string) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : []);
  const found: string[] = [];
  for (const app of dirs(path.join(runDir, 'app')))
    for (const pkg of dirs(path.join(runDir, 'app', app, 'Packages'))) {
      const index = path.join('app', app, 'Packages', pkg, 'content', 'index.html');
      if (fs.existsSync(path.join(runDir, index))) found.push(index);
    }
  if (found.length !== 1) fail(`expected one app/<App Name>/Packages/<id>/content/index.html in the run folder, found ${found.length}`);
  return path.dirname(path.join(runDir, found[0]));
}
