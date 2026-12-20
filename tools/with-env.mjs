// Local runs only: load Tableau settings from the repo's .env (gitignored), overriding the machine's own
// TABLEAU_* variables. Cloud runs have no .env and use the environment's secrets as they are.
// Accepts either naming: SERVER, SITE_NAME, PAT_NAME, PAT_VALUE or TABLEAU_SERVER, TABLEAU_SITE, ...
//   node tools/with-env.mjs <command> [args...]     (.mcp.json starts the tableau server this way)
//   node tools/with-env.mjs --export                prints them, secrets included, as shell exports. Only for
//                                                   .claude/hooks/load-env.sh: never run it by hand
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { isMain } from './lib/is-main.mjs';

const NAMES = [
  ['TABLEAU_SERVER', 'SERVER'],
  ['TABLEAU_SITE', 'SITE_NAME'],
  ['TABLEAU_PAT_NAME', 'PAT_NAME'],
  ['TABLEAU_PAT_VALUE', 'PAT_VALUE'],
];
const OPTIONAL = [
  ['TABLEAU_CONNECTED_APP_CLIENT_ID', 'CONNECTED_APP_CLIENT_ID'],
  ['TABLEAU_CONNECTED_APP_SECRET_ID', 'CONNECTED_APP_SECRET_ID'],
  ['TABLEAU_CONNECTED_APP_SECRET_VALUE', 'CONNECTED_APP_SECRET_VALUE'],
];
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Settings from .env under both names, or {} when there is no .env. The first four must be present, so a
 * partial file can never mix one site's token with another site's address.
 * @param {string} [file]
 * @returns {Record<string, string>}
 */
export function dotEnvSettings(file = path.join(ROOT, '.env')) {
  if (!fs.existsSync(file)) return {};
  const raw = parseEnv(fs.readFileSync(file, 'utf8'));
  /** @type {Record<string, string>} */
  const out = {};
  const missing = [];
  for (const [long, short] of NAMES) {
    const value = (raw[long] || raw[short] || '').trim();
    if (!value) missing.push(`${long} (or ${short})`);
    out[long] = out[short] = value;
  }
  for (const [long, short] of OPTIONAL) {
    const value = (raw[long] || raw[short] || '').trim();
    if (value) out[long] = value; // an absent key must not blank the same variable in the real environment
  }
  if (missing.length) throw new Error(`.env is missing ${missing.join(', ')}`);
  return out;
}

if (isMain(import.meta.url)) {
  const [command, ...args] = process.argv.slice(2);
  if (!command) throw new Error('usage: node tools/with-env.mjs <command> [args...]');
  if (command === '--export') {
    for (const [name, value] of Object.entries(dotEnvSettings()))
      if (name.startsWith('TABLEAU_')) console.log(`export ${name}='${value.replaceAll("'", "'\\''")}'`); // nothing is special inside single quotes
  } else {
    // npx is a .cmd file on Windows, which only runs through a shell.
    const child = spawn(command, args, { stdio: 'inherit', shell: process.platform === 'win32', env: { ...process.env, ...dotEnvSettings() } });
    child.on('error', (e) => { console.error(e.message); process.exit(1); });
    child.on('exit', (code) => process.exit(code ?? 1));
  }
}
