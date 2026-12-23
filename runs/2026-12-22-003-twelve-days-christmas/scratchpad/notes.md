## State
- Loop 03 (last) done: F10-F16 fixed, published, live 50/50 with `--all`, no layout warnings. READY FOR CRITIC.
- URL: https://10ax.online.tableau.com/#/site/tilpulsebeta/views/DataApp_17973254125040/TheTwelveDaysBill
- View LUID: d3a015ef-f5ba-473e-896e-09c8990edc25. `.twbx`: `tmp/loop-03/the-twelve-days-bill.twbx`. Earlier: `tmp/loop-01/` (score 83), `tmp/loop-02/` (87).
- Title: The Twelve Days Bill. Design: `style-guide.md` (Loop 03 section wins). Story: whole song total, then lords-to-swans flip; day 7 heads the tree.
- Loop 03 speed: query p75 0.59 s, app's share about 2.95 s, CLS 0: within target.

## Learnt
- Data: 12 rows, `Day`, `Gift Received`, `2026 Estimated Value`. Day must be a dimension. Repeats = 13 - Day, items per set = Day.
- Swans are the most over the whole song ($80,325), maids the least ($780.80): 0 exceptions each.
- F60 (42 swans), F61 (84 by day 7), F62 use scripts in `story/analysis/`; `check` can't express them.
- palette-check passes on the dark pine palette in the style guide.
- "98 times" (F45 = 97.98) must say "about" and is not on the first screen.
- A rounded share ("36% of the bill") passes local-app's number check.
- Numbers in buttons count as words unless inside `role="figure"` (a bare `<figure>` is not enough).
- A button's aria-label must contain its visible words (label-content-name-mismatch).
- Test `click` on a day row needs `at: [0.02, 0.5]` to miss the segments. Radios have no `pressed` state for the test tool. Ranking rows: use "<name>," so other text doesn't match first.
- `run.ts save-loop NN` takes no `--run`.
- Bash: no heredocs; write a script in `tmp/` and run it.
- PNC: research says "US financial group" (not "bank"); index "began in 1984" (at Provident National Bank), so never "PNC has published since 1984".
- Check the phone live image for cut-off select text: live fonts clipped it when local looked fine.
- `.how` reserves 2 lines (3 below 420 px) for the tree hint; a longer hint would shift the tree.

## Rejected + why
- Birds against people: our own grouping, thin margin.
- Budget calculator: the tree's running total already answers it.
- Online prices, pounds, year-on-year: not in the data.
- Twelve gift colours: can't be told apart; one gold highlight instead.
- Floating day tooltip: covered the chart on phones; verse card replaced it.
- Detail strip above the tree: pushes the tree off the phone screen.
- Ranking above the verse card on phones: a tapped day must answer next to the tree.

## Open fixes + why
- None failing. Minor: segment tip can cover nearby rows or the total on hover; panels and verse card reserve blank space on early days (to avoid jumps); desktop readout wraps to two lines.

## Next
- No more loops. If republishing: publish `tmp/loop-03/the-twelve-days-bill.twbx` as `Data App` (projectId bed07e8f-d389-40c8-8752-d009e340d584).
- Credit PNC plainly, say not made or endorsed by PNC. Card `avoid`: inflation, cost of living, resale value.
