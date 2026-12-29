# Wording of suggested fixes, loop 01

Sources: the `fixes` in `critique-01.json` and `art-01.json`. Parked `set_aside` fixes not tested.

## False

W1. art-01, `biggest_move`: "DC has no rate, so its cases sit on top in the 10 to 100 crimson".
The colour key would state a DC rate that the file does not have: `select count(case_rate), sum(case when year between 1953 and 1962 then case_count end)/10.0 from data where country ilike 'District%'` gives 0 rates and 1,063.5 cases a year. For a city of under a million (population not in the file) that is over 100 per 100,000 before the vaccine, so the band is probably wrong too. Smallest change: give DC a neutral colour with no rate band, and have the method note say "The District of Columbia has no rate, so its cases are shown in grey." The current note ("has no row in the wall") does not cover colour.

W2. F8: "In 1990, when measles came back, ..."
Run onto `stateSentence`, North Dakota reads "when measles came back, none were reported": `select country, case_count, case_rate from data where year=1990 and case_rate<2 order by case_rate` gives North Dakota 0 cases, then Missouri 0.02 and Wisconsin 0.02. It is true of the country, not of every state. Smallest change: cut ", when measles came back".

## Could mislead

W3. art-01, `biggest_move`: the wall's colour key "replaces 'reported cases in this data'" on cliff, back, now and answer.
The wall key reads "reported cases per 100,000 people", but column height is a count. Under "half a million measles cases a year" the chart would no longer say what its height measures, and a reader could read 520,154 as a rate. Smallest change: "Height: reported cases. Colour: cases per 100,000 people."

W4. F15: "eliminated (no longer spreading continuously within the country)"
This reads as true today, against F1's "the US lost its measles elimination status" and the "highest count since 1991" heading. Smallest change: "eliminated (it had stopped spreading continuously within the country)".

W5. F4: "California: from 302.6 cases per 100,000 a year to 0.09" (template)
No years, so after "In 2026 measles hit its highest count since 1991" the "to" figure reads as now. It is 2013 to 2022. For Mississippi, Wyoming, Montana, North Dakota and West Virginia it would read "to 0" (`select country, sum(case_count) from data where year between 2013 and 2022 group by country having sum(case_count)=0`). Smallest change: "California: 302.6 per 100,000 a year before the vaccine, 0.09 in 2013 to 2022", and for those five "none reported in 2013 to 2022".

W6. F7: "kindergarten MMR coverage fell from 95.2% to 92.4%, below the 95% generally considered needed", "credited to the CDC"
`data-profile.md` sources the two coverage figures to the CDC but the 95% threshold to CNBC. The sentence also gives no years. Smallest change: "CDC: kindergarten MMR coverage fell from 95.2% (2019-20) to 92.4% (2025-26). About 95% is generally considered needed.", with the CDC credit on the first sentence only unless research sources the 95% to the CDC (Q2).

## Repeats

W7. F3, cliff: "After the vaccines it fell by more than 9 in 10."
True (16.9 against 303.5), but the beat already says "The steep fall came after the vaccines." Smallest change: cut that existing sentence.

W8. F7 and F1: both add the kindergarten coverage line (95.2% to 92.4%) to the now or answer step. Smallest change: build it once.

## Could not check

- F1, F7: loss of elimination status on 17 November 2026, coverage figures and the 95% threshold. Outside the CSV; Q1 and Q2 are open in `claims.json`.
- F3, F15: the national rates (492.5, 303.5, 16.9) need populations the file does not hold. "4 in 10", "about 300" and "9 in 10" follow from the app's figures.
- F19: "first vaccine, 1963". Outside the CSV (Q6 open).

Statements checked: 18 (F1, F2, F3, F4, F5, F7, F8, F9, F15, F19, F22 and art-01).
