// Which numbers in a text are in none of the run's Facts, nor in data-profile.md? Used on an app's first screen (checks.ts)
// and on the story brief (check-facts.ts).
import type { Fact } from './facts.ts';
import { matchesShown, matchesValue, numbersIn, type ShownNumber } from './numbers.ts';

// A numbered list doesn't make 1, 2 and 3 true.
const unnumbered = (text: string) => text.replace(/^\s*(?:#+ *)?\d{1,2}[.)]\s/gm, '');

export function unknownNumbers(text: string, facts: Fact[], profileText: string): { shown: number; unknown: ShownNumber[] } {
  const sources = [unnumbered(profileText), ...facts.flatMap((f) => [f.claim, f.caveat ?? '', typeof f.value === 'string' ? f.value : ''])];
  const known = sources.flatMap(numbersIn);
  const isKnown = (n: ShownNumber) => facts.some((f) => typeof f.value === 'number' && matchesValue(n, f.value, f.unit)) || known.some((k) => matchesShown(n, k));
  const shown = numbersIn(text);
  return { shown: shown.length, unknown: shown.filter((n) => !isKnown(n)) };
}

/** The number and a few words each side: 2708 in "did not finish. (2708 men and 4607 women". */
export function around(text: string, n: ShownNumber): string {
  const before = text.slice(Math.max(0, n.at - 25), n.at).replace(n.at > 25 ? /^\S*\s/ : '', '');
  const end = n.at + n.text.length;
  const after = text.slice(end, end + 25).replace(text.length > end + 25 ? /\s\S*$/ : '', '');
  return `${n.text.trim()} in "${(before + n.text + after).replace(/\s+/g, ' ').trim()}"`;
}
