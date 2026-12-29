// Data Gate tier 1: what can be checked by reading the app's files. No data and no Tableau.
import * as fs from 'node:fs';
import * as path from 'node:path';
import ts from 'typescript';
// @ts-expect-error: a plain script with no types
import { PATTERNS } from '../../../scripts/ci/secrets-scan.mjs';
import { dataLayerState } from '../../data-layer.ts';
import { quoted, reasonOf, type Found, type Issue } from '../dry-run.ts';
import { readText } from '../files.ts';
import { BUNDLE, scriptsOf, storyDir, storyFiles, storySources } from '../story-source.ts';
import type { Expect, Options } from '../queries.ts';

/** More rows than this in one array literal is pasted data. Palettes, axis ticks and column settings are shorter. */
export const MAX_LITERAL_ROWS = 20;
const LIBRARY = /(^|\/)tableau\.extensions[^/]*\.js$/; // Tableau's own, from the scaffold
const QUERIES = 'src/queries.js';
const DATA_LAYER = 'src/dataLayer.js';

/** The app's queries.json as parsed, or the issue that stops it being read. */
export function readQueries(content: string): { file?: any; issue?: Issue } {
  const file = path.join(content, 'queries.json');
  if (!fs.existsSync(file)) return { issue: { query: 'queries.json', problem: 'there is no such file in content/', fix: 'Write it before any chart code: every query the app runs, by name' } };
  try {
    return { file: JSON.parse(fs.readFileSync(file, 'utf8')) };
  } catch (err) {
    return { issue: { query: 'queries.json', problem: `it is not valid JSON: ${reasonOf(err as Error)}`, fix: 'Correct the JSON' } };
  }
}

/** `scripts: false` leaves out the script tags, which a half-written app may not have yet. */
export function checkStatic(runDir: string, content: string, { scripts = true } = {}): Issue[] {
  const { file, issue } = readQueries(content);
  return [
    ...(issue ? [issue] : checkFile(file, runDir)),
    ...checkDataLayer(content, path.basename(runDir)),
    ...checkCode(content),
    ...(scripts ? checkScriptTags(content) : []),
  ];
}

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
const isTexts = (v: unknown) => Array.isArray(v) && v.every(isText);
const isCount = (v: unknown) => Number.isInteger(v) && (v as number) >= 0;

type Rule = [test: (v: any) => boolean, must: string];
const OPTIONS: Record<keyof Options, Rule> = {
  disaggregate: [(v) => typeof v === 'boolean', 'true or false'],
  rowLimit: [(v) => isCount(v) && v > 0, 'a whole number above 0'],
};
const EXPECT: Record<keyof Expect, Rule> = {
  uniqueKey: [isTexts, 'a list of column names'],
  minRows: [isCount, 'a whole number'],
  maxRows: [isCount, 'a whole number'],
  rowsEqualDistinct: [isText, 'one column name'],
  controlTotals: [isTexts, 'a list of field captions'],
  maxNullRate: [(v) => typeof v === 'number' && v >= 0 && v <= 1, 'a number from 0 to 1'],
  allowDisaggregate: [isText, 'the reason, as text'],
  allowMixed: [isText, 'the reason, as text'],
};

/** A key nothing reads would be ignored without a word, so it is an issue. */
function checkKeys(o: any, rules: Record<string, Rule>, where: string): Found[] {
  if (o === undefined) return [];
  if (typeof o !== 'object' || o === null || Array.isArray(o)) return [{ problem: `"${where}" is not an object`, fix: `Write it as {"${Object.keys(rules)[0]}": ...}` }];
  return Object.entries(o).flatMap(([key, value]) => {
    if (!Object.hasOwn(rules, key)) return [{ problem: `${where} has an unknown key "${key}"`, fix: `Use only ${Object.keys(rules).join(', ')}` }];
    const [test, must] = rules[key];
    return test(value) ? [] : [{ problem: `${where}.${key} is ${JSON.stringify(value)}`, fix: `Make it ${must}` }];
  });
}

function checkFile(file: any, runDir: string): Issue[] {
  const issues: Issue[] = [];
  const add = (problem: string, fix: string) => issues.push({ query: 'queries.json', problem, fix });
  const source = file?.datasource;
  if (!isText(source?.luid) || !isText(source?.name)) add('"datasource" needs a "luid" and a "name"', 'Copy both from data-profile.md');
  else {
    const known = readText(path.join(runDir, 'data-profile.md'));
    const wrong = known === null ? [] : [source.luid, source.name].filter((v) => !known.includes(v));
    if (wrong.length) add(`data-profile.md doesn't mention ${quoted(wrong, ' or ')}, so this may be another data source`, "Use the LUID and name of this run's published data source");
  }
  if (source?.dimensions !== undefined && !isTexts(source.dimensions)) add('datasource.dimensions is not a list of field captions', 'List the number fields that are categories');
  if (Array.isArray(file?.queries) && file.queries.length) {
    file.queries.forEach((q: any, i: number) => {
      if (!isText(q?.name)) add(`query ${i + 1} has no name`, 'Name it: the app asks for it with getData("<name>")');
      else issues.push(...checkQuery(q).map((f) => ({ query: q.name, ...f })));
    });
  } else add('"queries" is not a list with a query in it', 'Add every query the app runs');
  return issues;
}

