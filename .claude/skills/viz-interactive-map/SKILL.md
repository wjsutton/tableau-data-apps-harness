---
name: viz-interactive-map
description: 'Interactive map: places, areas or routes the reader searches, picks, zooms and filters, linked to a list or chart. Use when readers explore where something is, what is near, or what happens along a route such as a run or ride.'
---

# Interactive map

**Use when** the reader asks the map their own question: where is mine, what is near, what happens along the way. **Skip when** the story makes the point with a map (`viz-maps-3d`), or the question is who has most (sorted bars).

Works as a panel in `viz-dashboard`, or the open ending of a story (`viz-explore`). There is no standard map: the question decides what is drawn, and what sits beside it. Three worked through: `references/examples.md`.

## 1. The question decides the map

| They ask | Draw | Beside it |
|---|---|---|
| Where is mine? | Every place, quiet; theirs lit | Search or list, the way in |
| Where is it high or low? | Areas shaded by a rate, or circles sized by a count | Ranked list, for exact values |
| What is near here? | Points, with distance from the pick | List sorted by distance |
| How do two times or groups differ? | One map of the difference, or two with the same view and scale | The size of the change |
| What happens along the way? | The route as a line, start and end marked, direction shown | Profile: height, pace or cost by distance |
| Where do most go? | Routes on top of each other, faint to strong | Count for the pick |
| Which route? | All routes grey, one lit; or each drawn small on its own if shape matters more than place | Length, climb, time per route |

Two questions fit? Two views with a switch, not two measures on one map.

**Does the map lead?** Only if the answer is a place. A map draws the eye first wherever it sits. When place is just how readers choose, make it a small picker and give the space to the answer.

## 2. Link map and charts

One state, as in `viz-dashboard` section 3. On top of that:

- **Place and row are one thing.** Pick either: both light, the row scrolls into view, the map moves only if the place is out of sight. Same colour in both.
- **Route and profile are one thing.** Point at the profile: a dot shows where that is on the route, and the other way round. Drag along the profile: that stretch lights on both, and the numbers become that stretch's distance, climb and time. Show all gives back the whole route.
- **Moving the map isn't filtering.** Numbers don't change because someone panned. Want them to follow the view? Make it a choice the reader turns on, and write it out: "In view: 14 of 60 shops".
- Filtering doesn't move the map, unless everything left is out of sight.
- The reader's pick stays lit and named at every zoom.

## 3. Moving around

- Opens on all the data, cropped close: no empty sea. Or on the reader's own patch, if known.
- Visible buttons: closer, further, **whole map**. Double-click and pinch are extras; many people never find them.
- The page still scrolls over the map. The wheel zooms only with Ctrl or Cmd held.
- Zoom adds detail, in steps you choose: regions, then towns, then shops, with names as they fit. Nothing gained by zooming? Leave it out.
- Marks and lines keep their size on screen. Colours mean the same at every zoom and filter.
- Few tools at first, the rest one step away. Up to 3 layers can be switched; what is on is written out.

## 4. Draw

- **Ground is quiet**: pale land, a few names, only the roads or water that help readers find themselves. Colour belongs to the data.
- **Count: circles. Rate: shading**, 4 to 6 steps, one hue; two hues only round a real midpoint.
- **Marks on top of each other**: see-through first, then counts per equal hexagon. Never numbered bubbles that hide what is in them without a word.
- **No data** has its own look and a line in the key: not the same as zero.
- **Routes**: a pale edge under the line so it shows on any ground. Colour along the line for one measure only.
- Key by the map, scale bar when distance matters. Height shading only if height is the question. No 3D.
- Tapped detail goes in a fixed place beside the map, not in a box over the neighbours.

## 5. Data

- Outlines and tracks are packed in the app and thinned to what the screen can show. Work out lengths and climbs from the full track **before** thinning.
- An outside map service (streets, satellite) needs the user's yes, its address in the manifest and its credit on the map. Nobody has tried one in a Data App here: test it early, and keep the packed outline as fallback.
- Say how many rows had no place, or one that didn't match.
- **People's tracks show where they live.** Cut the start and end off, never name a person, and show a street only where several people used it, unless the user says the tracks are theirs to show.
- Height from a watch is noisy: smooth it, and say so.

## On a phone

List and search first, or map in the top half with the list under it: never a map that fills the screen and traps the page. One finger scrolls the page; buttons zoom. A tap takes the nearest mark, within 24px. The profile runs full width under the route.

## Without a mouse

The list is the way in: every place on the map can be found and picked there, and it shows the same choice. So marks don't each need a Tab stop. Zoom buttons work by keyboard. The description says the pattern, with a direction and a number.

## Done when

- The first question is answered before anyone moves the map.
- A named place is found in two actions, without zooming by hand.
- Pick on the map, in the list and along the profile: all three agree. Whole map and Show all put it back.
- Page scrolls past it, on desktop and phone.
