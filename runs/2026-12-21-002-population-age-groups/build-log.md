# Build log: 2026-12-21-002-population-age-groups

- Push skipped: branch `v1.1.0-prd` has no upstream, and setting one would publish a new remote branch without Will's say-so. Commits are local only.
- Topic check: no API key, so screened by hand against `inbox/topic-check.md`: neutral demographics, `ok`.

## Design (loop 01)

- App title: Old Meets Young.
- Story chosen: candidate 1 (the world crossover in 2019, 130 of 237 countries crossed) with a country picker defaulting to Ecuador (typical country, F43 to F50). Why: it answers the audience's top question (when did old outnumber small children, here and in my country) and the picker serves questions 1, 2, 3 and 7. Candidate 3 becomes the age-mix strip, candidate 2 the last section. Candidates 4 and 5 dropped (less new; one country).
- Caveats kept beside claims: crossover 2019 here, 2018 on the web (vintage); "by 1950" where a country is already crossed in the first year; estimates not counts; small places swing; "oldest" only "by share" among 161 countries of at least 1 million.
- Palette passes `tools/palette-check.ts`. Style guide: `style-guide.md`. Notes: `scratchpad/notes.md`.
- Reference vizzes used for ideas only: pyramid pair (country against world), young-countries ranking.

## Loop 01 (published)

- Published: https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17973254125040/OldMeetsYoung ; view LUID 684e0df9-edec-4eb7-9913-d56760527f28 ; `.twbx` `tmp/loop-01/old-meets-young.twbx`.
- After the coordinator merged tests (28/28 locally): phone chart A end labels moved to a two-line key above the plot; readout card clamped inside the chart on phone.
- Perf (clicked "Japan"): data drawn p75 9.41 s (Tableau load 5.63 s), app files 1.18 s, api_setup p75 1.73 s, query p75 1.36 s against the 1 s target (first paint sends three queries), render 0.06 s, CLS 0. Live test: 21 of 21 checks passed (critic set, 7 entries). One live test left, unused.
- Skipped: merging `world`, `ecuador` and `quick` into one query to cut query time; it would need new gates and a republish for a miss under half a second.

- Built from the approved style guide. App in `app/Old Meets Young/`. Local run: all 20 checks pass, CLS 0, a11y PASS, Data Gate tier 4 PASS. Tests proposed: `tmp/tests-01.json`.
- Queries (all verified by Data Gate): `world` (74), `ecuador` (74), `quick` (Japan, CAR, Italy; 222), `places` (all 262 entities, 1950 and 2023; 524), `crossed` (countries per year with 65+ above under-5s; 74), `allyears` (all countries by year, 65+, under-5s, total; about 17,500, loaded last). Country filter: Code not blank, not OWID_ or UN_, but OWID_KOS (Kosovo) kept, giving 237.
- Typical country is computed in the app (median rise in 65+ share of 161 countries of at least 1 million people): it comes out as Ecuador, matching F43 to F50.
- Controls: select "Choose a country" (World plus 237 countries, default Ecuador); toggle buttons World, Japan, Ecuador, Central African Republic, Italy (aria-pressed); radios "People" / "Share of population"; radios "Under-15s" / "Over-65s" for section D; range sliders "Year" under charts A and B.
- Chart interactions: line charts A and B (svg role group, aria-label "Line chart: ..."): hover or tap shows a year card ("Aged 65+: ...", "Under 5: ..."); focus then Left, Right, Home, End move the year; Esc clears the card. Card appears only after interaction.
- Words check: absolute claims in text: "Since 2019" (world crossed in 2019 and 65+ stays ahead; under-5s peaked 2017 and fall, F6/F7); "130 of 237" (F16/F17); Africa share 10.9 to 28.8 (F26/F27). No "only/never/everyone" claims.
- Words avoided per card.json: children, forecast, census, workers, retired. Humanizer pass recorded.