const isFilter = (f: any) => isText(f?.filterType) && (isText(f.field?.fieldCaption) || isText(f.field?.calculation))
  && (f.filterType !== 'TOP' || isText(f.fieldToMeasure?.fieldCaption));

function checkQuery(q: any): Found[] {
  const found: Found[] = [];
  const extra = Object.keys(q).filter((k) => !['name', 'fields', 'filters', 'options', 'expect'].includes(k));
  if (extra.length) found.push({ problem: `it has ${quoted(extra)}, which nothing reads`, fix: 'Use only name, fields, filters, options and expect' });
  if (!Array.isArray(q.fields) || !q.fields.length || !q.fields.every((f: any) => isText(f?.fieldCaption))) {
    found.push({ problem: '"fields" is not a list of fields, each with a "fieldCaption"', fix: 'Write the fields as query-datasource takes them' });
  }
  if (q.filters !== undefined && !(Array.isArray(q.filters) && q.filters.every(isFilter))) {
    found.push({ problem: '"filters" is not a list of filters, each with a "field" and a "filterType" (and a "fieldToMeasure" for TOP)', fix: 'Write the filters as query-datasource takes them' });
  }
  found.push(...checkKeys(q.options, OPTIONS, 'options'), ...checkKeys(q.expect, EXPECT, 'expect'));
  if (q.options?.disaggregate === true && q.expect?.allowDisaggregate === undefined) {
    found.push({ problem: 'disaggregate:true returns one row per record', fix: 'Remove it, or give the reason in expect.allowDisaggregate if the app needs every record' });
  }
  return found;
}

function checkDataLayer(content: string, run: string): Issue[] {
  const state = dataLayerState(content);
  if (state === 'ok') return [];
  return [{ query: DATA_LAYER, problem: state === 'missing' ? 'it is missing' : "it is not the harness's own copy", fix: `Run npx tsx tools/data-layer.ts install --run ${run}` }];
}

/** Secrets and linked fonts in any file, and queries or pasted data in the app's own scripts. */
function checkCode(content: string): Issue[] {
  const issues: Issue[] = [];
  const story = storyDir(content);
  for (const name of fs.readdirSync(content, { recursive: true, encoding: 'utf8' }).map((f) => f.replaceAll('\\', '/')).sort()) {
    if (!/\.(m?js|html?|css|json|svg)$/i.test(name) || LIBRARY.test(name) || [QUERIES, DATA_LAYER].includes(name)) continue;
    const text = fs.readFileSync(path.join(content, name), 'utf8');
    const code = /\.m?js$/i.test(name) ? text : /\.html?$/i.test(name) ? inlineScripts(text) : '';
    // A built bundle holds Svelte's and D3's own tables, so rows are looked for in its source, below.
    issues.push(...[...secretsIn(text), ...fontFiles(text), ...checkScript(code, name === BUNDLE && !!story)].map((f) => ({ query: name, ...f })));
  }
  for (const name of story ? storyFiles(story) : []) {
    const text = fs.readFileSync(path.join(story!, name), 'utf8');
    issues.push(...[...secretsIn(text), ...fontFiles(text), ...checkScript(scriptsOf(name, text))].map((f) => ({ query: `story/${name}`, ...f })));
  }
  for (const name of story ? storySources(story).filter((f) => /\.(json|csv|tsv)$/i.test(f)) : []) {
    const text = fs.readFileSync(path.join(story!, name), 'utf8');
    issues.push(...[...secretsIn(text), ...rowsInData(name, text)].map((f) => ({ query: `story/${name}`, ...f })));
  }
  return issues;
}

/** Rows in a data file that the build puts in the app. The outlines of a map (GeoJSON, TopoJSON) may stay, but not numbers carried on them. */
export function rowsInData(name: string, text: string): Found[] {
  const fix = 'Get the data with a query in queries.json: the app holds none of its own';
  if (!/\.json$/i.test(name)) {
    const rows = text.split(/\r?\n/).filter((l) => l.trim()).length - 1;
    return rows > MAX_LITERAL_ROWS ? [{ problem: `it has ${rows} rows`, fix }] : [];
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return []; // the build says so
  }
  const found: Found[] = [];
  const isShape = (v: any) => /^(Feature|(Multi)?(Point|LineString|Polygon)|GeometryCollection)$/.test(v?.type) && ['geometry', 'coordinates', 'arcs', 'geometries'].some((k) => k in v);
  const visit = (v: any): void => {
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v)) {
      const shapes = v.filter(isShape);
      const rows = v.filter((e) => e && typeof e === 'object').length - shapes.length;
      const measured = shapes.filter((s) => Object.values(s.properties ?? {}).some((p) => typeof p === 'number')).length;
      if (rows > MAX_LITERAL_ROWS) return void found.push({ problem: `it has a list of ${rows} rows`, fix });
      if (measured > MAX_LITERAL_ROWS) return void found.push({ problem: `${measured} map shapes carry numbers in "properties"`, fix: `Leave each shape its name and an ID written as text. ${fix}` });
      return v.forEach(visit);
    }
    const map = isShape(v) || v.type === 'Topology';
    for (const [key, part] of Object.entries(v)) if (!(map && ['coordinates', 'arcs'].includes(key))) visit(part);
  };
  visit(value);
  return found;
}

