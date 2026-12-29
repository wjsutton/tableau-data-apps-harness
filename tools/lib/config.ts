// Reads the harness's thresholds from harness/config.yaml. scripts/ci checks that the file holds them.
import * as fs from 'node:fs';
import { parse } from 'yaml';

interface Config {
  pass_threshold: number;
  max_loops: number;
  local_loops: number;
  live_smoke?: string | boolean;
  gate_attempts: number;
  test_attempts: number;
  score_noise: number;
  target_query_s: number;
  target_app_s: number;
}

export const readConfig = (): Config => parse(fs.readFileSync(new URL('../../harness/config.yaml', import.meta.url), 'utf8'));

/** Loop 01 when it is a local loop with a live smoke: published and tested live once, though its work is the app in its local pictures. */
export function isSmokeLoop(loop: string): boolean {
  const { live_smoke, local_loops } = readConfig();
  return loop === '01' && local_loops > 0 && [true, 'on'].includes(live_smoke ?? false);
}
