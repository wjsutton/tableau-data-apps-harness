"""Aggregate the CSV and write sketch.html from template.html."""
import csv, json, pathlib
here = pathlib.Path(__file__).resolve().parent
rows = list(csv.DictReader(open(here.parent.parent / 'data' / 'measles-came-back.csv', encoding='utf-8-sig')))
terr = {'American Samoa', 'Guam', 'Northern Mariana Islands', 'Puerto Rico', 'Virgin Islands, U.S.'}
years = list(range(1928, 2023))
nat = {y: 0 for y in years}
states = {}
for r in rows:
    y, c = int(r['year']), r['country']
    if y < 1928 or c in terr:
        continue
    nat[y] += int(r['case_count'])
    if c == 'District of Columbia':
        continue
    s = states.setdefault(c, {'n': [None] * len(years), 'r': [None] * len(years)})
    s['n'][y - 1928] = int(r['case_count'])
    s['r'][y - 1928] = round(float(r['case_rate']), 2) if r['case_rate'] else None
avg = lambda a, b: sum(nat[y] for y in range(a, b + 1)) / (b - a + 1)
assert round(avg(1953, 1962)) == 520154 and round(avg(2013, 2022)) == 308 and nat[1990] == 17619 and nat[1983] == 1013 and nat[2019] == 1275
assert len(states) == 50
data = {'nat': [[y, nat[y]] for y in years], 'states': states}
html = (here / 'template.html').read_text(encoding='utf-8').replace('/*DATA*/null', json.dumps(data, separators=(',', ':')))
(here / 'sketch.html').write_text(html, encoding='utf-8')
print({y: nat[y] for y in (1958, 1968, 1975, 1981, 1983, 1989, 1990, 1991, 1992, 2000, 2019, 2022)})
