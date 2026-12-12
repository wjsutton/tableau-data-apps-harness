#!/usr/bin/env node
// Validate a critique-NN.json against vendor/vizcritique-pro/schema/critique.schema.json.
// Dependency-free: interprets only the JSON Schema keywords that schema uses, then runs
// the upstream rubric consistency checks (V1-V4 of upstream/skill-expertise/validation_gate.md
// that can be checked mechanically) plus the harness contract checks.
//
// Usage: node vendor/vizcritique-pro/scripts/validate-critique.mjs <critique.json> [...more]
// Exit 0 when every file is valid, 1 when any file has errors, 2 on usage/IO errors.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const schema = JSON.parse(readFileSync(join(here, '..', 'schema', 'critique.schema.json'), 'utf8'));

const WEIGHTS = { 1: 0.12, 2: 0.12, 3: 0.18, 4: 0.18, 5: 0.12, 6: 0.14, 7: 0.14 };
const DOMAIN_NAMES = [null, 'Audience Adaptation', 'Message Alignment', 'Chart Usage', 'Layout and Hierarchy',
  'Color and Typography', 'Accessibility', 'Interactive-Design Signals'];
const TIERS = [[90, 'Showcase-Ready'], [80, 'Vizzy Good'], [70, 'On the Right Track'],
  [60, 'Work in Progress'], [50, 'Needs a Rework'], [0, 'Back to the Drawing Board']];

const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array'
  : Number.isInteger(v) ? 'integer' : typeof v);
const typeMatches = (v, t) => t === typeOf(v) || (t === 'number' && typeOf(v) === 'integer');

