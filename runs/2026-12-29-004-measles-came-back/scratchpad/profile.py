import csv, collections
rows = list(csv.DictReader(open('runs/2026-12-29-004-measles-came-back/data/measles-came-back.csv', encoding='utf-8')))
c = collections.Counter(r['country'] for r in rows)
print('places', len(c), 'min/max rows per place', min(c.values()), max(c.values()))
print('not states:', [k for k in c if any(w in k for w in ('United States','Total','Columbia','Puerto','Guam','Virgin','Samoa','Mariana','New York City'))])
print('sources', collections.Counter((r['source'], ) for r in rows))
for s in sorted(set(r['source'] for r in rows)):
    y = [int(r['year']) for r in rows if r['source'] == s]
    print(s, min(y), max(y))
print('dup grain', len(rows) - len({(r['country'], r['year']) for r in rows}))
print('null count', sum(not r['case_count'] for r in rows), 'null rate', sum(not r['case_rate'] for r in rows))
print('zero counts', sum(r['case_count'] == '0' for r in rows))
tot = collections.defaultdict(int); n = collections.Counter()
for r in rows:
    if r['country'] != 'United States' and r['case_count']:
        tot[int(r['year'])] += int(r['case_count']); n[int(r['year'])] += 1
print('year total(places):', ' '.join(f'{y}:{tot[y]}({n[y]})' for y in sorted(tot) if y % 5 == 0 or y >= 1995))
us = {int(r['year']): (r['case_count'], r['case_rate']) for r in rows if r['country'] == 'United States'}
print('US rows', len(us), {y: us[y] for y in sorted(us) if y in (1938,1941,1958,1963,1968,1983,1990,2000,2014,2019) or y >= 2022})
top = sorted((r for r in rows if r['case_rate']), key=lambda r: -float(r['case_rate']))[:4]
print([(r['country'], r['year'], r['case_count'], round(float(r['case_rate']))) for r in top])
for y in sorted({int(r['year']) for r in rows})[-3:]:
    t = sorted((r for r in rows if int(r['year']) == y and r['country'] != 'United States'), key=lambda r: -int(r['case_count'] or 0))
    print(y, 'places', len(t), 'with cases', sum(int(r['case_count'] or 0) > 0 for r in t), [(r['country'], r['case_count'], r['case_rate'][:5]) for r in t[:4]])
