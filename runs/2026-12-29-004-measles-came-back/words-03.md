# Wording check, loop 03 (source: the app)

## False

Nothing found.

## Could mislead

Nothing found.

## Repeats

W1. Beat "back", body, first paragraph: "From 1981 on, with the scale stretched over 30 times, a tower appears: 27,808 nationally in 1990."
The heading gives "27,808 US cases in 1990". The chart on the same screen says "Scale stretched over 30 times" and "27,808 nationally, 1990", and its axis starts at 1981. Smallest change: cut the paragraph. The next one ("This data undercounts 1989 to 1991: ...") stands on its own.

## Could not check

- "it undercounts 1989 to 1991", said of whichever state is picked (`story/data.js`, `stateSentences`, and the strip label "1989 to 1991 undercounted"). The national shortfall is real (file 10,931, 17,619 and 9,052 against 17,914, 27,808 and 9,643). For California 1990 it is borne out (6,664 against CDC's 12,479 in `data-profile.md`). No per-state outside figure shows it for the other 49.
- National counts for 1983, 1989 to 1991 and 2023 to 2026, elimination dates, kindergarten coverage and hospital stays are not in the CSV. They rest on `claims.json` and `data-profile.md`.
- "US Census Bureau" in the source line: the CSV's `source` field cannot show where the population figures came from.

## Count

About 60 statements checked (title, seven beats, chart notes, keys, spoken descriptions, tooltips, state sentences for all 50 states, footer). Figures were tested with `tmp/words03.py` and `tools/csv_sql.py`, territories left out as in `queries.json`.
