---
name: viz-scroll-story
description: A pinned chart that changes as the reader scrolls. Use when one visual goes through 4 to 10 states with a paragraph for each.
---

# Scroll story

**Use when** one visual changes through 4 to 10 states with a paragraph between them. **Skip when** readers want to look up a number, or each beat is only a line (`viz-stepper`).

## How winners do it

Three of the nine 2024 golds pin a changing graphic. The picture is learnt once and then regroups, recolours or rescales. Text stays in a narrow column; the graphic is wide. A progress bar in chapter colours says where you are. Scroll speed and direction belong to the reader.

## Title screen

First screen, whole screen, before any chart to read:

- **Name**: subject, few words, biggest type in piece.
- **Hook**: sells the story, like a film poster. Speaks to reader, opens gap only scrolling closes: what they think they know, then what they don't. Finding stays untold.
  - Could someone mark it true or false? Then it is a fact, however nicely put ("Most of its trains run late"): rewrite. `style-check.ts` fails a number in it.
  - Still true: no claim the data can't back. One line under it may tease with one number.
  - Test: covers up, would stranger ask "go on"? Write five, keep best.
- **Picture**: subject itself. Licensed photo or drawing the user supplied (`viz-imagery`); else story's own marks drawn large, or one huge number. Not a boxed chart: no axis, key or tooltip.
- **Facing**: person looks into page, towards title. Faces right: stands left. Faces left: stands right. Faces front: centre. Never mirror a photo to fit. Phone: above title.
- **Way down**: `Scroll to begin`, or what comes next, linked to `#story`.
- Under 40 words. Credits, method, how to read: later.
- Last beat returns to this picture, changed.

Next thing after it is the story's first `.kit-step`: chart pins at once and stays, every later visual changes it. No loose chart or section between. That beat: main number, plus what one mark means. Its chart stays at least half a screen of scrolling before beat 2 (kit does it).

## Build it

- `Kit.story` with `data-form="scroll"`, one `.kit-step` a beat. `draw(chart, step)` draws a whole step from any earlier one: scrolling back must give the same picture.
- **Triggered**, not scrubbed: text reaches a line, the move plays by itself, and no chart is ever left half-changed.
- Each beat: the heading changes, the marks move, the rest goes quiet (`viz-annotation`), then stillness to read.
- Words never lie over marks. On a phone the chart is on top and the words pass under it.
- `svh` for heights, never `vh`: a phone's address bar resizes the screen.
- The chart's state after the story, and between beats, is a finished picture too.

## Done when

Title screen alone makes a stranger scroll. Every beat's still frame makes its point alone, a fast scroll to the end and back leaves nothing wrong, and reduced motion shows every beat with its own chart.
