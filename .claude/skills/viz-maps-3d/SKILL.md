---
name: viz-maps-3d
description: Maps and 3D in a data story. Use when place, shape or height is what the story is about.
---

# Maps and 3D

**Use when** shape, height or place is the story. **Skip when** the data has no spatial meaning: having a country column is not a reason for a map. Ranking places is a bar chart. Readers search, pick or follow a route themselves: `viz-interactive-map`.

## How winners do it

Moody's flies one map between cities, with charts inside the text cards. "Culture in the Crosshairs" flies through laser scans of real damaged buildings. No winner whose code could be read ran a live 3D engine: 3D was rendered in advance and played as a clip.

## Build it

- Draw the map as SVG paths with `Kit.svgEl`, from a simplified outline packed inside the app: an app can't fetch map tiles from elsewhere. Label places directly.
- Size and count go in circles over the map, not in the fill: big empty areas shout otherwise. A rate can be a fill, in one hue, light to dark.
- Few regions, or areas that vary wildly in size: a tile grid, one equal square each.
- Zoom only to places the words name, and show where you are in the whole.
- Pair it with a ranked list, for exact values and for screen readers.
- 3D: a pre-rendered still or clip (`viz-film-sound`). Never a 3D chart.

## Done when

The pattern on the map can be said in one sentence that uses a direction or a neighbour ("the coast emptied first"). If it can't, use bars.
