# Story kit

A new app is written in Svelte on top of this kit, in its `story/` folder: read skill `svelte-story` too. An app without `story/` is plain JavaScript and stays so.

`npx tsx tools/kit.ts install --run <run-id>` adds `src/kit.css` and `src/kit.js` to the app, and `story/` to a new one. A sketch or a plain app starts from `tools/app/kit/starter.html`. It holds the parts every critique kept asking for, so the work goes on the story. Read `tools/app/kit/kit.js` for arguments; this file says which part solves what.

**The rule:** `draw(chart, step)` draws one step completely, from any earlier state. The moving version calls it on one chart; the still version (reduced motion, or the reader's own switch) calls it once per step on a chart of its own. So the two can't drift apart. Never write a second drawing path for stills.

| Need | Use | It takes care of |
|---|---|---|
| A story that scrolls or steps | `Kit.story(root, {setup, draw})`, `data-form="scroll"` or `"step"` | Pinned chart that fits its room under the longest heading, words never over marks, phone layout, progress bar in chapter colours (`data-colour` on a step), stills, resize, arrow keys. `data-thing="a ferry"` writes "Tap a ferry to read it" on every beat with a mark to read: don't write your own |
| The title screen of a scroll story | `<header class="kit-title">`: `h1`, `.kit-hook` (then `.stand` if needed), `.kit-title-picture`, `<a class="kit-cue" href="#story">` | One full screen on desktop and phone, the way down always in sight. The first beat after it gets extra height, so its chart stays as long as any other. The `.kit-story` comes straight after: its first beat is the first chart, pinned. The picture needs a name: `alt` on an image; `role="img"`, `aria-label` and `aria-describedby` the hook on an svg. A photo or drawing of somebody sits in an element with `data-faces="left"`, `"right"` or `"front"`. `style-check.ts` fails a scroll story without a title screen, or a link to a missing id |
| A dashboard: one screen, linked panels | `.kit-dash` from `starter-dashboard.html`; `Kit.dash(root, {state, panels, render, say})` gives `set(change)` and `reset()`. Svelte: `Panel` | Fills the screen, every panel redrawn from one state, Show all (`.kit-reset`), the change said aloud, resize, one column on a phone |
| The whole story by keyboard | Nothing: `Kit.story` does it | Tab goes from beat to beat, Enter into that beat's chart, Tab on to the next beat, Escape back to the words |
| A chart | `Kit.chart(host, {name, height, margin})` | 14px text is 14px on a phone. `c.phone` says when to simplify. `c.describe("<the finding>")` after each draw is read before the marks; axis text and names are not read, so it carries their point |
| What the colours mean, on every beat | `Kit.chart(host, {keyed: true})`, then `c.key([{label, colour, outline, faded}])` in every `draw` | Room kept above the chart, so nothing jumps. A light-to-dark or two-way scale is one item, `{ramp: [colours], from, to, scale: 'rate'}`, with `data-scale="rate"` on its marks. `style-check.ts` fails a beat with a colour nobody named |
| Marks a reader can follow | `Kit.marks(c, data, {key, attrs})` | Same key, same element all story long; interruptible moves; nothing moves for people who asked for less motion |
| One dot per thing, in columns | `Kit.stack(items, {col, base, room, colWidth})` | The biggest radius at which no two dots touch |
| One dot per thing, along a line | `Kit.swarm(items, {x, y, r})` | No overlaps, every item visible |
| Names on marks | `Kit.labels(c, items, {avoid})` | One line, two, then the item's `short` form, clear of names, marks, the edge and `avoid` (marks, or boxes `{x, y, w, h}`). Returns what it couldn't place: name fewer, or put those in words |
| Axes | `Kit.axis(c, 'bottom' or 'left', scale, {values, title})` | Few ticks, quiet rules, ends that stay on the page |
| Reading a mark | `Kit.readable(c, {text, onPick, order, selector})` | One tooltip for mouse, touch and keyboard, clear of the mark; a near tap counts, a scroll closes it; one Tab stop, then arrow keys. `tip: false` where the app already shows the answer. In a grid, give `order` (such as the year), or arrows jump down the columns. Two kinds of mark? Once for each `selector` |
| Saying a change aloud | `Kit.announce("...")` | Only for changes the reader made |
| A word that is a colour on the chart | `<span class="kit-key" style="--c:#…">` | The word and its marks match |
| The chart, for a screen reader | `<p class="kit-sr">Chart: ...</p>` in every step | The words come before the one chart, so each step says what the chart shows at that point |
| Somebody's own words | `<figure class="kit-quote" data-quote="V1">` with `blockquote` and `figcaption` (Svelte: `Quote`) | Set large, marks round it. `style-check.ts` compares words and credit with `quotes.json` |
| A number as the picture | `class="kit-big"` | |

Look: override the tokens (`--bg`, `--ink`, `--accent`, `--quiet`, `--head`, `--read`, `--label`) in `src/styles.css`, never `kit.css`. `.hot` on a mark gives it the accent.

Fonts: `npx tsx tools/fonts.ts` lists four Google faces and what each suits. `--run <run-id> --head "Zilla Slab" --read "Inter" --label "Oswald"` puts them inside `src/fonts.css`, licence included, and sets the three tokens. No other way works in every site: font files in the package failed to load, and a link to Google Fonts needs an administrator to allow it first (`harness/tableau-notes.md`). A sketch: `--out runs/<run-id>/concepts/<letter>/fonts.css`, linked as `fonts.css` after the kit. Western European letters only: other names fall back, so look at them. Never open `fonts.css`: it is one long line.

Charts the kit doesn't have (a network, a map) are drawn with `Kit.marks` and `Kit.svgEl` in the same `draw`, so they still move, rest and resize with the story.
