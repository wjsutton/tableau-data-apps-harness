// Minimal Tableau REST API client: PAT sign-in/out, user lookup, data source queries.
// Docs: https://help.tableau.com/current/api/rest_api/en-us/REST/rest_api_ref_authentication.htm

export interface TableauEnv {
  server: string; // https://<pod>.online.tableau.com
  site: string; // site contentUrl, e.g. tilpulsebeta
  patName: string;
  patValue: string;
  apiVersion?: string;
}

export class TableauError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

export function readTableauEnv(env: NodeJS.ProcessEnv = process.env): TableauEnv {
  const missing = ['TABLEAU_SERVER', 'TABLEAU_SITE', 'TABLEAU_PAT_NAME', 'TABLEAU_PAT_VALUE'].filter((k) => !env[k]);
  if (missing.length) throw new TableauError(`missing environment variable(s): ${missing.join(', ')} (see harness/contracts.md)`);
  return {
    server: env.TABLEAU_SERVER!.replace(/\/+$/, ''),
    site: env.TABLEAU_SITE!,
    patName: env.TABLEAU_PAT_NAME!,
    patValue: env.TABLEAU_PAT_VALUE!,
    apiVersion: env.TABLEAU_API_VERSION || undefined,
  };
}

export interface ViewRef {
  site: string | null; // site contentUrl from the URL, if present
  workbook: string; // workbook contentUrl
  sheet: string; // view (sheet/dashboard) url name
}

/**
 * Parse a Tableau view URL. Accepts the forms Tableau Cloud/Server use:
 *   https://host/#/site/<site>/views/<wb>/<sheet>[?...]   https://host/#/views/<wb>/<sheet>
 *   https://host/t/<site>/views/<wb>/<sheet>[?...]        https://host/views/<wb>/<sheet>
 */
export function parseViewUrl(url: string): ViewRef {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw new TableauError(`--view-url is not a valid URL: ${url}`);
  }
  const p = `${u.pathname}${u.hash.replace(/^#/, '')}`.split('?')[0];
  const m = p.match(/(?:\/(?:site|t)\/([^/]+))?\/views\/([^/]+)\/([^/?#]+)/);
  if (!m) throw new TableauError(`could not find /views/<workbook>/<sheet> in --view-url: ${url}`);
  return { site: m[1] ? decodeURIComponent(m[1]) : null, workbook: decodeURIComponent(m[2]), sheet: decodeURIComponent(m[3]) };
}

export class TableauRest {
  token: string | null = null;
  siteId: string | null = null;
  userId: string | null = null;
  version: string;

  constructor(readonly env: TableauEnv, private readonly log: (m: string) => void = () => {}) {
    this.version = env.apiVersion ?? '3.24';
  }

  private url(p: string) {
    return p.startsWith('/api/') ? `${this.env.server}${p}` : `${this.env.server}/api/${this.version}${p}`;
  }

  private async req(method: string, p: string, body?: unknown, accept = 'application/json'): Promise<Response> {
    const headers: Record<string, string> = { Accept: accept };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (this.token) headers['X-Tableau-Auth'] = this.token;
    this.log(`${method} ${this.url(p)}`);
    const res = await fetch(this.url(p), { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!res.ok) {
      let detail = '';
      try {
        detail = (await res.text()).slice(0, 500);
      } catch {
        /* ignore */
      }
      throw new TableauError(`${method} ${p} -> HTTP ${res.status} ${res.statusText}${detail ? `: ${detail}` : ''}`, res.status);
    }
    return res;
  }

  /** Use the server's newest REST version unless TABLEAU_API_VERSION pins one. */
  async discoverVersion(): Promise<void> {
    if (this.env.apiVersion) return;
    try {
      const res = await fetch(`${this.env.server}/api/3.0/serverinfo`, { headers: { Accept: 'application/json' } });
      if (res.ok) {
        const j: any = await res.json();
        const v = j?.serverInfo?.restApiVersion;
        if (typeof v === 'string' && /^\d+\.\d+$/.test(v)) this.version = v;
      }
    } catch (err) {
      this.log(`serverinfo failed (${(err as Error).message}); using REST ${this.version}`);
    }
    this.log(`using REST API ${this.version}`);
  }

  async signIn(): Promise<void> {
    await this.discoverVersion();
    const res = await this.req('POST', '/auth/signin', {
      credentials: {
        personalAccessTokenName: this.env.patName,
        personalAccessTokenSecret: this.env.patValue, // secrets-scan: allow (env reference)
        site: { contentUrl: this.env.site },
      },
    });
    const j: any = await res.json();
    this.token = j?.credentials?.token ?? null;
    this.siteId = j?.credentials?.site?.id ?? null;
    this.userId = j?.credentials?.user?.id ?? null;
    if (!this.token || !this.siteId) throw new TableauError('sign-in response had no token or site id');
    this.log(`signed in to site ${this.env.site} (${this.siteId})`);
  }

  async signOut(): Promise<void> {
    if (!this.token) return;
    try {
      await this.req('POST', '/auth/signout');
      this.log('signed out');
    } catch (err) {
      this.log(`sign-out failed: ${(err as Error).message}`);
    } finally {
      this.token = null;
    }
  }

  /** The signed-in user's name, which the embed token must be issued for. */
  async username(): Promise<string> {
    const j: any = await (await this.req('GET', `/sites/${this.siteId}/users/${this.userId}`)).json();
    return j.user.name;
  }

  /** Query a published data source through VizQL Data Service: the same query and options as queryAsync in the app. */
  async queryDatasource(luid: string, query: unknown, options?: unknown): Promise<{ data: unknown[] }> {
    const j: any = await (await this.req('POST', '/api/v1/vizql-data-service/query-datasource', { datasource: { datasourceLuid: luid }, query, options })).json();
    if (!Array.isArray(j?.data)) throw new TableauError(`the query returned no rows list: ${JSON.stringify(j).slice(0, 300)}`);
    return j;
  }

  /** A published data source's fields and their roles: the same answer as readMetadataAsync in the app. */
  async readMetadata(luid: string): Promise<{ data: unknown[] }> {
    const j: any = await (await this.req('POST', '/api/v1/vizql-data-service/read-metadata', { datasource: { datasourceLuid: luid } })).json();
    if (!Array.isArray(j?.data)) throw new TableauError(`the metadata has no list of fields: ${JSON.stringify(j).slice(0, 300)}`);
    return j;
  }

  /** Browser URL for a view on this site, used for screenshots. */
  viewPageUrl(ref: ViewRef): string {
    return `${this.env.server}/t/${encodeURIComponent(this.env.site)}/views/${encodeURIComponent(ref.workbook)}/${encodeURIComponent(ref.sheet)}`;
  }
}
