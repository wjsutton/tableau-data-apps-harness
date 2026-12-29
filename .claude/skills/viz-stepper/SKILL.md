---
name: viz-stepper
description: A tap-through story, one beat per screen. Use when each beat is a line of text that needs full attention, or phones come first.
---

# Stepper

**Use when** each beat needs full attention, or phones come first. **Skip when** there is a lot of text between beats (`viz-scroll-story`).

## How winners do it

"Is the Love Song Dying?" (gold and Most Beautiful, 2024) is 26 taps, not a scroll: one bubble per song, about 34 words a step, and a progress bar in segments coloured by chapter, with the same colour on the key word and the bubbles. McKenna's 2017 study found no significant difference between scrolling and stepping.

## Build it

- `Kit.story` with `data-form="step"`: Back, Next, arrow keys, "3 of 9" and the progress bar come with it.
- One screen, no scrolling inside a beat, at 390 x 844 too. The words sit in a fixed place above the chart, and the chart never jumps when a line wraps.
- One change per tap. If a tap changes two things, make it two taps.
- The first screen says the story is tapped, and holds a claim and a picture worth the first tap.
- Method, sources and any table follow below the stepper, reachable without tapping through.

## Done when

Someone tapping at reading speed always knows what changed and why, Back undoes it exactly, and the last step says it is the last.
