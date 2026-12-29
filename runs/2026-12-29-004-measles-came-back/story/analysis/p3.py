import os, pandas as pd, numpy as np
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
exec(open('story/analysis/common.py').read())
y = d[d.st].groupby('year').case_count.sum()
bench = {1941:894134,1958:763094,1959:406162,1960:441703,1961:423919,1962:481530,1963:385156,1964:458083,1965:261904,1966:204136,1967:62705,1968:22231,1971:75290,1977:57345,1981:3124,1983:1497,1986:6255,1989:17914,1990:27808,1991:9643,1993:312,2000:85,2004:37,2014:667,2019:1274,2020:13,2022:121}
for k,v in bench.items(): print(k, y[k], v, round((y[k]/v-1)*100,1))
print('1989-91', y[1989]+y[1990]+y[1991], 'all', d[d.year.between(1989,1991)].case_count.sum())
for yr in [1989,1990,1991,1963,1968]:
    t=d[d.year==yr].nlargest(5,'case_count'); print(yr, t[['country','case_count','src']].values.tolist())
# gaps within state ranges
gaps={c: sorted(set(range(g.year.min(), g.year.max()+1))-set(g.year)) for c,g in d[d.st].groupby('country')}
print('gaps after 1928', {c:[x for x in v if x>=1928] for c,v in gaps.items() if any(x>=1928 for x in v)})
print('states per year 1928-', d[d.st&(d.year>=1928)].groupby('year').size().agg(['min','max']).tolist())
# identical series
p=d.pivot(index='year',columns='country',values='case_count')
for a in p.columns:
    for b in p.columns:
        if a<b:
            m=p[[a,b]].dropna(); m=m[m[a]>50]
            if len(m)>20 and (m[a]==m[b]).mean()>.2: print('same',a,b,(m[a]==m[b]).mean())
# pre-vaccine and later per state
def ar(lo,hi):
    g=d[d.st&d.year.between(lo,hi)].dropna(subset=['case_rate']).groupby('country')
    return (g.case_count.sum()/g['pop'].sum()*1e5), g.size()
pre,n=ar(1953,1962); late,n2=ar(2013,2022)
s=pd.DataFrame({'pre':pre,'n':n,'late':late,'n2':n2}).sort_values('pre')
s['rank']=s.pre.rank(ascending=False)
print(s.round(3).to_string()); print('median pre', s.pre.median(), 'late', s.late.median())
# first year of state rate under thresholds, staying
r=d[d.st&(d.year>=1963)].pivot(index='year',columns='country',values='case_rate')
for th in [10,1]:
    f=r.apply(lambda c: c[c<th].index.min()); print(th, f.value_counts().sort_index().to_dict())
# national rate by period
a=nat_rate()
for lo,hi in [(1928,1932),(1933,1942),(1943,1952),(1953,1962),(1964,1967),(1968,1977),(1983,1992),(2003,2012),(2013,2022)]:
    g=R[R.year.between(lo,hi)]; print(lo,hi, g.case_count.sum()/g.p.sum()*1e5, y.loc[lo:hi].mean())
print('pre rate min max 1928-62', a.loc[1928:1962].min(), a.loc[1928:1962].idxmin(), a.loc[1928:1962].max(), a.loc[1928:1962].idxmax())
print('max after 1968', a.loc[1969:].max(), a.loc[1969:].idxmax())
up=(y.loc[1928:1962].diff().dropna()>0); print('direction flips', (up!=up.shift()).iloc[1:].sum(), len(up)-1)
print('zero states by year'); z=d[d.st&(d.case_count==0)].groupby('year').size(); print(z.loc[1980:].to_dict()); print(z.loc[:1979].to_dict())
for yr in [1990,2014,2018,2019,2021,2022]:
    t=d[d.st&(d.year==yr)].sort_values('case_count',ascending=False); print(yr,t[['country','case_count','case_rate']].head(3).values.tolist(), t.case_count.sum(), (t.case_count>0).sum())
print('zero rows by src 1982-2001', d[(d.case_count==0)].groupby([d.year//10*10,'src']).size().to_dict())
