# Notes: marathon mile splits remake

## Design phase (this loop) — done

- Read `data-profile.md`, `references/original/critique.json` (score 72), `references/original/manifest.json`, all 7 tile screenshots + 3 state screenshots, `scratchpad/tableau-public/original/viz.json` (palette/fonts), and the two existing scratchpad scripts (`clean_data.py`, `negative_split.py` — the latter independently confirms the "227 of 237 slowed down" fade stat two ways, matches `data-profile.md` finding #6).
- No `corrections.md` existed (none needed — critique's data claims all checked out).
- Wrote `style-guide.md` and `references/original.md` (weakness-by-weakness table, 8 rows: Domain 1 search affordance, Domain 2 headline finding not stated, Domain 3 binary-vs-continuous colour, Domain 4 non-sticky header/legend, Domain 5 small text, Domain 6 colour-only encoding + pointer-only detail, Domain 7/ethics gender-all disclosure, ethics non-zero-axis caption).

## Key decisions and why

- **Grid cell encoding: colour + shape, not colour alone.** Critique's Domain 6 (score 5, lowest domain) flagged colour-only status on ~7,700 cells as the single biggest accessibility problem. Adding a tick mark (up/down) fixes it without losing the navy/red brand tie-in the critique praised.
- **Continuous colour scale on the grid, not binary.** Domain 3 (8.5, already strong) only lost points on this one Info-tier note — low risk, clear win, keep the exact navy/red endpoints so it still reads as "the same system" as the hero chart.
- **Sticky header + sticky legend chip, not a repeated static image.** A Data App is HTML/CSS, so `position: sticky` is cheap and solves Domain 4's "no frozen header" complaint exactly as the critique's own fix recommendation asked.
- **Headline strip with the fade stat in text.** Domain 2 flagged this directly; the number (227 of 237, 10 of 237) is already independently checked twice in `data-profile.md` finding #6 and in `scratchpad/negative_split.py` — safe to quote verbatim.
- **Disclosure line only shown when Gender = All.** Keeps the UI quiet when a user has already filtered to one gender (no redundant banner), but closes the E-HIDDEN-ASSUMPTION ethics gap exactly when it applies.
- **Did not remove the non-zero axis on the hero chart.** The critique itself argues a zero-based axis would flatten all bars to near-identical height for a sub-5-minute pace metric and calls the current choice "near-universal convention" — stepped down to Warning already. Fix is the cheaper, critique-recommended one: a one-line disclosure caption, keep value labels on every bar.
- **DNF runners: own labelled sub-section per gender, hatched "no data" cells after their last mile**, not interleaved into the sorted-by-time list and not given fabricated red "slow" cells for miles they never ran. This wasn't an explicit critique domain complaint but follows directly from `data-profile.md`'s own caveat ("a straight average time-per-mile across all rows would quietly drop DNF runners' later miles rather than penalise them") — avoiding exactly the averaging/implication mistake the harness exists to catch.
- **Typeface swapped from "Tableau Book/Bold" (not web-safe, Tableau-internal) to Inter + system-ui fallback.** Keeps visual weight close to the original without a webfont dependency that could fail silently.

## Not done / open questions for the build phase

- Haven't yet picked the exact sort/grouping UI for DNF sub-sections (e.g. whether DNF block is collapsed by default given it's ~60 rows) — build phase should decide based on how long the finisher list already is.
- Haven't verified in `query-datasource` whether `place` as given ("1"-"152", "DNF") already reflects gender-only numbering consistent with the per-gender "N of 111/186" framing used in the stats card — data-profile caveat says it is, but worth a quick confirmatory query-datasource check at build time since it feeds visible copy (stats card place text).
- Style guide specifies exact hex stops for the continuous grid scale; build phase should sanity-check contrast (WCAG) of the cream midpoint against the tick-mark colour before shipping.

## Next steps (build phase)

1. Scaffold data app, wire `marathon-mile-splits data` (LUID `f0010f3b-d39f-4ede-8763-50133087587d`).
2. Confirm place/gender numbering and the fade stat via `query-datasource` before writing copy that quotes them in the UI (not just trusting data-profile, since this becomes user-facing text).
3. Build per `style-guide.md`. Watch query/app time budgets (`target_query_s: 1`, `target_app_s: 3`) — 7,315 rows is enough that the first query should fetch only what the first paint needs (e.g., per-runner summary: name, gender, place, elapsed/pace at mile 26.2, DNF flag, plus the full mile-by-mile grid as a second/background query), not everything at once.