## Loop 02 (published)
- Published twice (second fixes the phone swatch colour for the highlighted region in chart D). URL https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17973254125040/OldMeetsYoung , view 684e0df9-edec-4eb7-9913-d56760527f28 , tmp/loop-02/old-meets-young.twbx.
- Chart D desktop labels now a staircase of leader lines (no crossings); bars 100 px shorter to leave label room.
- Live: 40 of 40 checks passed; query p75 1.22 s (first test 1.04 s), app part good, CLS 0. Timed control: "Share of population".
- Queries: world, ecuador, places merged into one `first` (668 rows) so first paint sends one query; quick now Japan, CAR, UK, US; crossed and allyears unchanged. Data Gate tier 3 passes.
- F1/F8 chart D: highlighted region first (Africa orange for under-15s, Asia teal for over-65s), other regions a tint with hue outline, labels at segment with leader lines (desktop) or list under bar (compact). Over-65s note computed from data (Asia 58.1% vs 44.2%, Europe 34.3% to 18.5%, checked by query).
- F2 strip: no duplicate Middle country row; 65+ label outside bar on desktop; compact (under 700 px) lists all four values under each bar.
- F3 section A heading changed; D note ties to under-5s fall since 2017. F4 ratio line (Facts F63 to F66, script ratio.py), deck says 237 countries plus regions and groups.
- F5/F7 layout: toolbar (picker, quick buttons, Reset) above the chart; picker sticky on phone; chart B and side panel equal height.
- F6 header min-height removed. F9 live regions liveA..D, tables in details. F10 labels carry finding. F11 chart C readout (hover, keys), quick picks World/UK/US/Japan/Ecuador/CAR, sliders removed. F12 Reset button (appears when pick or mode differs from default).
- New controls: "Reset" button, "United Kingdom" and "United States" quick buttons; "Italy" quick button and both Year sliders removed. Chart C is a focusable group "Line chart: number of countries...".
- tmp/tests-02.json passes with local-app.

## Loop 03

Published: https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17973254125040/OldMeetsYoung , view 684e0df9-edec-4eb7-9913-d56760527f28 , runs/2026-12-21-002-population-age-groups/tmp/loop-03/old-meets-young.twbx. Gates passed (a11y, data tier 4). Perf (timed control "Japan"): query p75 1.07 s (target 1 s, missed by 0.07), app's share 3.84 s (met), CLS 0. Live screenshot --all: 50 of 50 checks passed. Tableau load 6.5 s p75 is not the app's.

Changed (not yet published):
- F13: share-mode world lines labelled on chart ("World 65+ 10.0%", "World under 5 8.1%") at the right end, pushed apart from the series labels; on phone a header line "World dotted: ...". Chart B top margin is 92 on phone with refs.
- F14: Reset moved into a heading row beside "Find your country"; at default it is `visibility:hidden` (still in layout), so nothing moves.
- F15 skipped: a locale-based default would change the first-paint query (static, Ecuador), the Reset target, and break interactions.json checks (Ecuador sentence, ratio, Reset). Shortened the middle-country note instead ("halfway down the 161 countries ... ranked by how much their share aged 65 and over has grown since 1950").
- F16: read-a-year hint under chart A note and under chart B title; chart C has a "Which countries are they?" details listing the 130 (2023) and 18 (1950) names, built from the 1950/2023 rows.
- F17: D right margin 172 px, fit test 7.8 px per character.
- F18: D Over-65s heading is "Asia held 58.1% ... up from 44.2% in 1950"; strip heading states the pick against the world (only when shares differ).
- F19: SVG direct labels and readout cards 14 px; axis ticks stay 13.
- F9: tables for C, strip and D folded into details.
- F3: header cards now "6.4 times" and "130 of 237" (both existing Facts); chart A already carries 808 and 654.
- F5/F6: phone ratio min-height 100, sentence 120, stat-n 22 px nowrap.
- Speed: queries unchanged (allyears is later, after first paint); no reader cost to cut.
- Tests: tmp/tests-03.json replaces "regions over 65" and "regions over 65 note" (heading text moved) and adds share labels, which countries, hint, strip heading, stat cards. All pass with local-app --filters; the two old entries fail only because tests-03 supersedes them.
- Controls: Reset button (accessible name "Reset"), details summary "Which countries are they?".
