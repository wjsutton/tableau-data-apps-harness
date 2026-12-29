// The merged critiques of a run, critique-NN.json, and the fixes in them.
import * as fs from 'node:fs';

/** The loops before this one that have a critique, oldest first. A loop that failed to publish leaves none, so it isn't always the loop before. */
export const critiquedBefore = (runDir: string, loop: string): string[] =>
  fs.readdirSync(runDir).flatMap((f) => /^critique-(\d\d)\.json$/.exec(f)?.[1] ?? []).filter((l) => l < loop).sort();

/** The latest loop before this one with a critique: whose fixes this loop has to answer. Null if there is none. */
export const latestCritique = (runDir: string, loop: string): string | null => critiquedBefore(runDir, loop).at(-1) ?? null;

/** A fix and those that triage folded into it, under `also`. Each keeps its ID. */
export const unfold = (fix: any): any[] => [fix, ...(fix.also ?? [])];

/** The highest fix number used in these critiques, set aside and folded ones too. 0 if none. */
export const highestFix = (critiques: any[]): number =>
  Math.max(0, ...critiques.flatMap((c) => [...(c.fixes ?? []), ...(c.set_aside ?? [])].flatMap(unfold)).map((f: any) => Number(String(f.id).slice(1)) || 0));
