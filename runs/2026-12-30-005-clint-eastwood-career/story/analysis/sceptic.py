import os, pathlib
import pandas as pd
os.chdir(pathlib.Path(__file__).resolve().parents[2])
d = pd.read_csv('data/clint-eastwood-career.csv')
d['age'] = d.age_turned_that_year
# impossible values
print('age!=year-1930', (d.age != d.year-1930).sum())
print('decade bad', (d.decade != (d.year//10*10).astype(str)+'s').sum())
print('wins>noms', (d.oscar_wins > d.oscar_nominations).sum())
print('role vs flags', d.groupby(['eastwood_role','directed','on_screen']).size().to_dict())
print('western mismatch', ((d.genre=='Western') != (d.is_western=='Yes')).sum())
print('last_year!=year', d[d.last_year!=d.year][['title','year','last_year']].values.tolist())
print('unscored', d[d.critic_score_pct.isna()][['title','year']].values.tolist())
# scores by decade coverage
print(d.groupby('decade').critic_score_pct.agg(['count','size','median','mean']))
# gaps between release years
ys = sorted(set(d.year))
print('empty years', [y for y in range(1955,2025) if y not in ys and not (1959<=y<=1965)])
print('gaps', [(a,b) for a,b in zip(ys,ys[1:]) if b-a>2])
# directed only early
print(d[d.eastwood_role=='Directed only'][['title','year','age']].values.tolist())
print('editor by decade', d.assign(e=d.editor.notna()).groupby(['decade','directed'])['e'].mean().to_dict())
