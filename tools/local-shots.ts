// The Critic's and Art Director's pictures of a loop that isn't published: the app in app/ on the run's own data, one picture per
// story beat (desktop and phone), then the critic set of interactions.json with its checks. Same folder and manifest as screenshot.ts.
//   npx tsx tools/local-shots.ts --run <run-id> --loop NN
// Exit codes: 0 ok; 1 error; 3 a check failed (images are written). It can't show speed, or what only happens inside Tableau.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { syncQueries } from './data-layer.ts';
import { freshStory } from './story.ts';
import { fail, runMain } from './lib/cli.ts';
import { contentDir } from './lib/content-dir.ts';
import { appHash } from './lib/queries.ts';
import { ariaTree, layoutWarnings, PHONE_APP } from './lib/phone.ts';
import { runFolder } from './lib/run-folder.ts';
import { storyShots } from './lib/story-shots.ts';
import { tryApp, withApp } from './local-app.ts';
import { LOCAL } from './tested-check.ts';
import { criticSet, readFiltersFile, type Shot } from './screenshot.ts';

runMain(import.meta.url, async () => {
  const { values: a } = parseArgs({ options: { run: { type: 'string' }, loop: { type: 'string' } } });
  if (!/^\d\d$/.test(a.loop ?? '')) fail('usage: local-shots.ts --run <run-id> --loop <NN>');
  const runDir = runFolder(a.run);
  const content = contentDir(runDir);
  freshStory(content);
  syncQueries(content);
  const tests = path.join(runDir, 'interactions.json');
  const states: Shot[] = fs.existsSync(tests) ? criticSet(readFiltersFile(tests)) : [];
  const shots: Shot[] = [{ name: 'desktop', steps: [] }, { name: 'phone', steps: [], device: 'phone' }, ...states];
  const outDir = path.join(runDir, 'screenshots', `loop-${a.loop}`);
  const at = () => new Date().toISOString();
  const beats: any[] = [];
  const extra = new Map<string, object>();
  return withApp(runDir, content, { tool: 'local-shots', loop: a.loop, say: console.log }, async (app) => {
    const results = await tryApp({
      ...app, shots, parallel: 4, outDir,
      onShot: async (page, shot, checks) => {
        if (!['desktop', 'phone'].includes(shot.name)) return;
        const device = shot.device ? 'phone' : 'desktop';
        const aria = `${device}.aria.yml`;
        fs.writeFileSync(path.join(outDir, aria), await ariaTree(page.mainFrame()));
        const warnings = shot.device ? await layoutWarnings(page.mainFrame(), PHONE_APP.viewport.width) : [];
        const taken = await storyShots(page, page.mainFrame(), outDir, device);
        beats.push(...taken.map((t, i) => ({ file: t.file, taken_at: at(), method: 'playwright', filters: null, blank_check: { ok: true }, what: t.what, checks: i ? [] : checks, ...(i ? {} : { aria }), ...(device === 'phone' ? { device, layout_warnings: i ? [] : warnings } : {}) })));
        extra.set(shot.name, {});
      },
    });
    // tryApp's own full-page image hides how a pinned chart reads, so the beats replace it.
    for (const f of ['desktop.png', 'phone.png']) fs.rmSync(path.join(outDir, f), { force: true });
    const still = results.filter((r) => r.file.startsWith('filter-')).map((r) => {
      const shot = shots.find((s) => `${s.name}.png` === r.file)!;
      return { file: r.file, taken_at: at(), method: 'playwright', filters: shot.steps, blank_check: { ok: true }, checks: r.checks, ...(shot.device ? { device: 'phone' } : {}) };
    });
    beats.sort((x, y) => x.file.localeCompare(y.file));
    const manifest = [...beats, ...still];
    fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 1));
    // No local.json for an app that didn't load, or a query that was refused: tested-check.ts would call its error page ready to judge.
    if (manifest.some((m) => m.checks.some((c: any) => !c.ok && (c.check?.loads_and_runs || c.check?.no_errors)))) fs.rmSync(path.join(outDir, LOCAL), { force: true });
    else fs.writeFileSync(path.join(outDir, LOCAL), JSON.stringify({ at: at(), app_hash: appHash(content) }));
    const failed = manifest.flatMap((m) => m.checks.filter((c: any) => !c.ok).map((c: any) => `failed in ${m.file}: ${JSON.stringify(c.check)}, found ${c.found}`));
    for (const f of failed) console.log(f);
    console.log(`${manifest.length} pictures in ${outDir.replaceAll('\\', '/')}: ${beats.length} story beats, ${still.length} states`);
    return failed.length ? 3 : 0;
  });
});
