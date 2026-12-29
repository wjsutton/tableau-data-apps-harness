---
name: component-selector
description: 'Decide a data story the way award winners do, then choose its components: concept, opening, beats, look and ending, and which of scroll, steps, a dashboard, motion, pictures, film, sound, a map or an open control it needs. Use when planning or designing a Data App, sketching a concept, or judging one against award work.'
---

# Component selector

Full study, examples, sources: `references/data-visualisation-toolbox.md`. Designing: read section 4 (beats), section 7 (moving between sections). Rest: when a decision needs an example.

Tidy page, correct charts, true headings = **baseline**, not goal. Winners add one **concept**: single picture whole piece is about.

## First: read once, or come back?

`Form:` in your prompt says `dashboard`, or the user asked for one: read `viz-dashboard` and follow it. It replaces decisions 2 to 5, "Beats", the budget below and the "couldn't describe a dashboard" test. Mark, components and loud voice still hold. Everything else here is for stories.

## Decide these, in order

1. **Mark.** What one mark stands for. Up to ~400 things worth naming: one mark each. More, or story is an amount, rate or trend: line, bar, band, cell or area per group, one named case picked out. Heading claims an amount? Size shows it from the first beat that says so.
2. **One picture.** Learned once, then changes: regroups, rescales, recolours. Three beats in a row that look alike when small: merge them. New chart type needs reason ("same items can't show this").
3. **Hook.** Person, object, claim or puzzle, before method. What does first screen make reader want to know?
4. **Turn.** Obvious answer, why it isn't full story. No turn in data? Build-up: each beat adds one thing.
5. **Return.** Last beat: opening person or object, changed by what reader now knows. Only then open data up: "what about me?"
6. **Components.** How reader moves, what's added, what's left out: "Choose the components" below.
7. **Loud voice.** One headline face that carries subject, one thing at unexpected size (number, word, mark). Rest quiet: off-white or near-black page, grey data, colour only for what words are about. Ask what else wears palette: near-black + orange + white = adult site's branding, never.

## Beats

Ten jobs. Merge or drop unneeded, keep order.

| Beat | Job | Words |
|---|---|---|
| Hook | One person, object or claim | 10-25 |
| Question | The one thing this answers | 5-15 |
| Key | What one mark means | 20-35 |
| Whole | All data, grey | 15-30 |
| First finding | One group takes colour | 25-35 |
| Turn | Why that isn't full story | 20-40 |
| Build | 2-4 findings, same pattern | 25-35 each |
| Answer | Reply to question, plainly | 20-40 |
| Return | Opening person or object again | 20-40 |
| Explore | One control, then method, sources | as needed |

Explainer: 900-1,800 words in all. Paragraph: 23-37.

## Choose the components

Each there because story needs it. Read `.claude/skills/<name>/SKILL.md` for each chosen, before drawing it.

### Ask, in order

1. **Beat ranks, compares, tracks or splits an amount?** `viz-chart-form`, whatever else you choose.
2. **What changes?** Nothing: one strong still chart, `viz-annotation`, stop. Something: go on.
3. **Same items changing?** Yes: `viz-transition`. No: cut cleanly to new chart.
4. **Must compare exact values?** Both states on screen, `viz-small-multiples`, even if something also moves.
5. **Text between beats?** Line: `viz-stepper`. Paragraph: `viz-scroll-story`.
6. **Subject has face, sound, shape or place?** The one showpiece: `viz-imagery`, `viz-film-sound` or `viz-maps-3d`.
7. **Subject is a person who has spoken?** `quotes.json` there: `viz-quote`, one or two lines where the chart can't say why.
8. **"What about me?"** `viz-explore`, after story, never before.
9. **Motion off: still makes sense?** No: fix still version first.

### The components

| Skill | Use when | Skip when |
|---|---|---|
| `viz-annotation` | Always | Never |
| `viz-chart-form` | Beat ranks, compares, tracks or splits an amount | One picture's marks already answer |
| `viz-small-multiples` | Accurate comparison | One surprising change to reveal |
| `viz-scroll-story` | One visual, 4-10 states | Readers look up a number |
| `viz-dashboard` | Reader comes back to look up, compare or check their own patch | Stranger reads it once |
| `viz-stepper` | Each beat needs full attention, or phones first | Much text between beats |
| `viz-explore` | "What about me, or my area?" | Not yet told what matters |
| `viz-transition` | Same items regroup, reorder, change value | Views share no data |
| `viz-imagery` | Mechanism, tone, proof or human face | Only decorates, or competes with data |
| `viz-quote` | Subject is a person; reader wonders why | Says what the chart says, or no checked source |
| `viz-film-sound` | Real footage, complex render, or sound is subject | Only way to get message |
| `viz-maps-3d` | Shape, height or place is story | Data has no spatial meaning |
| `viz-interactive-map` | Reader searches, picks or follows places and routes themselves | Map makes one point, or question is who has most |

### Spend a budget

One way to move (scroll **or** steps), one showpiece at most, one control, **three chart forms at most, five to seven beats**, two beats at most with a different chart on phone. Each extra must be perfect on two screens in every state; judges dock each loose end. Good beat, not needed: cut. User's ask: never cut, fold into existing beat.

### Write it down

Table in `concept.md` or `style-guide.md`: component, beat served, why needed; those turned down, why. Row per chart: question, measure, form, comparison given up, phone choice (same, simplified or different: `viz-chart-form`, "On a phone").

## Where award work and the Critic's rubric pull apart

Rubric: answer on first screen, few controls, short reading. Winners often hold answer back. Scroll story: title screen opens the gap (`viz-scroll-story`, "Title screen"), beat 1 states the finding and shows it. No title screen: claim + proof share first screen.

## Done when

- One sentence names picture and turn ("one dot a match: watch home advantage drain away"), and couldn't describe a dashboard. (Form is a dashboard? `viz-dashboard`'s own test.)
- Every component has a beat that fails without it. Budget holds, or table says which ask breaks it.
