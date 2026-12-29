---
name: viz-dashboard
description: 'Full screen dashboard: headline numbers and linked charts on one screen, filtered together. Principles for laying out panels by the questions they answer, and for cross filtering. Use when readers come back to look things up, compare many items or check on their own patch, or the user asks for a dashboard.'
---

# Dashboard

**Use when** the reader knows the subject and comes back: which region, which product, what changed, what needs me? **Skip when** a stranger reads it once: tell a story (`viz-scroll-story`, `viz-stepper`).

It replaces the story, not the thinking. No title screen, no beats, no hook. Still one main question, one loud thing, true headings.

There is no standard layout. The questions decide it: work through 1 to 3 in order, then draw. Stuck, or it looks like every other dashboard? `references/examples.md` works three through: same data, different questions, different arrangement.

## 1. Questions first

List what the reader asks, in the order they ask it. One row each, in `concept.md` or `style-guide.md`:

| Question, in their words | What must be compared | Measure | Chart (`viz-chart-form`) | A pick here changes |
|---|---|---|---|---|

- The first row is the main question, with the one number that answers it. That number has a comparison (last period, target, average) or it isn't an answer. The data has none? Say what the number covers.
- Every later row is a question the row above raises. No question, no panel. Two rows with the same comparison: one panel.
- The data can't answer a row? Cut it, and say so in the foot if the reader would expect it.

## 2. Layout follows the questions

- **Size = importance.** The panel that answers the main question is plainly the largest. Equal panels say "you work it out".
- **Position = order of asking.** Answer, then why, then detail. People start at the name and the big numbers, then split up: each panel must make sense whichever comes next.
- **Closeness = dependence.** Things read together sit together: a number by its trend, a cause by its effect, a control by what it changes. A control that changes everything sits above everything.
- **Alignment = comparison.** Panels the reader compares share a scale, an order and an edge: same months above one another, same regions on the same rows.
- **Loudness = the lead.** A map or a bright chart gets read first wherever it is. If it isn't the answer, make it small or grey.

What the question needs side by side:

| They ask | Keep together | A pick should |
|---|---|---|
| How are we doing? | Number, its comparison, its trend; then what makes it up | Show one part's number and trend |
| Which one is out of line? | Every item, same chart, same scale, sorted by gap | Light that item everywhere |
| Why did it change? | The change and its parts, same units, same order | Open that part one level down |
| What needs me? | A ranked list, with the reason in the row | Fill in the detail beside it |
| What about mine? | The choice first, then all about it, the rest behind as comparison | Swap whose it is |
| Where? | Map and list of the same places: `viz-interactive-map` | Light the place in both |

Several fit? The main question's row wins the space; others get a panel or go.

**Out of room?** In this order: cut a question, sum to a higher level, move detail one pick away, scroll a table inside its panel. A second page last: it breaks comparison.

## 3. Plan the links

Before drawing, write what each pick does to each panel: **filters**, **lights up**, or **stays**.

- **Filter** when the reader needs the new total or trend for the pick. **Light up** when they need the pick against the rest: a rank, a share, a spread. **Stay** when the panel doesn't have that field, or is the yardstick: then it says so ("All regions").
- The panel that was picked in never filters itself. It keeps all its marks and lights the pick, so the reader can compare and pick another.
- A trend keeps its whole range when a period is picked, and lights that period.
- Picks in different fields add up: North **and** Chairs. A second pick in the same field replaces the first, unless comparing two is the question; then each keeps one colour everywhere.
- The comparison moves with the pick. North is compared with North last year, and a share says what it is a share of.
- Link what helps answer a row in the table. A link that answers nothing is noise.

Then, for all of them:

- One state for the page. Tiles, sentence, headings, charts, keys and descriptions are all worked out from it, so none is left behind.
- A mark and the control for its field do the same thing. Picking it again undoes it.
- Click picks. Hover only shows a value: nothing refilters under a passing mouse.
- Marks that can be picked look it, and the lead panel says so once ("Click a region to filter").
- What is on is always written out: "North, 2026". **Show all** sits beside the controls and puts everything back.
- Opens on everything, or on the patch most readers own. Never on an empty choice.
- A choice with no rows says so in the panel, in words. Scales stay put while filtering, unless the marks become too small to read; then the axis says it changed.
- Totals add up: tiles, bars and table give the same number for the same choice. A rate over several rows is total over total.

## Budget

One screen at 1440 x 900: up to **4 number tiles, 4 panels, 4 controls**. Tiles and panels together: 4 to 6 for an executive, 5 to 8 for a manager. Three chart forms. Unsure? Fewer.

Page doesn't scroll on a desktop. A long table scrolls inside its own panel, header fixed, and says how many rows there are.

## Draw

Kit: `.kit-dash`, `Kit.dash` (`harness/kit.md`). Svelte: `kit.ts install --form dashboard`. The starter's arrangement is a placeholder: set each panel's `--cols` (of 12) and `--rows`, and the order, from section 2.

- **Head**: name, one sentence with the main finding, controls for the whole page. No logo, no banner.
- **Numbers**: name, number, comparison in words ("up 4% on 2025"). Never an arrow or a colour alone. The data has dates? A small trend beside it, latest period lit.
- **Bars** with a last year or target: a tick across the bar, keyed once.
- **Headings** state the finding for what is picked, worked out from the rows ("Chairs lead in the North"). Can't be made true for every choice? Name the measure and the split: "Sales by product, North".
- **Foot**: source, date of the data, caveats that change a reading. One line; method folded away.

## On a phone

One column in the order of the questions, page scrolls. Controls come before what they change. Each panel is its own picture, about 320px tall, choice as in `viz-chart-form`. A wide table becomes a ranked list. A pick changes something off screen? What is on stays in view, or the reader won't know.

## Done when

- Every panel points to its question. Cover the headings: the largest panel still answers the first one.
- The main number and what it is compared with are read in 5 seconds. A named item's value is found in two actions.
- For the first, a middle, the last and an empty choice, every tile, heading and chart does what the link plan says. Show all undoes it.
- Nothing scrolls at 1440 x 900 but a table inside its panel.
