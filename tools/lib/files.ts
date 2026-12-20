// Reads files that may be missing, or cut short when a run was killed, and writes JSON the way the run folder keeps it.
import * as fs from 'node:fs';

/** The text, or null if there is no such file. */
export const readText = (file: string): string | null => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);

/** Parsed JSON, or null if the file is missing or broken. */
export function readJson(file: string): any {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

export const writeJson = (file: string, value: unknown): void => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');

/** The values in JSON Lines text, one at a time, without its blank and broken lines. */
export function* parseLines(text: string): Generator<any> {
  for (const line of text.split('\n')) {
    let value: unknown;
    try {
      value = JSON.parse(line);
    } catch {
      continue;
    }
    yield value;
  }
}

/** The values in a .jsonl file. None if it is missing. */
export const readLines = (file: string): any[] => [...parseLines(readText(file) ?? '')];
