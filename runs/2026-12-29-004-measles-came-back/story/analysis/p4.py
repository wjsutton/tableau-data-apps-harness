import os, pandas as pd, numpy as np
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
exec(open('story/analysis/common.py').read())
y = d[d.st].groupby('year').case_count.sum(); a = nat_rate()
for lo, hi in [(1904, 1915), (1998, 2007), (2012, 2019)]:
    for t in range(lo, hi+1):
        x = d[d.st & (d.year == t)]; print(t, y[t], round(a[t], 3), len(x), (x.case_count == 0).sum())
def ar(lo, hi):
    g = R[R.year.between(lo, hi)].groupby('country'); return g.case_count.sum()/g.p.sum()*1e5
pre, late, v = ar(1953, 1962), ar(2013, 2022), ar(1968, 1977)
s = pd.DataFrame({'pre': pre, 'v': v, 'late': late})
print(s.median(), s.late.max(), s.late.idxmax(), (s.pre/s.late).replace(np.inf, np.nan).median(), ((s.v/s.pre) < .1).sum(), (s.v/s.pre).max(), (s.v/s.pre).median())
print('all states 2013-22 lower than 1% of pre', (s.late < s.pre*.01).sum(), len(s))
r90 = R[R.year == 1990].set_index('country').case_count / R[R.year == 1990].set_index('country').p*1e5
print(r90.sort_values(ascending=False).head(6))
for c in ['California', 'Wyoming', 'Rhode Island']:
    q = d[d.country == c].set_index('year')
    print(c, s.loc[c].tolist(), q.case_count.loc[1950:1975].to_dict(), q.case_count.loc[1986:1995].to_dict(), q.case_count.loc[2013:].to_dict())
    z = q[q.case_count == 0].index; print(' first zero', z.min() if len(z) else None, 'zeros13-22', (q.case_count.loc[2013:] == 0).sum(), 'peak', q.case_count.idxmax(), q.case_count.max(), q.case_rate.idxmax(), q.case_rate.max())
for yr in [2019, 2022, 2014]:
    t = d[d.st & (d.year == yr)]; print(yr, t.case_count.max()/t.case_count.sum())
top5 = lambda yr: d[d.st & (d.year == yr)].case_count.nlargest(5).sum()/y[yr]
print('top5 1958', top5(1958), '2019', top5(2019))
print('states zero in 2022', ((d.year == 2022) & d.st & (d.case_count == 0)).sum(), 'all10 zero 2013-22', (d[d.st & d.year.between(2013, 2022)].groupby('country').case_count.sum() == 0).sum())
print('outlier check: pre rate without top5 states', (R[R.year.between(1953,1962)&~R.country.isin(pre.nlargest(5).index)].pipe(lambda q: q.case_count.sum()/q.p.sum()*1e5)))
bal = [c for c, g in R.groupby('country') if set(range(1928, 2023)) <= set(g.year)]
B = R[R.country.isin(bal)]; print('balanced states', len(bal))
for lo, hi in [(1933, 1942), (1953, 1962), (1968, 1977), (2013, 2022)]:
    g = B[B.year.between(lo, hi)]; print(lo, hi, g.case_count.sum()/g.p.sum()*1e5)
print('peak state-year', d.loc[d.case_rate.idxmax(), ['country', 'year', 'case_count', 'case_rate']].tolist())
