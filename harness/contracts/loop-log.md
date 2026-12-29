# Loop log

```
npx tsx tools/loop-log.ts --run <run-id> [--moves | --best]
```

A loop can be tested up to `test_attempts` times, and `screenshot.ts` keeps count (Live tests): the Builder fixes what a test finds, and a retest with the same `--loop` replaces that loop's timings and screenshots. The Critic sees only the last. So run this after each test and again after the critique.

Writes `runs/<id>/loop-log.md` from `performance-NN.json`, `critique-NN.json` and `screenshots/loop-NN/manifest.json`: one table row per loop (score, query time, title seen, data drawn, the app's share of the load, failed checks), then each loop's section, which opens with one line of score, panel mean, band, ethics cap and counts of open fixes and regressions by severity, then the Art Director's move (kept or put back), its domain scores, fixes, regressions, failed checks and load phases. `--moves` prints only the moves, without a score, for the Art Director. `--best` prints only the loop to publish, why, and the `medium` regressions a Final repair should restore first (`data-app.md`, section 7). It is rebuilt each time, so never edit it. Anything missing shows as "not measured", "no critique" or "not tested". The original's score is not in it. The Builder reads it; a Critic never does.
