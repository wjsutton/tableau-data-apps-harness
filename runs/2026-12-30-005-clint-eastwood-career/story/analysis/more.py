import os, pathlib
import pandas as pd
os.chdir(pathlib.Path(__file__).resolve().parents[2])
d = pd.read_csv('data/clint-eastwood-career.csv')
d['age'] = d.age_turned_that_year
cs='critic_score_pct'
for name,g in [('<62',d[d.age<62]),('62+',d[d.age>=62])]:
    s=g[cs].dropna()
    print(name,len(g),'dir',(g.directed=='Yes').sum(),'scored',len(s),'med',s.median(),'90+',(s>=90).sum(),'<50',(s<50).sum(),'nom',g.oscar_nominations.sum(),'nomtitles',(g.oscar_nominations>0).sum())
    gd=g[g.directed=='Yes'][cs].dropna(); print('  directed med',gd.median(),len(gd),'90+',(gd>=90).sum())
a=d[(d.age>=41)&(d.age<60)]; print('41-59',len(a),(a.directed=='Yes').sum())
for t in [(0,40),(40,200)]:
    g=d[(d.age>=t[0])&(d.age<t[1])]; print(t,len(g),(g.is_western=='Yes').sum())
print('after 1976',(d.year>1976).sum(),d[(d.year>1976)&(d.is_western=='Yes')].title.tolist())
w=d[d.is_western=='Yes'][cs].dropna(); o=d[d.is_western=='No'][cs].dropna()
print('west med',w.median(),len(w),(w>=90).sum(),'other',o.median(),len(o),(o>=90).sum())
print(d[d[cs].notna()].groupby('genre')[cs].agg(['count','median']))
w2=d[(d.is_western=='Yes')&d[cs].notna()]; o2=d[(d.is_western=='No')&d[cs].notna()&(d.year>=1964)]
print('since64 other med',o2[cs].median(),len(o2))
for lo,hi in [(1964,1976),(1977,2024)]:
    g=d[(d.year>=lo)&(d.year<=hi)&d[cs].notna()]; print(lo,hi,g.groupby('is_western')[cs].agg(['count','median']).to_dict('index'))
g=d[(d.year>=1971)&(d.year<=1988)]; print('1971-88',len(g),(g.dirty_harry_series=='Yes').sum(),g[cs].median(),g[g.dirty_harry_series=='No'][cs].median())
ys=sorted(d[d.year>=1964].year.unique()); print('maxgap64-2021',max(b-a for a,b in zip(ys,ys[1:]) if b<=2021),'all',max(b-a for a,b in zip(ys,ys[1:])))
de=d[(d.directed=='Yes')&(d.age>=60)]; print('dir60 med age',de.age.median()); print(de[['title','age',cs]].iloc[(de.age-de.age.median()).abs().argsort()[:5]])
low=d[d[cs]<50]; print('low med',low[cs].median(),len(low),'ages',sorted(low.age))
print('west med', w.median()); print(w2.iloc[(w2[cs]-w.median()).abs().argsort()[:4]][['title','year','age',cs,'eastwood_role']])
print('50+',(d.age>=50).sum(),(d.age>=50).mean())
print('1989-93',d[(d.year>=1989)&(d.year<=1993)][['title','year','age',cs,'eastwood_role','oscar_nominations']].to_string())
print('MDB neighbors',d[(d.year>=2002)&(d.year<=2006)][['title','year',cs,'oscar_nominations','oscar_wins','regular_costars']].to_string())
