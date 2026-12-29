## State
Loop 03 (last) finished and published as `Data App`: https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17985270729660/Measlescameback (view f0cdad72-cdc3-4823-82e0-50f25bf8869c). .twbx tmp/loop-03/measles-came-back.twbx. Final live checks 17/17; both live tests used. Both Gates pass.

## Learnt
- index.html needs the viewport meta tag, or phone pictures lay out as desktop.
- Kit door buttons are invisible to a `focus` step: tests reach beats by Tab (cliff 2, wall 3, yours 8).
- Tooltip must live in document.body, not in a foreignObject.
- Canvas needs role="img" + aria-describedby of 40+ characters (title wall too, via its parent); hiding it fails the Gate.
- Title screen's hidden text counts towards its 40 words; a phone beat takes 70 words at most.
- State rates are pooled (cases / population from rate), matching facts F15.
- A long desktop key label wraps and gets clipped: keep key entries short.
- Live: title 1.3-1.9 s, data 8.7-10.8 s, query 1.8 s. perf --select can't reach the state picker: run without it.
- Run style-check.ts and humanized.ts again after any app change.
- run.ts save-loop takes no --run.
- Columns are built in layout.js stacked() (rate colours, DC grey #858a8f).
- Pointer positions come from the svg's box, not the hit rect (it starts at y=30).
- SVG animations over 0.4 s are caught half-drawn by the pictures.
- style-check counts a colour both filled and outlined as two things: end dots as <marker> don't count.
- "Stretched N times" means height per case (pixels per unit), not the ratio of axis tops.
- The source article says cases only began to decline after the vaccines: don't claim a steady earlier fall.

## Rejected + why
- kit Things/readable for 4,800 squares: canvas + one cursor instead.
- Grey hatch on outside columns: that hatch means "no figure" (crimson used).
- Picker on the wall beat (decide-01 F2).
- "No year from 1992 to 2025 reached this" label: heading already says it.

## Open fixes + why
- 2026 count (9,210) not rechecked against CDC's 29 December update.
- Query over 1 s: the wall needs every row.
- F35: Gate needs the canvas description.
- damage D2 (answer beat has no "outside the data" key), D3 (phone state view spacing): low, left.

## Next
Nothing: the run's loops are done.
