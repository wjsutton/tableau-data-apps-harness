---
name: viz-quote
description: The words of the person a data story is about, set large at the moment they fit. Use when the subject is a person, a career or a team.
---

# Quotes

**Use when** the story is about somebody who has spoken: a life, a career, a team, an event with witnesses. **Skip when** nobody in the data has a voice, or no line under `quotes` in `quotes.json` answers this story's question.

Numbers show what they did. Only they can say why. Ask what the reader wonders at each beat ("still working at 90?"), then let the person answer, or ask it themselves.

## Choose

- One or two in a story, three at most. Each does a job the chart can't: motive, doubt, humour, cost. Says the same as the heading? Cut it.
- **Said** beats **role**. A line from a film is a character's, written by somebody else: good for "you know this one", never as proof of what the person thinks.
- Best place: right after the number that raises the question. Next best: the turn, or the return.
- Data and quote disagree? That is a beat: show both.
- Not on the title screen as the hook, unless it sells the story better than your own line.

## Build it

- Svelte: `<Quote id="V1" words="..." credit="..." />`. Plain: `figure.kit-quote[data-quote="V1"]` holding `blockquote` and `figcaption`.
- Loudest thing on its beat. Heading above it stays short. One line of text after it at most, tying it to the data.
- Beat already has a big number or bars beside the words? Quote supports: set it at the heading's size, `clamp(28px, 3vw, 34px)`, or the beat breaks `type-sizes`.
- Chart stays pinned and goes quiet: only the marks the quote is about stay lit.
- Words and credit are copied from `quotes.json`, letter for letter. Cut nothing, join nothing, translate nothing. Too long? Choose another.
- Credit says who, at what age or when, and to whom. A role: "As <character> in <film>, <year>. Written by ...".
- Real text, never a picture of text, never over a face.

## Done when

`style-check.ts` finds every quote in `quotes.json`. Cover the quote: the reader is left with a question the chart can't answer.
