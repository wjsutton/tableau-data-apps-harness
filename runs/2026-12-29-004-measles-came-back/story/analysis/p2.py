import os, pandas as pd, numpy as np
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
d = pd.read_csv('data/measles-came-back.csv')
d['src'] = np.where(d.source.str.startswith('Project'), 'tycho', np.where(d.source.str.startswith('CDC W'), 'wonder', np.where(d.source.str.contains('jstor'), 'jstor', 'cdc')))
terr = ['American Samoa', 'Guam', 'Northern Mariana Islands', 'Puerto Rico', 'Virgin Islands, U.S.']
d['pop'] = np.where((d.case_rate > 0), d.case_count / d.case_rate * 1e5, np.nan)
y = d.groupby('year').agg(cases=('case_count', 'sum'), places=('country', 'size'), zeros=('case_count', lambda s: (s == 0).sum()), med=('case_rate', 'median'), norate=('case_rate', lambda s: s.isna().sum()), src=('src', lambda s: '/'.join(sorted(set(s)))))
r = d.dropna(subset=['case_rate'])
r = r[~r.country.isin(terr)].copy()
r['p'] = r['pop']
r = r.sort_values(['country', 'year'])
r['p'] = r.groupby('country')['p'].transform(lambda s: s.interpolate(limit_direction='both'))
g = r.groupby('year').agg(c=('case_count', 'sum'), p=('p', 'sum'), n=('country', 'size'))
y['agg_rate'] = g.c / g.p * 1e5
y['nrate'] = g.n
pd.set_option('display.width', 200)
print(y.to_string())
print('rows with no rate by country', d[d.case_rate.isna()].groupby('country').year.agg(['min', 'max', 'count']).to_string())
print('rate0 count>0', ((d.case_rate == 0) & (d.case_count > 0)).sum(), 'rate>0 count0', ((d.case_rate > 0) & (d.case_count == 0)).sum())
# population jumps
r['chg'] = r.groupby('country')['pop'].pct_change(fill_method=None)
print(r[r.chg.abs() > .3][['country', 'year', 'case_count', 'case_rate', 'pop', 'chg']].head(30).to_string())
print('src by year zero share')
print(d.groupby('src').case_count.agg(['size', 'sum', lambda s: (s == 0).mean()]))
for p in ['California', 'Texas', 'New York']:
    print(p, d[(d.country == p) & d.year.between(1986, 1993)][['year', 'case_count', 'case_rate']].values.tolist())
print('max by count', d.nlargest(5, 'case_count')[['country', 'year', 'case_count']].values.tolist())
