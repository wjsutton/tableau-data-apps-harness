// Where the Data Gate's numbers come from: the run's extract in Hyper, or Tableau for a query Hyper can't translate.
// Keeps the field names (gates/metadata.json) and answers (gates/cache.json) of one extract, so an unchanged query isn't
// asked again and a save doesn't start Hyper. Hyper and Tableau are opened only when something has to be asked.
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { CannotTranslate, findExtract, HyperEngine } from '../hyper-query.ts';
import { queryHash, type Ask } from '../queries.ts';
import { readTableauEnv, TableauError, TableauRest } from '../tableau-rest.ts';
import { dotEnvSettings } from '../../with-env.mjs';
import type { Columns } from './schema.ts';

export interface Live {
  ask: Ask;
  secret: string;
  close: () => Promise<void>;
}
export type Connect = (luid: string) => Promise<Live>;

/** Live answers from the published data source. local-app.ts uses it too, and also needs the metadata. */
export async function openVds(luid: string): Promise<Live & { metadata: () => Promise<unknown> }> {
  Object.assign(process.env, dotEnvSettings());
  const rest = new TableauRest(readTableauEnv());
  await rest.signIn();
  return { ask: (q, options) => rest.queryDatasource(luid, q, options) as ReturnType<Ask>, metadata: () => rest.readMetadata(luid), secret: rest.token ?? '', close: () => rest.signOut() };
}

/** A refused query is the app's mistake. Anything else (no sign-in, no network, quota spent) is not, and stops the Gate. */
const isRefusal = (err: unknown) => err instanceof TableauError && (err.status === undefined || err.status === 400);

export class GateSource {
  queries = 0; // sent to Tableau
  broken?: Error; // why no answer could be had, when the query isn't to blame
  private readonly extract: string;
  private readonly key: string;
  private readonly used = new Set<string>();
  private cache?: Record<string, Record<string, unknown>[]>;
  private hyper?: Promise<HyperEngine>;
  private live?: Promise<Live>;

  constructor(private readonly runDir: string, private readonly luid: string, private readonly connect: Connect) {
    try {
      this.extract = findExtract(runDir);
    } catch (err) {
      // The rest of that message names options of local-app.ts.
      throw new Error(`${(err as Error).message.split(';')[0]}; the Data Gate checks against the published extract`);
    }
    this.key = createHash('sha256').update(fs.readFileSync(this.extract)).digest('hex');
  }

  async columns(): Promise<Columns> {
    const kept = this.read('metadata.json');
    if (kept?.extract === this.key) return kept.columns;
    const { columns } = (await this.openHyper()).table;
    this.write('metadata.json', { extract: this.key, columns });
    return columns;
  }

  /** The same arguments and answer as queryAsync. */
  readonly ask: Ask = async (query: any, options: any) => {
    const hash = queryHash({ name: '', ...query, options }); // without "expect", so changing that asks nothing
    const answers = (this.cache ??= this.readCache());
    this.used.add(hash);
    return { data: (answers[hash] ??= await this.fetch(query, options)) };
  };

  private async fetch(query: unknown, options: unknown): Promise<Record<string, unknown>[]> {
    try {
      const hyper = await this.openHyper();
      return (await hyper.query(query, options)).data;
    } catch (err) {
      if (/^(Hyper stopped|could not start)/.test((err as Error).message)) this.broken ??= err as Error;
      if (!(err instanceof CannotTranslate)) throw err;
    }
    try {
      const live = await (this.live ??= this.connect(this.luid));
      this.queries++;
      return (await live.ask(query, options)).data;
    } catch (err) {
      if (!isRefusal(err) || !this.queries) this.broken ??= err as Error; // no query sent: it was the sign-in that failed
      throw err;
    }
  }

  /** Close both engines and keep the answers: with `tidy`, only those this run used. Call it after an error too. */
  async close(tidy = false): Promise<void> {
    if (this.cache) {
      const answers = tidy ? Object.fromEntries(Object.entries(this.cache).filter(([hash]) => this.used.has(hash))) : this.cache;
      this.write('cache.json', { extract: this.key, luid: this.luid, answers });
    }
    await (await this.hyper?.catch(() => undefined))?.close();
    await (await this.live?.catch(() => undefined))?.close();
  }

  async secret(): Promise<string> {
    return (await this.live?.catch(() => undefined))?.secret ?? '';
  }

  private openHyper() {
    return (this.hyper ??= HyperEngine.open(this.extract));
  }

  private readCache(): Record<string, Record<string, unknown>[]> {
    const kept = this.read('cache.json');
    return kept?.extract === this.key && kept.luid === this.luid ? kept.answers : {};
  }

  private read(name: string): any {
    try {
      return JSON.parse(fs.readFileSync(path.join(this.runDir, 'gates', name), 'utf8'));
    } catch {
      return null; // not written yet, or cut short when a run was killed: ask again
    }
  }

  private write(name: string, value: unknown): void {
    fs.mkdirSync(path.join(this.runDir, 'gates'), { recursive: true });
    fs.writeFileSync(path.join(this.runDir, 'gates', name), JSON.stringify(value) + '\n');
  }
}
