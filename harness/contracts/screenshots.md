# Screenshots

`tools/screenshot.ts` CLI:

```
npx tsx tools/screenshot.ts --run <run-id> --loop <NN|final> --view-url <url> [--filters filters.json] [--all]
```

**Critic set.** A loop runs only the entries the Critic needs to see: entries with no steps (the phone view, and desktop ones, which share `full`'s load), the first entry in file order with a `hover`, a `select`, a `tap` and a `key` step, and any entry with `"live": true`. Their checks count as usual. `--all`, and always `--loop final`, runs every entry. `local-app.ts` runs every entry every loop; the full live run is the safety net against a local stand-in that differs from Tableau, once for the app that is published: the Builder uses `--all` on the last loop, `run.ts final-from` refuses a loop whose screenshots lack an entry, and `check-run.ts` fails a `screenshots/final/` that does.

`--filters` file: a list of entries, one image each. Entries with no steps (and no `device` or `in_view`) share the load of `full`, because they change nothing. Other desktop entries with no `in_view` whose first step is not a `key` reuse `full`'s page: the embed's `revertAllAsync` makes Tableau build the app a new frame, with hover and storage reset (reloading the app's frame alone hangs in `initializeAsync`). Phone entries, `in_view` entries and entries that start with a key get a fresh load. If a revert doesn't give a new frame, the rest load the page again in the same browser context. Each needs a `name` and at least one of `steps`, `device` and `expect`; `"live": true` puts it in the critic set. An entry with `steps` must also have a check, in its own `expect` or an `expect` step, or the file is refused (`local-app.ts` too):

```json
[{"name": "men", "steps": [{"select": "Gender", "value": "Male"}], "expect": [{"number": 111, "unit": "runners"}]},
 {"name": "tooltip", "steps": [{"hover": "Heatmap of every", "at": [0.5, 0.06]}], "expect": [{"text": "Ricky Flynn"}]},
 {"name": "phone", "device": "phone"},
 {"name": "phone row", "device": "phone", "steps": [{"tap": "Heatmap of every", "at": [0.5, 0.5]}], "expect": [{"text": "Meb Keflezighi"}]},
 {"name": "pin", "steps": [{"click": "Heatmap of every", "at": [0.5, 0.9]}, {"expect": [{"text": "Pinned:"}]}, {"key": "Escape"}],
  "expect": [{"no_text": "Pinned:"}]}]
```

**Steps** work the app's own controls by accessible name:

- `{"select": <label>, "value": <option>}`, `{"fill": <label>, "value": <text>}`.
- `{"click"|"tap"|"hover": <control>, "at": [x, y]}`. `at` is optional: fractions 0 to 1 of the element's width and height, such as a row of a canvas chart. The element's headers count, and a sticky bar can cover it. `tap` sends real touch and needs `"device": "phone"`; use it instead of `click` there.
- `{"focus": <control or mark>}`: puts keyboard focus on it, as Tab would. Use it for a chart mark; `key` steps then act on it.
- `{"key": "Enter"}`: a Playwright key name, sent to whatever has focus. On a fresh load, `Tab` goes to the app's first control.
- `{"expect": [<check>, ...]}`: checks at that point. The entry's own `expect` runs after the last step.

`<control>` is a button, tab or label (including the `aria-label` of a canvas) that contains the name, ignoring case, or an element with exactly that text. The first visible match in the page wins (hidden ones, such as the options of an unopened list, are passed over; below the fold still counts as visible), so "Men" also matches "Women": give enough of the name.

**Checks** are retried for 5 seconds:

- `{"text": "..."}` / `{"no_text": "..."}`: text a sighted user can see, tooltips and SVG included, below the fold too, but not text scrolled out of sight inside a scrolling box. Part of the text is enough; case is ignored and whitespace is collapsed. Visually hidden (sr-only) text and values typed into fields don't count. Check for text that appears nowhere else, such as in a hint. The accessible name of something on show counts too, such as an icon button's ("Close runner detail"): `found` says when that is what matched.
- `{"announced": "..."}`: text now in an `aria-live` region (or `status`, `alert`, `log`, `output`).
- `{"pressed": <control>}` / `{"not_pressed": <control>}`: `aria-pressed`, `aria-selected`, `aria-checked` or checked. A control with no such state fails both.
- `{"focused": <control>}`: keyboard focus is on it.
- `{"value": <dropdown>, "is": <option>}`: the `<select>` with that label has exactly this option selected, ignoring case. `text` can't see it.
- `{"number": 7748, "unit": "seconds"}`: the screen shows this value in any usual form. The rules are in "facts.json".
- `{"in_view": <control, heading or exact text>}`: it is on the screen without scrolling: at least half of it (or half a screen of something big) is inside the app frame's own viewport, its middle is not covered (by a sticky header, say), and it has stopped moving. Use it for jump links and anything that should scroll. A heading with that name is judged before other matches, and a link within the page only if nothing else matches, so name the section's visible heading. Without a heading, the same text elsewhere on the screen can pass: read `found`, which says what was judged. An entry with `in_view` runs and is shot at most 1000 high, because in a capture that fits the whole app everything is in view.

Text drawn on a canvas can't be read. Check those interactions through the tooltip, the DOM or the image.

An uncaught error, unhandled rejection or console error in the app's own frame, or a file of the app's that doesn't load, is a failed check on any image, `full` included (`{"no_errors": true}`); Tableau's frames are ignored. A step that can't be done is a failed check and the later ones are marked not run.

Each load waits for the app's `<html data-app-state="ready">` (or, if the app doesn't set it, until the word "Loading" is gone); an app that stays loading or reports `error` is an error. Data Apps only load with an embed token, which the tool signs itself from the connected app settings. The capture is made as tall as the app (at most 12,000 px); `--height` fixes it instead. An app that grows with the screen can't be fitted, and stderr says how much is missing. If the computer sleeps during a run, stderr says for about how long: timeouts and failures around then are not Tableau's fault, so rerun.

`sheet-desktop.png` and `sheet-phone.png` hold every beat on one picture, for the Art Director. They aren't in the manifest, so no Critic is sent them.

**Sizes.** Desktop is 1440 x 900 in every tool but `perf.ts` (1600 x 1000, so that timings stay comparable with older runs). **Phone** (`"device": "phone"`) is 390 x 844 live, of which an app inside Tableau gets 382, so the local tools draw 382 (`tools/lib/phone.ts`); it is 2x, touch. The image is the whole app if a taller screen moves nothing. Otherwise it is the screen as the steps left it, and `screens` lists images of the app from the top, one per screen. It also warns about horizontal overflow, content that can't be scrolled to, and controls under 24 x 24 CSS px (WCAG 2.2, 2.5.8; links inside a sentence are exempt, the spacing exception isn't applied). These are warnings, not failures. `full` and phone images also go through the Accessibility Gate's checks, on the published app: the results are in `accessibility`, and stderr warns of those that would block.

