import csv
rows = list(csv.DictReader(open('runs/2026-12-29-004-measles-came-back/data/measles-came-back.csv', encoding='utf-8')))
terr = {'American Samoa','Guam','Northern Mariana Islands','Puerto Rico','Virgin Islands, U.S.'}
r = [x for x in rows if x['country'] not in terr]
def tot(a, b, s=None):
    return sum(int(x['case_count']) for x in r if a <= int(x['year']) <= b and (s is None or x['country'] == s))
print('1958', tot(1958,1958), '1953-62 avg', tot(1953,1962)/10, '1990', tot(1990,1990), '2013-22', tot(2013,2022)/10)
print('2019', tot(2019,2019), 'NY', tot(2019,2019,'New York'), '1983', tot(1983,1983))
for s in ('California','Texas'):
    v = [(int(x['case_count']), float(x['case_rate'])) for x in r if x['country']==s and 1953<=int(x['year'])<=1962 and x['case_rate'] and float(x['case_rate'])>0]
    print(s, sum(c for c,_ in v)/sum(c/rt for c,rt in v), len(v))
