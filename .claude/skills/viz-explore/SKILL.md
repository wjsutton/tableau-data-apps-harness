---
name: viz-explore
description: 'Open exploration: the control that answers "what about me, or mine?". Use when readers will look for themselves, their area or a favourite in the data, and to end a guided story.'
---

# Open exploration

**Use when** people ask "what about me, or my area?". **Skip when** they haven't yet been told what matters: guide first, open later.

## How winners do it

Moody's walks you across America, then lets you pick your city. "This is a Teenager" returns to its first person and then opens the data. "Love Song" lets you change its definition of love and see whether the answer holds.

## Build it

- **One main control**, set to a useful default, after the story's last beat. It changes the chart the reader already knows; it doesn't bring a new one.
- The default shows something the beat before it didn't: the same number twice reads as a repeat.
- **The control shows only what has been applied.** Nothing chosen yet: it is empty, or its default is already drawn on the chart. A slider resting at 40 with nothing marked at 40 is a fault.
- Every change does three things together: the marks change, one plain sentence says the result, and `Kit.announce` says it aloud. Marks, sentence, key, notes and chart description all stay true: write one `render(state)` that sets them all from the same state, so none is left behind.
- Check the rule on every kind of mark. If earlier titles fade, they all do: filled, hollow, ringed.
- A visible way back to the default, beside the control. Nonsense input gets a kind sentence.
- Marks a reader may want to follow can be picked, with the same result as the control. A finger needs 24px: smaller marks pick the nearest one, and the full list is one tap away.
- A picked item's details appear once, in room kept for them, and cover nothing the reader is comparing.

## Done when

For three values, the first and last possible ones included, the picture, the sentence and the key agree mark by mark, and one tap undoes it.
