---
name: viz-chart-form
description: 'Chart form: which measure and chart answer a beat''s question, and how to draw it. Use for every beat that ranks, compares, tracks or splits an amount.'
---

# Chart form

**Skip when** the one picture's own marks already answer the beat. `component-selector` budget holds. User's ask beats any line here.

## Choose

1. **Measure first**: total, rate, share, gap or change, whichever heading claims. Missed target: draw gap. Unequal groups: rate.
2. **Name comparison that must be easiest**, and the one given up.
3. Exact values: one chart. Shapes: `viz-small-multiples`.
4. Two forms fit? Draw both on real rows. Keep one whose finding shows first, heading covered.
5. Unfamiliar form: only if it shows what a familiar one can't. Teach with one named mark first.

| Question | Draw | Or |
|---|---|---|
| Change over time | Line, data fills 60-80% of height | Columns: under ~12 periods, compared as amounts |
| One line among many | It in colour, rest grey | Small multiples: every shape matters |
| Trends, different units | % change from first period, one axis | Two charts stacked: exact values matter |
| Who has most | Horizontal bars, sorted | Columns, natural order: ages, dates. Dots: past ten |
| Values far from zero | Dots, labelled axis, needn't start at zero | |
| Beat target or average? | Gap: bars either side of zero | Bar + target marker: amount matters too |
| Two moments | Slope or dumbbell | Sorted bars of change: lines bunch |
| Share | One bar to 100%, or waffle | Pie/donut: 2-3 parts, one plainly biggest, from 12 o'clock. Not a whole: bars |
| Parts across groups | Stacked bars, headline part on baseline | Panel per part: several matter |
| A to B, what moved it | Waterfall, connectors visible | |
| Two things together | Scatter, start from one named dot | |
| Spread | Dot each: `Kit.swarm` | Jitter or see-through: too many |
| Dense grid | Heat map, scale keyed with `Kit.key` ramp; two-way colours only round a real midpoint | Sized circles: few cells stand out |
| Who is linked to whom | Ranked dots or bars: links per person, top names printed | Network: user asked, or its shape is the finding |
| Place | Map if neighbours matter: `viz-maps-3d`; reader explores it: `viz-interactive-map` | Sorted bars: ranking places |
| Left at each stage | Bars from zero, loss printed between | |
| Just how big | Number, large | |

Radar, gauge, 3D, packed bubbles: rubric caps them. Redraw as bars or dots.

## On a phone

Each beat gets a phone choice, by what fits 390px, not habit:

- **Same**: marks, names readable and tappable as they are.
- **Simplified**: same chart, fewer names or marks up front, rest one tap away.
- **Different**: another form answers same question better. Two beats at most, the ones that need it most; each is a second chart to perfect. Doesn't count towards the three forms.

Not *same* if: names collide or go missing, marks under 24px that reader must tap one by one, two axes to read at once, chart needs over ~62% of screen height (rest is for words).

| Desktop | Phone, if *different* |
|---|---|
| Network | Ranked list, sized circles; tap one for its links |
| Bar or dot per item, by year | Row per decade, a square per item |
| Scatter, many dots | Strip per group, known names marked |
| Many columns, or wide stacked bars | Horizontal bars, one per group |
| Heat map, wide | Turn it: long side down the page |
| Small multiples, over 6 | The 4 the words name, rest folded |

- Both say the same thing: heading, numbers, colours, named items, asks met.
- Same items on both? Keep same marks, so they still travel between beats.
- User asked for a form by name (`user-asks.md`)? It stays on phone too: *same* or *simplified*, unless they said otherwise.

## Draw

- "Other" last, muted, whatever its size.
- Percentage bar: frame to 100%.
- Touching segments: 1-2px gap in page colour.
- Dashes = forecast, target or average only. Emphasis = colour, weight.
- Line markers only on points the words name.
- Long names flat: turn chart sideways, or familiar short form.
- Fewest digits that keep sentence true: 4.1m. Shares add to 100, or note rounding.
- Every value printed: drop scale. Else few pale gridlines.
- Scale on side the beat is about: right for latest values.
- Two measures in one chart only if their relationship is the heading.
- Giant flattens rest: inset full picture or narrow range; say so on chart, with giant's value. Would mislead? Keep full scale.
- Network round one hub: names level, in a column either side, one line each to the hub, count beside each name. Phone: a list. Links between many: lines for one at a time, the one heading names, then whoever reader picks. All lines at once, or tilted names round a ring = tangle. Heading answers "who?" with a name.

## Done when

Component table has row per chart: question, measure, form, comparison given up, phone choice and why. Heading covered, finding is first thing seen.
