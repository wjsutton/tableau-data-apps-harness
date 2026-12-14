#!/usr/bin/env node
// Scans the added lines of a unified diff for secrets.
// Usage: git diff --unified=0 BASE...HEAD | node scripts/ci/secrets-scan.mjs
// Exit 1 when anything is found. Matched values are never printed in full.
import { fileURLToPath } from 'node:url';

export const PATTERNS = [
  { id: 'anthropic-api-key', re: /sk-ant-(?:api|admin|oat)\d{0,2}-[A-Za-z0-9_-]{20,}/ },
  { id: 'anthropic-key-generic', re: /sk-ant-[A-Za-z0-9_-]{30,}/ },
  // Tableau PAT secret: base64 part (ends ==) + ':' + 32 alphanumerics
  { id: 'tableau-pat-secret', re: /[A-Za-z0-9+/]{20,24}={1,2}:[A-Za-z0-9]{30,34}/ },
  { id: 'tableau-secret-assignment', re: /(?:personalAccessTokenSecret|pat_secret|PAT_VALUE|CONNECTED_APP_SECRET_VALUE)["']?\s*[:=]\s*["']?(?!\$|<|\*{3}|\{\{)[^\s"'`]{12,}/i },
  { id: 'jwt', re: /\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/ }, // Tableau embed tokens
  { id: 'github-token', re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})/ },
  { id: 'aws-access-key', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { id: 'slack-token', re: /\bxox[abposr]-[A-Za-z0-9-]{10,}/ },
  { id: 'private-key', re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY( BLOCK)?-----/ },
  { id: 'openai-key', re: /\bsk-(?:proj-)?[A-Za-z0-9]{32,}\b/ },
  { id: 'google-api-key', re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
];

// Lines that reference a secret rather than contain one.
const ALLOW = [/\$\{\{\s*secrets\./, /secrets-scan:\s*allow/];

/** @returns {{file:string,line:number,id:string,preview:string}[]} */
export function scanDiff(diff) {
  const findings = [];
  let file = null;
  let lineNo = 0;
  for (const raw of diff.split(/\r?\n/)) {
    if (raw.startsWith('+++ ')) { file = raw.slice(4).replace(/^b\//, ''); continue; }
    if (raw.startsWith('@@')) {
      const m = raw.match(/\+(\d+)/);
      lineNo = m ? Number(m[1]) - 1 : 0;
      continue;
    }
    if (raw.startsWith('+') && file && file !== '/dev/null') {
      lineNo++;
      const text = raw.slice(1);
      if (ALLOW.some((a) => a.test(text))) continue;
      for (const { id, re } of PATTERNS) {
        const m = text.match(re);
        if (m) {
          const v = m[0];
          findings.push({ file, line: lineNo, id, preview: `${v.slice(0, 6)}…(${v.length} chars)` });
          break;
        }
      }
    } else if (raw.startsWith(' ')) lineNo++;
  }
  return findings;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  const findings = scanDiff(Buffer.concat(chunks).toString('utf8'));
  for (const f of findings) {
    console.log(`::error file=${f.file},line=${f.line}::Possible secret (${f.id}): ${f.preview}`);
  }
  if (findings.length) {
    console.log(`\n${findings.length} possible secret(s) in the diff. Remove them, rotate the credential, and use repo/environment secrets instead.`);
    console.log('If a match is a false positive, add the comment "secrets-scan: allow" on that line.');
    process.exit(1);
  }
  console.log('No secrets found in added lines.');
}
