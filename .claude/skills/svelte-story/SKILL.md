---
name: svelte-story
description: Build or edit a data app in Svelte, D3 and SveltePlot, in files a person can follow. Use for every new app, and any app with a story/ folder.
---

# Svelte story

A person will open these files after you. They find the right one from its name, and change it without reading the rest. The stack is the one The Pudding's starter uses; the story kit still runs the story, so `harness/kit.md` holds too: beats, pinned chart, phone layout, stills, one tooltip, label placement.

| Step | Do |
|---|---|
| Install | `npx tsx tools/kit.ts install --run <run-id>` gives a new app `story/`. Running it again updates the kit and `story/lib/` only |
| Write | The app's own files in `story/`. It starts as a small working story in the shape below: replace its contents, keep its shape |
| Build | `npx tsx tools/story.ts build --run <run-id>` prints what to fix. Every check rebuilds if `story/` changed |

`content/src/story.js` and `story.css` are built. Everything ends up in one script, because the sandbox refuses modules: no `import()` and no files fetched at run time. Import only `svelte`, `d3` (named imports) and `svelteplot`.

**A dashboard:** `kit.ts install --run <run-id> --form dashboard`. Same parts and rules, without beats: `App.svelte` holds the state, head, tiles and foot; each panel is a file in `panels/`, drawn inside `Panel` (`name`, `title`, `says`, `key`, `cols`, `rows`, its drawing as `chart(c)`). `c.phone` is true in any narrow panel. Its README says which file is which.

## One job per file

| File | Holds |
|---|---|
| `App.svelte` | The words, the order of the beats, the reader's choices (`$state`) |
| `Title.svelte` | Title screen: name, hook, picture, way down (`viz-scroll-story`) |
| `Chart.svelte` | `BEATS`, one line a beat: its picture and where that puts each mark. Which marks stand out. The travelling marks |
| `pictures/<Name>.svelte` | One picture: `place<Name>(data, c)` in `<script module>` gives `at(d)`, and the markup draws what belongs to that picture alone: axis, rules, notes, names. `part` says behind or in front of the marks |
| `Mark.svelte` | One mark, drawn round 0,0. The key draws the same one |
| `data.js` | What the story's words mean in the data: `arctic(ferry)`, `bestOf(ferries)` |
| `README.md` | "To change this, open that", a line a file, in the reader's words |

- **A new picture is a new file,** plus a line in `BEATS` and one in `README.md`. A beat that needs its own notes over a shared picture gets `notes/<Beat>.svelte`.
- **A different chart on a phone** is a picture of its own, `pictures/<Name>Phone.svelte`, on that beat's line in `BEATS`: `phone: { Picture, place }`. Same rows, same `data.js`, so the numbers can't differ; `Things` moves the same marks. `says` gives the finding, so that it is true of both charts. Only simplified? Branch on `c.phone` inside the one picture.
- **Past 150 lines a file does two jobs.** The build names it: split it by job.
- **Whole words:** `ferry`, `rowHeight`, `standsOut`. One statement a line. A comment gives a reason the code can't.
- **Each file opens with one line** saying what the reader of the story sees from it.

## Editing

1. Open `story/README.md` before any other file, then only the files it names for the change.
2. Edit there. A second file changing for one request is normal for words plus picture; a third means something sits in the wrong file: move it.
3. Build, run `local-app.ts`, look at the changed beats on desktop and phone. Update `README.md` if a file came, went or changed jobs.

Older app with everything in one file? Split it by the table first, changing no picture, and check the pictures match. Then edit.

## Which part draws what

| Picture | Use | Why |
|---|---|---|
| The same items through several beats | `Things` with `Mark.svelte`, D3 scales and layouts for `at` | A key keeps its mark, so it travels |
| One standard chart: bars, lines, dots by value, areas, heat map, small multiples | `Plot` from `svelteplot`, with its marks | Scales, axes and grid done. It moves nothing between beats, so not for items a reader follows |
| Network, tree, packing, beeswarm, map | D3 for the positions, Svelte for the drawing | D3 never touches the page: no `d3.select` |
| Axis on a chart of your own | D3 `ticks()` in an `{#each}` | Few ticks, classes `kit-rule` and `kit-ax-title` |

## The parts in `story/lib/`

- **`Story`** `name`, `says(step)`: the chart's name and finding, for a screen reader: read before the marks, and in place of axis text and notes, which sit in a group with `aria-hidden`. `thing`: what one mark is ("a ferry"); the kit writes the invitation to read it. `key(step)`: list of `{label, colour}`, with `outline: true` for a hollow mark or `faded: 0.4` for a faint one, `{label, mark: snippet}` or, for a colour scale, `{ramp, from, to, scale}`, on every beat that needs one. `form`: `scroll` or `step`. `chart(c)`: the drawing. `c.w`, `c.h`, `c.phone`, `c.step`, `c.moves`.
- **`Step`** `id`, `title`, `says`, `colour`; its words inside.
- **`Things`** `c`, `items`, `key(d)`, `at(d)` gives `{x, y}`, `mark(d)` snippet drawn round 0,0, `text(d)` gives `[title, line...]`, `onPick(d)`, `order(d)`, `tip={false}` where the app shows the answer itself.
- **`Names`** `c`, `items` as `{x, y, r, text, short, strong}`, `avoid` as `{x, y, r}` or `{x, y, w, h}`, `onDropped(names)`: names with no room. Any name the words use must be on the picture, so make room or change the words.

## Rules

- **Title first.** `main.js` mounts the page before the data is in and hands `App` the promise. Name, hook, photo and way down never wait for a row; only marks drawn from data sit in `{#await}`. Tableau takes seconds: the reader spends them on the title screen.
- **Svelte 5 only:** `$props`, `$state`, `$derived`, snippets, `onclick`. A value worked out inside markup is `{const x = $derived(...)}`, not `{@const}`.
- **Unsure of Svelte syntax, or the build names a fault you can't place?** `mcp__svelte__get-documentation` with one section by name (`$derived`, `snippet`, `{#each ...}`); `list-sections` is long, so only if the name is wrong. No Svelte tools? Carry on: they need the internet. Parts in `story/lib/` are here and in `harness/kit.md`, not there.
- **`$state.raw` for a picked row.** `$state` wraps it, and then `list.includes(row)` is false.
- **One drawing.** `Chart` depends only on `c.step` and the reader's own choices, so the still version is right by itself.
- **A reader's control shows only while its own beat's picture does.** On a phone the words arrive before the chart changes, so hide it until `c.step` is its beat. It changes `$state`; then `Kit.announce("...")`.
- **Faded marks** carry `data-a11y-context="why"` and stay visible.
- **Style SveltePlot.** Its defaults are plain: set font, colours and grid from `style-guide.md`. Text at least 13px on a phone.
- **Every mark in SVG `fill` and `stroke`,** so the checks can read its colour.

## Done when

The build prints nothing to fix, the checks pass, and `README.md` alone tells someone which file to open for any change to the words, the order, a picture or a colour.
