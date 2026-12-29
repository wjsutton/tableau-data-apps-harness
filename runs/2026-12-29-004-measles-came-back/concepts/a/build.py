import csv, json, pathlib
here = pathlib.Path(__file__).resolve().parent
rows = list(csv.DictReader(open(here.parents[1] / 'data' / 'measles-came-back.csv', encoding='utf-8-sig')))
terr = {'American Samoa', 'Guam', 'Northern Mariana Islands', 'Puerto Rico', 'Virgin Islands, U.S.', 'Virgin Islands'}
names = sorted({r['country'] for r in rows} - terr)
assert len(names) == 51, names
Y0, Y1 = 1928, 2022
D = {n: {'c': [None] * (Y1 - Y0 + 1), 'r': [None] * (Y1 - Y0 + 1)} for n in names}
for r in rows:
    y = int(r['year'])
    if r['country'] in D and Y0 <= y <= Y1:
        d = D[r['country']]
        d['c'][y - Y0] = int(r['case_count'])
        d['r'][y - Y0] = round(float(r['case_rate']), 2) if r['case_rate'] not in ('', 'NULL') else None
tot = {y: sum(D[n]['c'][y - Y0] or 0 for n in names) for y in range(Y0, Y1 + 1)}
print('min 1928-62', min((tot[y], y) for y in range(Y0, 1963)))
print('max 1968-', max((tot[y], y) for y in range(1968, Y1 + 1)))
for a, b in ((1953, 1962), (2013, 2022)):
    print('avg', a, b, sum(tot[y] for y in range(a, b + 1)) / (b - a + 1))
for y in (1945, 1958, 1975, 1983, 1990, 2019):
    top = max((D[n]['c'][y - Y0] or 0, n) for n in names)
    print(y, tot[y], top, round(100 * top[0] / tot[y], 1))
data = json.dumps(D, separators=(',', ':'))
html = (here / 'sketch.src.html').read_text(encoding='utf-8').replace('/*DATA*/null', data)
(here / 'sketch.html').write_text(html, encoding='utf-8')
