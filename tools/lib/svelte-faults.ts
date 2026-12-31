// Svelte faults that compile without a warning and then draw the wrong thing, or stop redrawing. story.ts prints them after a build.
// Svelte's own autofixer finds these too, but among so many false alarms on finished apps that it can't be put in front of the Builder.
import { parse } from 'svelte/compiler';

type Node = { type: string; start: number; [key: string]: any };

function visit(node: any, look: (n: Node) => void): void {
  if (Array.isArray(node)) for (const n of node) visit(n, look);
  else if (node && typeof node === 'object') {
    if (typeof node.type === 'string') look(node);
    for (const [key, value] of Object.entries(node)) if (key !== 'metadata') visit(value, look);
  }
}

const calls = (n: Node | null | undefined, rune: string) => n?.type === 'CallExpression' && n.callee.type === 'Identifier' && n.callee.name === rune;

/** One "<line> <what is wrong>: <fix>" each. `code` must compile. */
export function svelteFaults(code: string): string[] {
  const tree = parse(code, { modern: true });
  const state = new Set<string>();
  visit(tree, (n) => { if (n.type === 'VariableDeclarator' && calls(n.init, '$state') && n.id.type === 'Identifier') state.add(n.id.name); });
  const faults: { at: number; say: string }[] = [];
  const add = (n: Node, say: string) => faults.push({ at: code.slice(0, n.start).split('\n').length, say });
  visit(tree, (n) => {
    const [first] = n.type === 'CallExpression' ? n.arguments : [];
    if (calls(n, '$derived') && /Function/.test(first?.type)) add(n, '$derived is given a function, so its value is the function: use $derived.by');
    if (calls(n, '$state') && first?.type === 'NewExpression' && /^(Map|Set)$/.test(first.callee.name)) add(n, `a ${first.callee.name} in $state doesn't redraw when it changes: use Svelte${first.callee.name} from svelte/reactivity`);
    if (n.type === 'EachBlock' && n.context && !n.key) add(n, '{#each} has no key, so marks can swap places when the list changes: add (id)');
    if (calls(n, '$effect') && first?.body?.type === 'BlockStatement' && first.body.body.length === 1) {
      const only = first.body.body[0].expression;
      if (only?.type !== 'AssignmentExpression' || !state.has(only.left.name)) return;
      let itself = only.operator !== '=';
      visit(only.right, (r) => { itself ||= r.type === 'Identifier' && r.name === only.left.name; });
      add(n, itself ? `this $effect changes "${only.left.name}", which it also reads, so it never stops` : `"${only.left.name}" only follows other values: use $derived, not $state with $effect`);
    }
  });
  return faults.sort((a, b) => a.at - b.at).map((f) => `${f.at} ${f.say}`);
}
