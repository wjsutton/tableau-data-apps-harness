import csv, json, os, collections

here = os.path.dirname(os.path.abspath(__file__))
rows = list(csv.DictReader(open(os.path.join(here, '..', '..', 'data', 'measles-came-back.csv'), encoding='utf-8-sig')))
by = collections.defaultdict(dict)
for r in rows:
    by[r['country']][int(r['year'])] = r
states = {}
for s, ys in by.items():
    if not any(v['case_rate'] not in ('', None) for v in ys.values()):
        continue
    if s in ('District of Columbia', 'American Samoa', 'Guam', 'Northern Mariana Islands', 'Puerto Rico', 'Virgin Islands'):
        continue
    states[s] = [None if y not in ys or ys[y]['case_rate'] == '' else round(float(ys[y]['case_rate']), 3) for y in range(1928, 2023)]
ca = {y: int(by['California'][y]['case_count']) for y in range(1953, 2023)}
assert len(states) == 50, len(states)
html = open(os.path.join(here, 'template.html'), encoding='utf-8').read()
html = html.replace('/*DATA*/', 'const DATA = ' + json.dumps(states, separators=(',', ':')) + ';\nconst CA = ' + json.dumps(ca, separators=(',', ':')) + ';')
open(os.path.join(here, 'sketch.html'), 'w', encoding='utf-8').write(html)
print(len(states))
