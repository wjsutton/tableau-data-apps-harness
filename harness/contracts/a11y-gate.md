# Accessibility Gate

```
npx tsx tools/a11y-gate.ts --run <run-id> [--loop NN]
```

Checks the app against WCAG 2.2 AA, as far as a machine can tell. It runs the app as `local-app.ts` does, in the default load and every state in `interactions.json`, each at its own size (1600 x 1000, or the phone for a phone entry) and again at 390 px wide. The default load is also checked at 320 px. `local-app.ts` makes the same checks and writes a report too, as a `check`, which uses up no tries. If any pass in `gates/` is for the same app and the same `interactions.json`, the Gate accepts it and runs nothing.

| Check | WCAG | Blocks? |
|---|---|---|
| axe-core's WCAG 2.0 to 2.2 A and AA rules | several | `critical` and `serious` |
| Marks (SVG shapes, coloured cells, HTML bars) have 3:1 contrast with the background, by fill or outline | 1.4.11 | yes, except a graded colour scale and marks with `data-a11y-context` |
| Text in charts and their cells has 4.5:1, or 3:1 if large, against what is behind it | 1.4.3 | yes |
| Every chart, canvas included, has a name and a text alternative | 1.1.1 | yes |
| Series are told apart by more than colour; no two look alike to someone with deuteranopia or protanopia | 1.4.1 | no |
| At 320 px the page doesn't scroll sideways, and boxes that do have a name | 1.4.10 | yes |
| Bars start at zero: their lengths are in proportion to their `data-bar-value` | none | yes; bars without the attribute are only reported |
| Controls are at least 24 x 24 CSS px (a label counts; links in a sentence are exempt; the spacing exception isn't applied) | 2.5.8 | yes, except marks in a chart |

- **A chart** is an `svg` or `canvas` of at least 80 x 40 px, a table whose cells are coloured by value, or five or more empty coloured HTML boxes together. Smaller ones count as icons.
- **Name:** `aria-label`, `aria-labelledby`, `<title>`, `figcaption` or `caption`, on the chart or the `figure`, `role="img"` or `role="group"` around it. For HTML bars, a heading will do.
- **Text alternative:** at least 40 characters from `aria-describedby`, `aria-details`, `aria-description`, `<desc>` or a `figcaption`, other than the name; or a table in the same `figure`, `section`, `article` or group; or cells or bars whose values are there as text.
- **`data-a11y-context="<reason>"`**, on a mark or a group around it, says the marks are only background. With a reason they are reported but don't block; with none they do.
- **`data-bar-value="<number>"`**, on a bar, is the number its length shows; for a bar drawn from an average, the gap from it. Bars are alike shapes in one chart that share a starting line, within 3 px or 4% of the longest. Stacked bars and bars with no common line aren't judged. SVG `rect`s without the attribute are reported; HTML bars without it aren't noticed.
- **A graded colour scale** is more than 8 colours, or 4 or more running from light to dark within one hue, or 5 or more within two. WCAG exempts heat maps.
- Left out: gridlines, ticks, and shapes whose class or ID names an axis, grid, band, background or the like.
- Long runs of alike siblings (30 or more table rows) are sampled for axe. The contrast of chart cells is measured on all of them.

Failures print one line per issue, `- <element>: <rule>: <measured>. <fix>. [<states>]`, at most 10, then what is worth fixing but doesn't block. Exit 0 passed; 1 error, such as a wrong query, which is not an attempt; 3 failed. An app that doesn't load fails. A state whose steps fail is listed as not reached, and doesn't block.

Every run writes `gates/a11y-<NN>-<n>.json` and a line in `gates/log.md`, in the same way as the Data Gate:

```json
{"gate": "a11y", "loop": "02", "attempt": 1, "trigger": "run|check", "at": "<ISO time>", "app_hash": "<sha256 of content/>",
 "interactions_hash": "<or null>", "passed": false,
 "issues": [{"element": "rect.bar in svg", "rule": "1.4.11 contrast of marks", "measured": "...", "fix": "...", "blocks": true, "states": ["full"]}],
 "feedback": [], "states": ["full", "filter-men"], "not_reached": [], "not_checked": ["canvas: contrast and colours inside a canvas"],
 "reused": null}
```

`feedback` has the issues that don't block, and `not_checked` what no check could measure. The report is for the Builder, who works through it before publishing; the Critic never gets it. `reused` names the report a pass rests on. `gate_attempts` applies to each Gate separately.
