// The words an app's source puts in front of the reader, read from the files rather than the page: text and aria-label, title,
// alt and placeholder in index.html, and string literals in src/*.js that hold at least two words. A rough cut on purpose:
// a two-word selector counts as words, and a one-word label ("Men") doesn't. tools/humanized.ts hashes the list to tell if
// the words changed since the Builder's last humanizer pass. local-app.ts reads the page instead (lib/ai-tells.ts readWords),
// which needs a browser and the data.
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';

const ATTRS = /\b(?:aria-label|title|alt|placeholder)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
const PROSE = /\p{L}{2,}(?:\S*\s+){1,2}\S*\p{L}{2,}/u; // two words with a space between ("Pick a runner"), so "dots-men" and "font-size" are not words

const clean = (s: string) => s.replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;|&#\d+;/gi, ' ').replace(/\s+/g, ' ').trim();

/** Attribute values a reader hears, then the text with tags taken out. */
function fromMarkup(s: string): string[] {
  const heard = [...s.matchAll(ATTRS)].map((m) => clean(m[1] ?? m[2] ?? ''));
  return [...heard, clean(s)];
}

/** Every string literal in a script: quoted strings, and template literals with each `${...}` as "#" (strings inside it count too). */
export function jsStrings(src: string): string[] {
  const out: string[] = [];
  let i = 0;
  const quoted = (q: string) => {
    let s = '';
    for (i++; i < src.length && src[i] !== q && src[i] !== '\n'; i++) s += src[i] === '\\' ? src[++i] ?? '' : src[i];
    i++;
    return s;
  };
  const template = () => {
    let s = '';
    for (i++; i < src.length && src[i] !== '`'; i++) {
      if (src[i] === '\\') s += src[++i] ?? '';
      else if (src[i] === '$' && src[i + 1] === '{') {
        i += 2;
        code(true);
        s += '#';
      } else s += src[i];
    }
    i++;
    return s;
  };
  /** Reads code up to the end, or past the `}` that closes a `${`. */
  const code = (inner: boolean) => {
    let depth = 0, last = '';
    while (i < src.length) {
      const c = src[i], next = src[i + 1];
      if (c === '/' && next === '/') i = src.indexOf('\n', i) < 0 ? src.length : src.indexOf('\n', i);
      else if (c === '/' && next === '*') i = src.indexOf('*/', i + 2) < 0 ? src.length : src.indexOf('*/', i + 2) + 2;
      else if (c === '/' && (!last || '(,=:[!&|?{};+-*%<>~^'.includes(last))) {
        // a regex literal: skip it, classes included, so a quote inside isn't read as a string
        let cls = false;
        for (i++; i < src.length && src[i] !== '\n' && (cls || src[i] !== '/'); i++) {
          if (src[i] === '\\') i++;
          else if (src[i] === '[') cls = true;
          else if (src[i] === ']') cls = false;
        }
        i++;
        last = ')';
      } else if (c === "'" || c === '"') { out.push(quoted(c)); last = 'a'; }
      else if (c === '`') { out.push(template()); last = 'a'; }
      else {
        if (c === '{') depth++;
        if (c === '}' && inner && depth-- === 0) return;
        if (!/\s/.test(c)) last = c;
        i++;
        continue;
      }
    }
  };
  code(false);
  return out;
}

/** The app's words, each once, sorted. `content` is the folder holding index.html. */
export function appWords(content: string): string[] {
  const words = new Set<string>();
  const add = (texts: string[]) => texts.filter((t) => PROSE.test(t)).forEach((t) => words.add(t));
  const html = fs.readFileSync(path.join(content, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/gi, ' ');
  add([...html.matchAll(ATTRS)].map((m) => clean(m[1] ?? m[2] ?? '')));
  add(html.replace(/<[^>]*>/g, '\n').split('\n').map(clean));
  const src = path.join(content, 'src');
  const scripts = fs.existsSync(src) ? fs.readdirSync(src).filter((f) => f.endsWith('.js') && !f.endsWith('.min.js') && f !== 'queries.js').sort() : [];
  for (const f of scripts) add(jsStrings(fs.readFileSync(path.join(src, f), 'utf8')).flatMap(fromMarkup));
  return [...words].sort();
}

export const wordsHash = (words: string[]) => createHash('sha256').update(words.join('\n')).digest('hex');
