#!/usr/bin/env node
// Inbox topic check (PRD §6.4, contracts.md § Inbox).
// Fills the Topic check column of inbox/index.md with `ok` or
// `flagged: <reason> — suggested angle: <angle>` using the prompt in inbox/topic-check.md.
//
// A row is (re)scanned when:
//   - its Topic check is empty, or
//   - it has no entry in inbox/.topic-check-state.json, or
//   - its Type/Source/Brief/Notes, its data sample or the prompt changed since the last scan, or
//   - its Topic check cell differs from what this workflow last wrote (hand edit -> reset + rescan).
// A row whose data file isn't here is left as it is: git ignores inbox/data/, so only the computer that has the file can
// screen it, and a verdict from the file's name alone would be a guess.
// Placeholder rows (Source empty or containing `<`) are never scanned; any value in their
// Topic check cell is cleared.
//
// Usage: node scripts/ci/topic-check.mjs [--root .] [--full] [--dry-run]
// Env: ANTHROPIC_API_KEY, TOPIC_CHECK_MODEL (optional). Without a key it prints "skipped", changes nothing and exits 0,
// except on GitHub, where a missing secret is an error if a row needs scanning.
import { readFileSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';
import { join, resolve, extname } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseInbox, setRowCell, isPlaceholder, formatVerdict } from './lib/inbox-table.mjs';

export const MODEL = process.env.TOPIC_CHECK_MODEL || 'claude-sonnet-5-5';
export const INBOX = 'inbox/index.md';
export const PROMPT = 'inbox/topic-check.md';
export const STATE = 'inbox/.topic-check-state.json';
const SAMPLE_ROWS = 5;

export const shortHash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 12);

