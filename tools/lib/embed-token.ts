// Signs the short-lived token that lets a headless browser open a Data App. Data Apps reject a PAT session
// ("your sign-in wasn't accepted"), and the Tableau MCP's get-embed-token doesn't work with PAT login.
// Docs: https://help.tableau.com/current/online/en-us/connected_apps_direct.htm
import { createHmac, randomUUID } from 'node:crypto';

const NAMES = ['TABLEAU_CONNECTED_APP_CLIENT_ID', 'TABLEAU_CONNECTED_APP_SECRET_ID', 'TABLEAU_CONNECTED_APP_SECRET_VALUE'] as const;

export function embedToken(username: string, env: NodeJS.ProcessEnv = process.env, now = Date.now()): string {
  const missing = NAMES.filter((n) => !env[n]);
  if (missing.length) throw new Error(`screenshots of Data Apps need a Tableau connected app; missing ${missing.join(', ')} (see README "Connected app")`);
  const [clientId, secretId, secretValue] = NAMES.map((n) => env[n]!);
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const head = b64({ alg: 'HS256', typ: 'JWT', kid: secretId, iss: clientId });
  const body = b64({ iss: clientId, sub: username, aud: 'tableau', jti: randomUUID(), exp: Math.floor(now / 1000) + 300, scp: ['tableau:views:embed'] });
  const signature = createHmac('sha256', secretValue).update(`${head}.${body}`).digest('base64url');
  return `${head}.${body}.${signature}`;
}
