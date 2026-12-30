import os, pathlib
import pandas as pd
os.chdir(pathlib.Path(__file__).resolve().parents[2])
d= pd.read_csv('data/clint-eastwood-career.csv')
print(d.shape)
for c in d.columns:
    s = d[c]
    print('--', c, s.dtype, 'missing', s.isna().sum(), 'distinct', s.nunique())
    if s.dtype.kind in 'if':
        print('   range', s.min(), s.max())
    print('  ', s.value_counts().head(6).to_dict())
print('dup titles', d.title.duplicated().sum(), 'dup imdb', d.imdb_id.duplicated().sum(), 'dup wd', d.wikidata_id.duplicated().sum())
