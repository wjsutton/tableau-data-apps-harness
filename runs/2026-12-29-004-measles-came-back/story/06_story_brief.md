# Story brief: Measles came back

## Summary
Measles went from an everyday disease to a rare one, in every state. In 1953 to 1962 the 50 states and DC reported 520,154 [F1] cases a year on average; in 2013 to 2022 it was 308 [F2]. But rare is not gone. Reported cases went from 1,013 [F11] in 1983 to at least 17,619 [F12] in 1990. The data stops at 2022, so the latest rise is outside it: CDC counted 9,210 confirmed cases in 2026 to 17 December [web: https://www.cdc.gov/measles/data-research/index.html, 2026-12-29].

## Assumptions
- "National" means the 50 states and DC. Territories are left out of totals. DC has no rate in any year.
- Comparisons start in 1928, when nearly all states report. Decade averages are used because single years swing.
- The vivid state is California: the two middle states by 1953-62 rate (Wyoming and California) are equally near the median, and California has the longer record.
- The user's article was read as background, not as a source of figures.

## Candidate stories

### 1. Every state fell off a cliff, then measles came back
- **The body:** it is in the news again, and people ask whether it ever went.
- **The evidence:** yearly reported cases by state, 1888 to 2022.
- **The vital clue:** the fall was real everywhere, but the line did not stay flat. 1983: 1,013 [F11]. 1990: 17,619 [F12]. 2019: 1,275 [F20], the most in any year from 1993 to 2022 [F30], and that year was 2019 [F33].
- **The killer:** a low number can climb again. Even the 1989 to 1991 return, 37,602 [F13] here, was far below a single ordinary year before the vaccine, 520,154 [F1].
- **Zoomer pairing:** pattern first (national), then California: 34,913 [F16] cases in 1958, 1,636 [F17] in 1968, 6,664 [F18] in 1990, 0 [F19] in 2021 and 2022 together.
- **Caveats:** this file is short in 1989 and 1990. OWID's national figure for 1990 is 27,808 [web: https://ourworldindata.org/grapher/number-of-measles-cases.csv?csvType=filtered&country=~USA, 2026-12-29] and a CDC report gives California 12,479 [web: https://www.cdc.gov/mmwr/preview/mmwrhtml/00001999.htm, 2026-12-29]. Say "at least".
- **Suggested visuals:** national column chart with the return visible on its own scale (`came_back`); California line (`california`); a note after 2022 for the web figures, clearly separate from the data.
- **Confidence:** high for the direction, medium for 1990 size.

### 2. The great drop: state by state
- **The body:** readers want to see their own state.
- **The evidence:** state rates per 100,000.
- **The vital clue:** all 50 [F7] states had a 1968-77 rate under a fifth of their 1953-62 rate, and 37 [F6] had a first year below 10 per 100,000 by 1968. The overall rate went from 303.5 [F3] to 16.9 [F4], a 94% [F34] fall.
- **The killer:** wherever you live, your state's children and grandchildren met a very different disease. The median state went from 298.3 [F8] per 100,000 to 0.022 [F9]; all 50 [F10] were below 1% of their old rate in 2013-22, and the highest was 0.62 [F31].
- **Zoomer pairing:** heatmap first, then California: 302.6 [F15] per 100,000 in 1953-62, 22.2 [F14] in 1990.
- **Caveats:** reported cases, not everyone infected; vaccine timing fits, but this file does not prove cause. Alaska, Hawaii and a few others have gaps.
- **Suggested visuals:** the original heatmap, improved: a colour scale that still shows the late rises, grey for no data, state picker (`state_heatmap`, `national_rate`).
- **Confidence:** high.

### 3. Quiet years are not the same as none
- **The body:** "eliminated" sounds like "gone".
- **The evidence:** state counts since 1990.
- **The vital clue:** in 2000, the year of elimination, there were still 65 [F29] cases. In 2021, 45 [F23] of the 50 states and DC reported none; in 2019, 20 [F22] did; in 1990, 1 [F24] did.
- **The killer:** cases now come in clumps: New York had 911 [F21] in 2019, 71% [F32] of the total. In 1958 the biggest state held 12% [F36].
- **Zoomer pairing:** pattern first, then New York 2019.
- **Caveats:** a zero may mean none reported; 2021 was a pandemic year; why one state led is not in the data.
- **Suggested visuals:** count of states with no cases per year; a single-year state dot plot.
- **Confidence:** medium.

### 4. Was it already falling?
- **The body:** many think better living ended measles.
- **The evidence:** decade rates.
- **The vital clue:** the reported rate did drift down before the vaccine, from 492.5 [F5] in 1933 to 1942 to 303.5 [F3] in 1953 to 1962 (same 44 states: 502.2 [F27] to 310.3 [F28]). Then it dropped to 16.9 [F4].
- **The killer:** the earlier drift is small next to the drop that followed.
- **Zoomer pairing:** pattern only; one bad and one quiet year, 994,343 [F26] in 1938 and 158,813 [F25] in 1945, shows why decades are needed.
- **Caveats:** the drift may be reporting; the data cannot say. OWID's article says case numbers did not decline until the vaccines, which is about counts, not rates [web: https://ourworldindata.org/measles-vaccines-save-lives, 2026-12-29].
- **Suggested visuals:** rate line 1928 to 2022 (`national_rate`).
- **Confidence:** medium.

Order: the first is most topical and new to this audience; the second is the most solid and personal but the fall itself is expected; the third and fourth are smaller. Insight tests: the second story's fall alone is explanation rather than insight; story 1 passes all four.

**Confidence in the whole:** tried the decade windows, a balanced set of 44 states, removing the five highest states, and OWID's national benchmarks. The benchmarks broke exact sizes for 1989 and 1990.

## What the original answers
The original is an OWID heatmap, no `.twb` supplied; from its description it shows case rates by state, 1929 to 2022 [web: https://ourworldindata.org/measles-vaccines-save-lives, 2026-12-29]. It answers "what happened in my state" and "when did it drop". It is weak on whether it came back (pale colours), how much was reported before, gaps in data, and anything after 2022.

## Questions the data can't answer
- Deaths and hospital stays: CDC history page.
- Vaccination coverage by state: CDC school coverage data.
- Who caught it, imported or not: CDC surveillance.
- Years after the data ends, by state: CDC and state health departments.
- Whether a zero means no report.

## Data health
- Early years: Caveat, coverage changes (1906 to 1907 jump).
- Gaps since 1928: OK.
- Zeros: Caveat.
- Benchmarks most years: OK.
- 1989 and 1990: Blocks exact claims of size.
- Other short years: Caveat.
- Reported cases only: Caveat.
- Source changes: Caveat.
- Rates and DC: Caveat.
- Missing deaths and coverage: Blocks cause claims.
- Duplicates: OK. Outliers: OK.
- Cycle: Caveat, use decades. 1963 to 1968, 1989 to 1991, 2000: OK.

## Open questions for Will
- Why is this file about a third short in 1989 and 1990?
- Do zeros mean none reported or not reported?
- Should the app show the after-2022 web figures, and as what?
- Licence for the JSTOR and CDC Stacks rows.
