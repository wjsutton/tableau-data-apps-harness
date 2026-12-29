import os, sys, json, pandas as pd, numpy as np
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
exec(open('story/analysis/common.py').read())
y = d[d.st].groupby('year').case_count.sum()


def rate(lo, hi):
    g = R[R.year.between(lo, hi)]
    return g.case_count.sum() / g.p.sum() * 1e5


def st(lo, hi):
    g = R[R.year.between(lo, hi)].groupby('country')
    return g.case_count.sum() / g.p.sum() * 1e5


pre, v, late = st(1953, 1962), st(1968, 1977), st(2013, 2022)
ca = d[d.country == 'California'].set_index('year')
under = R[R.year >= 1963]
under = under[under.case_count / under.p * 1e5 < 10].groupby('country').year.min()
bal = [c for c, g in R.groupby('country') if set(range(1928, 2023)) <= set(g.year)]
B = R[R.country.isin(bal)]
brate = lambda lo, hi: B[B.year.between(lo, hi)].case_count.sum() / B[B.year.between(lo, hi)].p.sum() * 1e5
ny = d[(d.country == 'New York') & (d.year == 2019)].case_count.iloc[0]
F = {
    'F1': round(y.loc[1953:1962].mean()), 'F2': round(y.loc[2013:2022].mean()),
    'F3': round(rate(1953, 1962), 1), 'F4': round(rate(1968, 1977), 1), 'F5': round(rate(1933, 1942), 1),
    'F6': int((under <= 1968).sum()), 'F7': int((v < pre / 5).sum()), 'F8': round(float(pre.median()), 1),
    'F9': round(float(late.median()), 3), 'F10': int((late < pre / 100).sum()),
    'F11': int(y[1983]), 'F12': int(y[1990]), 'F13': int(y[1989] + y[1990] + y[1991]),
    'F14': round(float(ca.case_rate[1990]), 1), 'F15': round(float(pre['California']), 1),
    'F16': int(ca.case_count[1958]), 'F17': int(ca.case_count[1968]), 'F18': int(ca.case_count[1990]),
    'F19': int(ca.case_count[2021] + ca.case_count[2022]),
    'F20': int(y[2019]), 'F21': int(ny), 'F22': int(((d.year == 2019) & d.st & (d.case_count == 0)).sum()),
    'F23': int(((d.year == 2021) & d.st & (d.case_count == 0)).sum()), 'F24': int(((d.year == 1990) & d.st & (d.case_count == 0)).sum()),
    'F25': int(y[1945]), 'F26': int(y[1938]), 'F27': round(brate(1933, 1942), 1), 'F28': round(brate(1953, 1962), 1),
    'F29': int(y[2000]), 'F30': int(y.loc[1993:2022].max()),
    'F31': round(float(late.max()), 2), 'F32': round(float(ny / y[2019] * 100)),
    'F33': int(y.loc[1993:2022].idxmax()), 'F34': round(float((1 - rate(1968, 1977) / rate(1953, 1962)) * 100)),
    'F35': int(y[2022]),
    'F36': round(float(d[d.st & (d.year == 1958)].case_count.max() / y[1958] * 100)),
}
if __name__ == '__main__':
    print(json.dumps({k: float(x) if isinstance(x, (float, np.floating)) else int(x) for k, x in F.items()}))
