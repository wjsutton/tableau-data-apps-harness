import os, pandas as pd
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
d = pd.read_csv('data/measles-came-back.csv')
for c in d.columns:
    s = d[c]
    print(c, s.dtype, 'missing', s.isna().sum(), 'distinct', s.nunique())
    if c != 'source':
        print('  top', s.value_counts().head(5).to_dict())
    if s.dtype != object and c != 'source':
        print('  ', s.describe().round(3).to_dict())
print('dup', d.duplicated(['country', 'year']).sum())
g = d.groupby('country').year.agg(['min', 'max', 'count'])
print(g.to_string())
