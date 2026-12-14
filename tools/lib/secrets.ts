// Scrubbing of secrets from anything the harness writes to disk (copied logs, error messages).

import { dotEnvSettings } from '../with-env.mjs';

/** Env vars whose values must never be written anywhere. */
export const SECRET_ENV_VARS = ['TABLEAU_PAT_VALUE', 'TABLEAU_CONNECTED_APP_SECRET_VALUE', 'ANTHROPIC_API_KEY'] as const;

const PATTERNS: RegExp[] = [
  /sk-ant-[A-Za-z0-9_-]{10,}/g, // Anthropic keys
  /("?X-Tableau-Auth"?\s*[:=]\s*"?)[^"\s,}]{8,}/gi, // Tableau session tokens in headers
  /("?personalAccessTokenSecret"?\s*[:=]\s*"?)[^"\s,}]{8,}/gi,
  /eyJ[\w-]{10,}(?:\.[\w-]*){0,2}/g, // JWTs, including ones cut short in error messages
  /(workgroup_session_id=)[^;\s"]{8,}/gi,
];

export function secretValues(env: NodeJS.ProcessEnv = process.env): string[] {
  const out: string[] = [];
  const values = SECRET_ENV_VARS.map((name) => env[name]);
  if (env === process.env) {
    // Hooks don't inherit .env, so its secrets have to be looked up here to be redacted from copied logs.
    try {
      const local = dotEnvSettings();
      values.push(...SECRET_ENV_VARS.map((name) => local[name]));
    } catch {
      /* incomplete .env: nothing signs in with it either */
    }
  }
  for (const v of values) {
    if (v && v.length >= 6) {
      out.push(v);
      const escaped = JSON.stringify(v).slice(1, -1); // as it appears inside JSONL strings
      if (escaped !== v) out.push(escaped);
    }
  }
  return out;
}

/** Replace secret env values and secret-looking strings with [REDACTED]. */
export function scrub(text: string, extraSecrets: string[] = [], env: NodeJS.ProcessEnv = process.env): string {
  let out = text;
  for (const s of [...secretValues(env), ...extraSecrets.filter((s) => s && s.length >= 6)]) {
    out = out.split(s).join('[REDACTED]');
  }
  for (const re of PATTERNS) {
    out = out.replace(re, (_m, prefix?: string) => `${typeof prefix === 'string' ? prefix : ''}[REDACTED]`);
  }
  return out;
}
