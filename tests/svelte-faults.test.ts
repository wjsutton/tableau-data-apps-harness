import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { svelteFaults } from '../tools/lib/svelte-faults.ts';

const script = (js: string, markup = '<b>x</b>') => svelteFaults(`<script>\n${js}\n</script>\n${markup}`);

test('each fault that compiles in silence is named, with its line', () => {
  for (const [js, markup, said] of [
    ['let n = $state(1);\nconst twice = $derived(() => n * 2);', undefined, /^3 \$derived is given a function/],
    ['let seen = $state(new Map());', undefined, /^2 a Map in \$state .* SvelteMap/],
    ['let { rows } = $props();', '{#each rows as r}<i>{r}</i>{/each}', /^4 \{#each\} has no key/],
    ['let n = $state(1);\nlet twice = $state(0);\n$effect(() => { twice = n * 2; });', undefined, /^4 "twice" only follows other values/],
    ['let n = $state(0);\n$effect(() => { n = n + 1; });', undefined, /^3 this \$effect changes "n", which it also reads/],
    ['let n = $state(0);\n$effect(() => { n += 1; });', undefined, /never stops/],
  ] as [string, string | undefined, RegExp][]) {
    const faults = script(js, markup);
    assert.equal(faults.length, 1, js);
    assert.match(faults[0], said);
  }
});

test('the nearest right way is left alone', () => {
  assert.deepEqual(script('let { rows } = $props();\nlet n = $state(1);\nconst twice = $derived(n * 2);\nconst most = $derived.by(() => { return n; });', '{#each rows as r (r)}<i>{r}</i>{/each}{#each { length: 3 }, i}<i>{i}</i>{/each}'), []);
  assert.deepEqual(script('const at = new Map();\nlet picked = $state.raw(null);\nlet el = $state();\nlet width = $state(0);\n$effect(() => { const watch = new ResizeObserver(() => { width = el.clientWidth; }); watch.observe(el); return () => watch.disconnect(); });'), []);
});

test('no false alarm in the harness\'s own Svelte or in runs 004 and 005', () => {
  const files = ['tools/app', 'runs/2026-12-29-004-measles-came-back/app', 'runs/2026-12-30-005-clint-eastwood-career/app'].flatMap((d) => (fs.readdirSync(d, { recursive: true }) as string[]).filter((f) => f.endsWith('.svelte')).map((f) => path.join(d, f)));
  assert.ok(files.length > 15);
  for (const f of files) assert.deepEqual(svelteFaults(fs.readFileSync(f, 'utf8')), [], f);
});