function secretsIn(text: string): Found[] {
  const found = new Map<string, number>(); // the first line of each kind, never the value
  text.split('\n').forEach((line, i) => {
    for (const { id, re } of PATTERNS as { id: string; re: RegExp }[]) if (!found.has(id) && re.test(line)) found.set(id, i + 1);
  });
  return [...found].map(([id, line]) => ({ problem: `line ${line} looks like a secret (${id})`, fix: 'Remove it: anyone who opens the app can read it' }));
}

/** Tableau's sandbox blocks a font file, in the package or not, and the app falls back to another face without a word. */
function fontFiles(text: string): Found[] {
  const linked = [...text.matchAll(/@font-face\s*\{[^}]*\}/gi)].flatMap(([face]) => [...face.matchAll(/url\(\s*["']?(?!data:)([^"')\s]+)/gi)].map((m) => m[1]));
  const hosted = text.match(/fonts\.(?:googleapis|gstatic)\.com/i) ?? [];
  return [...new Set([...linked, ...hosted])].map((from) => ({ problem: `it loads a font from ${from.slice(0, 80)}, which Tableau blocks`, fix: 'Run npx tsx tools/fonts.ts, which puts the face inside the stylesheet' }));
}

const SCRIPT = /(<script\b([^>]*)>)([\s\S]*?)<\/script>/gi;
const srcOf = (attributes: string) => attributes.match(/\bsrc\s*=\s*["']?([^"'\s>]+)/i)?.[1].replace(/^\.\//, '');

/** Only the inline scripts, each starting on its own line of the file so that line numbers match. */
function inlineScripts(html: string): string {
  let code = '';
  for (const { 1: tag, 2: attributes, 3: body, index } of html.matchAll(SCRIPT)) {
    if (srcOf(attributes)) continue;
    const line = html.slice(0, index + tag.length).split('\n').length;
    code += '\n'.repeat(Math.max(0, line - code.split('\n').length));
    code += /json/i.test(attributes) ? `(${body});` : `${body};`; // brackets make a block of JSON an expression
  }
  return code;
}

/** Parsed, not searched: a comment may say queryAsync, and rows are found however they are laid out. */
function checkScript(code: string, bundled = false): Found[] {
  const source = ts.createSourceFile('app.js', code, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
  const lineOf = (node: ts.Node) => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
  const found: Found[] = [];
  const visit = (node: ts.Node): void => {
    if ((ts.isIdentifier(node) || ts.isStringLiteralLike(node)) && ['queryAsync', 'readMetadataAsync'].includes(node.text)) {
      found.push({ problem: `line ${lineOf(node)} uses ${node.text}, which only ${DATA_LAYER} may`, fix: 'Put the query in queries.json and call getData("<name>")' });
    }
    if (!bundled && ts.isArrayLiteralExpression(node)) {
      const rows = node.elements.filter((e) => ts.isObjectLiteralExpression(e) || ts.isArrayLiteralExpression(e)).length;
      if (rows > MAX_LITERAL_ROWS) {
        found.push({ problem: `line ${lineOf(node)} has a literal array of ${rows} rows`, fix: 'Get the data with a query in queries.json: the app holds none of its own' });
        return; // arrays inside these rows are the same mistake
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

/** index.html loads Tableau's library, queries.js and dataLayer.js, then the app's own scripts. */
function checkScriptTags(content: string): Issue[] {
  const html = fs.readFileSync(path.join(content, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const loaded = [...html.matchAll(SCRIPT)].flatMap((m) => srcOf(m[2]) ?? []);
  const places = [(s: string) => LIBRARY.test(s), (s: string) => s === QUERIES, (s: string) => s === DATA_LAYER].map((is) => loaded.findIndex(is));
  if (places.every((place, i) => place === i)) return [];
  const missing = ['src/tableau.extensions.*.js', QUERIES, DATA_LAYER].filter((_, i) => places[i] < 0);
  return [{
    query: 'index.html',
    problem: missing.length ? `it doesn't load ${missing.join(' or ')}` : 'it loads its scripts in the wrong order',
    fix: `Load Tableau's library, ${QUERIES} and ${DATA_LAYER}, in that order, before any other script`,
  }];
}
