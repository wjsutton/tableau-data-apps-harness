// What a pattern can find wrong with an app's words: habits that give them away as AI's, and claims about everybody else that
// need counting. tools/local-app.ts lists both for the Builder, who runs the humanizer skill over the words. A short list on
// purpose: the skill (.claude/skills/humanizer) has the rest.
import type { Card } from './card.ts';

const VERB = "(?:is|was|are|were|do|does|did|has|had)n['’]t";
const TELLS: [RegExp, string][] = [
  [/\s[—–]\s|[\p{L}%)]—[\p{L}(]|\s--\s/u, 'a dash joining clauses: use a full stop or a comma, or rewrite'],
  [/\b(?:not|n['’]t)\s+(?:just|only|merely|simply)\b/i, '"not just X": say what it is'],
  [/\bnot\b[^.!?;]{1,60},\s*but\b/i, '"not X, but Y": say Y'],
  [new RegExp(`\\b${VERB}\\b[^.!?;]{1,80}[.;,:]\\s*(?:it|he|she|they|this|that)(?:['’]s\\b|\\s+(?:just|simply|is|was|are|were)\\b)`, 'i'), '"not X. It\'s Y": say Y'],
  [/\b(?:this|that|which) is what\b[^.!?]*\blooks? like\b/i, 'a closing line that explains what the reader has just seen: cut it'],
  [/\b(?:the real (?:story|question|winner|surprise)|here['’]s (?:the thing|what|why)|at its core|tells? (?:a|the|its own) (?:\w+ )?story|speaks? volumes|let that sink in)\b/i, 'a run-up to the point: make the point'],
  [/\b(?:genuine(?:ly)?|notabl[ey]|crucial(?:ly)?|pivotal|testament|showcas\w+|delv\w+|underscor\w+|tapestry|vibrant|strikingly|remarkabl[ey])\b/i, 'a word AI overuses: cut it, or use a plain one'],
];

/** One line per habit and text: `"He didn't avoid fading. He just...": "not X. It's Y": say Y`. */
export function aiTells(texts: string[]): string[] {
  const found = new Set<string>();
  for (const text of texts.map((t) => t.replace(/\s+/g, ' ').trim())) {
    for (const [pattern, fix] of TELLS) {
      const m = text.match(pattern);
      if (!m) continue;
      const before = text.slice(0, m.index!), after = text.slice(m.index! + m[0].length);
      found.add(`"${before.length > 30 ? `...${before.slice(-30).replace(/^\S*\s/, '')}` : before}${m[0]}${after.length > 30 ? `${after.slice(0, 30).replace(/\s\S*$/, '')}...` : after}": ${fix}`);
    }
  }
  return [...found];
}

const CLAIMS = /\b(?:except(?! for the)|the only|is only|almost (?:any|every|no)\w*|every(?:one|body)|no ?(?:one|body)|never|than any\w*|of any|any other|(?:the|single) (?:\w+est|most|least)\b)/i;
const MAX = 120;

/** Lines that say something about everybody else. Each can be false while every number beside it is right. */
export const bigClaims = (texts: string[]): string[] =>
  [...new Set(texts.map((t) => t.replace(/\s+/g, ' ').trim()).flatMap((t) => t.match(/[^.!?]+(?:[.!?](?=\S)[^.!?]*)*[.!?]?/g) ?? []).map((s) => s.trim()))]
    .filter((s) => CLAIMS.test(s) && s.split(' ').length > 3) // not an option such as "Everyone"
    .map((s) => (s.length > MAX ? `${s.slice(0, MAX).replace(/\s\S*$/, '')}...` : s));

/** Words the Data card says not to use, and a forecast nothing calls one. */
export function cardWords(texts: string[], { avoid = {}, time }: Pick<Card, 'avoid' | 'time'>): string[] {
  const lines = [...new Set(texts.map((t) => t.replace(/\s+/g, ' ').trim()))];
  const found = Object.entries(avoid).flatMap(([word, instead]) => {
    const pattern = new RegExp(`(?<![\\p{L}\\d])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'iu');
    return lines.filter((l) => pattern.test(l)).map((l) => `"${l.length > MAX ? `${l.slice(0, MAX)}...` : l}": not "${word}", say "${instead}"`);
  });
  if (time?.forecast_from !== undefined && !lines.some((l) => /\b(?:forecasts?|project(?:ed|ions?)|predict(?:ed|ions?))\b/i.test(l))) {
    found.push(`the data is a forecast from ${time.forecast_from}, and no words on the page say so. If the app shows those years, label them, and say whose forecast it is`);
  }
  return found;
}

/** Runs in the page: every line the reader sees or hears. */
export function readWords(): string[] {
  const heard = [...document.querySelectorAll('[aria-label],[title],[alt]')].flatMap((e) => ['aria-label', 'title', 'alt'].map((a) => e.getAttribute(a) ?? ''));
  return [...new Set([document.title, ...document.body.innerText.split('\n'), ...heard].filter((t) => t.trim()))];
}
