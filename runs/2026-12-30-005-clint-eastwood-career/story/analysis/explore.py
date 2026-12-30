import os, pathlib
import pandas as pd
os.chdir(pathlib.Path(__file__).resolve().parents[2])
d = pd.read_csv('data/clint-eastwood-career.csv')
d['age'] = d.age_turned_that_year
d['band'] = (d.age//10*10)
d['cs'] = d.critic_score_pct
def summ(g):
    return pd.Series({'n':len(g),'dirn':(g.directed=='Yes').sum(),'donly':(g.eastwood_role=='Directed only').sum(),
     'aonly':(g.eastwood_role=='Acted only').sum(),'west':(g.is_western=='Yes').sum(),'dh':(g.dirty_harry_series=='Yes').sum(),
     'nom':g.oscar_nominations.sum(),'win':g.oscar_wins.sum(),'scored':g.cs.count(),'med':g.cs.median(),'low':(g.cs<50).sum()})
print(d.groupby('band').apply(summ).to_string())
d['g2']=d.age.apply(lambda a:'60+' if a>=60 else '<60')
print(d.groupby('g2').apply(summ).to_string())
print(d.groupby(['g2','directed']).apply(summ).to_string())
print('westerns', d[d.is_western=='Yes'][['title','year','age','cs']].to_string())
print('genre by band'); print(pd.crosstab(d.band,d.genre).to_string())
print('nominated', d[d.oscar_nominations>0][['title','year','age','eastwood_role','cs']].to_string())
# flops
d=d.reset_index(drop=True)
rows=[]
for i,r in d.iterrows():
    later=d[(d.year>r.year)]
    same=d[(d.year==r.year)&(d.index!=i)]
    nxt = later.year.min()-r.year if len(later) else None
    rows.append(nxt)
d['next']=rows
print('low', d[d.cs<50][['title','year','age','cs','next','eastwood_role']].to_string())
print('next all', d.next.value_counts().to_dict(), 'low', d[d.cs<50].next.value_counts().to_dict())
s=d[d.cs.notna()]
print('corr age-score', s.age.corr(s.cs), s[['age','cs']].corr(method='spearman').iloc[0,1])
s5=s[s.year>=1964]; print('since 64 corr', s5.age.corr(s5.cs), len(s5))
print(s5.assign(g=s5.age>=60).groupby('g').cs.agg(['count','median','mean']))
print(s5.assign(g=s5.age>=60, h=s5.cs>=90).groupby('g').h.agg(['sum','mean']))
print('top scores', s.sort_values('cs',ascending=False).head(12)[['title','age','cs']].to_string())
print('dirty harry', d[d.dirty_harry_series=='Yes'][['title','year','age','cs']].to_string())
de=d[d.directed=='Yes']
print('directed editors', de.editor.value_counts(dropna=False).to_dict(), de.editor.str.contains('Joel Cox').sum(), len(de))
print('acted only since 60', d[(d.age>=60)&(d.eastwood_role=='Acted only')].title.tolist())
print('median age directed', de.age.median(), 'median cs 60+', d[d.age>=60].cs.median())
print(d[d.age>=60][['title','age','cs','eastwood_role','genre']].to_string())
print('cum', (d.year<1964).sum(), (d.age>=50).sum(), (d.age>=70).sum(), (d.age>=80).sum(), (d.age>=41).sum())
print('before first directed', (d.year<1971).sum())
