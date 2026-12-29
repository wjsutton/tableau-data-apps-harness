# Words, loop 01 (source: the app)

## False

W1. Beat "cliff", `App.svelte` line 39: "Our World in Data says case numbers did not fall until the vaccines."
The article does say this, but the data here does not bear it out. Yearly reported cases (50 states and DC) averaged 634,191 in 1933 to 1942 and 520,154 in 1953 to 1962, both before 1963 (`select year, sum(case_count) from data where year between 1933 and 1962 and country not in (<territories>) group by year`, averaged by decade). It also sits straight under "the rate slipped from 492.5 to 303.5", so a reader sees a contradiction.
Smallest change: cut the sentence.

## Could mislead

W2. Beat "clumps": "No year from 1993 to 2022 passed 1,275 cases. In 2019, 911 were in New York."
The words never say that 2019 is the year with 1,275, so "911 were in New York" has no total (911 of what?). Query: 2019 sum = 1,275, New York = 911.
Smallest change: "In 2019, 911 of those 1,275 were in New York."

W3. Beat "clumps": "Measles was declared eliminated in 2000, a year with 65 cases."
This reads as the US count. 65 is this file's sum for 2000 (50 states and DC); the national count the run itself records is 85 (`story/01_domain_brief.md`). Elsewhere the app switches to national counts where the file runs short.
Smallest change: "a year with 65 cases in this data."

W4. Beat "back": "This data runs short then."
Straight after "17,619 in 1990", "runs short" can be read as "the data stops here". It means under-counted: 10,931, 17,619 and 9,052 against 17,914, 27,808 and 9,643 for 1989 to 1991.
Smallest change: "This data undercounts 1989 to 1991."

## Repeats

W5. Method, last sentence of the fourth paragraph: "This data can’t say why measles came back."
The reader has just had "This data can’t say why outbreaks happen where they do" in "clumps".
Smallest change: cut it from the Method.

## Could not check

- National and outside counts (17,914, 27,808, 9,643, 59, 285, 2,289, 9,210, 17 December): not in the CSV, and there is no `claims.json`. They match the values recorded in the run's research files.
- "most of all in 1983, 1989 and 1990": the CSV has no national counts. It holds for the benchmark years listed in `story/analysis/p3.py`, not for every year.
- Elimination in 2000, vaccine years 1963 and 1968, and "with data from ... US Census Bureau": outside facts.
- 492.5 (1933 to 1942): needs the app's population back-calculation. My cruder query, leaving out zero-rate rows, gives about 496, which fits. 303.5 and 16.9 reproduce.

## Count

About 50 statements checked (beats, chart labels, aria text, title, Method). The other counts and rankings tested against the CSV hold, including 520,154, 308, all 50 states under a fifth, 1,013, 17,619, 1,275, 911, 71%, 1.8% and the California figures.