function check(value, s, path, errors) {
  if (s.$ref) s = s.$ref.replace(/^#\//, '').split('/').reduce((o, k) => o[k], schema);
  if (s.anyOf) {
    if (!s.anyOf.some((alt) => { const e = []; check(value, alt, path, e); return e.length === 0; })) {
      errors.push(`${path}: does not match any allowed form`);
    }
    return;
  }
  if ('const' in s && value !== s.const) errors.push(`${path}: must be ${JSON.stringify(s.const)}`);
  if (s.enum && !s.enum.includes(value)) errors.push(`${path}: ${JSON.stringify(value)} not one of ${JSON.stringify(s.enum)}`);
  if (s.type) {
    const types = [].concat(s.type);
    if (!types.some((t) => typeMatches(value, t))) {
      errors.push(`${path}: expected ${types.join('|')}, got ${typeOf(value)}`);
      return;
    }
  }
  if (typeof value === 'number') {
    if (s.minimum !== undefined && value < s.minimum) errors.push(`${path}: ${value} < ${s.minimum}`);
    if (s.maximum !== undefined && value > s.maximum) errors.push(`${path}: ${value} > ${s.maximum}`);
  }
  if (typeof value === 'string' && s.pattern && !new RegExp(s.pattern).test(value)) {
    errors.push(`${path}: "${value}" does not match ${s.pattern}`);
  }
  if (Array.isArray(value)) {
    if (s.minItems !== undefined && value.length < s.minItems) errors.push(`${path}: needs at least ${s.minItems} items`);
    if (s.maxItems !== undefined && value.length > s.maxItems) errors.push(`${path}: allows at most ${s.maxItems} items`);
    if (s.items) value.forEach((v, i) => check(v, s.items, `${path}[${i}]`, errors));
  }
  if (typeOf(value) === 'object') {
    for (const k of s.required || []) if (!(k in value)) errors.push(`${path}: missing required "${k}"`);
    for (const [k, sub] of Object.entries(s.properties || {})) if (k in value) check(value[k], sub, `${path}.${k}`, errors);
  }
}

const tierFor = (score) => TIERS.find(([min]) => score >= min)[1];

function semantic(c, errors, warnings) {
  // Harness aliases agree with upstream fields.
  if (c.score !== c.overall_score) errors.push(`score (${c.score}) must equal overall_score (${c.overall_score})`);
  if (c.band !== c.tier) errors.push(`band (${c.band}) must equal tier (${c.tier})`);
  if (c.ethics_cap && c.ethics_cap_applied !== c.ethics_cap.triggered) {
    errors.push('ethics_cap_applied must equal ethics_cap.triggered');
  }
  if (typeof c.overall_score === 'number' && c.tier && tierFor(c.overall_score) !== c.tier) {
    errors.push(`tier "${c.tier}" does not match overall_score ${c.overall_score} (expected "${tierFor(c.overall_score)}")`);
  }

  // V1 / V4: seven domains in locked order, anchors and signals present, unscanned only for 4 and 7.
  const domains = Array.isArray(c.domains) ? c.domains : [];
  domains.forEach((d, i) => {
    const p = `domains[${i}]`;
    if (d.domain_id !== i + 1) errors.push(`${p}: domain_id ${d.domain_id} out of locked order (expected ${i + 1})`);
    if (DOMAIN_NAMES[d.domain_id] && d.domain_name !== DOMAIN_NAMES[d.domain_id]) {
      errors.push(`${p}: domain_name "${d.domain_name}" does not match domain_id ${d.domain_id}`);
    }
    if (d.score === 'unscanned') {
      if (![4, 7].includes(d.domain_id)) errors.push(`${p}: "unscanned" only allowed for domains 4 and 7 (HC#12)`);
      if (!d.reason) errors.push(`${p}: "unscanned" needs a reason`);
    } else {
      if (typeof d.score === 'number' && (d.score * 2) % 1 !== 0) errors.push(`${p}: score must be a whole or half point`);
      if (!d.anchor_matched) errors.push(`${p}: anchor_matched required for a scored domain (V4)`);
      if (!Array.isArray(d.signals_evaluated) || d.signals_evaluated.length === 0) {
        errors.push(`${p}: signals_evaluated needs at least one signal (V3)`);
      }
    }
  });

  // V2: ethics cap.
  const sev = (c.ethics_violations || []).map((v) => v.severity);
  const expectedCap = sev.includes('Critical') ? 59 : sev.includes('Warning') ? 79 : null;
  if (c.ethics_cap) {
    if (c.ethics_cap.triggered !== (expectedCap !== null)) {
      errors.push(`ethics_cap.triggered must be ${expectedCap !== null} given the ethics_violations severities`);
    }
    if (c.ethics_cap.cap_ceiling !== expectedCap) errors.push(`ethics_cap.cap_ceiling must be ${expectedCap}`);
  }
  if (expectedCap !== null && c.overall_score > expectedCap) errors.push(`overall_score ${c.overall_score} exceeds ethics cap ${expectedCap}`);
  if (expectedCap === null && c.overall_score !== c.raw_overall_score) {
    errors.push('overall_score must equal raw_overall_score when no cap applied');
  }
  if (c.overall_score > c.raw_overall_score) errors.push('overall_score cannot exceed raw_overall_score');

  // V4: image-only disclaimers.
  if (c.mode === 'image_only' && !(c.image_only_disclaimers || []).length) {
    errors.push('image_only mode needs image_only_disclaimers (HC#15)');
  }

  // Weighted sum check (warning only: upstream allows rare +2/-3/-5 adjustments).
  if (domains.length === 7 && domains.every((d) => typeof d.score === 'number')) {
    const weighted = domains.reduce((s, d) => s + d.score * WEIGHTS[d.domain_id] * 10, 0);
    if (Math.abs(weighted - c.raw_overall_score) > 5.01) {
      warnings.push(`raw_overall_score ${c.raw_overall_score} is more than 5 from the weighted domain sum ${weighted.toFixed(1)}`);
    } else if (Math.abs(weighted - c.raw_overall_score) > 0.51 && !c.notes) {
      warnings.push(`raw_overall_score differs from weighted sum ${weighted.toFixed(1)}; record the bonus/penalty in notes`);
    }
  }

  // Fix IDs unique.
  const ids = (c.fixes || []).map((f) => f.id);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length) errors.push(`duplicate fix ids: ${[...new Set(dup)].join(', ')}`);
}

const files = process.argv.slice(2);
if (!files.length) {
  console.error('usage: node validate-critique.mjs <critique.json> [...more]');
  process.exit(2);
}

let failed = false;
for (const file of files) {
  let doc;
  try {
    doc = JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    console.error(`${file}: cannot read/parse JSON: ${e.message}`);
    process.exit(2);
  }
  const errors = [];
  const warnings = [];
  check(doc, schema, '$', errors);
  if (typeOf(doc) === 'object') semantic(doc, errors, warnings);
  for (const w of warnings) console.warn(`${file}: warning: ${w}`);
  if (errors.length) {
    failed = true;
    for (const e of errors) console.error(`${file}: ${e}`);
  } else {
    console.log(`${file}: valid (score ${doc.score}, ${doc.band}, ethics_cap_applied=${doc.ethics_cap_applied})`);
  }
}
process.exit(failed ? 1 : 0);
