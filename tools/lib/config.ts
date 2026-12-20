// Reads the harness's thresholds from harness/config.yaml. scripts/ci checks that the file holds them.
import * as fs from 'node:fs';
import { parse } from 'yaml';

interface Config {
  pass_threshold: number;
  max_loops: number;
  gate_attempts: number;
  test_attempts: number;
  target_query_s: number;
  target_app_s: number;
}

export const readConfig = (): Config => parse(fs.readFileSync(new URL('../../harness/config.yaml', import.meta.url), 'utf8'));