Writes to `runs/<id>/screenshots/<loop-NN|final>/`, which it empties just before its first image, so a run that can't sign in or load the app leaves the last one's evidence: `full.png`, `filter-<name>.png`, `filter-<name>-screen-2.png` and on, `<image>.aria.yml` for `full` and each phone image (the accessibility tree, then descriptions and canvases without a role, which the tree leaves out; long lists are cut to their first items, so that the file can be read in one go), and `manifest.json`:

```
[{file, taken_at: "<ISO time>", method: "playwright", filters: <steps or null>, blank_check: {...},
  checks: [{check: <the check or step>, ok, found}], suite: "critic" | "all",
  aria: "full.aria.yml",                                      full and phone
  accessibility: [{blocks: true, issue: "..."}],              full and phone
  device: "phone", layout_warnings: ["..."], screens: ["..."]}]   phone; screens only if there is more than one image
```

**A kit story** also gets `desktop-NN-<beat>.png` and `phone-NN-<beat>.png`, as in a local loop: the opening, every beat at rest, then the rest of the page, each with `what` in the manifest. `full.png` stops at the first screen of an app that scrolls, so these are the Critics' view of it. They replace the phone images' `screens`. A beat with no picture is a failed check, and `tested-check.ts` says `Not ready`.

Exit codes: 0 ok; 1 error, reason on stderr; 2 images written but `full.png` still looks blank; 3 images written but a check failed (each one is on stderr). Never use `get-view-image` for a Data App: Tableau can return its sign-in page as a valid-looking image.

## Local loops

`npx tsx tools/local-shots.ts --run <run-id> --loop NN` writes the same folder and `manifest.json` for a loop that isn't published, from the app on the run's own data: `desktop-NN.png` and `phone-NN.png`, one per story beat, and `filter-<name>.png` for the critic set with its checks. `local.json` beside them marks the loop as local and holds the hash of the app shown, which `tested-check.ts` compares with `tmp/loop-NN/`. Exit codes: 0 ok, 1 error, 3 a check failed (images are written). It can't show speed, or what only happens inside Tableau.
