---
name: viz-film-sound
description: Video and sound in a data story. Use when real footage, a complex render or a voice is the evidence, or when sound is the subject.
---

# Film and sound

**Use when** there is real footage, a complex 3D render, or something to share as a clip; when sound is the subject, or a voice adds intimacy. **Skip when** readers need to interact with it or select its text, or it would be the only way to get the message.

## How winners do it

The cladding-fires story plays 15 short clips, one per scroll step, each pausing the last. "Love Song" plays the songs it classifies. "Better Catastrophe" is nearly an hour of narration over a chart you can also read.

## Build it

- Short clips, one per beat, triggered, muted, `playsinline`, with a poster frame that makes the point by itself. Pause the last when the next starts.
- **Sound only after a tap**, on a button that says what will play and how long it is.
- Anything that starts by itself and runs over five seconds needs a visible pause (WCAG 2.2.2, level A). Reduced motion: the poster.
- Captions or a transcript, and the same finding in words on the page.
- The clip travels inside the app: keep the total under 5MB. Clip-on-scroll at 24 frames a second can crash phones; prefer an ordinary clip.

## Done when

The story is complete with sound off and video blocked.