/** Paths under inbox/data/ mentioned in a Source cell. */
export function dataPaths(source) {
  return [...new Set([...source.matchAll(/inbox\/data\/[^\s`)'"|,]+/g)].map((m) => m[0]))];
}

/** Header + first N data rows of a text data file, or a short note. */
export function dataSample(root, path, n = SAMPLE_ROWS) {
  const abs = join(root, path);
  if (!existsSync(abs)) return `(${path}: file not found)`;
  const ext = extname(path).toLowerCase();
  if (!['.csv', '.tsv', '.txt'].includes(ext)) return `(${path}: ${ext || 'no extension'} file, not sampled)`;
  const lines = readFileSync(abs, 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim() !== '');
  return lines.slice(0, n + 1).map((l) => (l.length > 500 ? l.slice(0, 500) + '…' : l)).join('\n');
}

/** The user message for one row. */
export function rowMessage(row, samples) {
  const c = row.cells;
  let msg = `Inbox row ${c.ID}\nType: ${c.Type || '(blank)'}\nSource: ${c.Source}\nBrief: ${c.Brief || '(blank)'}\nNotes: ${c.Notes || '(blank)'}\n`;
  for (const [p, s] of Object.entries(samples)) msg += `\nData file ${p} (header + first ${SAMPLE_ROWS} rows):\n${s}\n`;
  return msg;
}

export const VERDICT_SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['ok', 'flagged'] },
    reason: { type: 'string' },
    suggested_angle: { type: 'string' },
    suggested_replacement: { type: 'string' },
  },
  required: ['verdict', 'reason', 'suggested_angle', 'suggested_replacement'],
  additionalProperties: false,
};

export function parseVerdict(text) {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error(`no JSON object in model output: ${text.slice(0, 200)}`);
  const v = JSON.parse(m[0]);
  if (v.verdict !== 'ok' && v.verdict !== 'flagged') throw new Error(`bad verdict: ${JSON.stringify(v.verdict)}`);
  return v;
}

/** Call the Anthropic Messages API (raw HTTP: scripts here must stay dependency-free). */
export async function callClaude(system, user, { apiKey = process.env.ANTHROPIC_API_KEY, model = MODEL } = {}) {
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not set');
  const body = {
    model,
    max_tokens: 4096,
    system,
    messages: [{ role: 'user', content: user }],
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: VERDICT_SCHEMA } },
    fallbacks: 'default',
  };
  let lastErr;
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt));
    let res;
    try {
      res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2026-10-21',
          'anthropic-beta': 'server-side-fallback-2026-07-01',
        },
        body: JSON.stringify(body),
      });
    } catch (e) { lastErr = e; continue; }
    if (res.status === 429 || res.status >= 500) { lastErr = new Error(`API ${res.status}: ${await res.text()}`); continue; }
    if (!res.ok) throw new Error(`API ${res.status}: ${await res.text()}`);
    const msg = await res.json();
    if (msg.stop_reason === 'refusal') throw new Error('model refused to classify this row (left blank for a human to replace)');
    if (msg.stop_reason === 'max_tokens') throw new Error('model output truncated (max_tokens)');
    const text = (msg.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('');
    return parseVerdict(text);
  }
  throw lastErr;
}

/**
 * Core logic, testable with an injected classifier.
 * @param {{root: string, full?: boolean, classify?: (system: string, user: string) => Promise<object>}} opts
 * @returns {Promise<{text: string, state: object, changed: boolean, scanned: string[], unseen: string[], reset: string[], errors: string[]}>}
 */
export async function runTopicCheck({ root, full = false, classify = callClaude }) {
  const original = readFileSync(join(root, INBOX), 'utf8');
  const prompt = readFileSync(join(root, PROMPT), 'utf8');
  const promptHash = shortHash(prompt);
  const prev = existsSync(join(root, STATE)) ? JSON.parse(readFileSync(join(root, STATE), 'utf8')) : { rows: {} };
  const state = { version: 1, model: MODEL, prompt: promptHash, rows: {} };

  let text = original;
  const scanned = [];
  const unseen = [];
  const reset = [];
  const errors = [];
  const parsed = parseInbox(text);
  const seen = new Map();

  for (const row of parsed.rows) {
    const c = row.cells;
    const n = (seen.get(c.ID) ?? 0) + 1;
    seen.set(c.ID, n);
    const key = n === 1 ? c.ID : `${c.ID}#${n}`;
    const current = c['Topic check'].trim();

    if (isPlaceholder(row)) {
      if (current !== '') { text = setRowCell(text, parsed, row, 'Topic check', ''); reset.push(key); }
      continue;
    }

    if (dataPaths(c.Source).some((p) => !existsSync(join(root, p)))) {
      if (prev.rows?.[key]) state.rows[key] = prev.rows[key];
      unseen.push(key);
      continue;
    }

    const samples = {};
    for (const p of dataPaths(c.Source)) samples[p] = dataSample(root, p);
    const input = shortHash(JSON.stringify([c.Type, c.Source, c.Brief, c.Notes, samples, promptHash]));
    const last = full ? undefined : prev.rows?.[key];

    if (last && last.input === input && last.cell === current && current !== '') {
      state.rows[key] = last; // unchanged and untouched
      continue;
    }
    if (current !== '' && last && last.cell !== current) reset.push(key); // hand edit
    else if (current !== '' && !last) reset.push(key); // never written by this workflow

    text = setRowCell(text, parsed, row, 'Topic check', ''); // blank until a fresh verdict lands
    try {
      const v = await classify(prompt, rowMessage(row, samples));
      const cell = formatVerdict(v);
      text = setRowCell(text, parsed, row, 'Topic check', cell);
      state.rows[key] = { input, cell, scanned_at: new Date().toISOString() };
      scanned.push(`${key}: ${cell}`);
    } catch (e) {
      errors.push(`${key}: ${e.message}`); // cell stays blank, no state -> retried next run
    }
  }

  const prevSerialised = existsSync(join(root, STATE)) ? readFileSync(join(root, STATE), 'utf8') : '';
  const stateText = JSON.stringify(state, null, 2) + '\n';
  const changed = text !== original || stateText !== prevSerialised;
  return { text, state, stateText, changed, scanned, unseen, reset, errors };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
  const root = resolve(opt('--root') ?? '.');
  if (!process.env.ANTHROPIC_API_KEY && !process.env.GITHUB_ACTIONS) {
    console.log('skipped: ANTHROPIC_API_KEY is not set. Screen the new rows with inbox/topic-check.md instead.');
    process.exit(0);
  }
  const r = await runTopicCheck({ root, full: args.includes('--full') });
  for (const k of r.reset) console.log(`::warning::Row ${k}: Topic check was not written by this workflow; reset and rescanned.`);
  for (const k of r.unseen) console.log(`Row ${k}: its data file isn't here, so its Topic check was left as it is.`);
  for (const s of r.scanned) console.log(`scanned ${s}`);
  for (const e of r.errors) console.log(`::error::Row ${e}`);
  if (!args.includes('--dry-run') && r.changed) {
    writeFileSync(join(root, INBOX), r.text);
    // Only persist state alongside a real table change or a state-only change (e.g. rows deleted).
    writeFileSync(join(root, STATE), r.stateText);
  }
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `changed=${r.changed}\nscanned=${r.scanned.length}\nerrors=${r.errors.length}\n`);
  }
  console.log(r.changed ? `Updated ${r.scanned.length} row(s).` : 'Nothing to scan.');
  process.exit(r.errors.length ? 1 : 0);
}
