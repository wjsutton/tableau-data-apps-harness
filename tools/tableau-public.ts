// Fetch what a design needs from Tableau Public before the Builder starts, so no agent has to call its API.
// Endpoints: https://github.com/wjsutton/tableau_public_api. No login is needed.
//   npx tsx tools/tableau-public.ts --search "race pacing heatmap" --out runs/<id>/scratchpad/tableau-public [--count 20]
//   npx tsx tools/tableau-public.ts --viz <Tableau Public URL> --out runs/<id>/scratchpad/tableau-public/<name> [--images <dir>]
// --search writes <out>/search.json. --viz writes <out>/viz.json (credit, views, exact colours and fonts) and saves the
// full-size view and its tiles to --images, or to <out>. Contract: harness/contracts.md "Tableau Public details".
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';
import { saveImage } from './public-image.ts';

const HOST = 'https://public.tableau.com';

async function get(url: string): Promise<Response> {
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return res;
}

/** The workbook and view in a Tableau Public URL: /app/profile/<author>/viz/<workbook>/<view>, /views/... or /vizhome/... */
export function parseVizUrl(url: string): { workbook: string; view: string } {
  const u = new URL(url);
  const m = `${u.pathname}${u.hash}`.match(/\/(?:viz|views|vizhome)\/([^/?#]+)\/([^/?#]+)/);
  if (u.hostname !== 'public.tableau.com' || !m) throw new Error(`not a Tableau Public viz URL: ${url}`);
  return { workbook: decodeURIComponent(m[1]), view: decodeURIComponent(m[2]) };
}

/** The .twb XML from a downloaded workbook. The download is a zip even though its name ends in .twb; older ones can be plain XML. */
export function twbFrom(file: Buffer): string {
  if (file.readUInt32LE(0) !== 0x04034b50) return file.toString('utf8');
  const end = file.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  let at = file.readUInt32LE(end + 16);
  for (let i = file.readUInt16LE(end + 10); i > 0; i--) {
    const nameLength = file.readUInt16LE(at + 28);
    const name = file.toString('utf8', at + 46, at + 46 + nameLength);
    if (name.toLowerCase().endsWith('.twb')) {
      const local = file.readUInt32LE(at + 42);
      const start = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28);
      const data = file.subarray(start, start + file.readUInt32LE(at + 20));
      return (file.readUInt16LE(at + 10) === 0 ? data : inflateRawSync(data)).toString('utf8');
    }
    at += 46 + nameLength + file.readUInt16LE(at + 30) + file.readUInt16LE(at + 32);
  }
  throw new Error('no .twb in the download');
}

/** Colours, fonts and text sizes written in the workbook, most used first. It can list some that the viz never shows. */
export function styleOf(twb: string) {
  const count = (found: string[]) => {
    const n = new Map<string, number>();
    for (const v of found) n.set(v, (n.get(v) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([value, uses]) => ({ value, uses }));
  };
  const all = (re: RegExp) => [...twb.matchAll(re)].map((m) => m[1] ?? m[2]);
  return {
    colours: count(all(/(#[0-9a-f]{6})\b/gi).map((c) => c.toUpperCase())),
    fonts: count(all(/fontname='([^']+)'|attr='font-family'[^>]*value='([^']+)'/g)),
    sizes: count(all(/fontsize='([^']+)'|attr='font-size'[^>]*value='([^']+)'/g)),
  };
}

const vizUrl = (author: string, workbook: string, view: string) => `${HOST}/app/profile/${author}/viz/${workbook}/${view}`;

async function search(query: string, count: number) {
  const found: any = await (await get(`${HOST}/public/apis/bff/v2/search/query-workbooks?count=${count}&query=${encodeURIComponent(query)}&start=0`)).json();
  return found.results.map(({ workbook: w }: any) => ({
    title: w.title,
    author: w.authorDisplayName,
    url: vizUrl(w.authorProfileName, w.workbookRepoUrl, w.defaultViewRepoUrl.split('/').pop()),
    favourites: w.numberOfFavorites,
    views: w.viewCount,
    description: w.description,
  }));
}

async function details(workbook: string, view: string) {
  const name = encodeURIComponent(workbook);
  const w: any = await (await get(`${HOST}/profile/api/single_workbook/${name}`)).json();
  const contents: any = await (await get(`${HOST}/profile/api/workbook/${name}`)).json();
  let style: ReturnType<typeof styleOf> | null = null;
  let style_note = 'Read from the workbook. Keep only the colours you can see in the images.';
  if (!w.allowDataAccess) style_note = 'The author does not allow downloads. Estimate the style from the images and say "estimated".';
  else {
    try {
      style = styleOf(twbFrom(Buffer.from(await (await get(`${HOST}/workbooks/${name}.twb`)).arrayBuffer())));
    } catch (err) {
      style_note = `The workbook could not be read (${(err as Error).message}). Estimate the style from the images and say "estimated".`;
    }
  }
  return {
    title: w.title,
    author: w.authorDisplayName,
    url: vizUrl(w.authorProfileName, workbook, view),
    description: w.description,
    last_published: new Date(w.lastPublishDate).toISOString().slice(0, 10),
    views: contents.viewInfos.map((v: any) => v.sheetTitle),
    style,
    style_note,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values: a } = parseArgs({
    options: { search: { type: 'string' }, count: { type: 'string', default: '20' }, viz: { type: 'string' }, out: { type: 'string' }, images: { type: 'string' } },
  });
  if (!a.out || !a.search === !a.viz) throw new Error('needs --out, and either --search or --viz');
  const save = (file: string, data: unknown) => {
    fs.mkdirSync(a.out!, { recursive: true });
    fs.writeFileSync(path.join(a.out!, file), JSON.stringify(data, null, 2) + '\n');
  };
  if (a.search) {
    const results = await search(a.search, Number(a.count));
    save('search.json', { query: a.search, results });
    console.log(`${results.length} viz(zes) in ${a.out}/search.json`);
  } else {
    const { workbook, view } = parseVizUrl(a.viz!);
    const viz = await details(workbook, view);
    save('viz.json', viz);
    console.log(`"${viz.title}" by ${viz.author} in ${a.out}/viz.json${viz.style ? '' : ` (${viz.style_note})`}`);
    await saveImage(`${HOST}/views/${encodeURIComponent(workbook)}/${encodeURIComponent(view)}`, a.images ?? a.out);
  }
}
