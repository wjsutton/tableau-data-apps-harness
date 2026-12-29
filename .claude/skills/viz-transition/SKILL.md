---
name: viz-transition
description: Animated transitions between two states of the same marks. Use when the same items regroup, reorder or change value from one beat to the next.
---

# Animated transition

**Use when** the same items regroup, reorder or change value. **Skip when** the two views share no data, readers must hold the old value in memory, or many things would move in different directions at once.

## What it buys

Attention and continuity, not understanding: McKenna 2017 found more engagement and no major difference in comprehension. So the frame at the end must make the point alone.

## Six reasons to move something

The same things grouped differently; look here, not there; add one layer at a time; it happened in this order; pull back from one to all; show how a process spreads. None of these: don't move it. Charts that merely "arrive" slow people down.

## Build it

- `Kit.marks` with the same `key` for the same thing all story long, so a reader can follow one mark from the first beat to the last.
- One change at a time: heading (0 to 0.3s), marks travel (0.3 to 0.9s), highlight (0.9 to 1.2s), then still. Half a second to a second for a move.
- Position **or** size **or** fill in one transition. Marks keep one shape for the whole story; those a beat is not about may shrink (`viz-annotation`).
- Hold back what a later beat is about: if hollow marks are the turn, every mark is solid until then, and the reader sees them empty.
- No loops. Anything over five seconds has a pause control. Reduced motion gets the end frame at once.

## Done when

You can follow one named mark through every beat, and each end frame passes with motion off.
