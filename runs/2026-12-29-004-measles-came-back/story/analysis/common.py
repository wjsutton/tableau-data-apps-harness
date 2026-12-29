import pandas as pd, numpy as np
d = pd.read_csv('data/measles-came-back.csv')
d['src'] = np.where(d.source.str.startswith('Project'), 'tycho', np.where(d.source.str.startswith('CDC W'), 'wonder', np.where(d.source.str.contains('jstor'), 'jstor', 'cdc')))
terr = ['American Samoa', 'Guam', 'Northern Mariana Islands', 'Puerto Rico', 'Virgin Islands, U.S.']
d['st'] = ~d.country.isin(terr)
d['pop'] = np.where(d.case_rate > 0, d.case_count / d.case_rate * 1e5, np.nan)
# R: state rows with a population (taken back from count and rate; filled between years when a count is 0). DC has no rate.
R = d[d.st & d.case_rate.notna()].sort_values(['country', 'year']).copy()
R['p'] = R.groupby('country')['pop'].transform(lambda s: s.interpolate(limit_direction='both'))


def nat_rate():
    g = R.groupby('year')
    return g.case_count.sum() / g.p.sum() * 1e5
