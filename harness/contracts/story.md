# story/

Written by the `researcher` agent (`00_research.md`) and then the `detective` agent (the rest), once per run, after the data is published and before the design. `detective: off` in `harness/config.yaml` skips it. `/detective <run-id>` runs it alone, on an earlier run's data in a new folder (`<run-id>-story`).

| File | What it holds | Who reads it |
|---|---|---|
| `00_research.md` | What the web says about the subject: the data's origin, layout, benchmarks, events, people and beliefs, each claim tagged with its page. The researcher is the only agent with web access | Detective |
| `01_domain_brief.md` | The data and its subject, every claim tagged `[data]`, `[web: <URL>, <date>]` (a page it opened), `[web search: <URL>, <date>]` (search results only), `[web+data]` or `[inferred]` | |
| `02_audience_profile.md` | First line `**Audience summary:** <one line>`, then `**Use:** read once` or `come back` (the coordinator settles the form by it), then the profile and 8-12 public questions | Builder; the Critic gets the first line only |
| `03_question_map.md` | Each question's columns, analysis, feasibility and priority | |
| `04_sceptic_report.md` | Checks rated OK, Caveat or Blocks the claim | |
| `analysis/*.py`, `charts/*.svg` and `.png` | The scripts behind the Facts, and draft charts (`npx tsx tools/svg-png.ts <folder>` makes the PNGs) | Builder (charts) |
| `06_story_brief.md` | 3-5 ranked stories with Fact IDs, questions the data can't answer, data health, open questions for Will | Builder; the coordinator, for the handover |

There is no `05`: stage 5's output is `analysis/`, `charts/` and the insight Facts. It also adds "The subject", "Caveats" and "Findings" to `data-profile.md`.

`check-facts.ts --story` fails if a document is missing, the Audience summary isn't the first line, the audience profile cites a Fact, a document cites a page that isn't in `00_research.md` with the same tag, the story brief lacks a heading (Summary, Assumptions, Candidate stories, Questions the data can't answer, Data health, Open questions for Will, and What the original answers if `data/source/unpacked/` exists), the brief cites an insight Fact without its value on the same line at least once, the Data card is incomplete, or the story brief states a number that is in no Fact and not in `data-profile.md`. Lines with a `[web` tag are left out: a reader has to check those. It can't tell whether the words around a number are true.
