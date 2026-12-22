import os, pandas as pd, numpy as np
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
df = pd.read_csv('data/population-by-age-group.csv')
B = ['Under-5s', 'Ages 5-14', 'Ages 15-24', 'Ages 25-64', 'Ages 65+']
df['Total'] = df[B].sum(axis=1)
code = df['Code'].fillna('')
df['kind'] = np.where(code == '', 'group', np.where(code.str.startswith('OWID_') & ~code.eq('OWID_KOS'), 'owid', np.where(code.str.startswith('UN_'), 'un', 'country')))
print(df.groupby('kind').Entity.nunique())
y = df[df.Year == 2023].set_index('Entity')
c = df[(df.kind == 'country')]
cs = c.groupby('Year').Total.sum()
w = df[df.Entity == 'World'].set_index('Year').Total
print('countries sum / world 2023', cs[2023], w[2023], cs[2023] / w[2023])
print('ratio range', (cs / w).min(), (cs / w).max())
owid_cont = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania']
s = df[df.Entity.isin(owid_cont)].groupby('Year').Total.sum()
print('owid continents/world', (s / w).min(), (s / w).max())
un_cont = ['Africa (UN)', 'Asia (UN)', 'Europe (UN)', 'Northern America (UN)', 'Latin America and the Caribbean (UN)', 'Oceania (UN)']
s2 = df[df.Entity.isin(un_cont)].groupby('Year').Total.sum()
print('un continents/world', (s2 / w).min(), (s2 / w).max())
inc = ['High-income countries', 'Upper-middle-income countries', 'Lower-middle-income countries', 'Low-income countries']
s3 = df[df.Entity.isin(inc)].groupby('Year').Total.sum()
print('income/world', (s3 / w).min(), (s3 / w).max())
dev = df[df.Entity.isin(['More developed regions', 'Less developed regions'])].groupby('Year').Total.sum()
print('dev/world', (dev / w).min(), (dev / w).max())
print('World 1950, 2022, 2023', w[1950], w[2022], w[2023])
wd = df[df.Entity == 'World'].set_index('Year')
print(wd.loc[2023, B])
print('max single value row'); print(df.loc[df[B].max(axis=1).idxmax(), ['Entity', 'Year']])
# benchmarks
print('under5 peak year', wd['Under-5s'].idxmax(), wd['Under-5s'].max())
x = wd['Ages 65+'] > wd['Under-5s']
print('first year 65+ > under5 world', x[x].index.min(), 'stays?', x[x.index >= x[x].index.min()].all())
for e in ['United States', 'Spain', 'South Korea', 'Japan', 'United Kingdom', 'India', 'Nigeria', 'China']:
    d = df[df.Entity == e].set_index('Year')
    xx = d['Ages 65+'] > d['Under-5s']
    first = xx[xx].index.min() if xx.any() else None
    print(e, 'crossover', first, 'stays', bool(xx[xx.index >= first].all()) if first else None)
j = df[df.Entity == 'Japan'].set_index('Year')
print('Japan under25 share 1950', (j.loc[1950, ['Under-5s', 'Ages 5-14', 'Ages 15-24']].sum()) / j.loc[1950, 'Total'])
print('Japan 65+ / under15 2021', j.loc[2021, 'Ages 65+'] / (j.loc[2021, 'Under-5s'] + j.loc[2021, 'Ages 5-14']))
print('Japan under15 per 65+ 1950', (j.loc[1950, 'Under-5s'] + j.loc[1950, 'Ages 5-14']) / j.loc[1950, 'Ages 65+'])
g = wd.Total.pct_change() * 100
print('world growth peak', g.idxmax(), g.max(), 'latest', g[2023])
# jumps in countries
df = df.sort_values(['Entity', 'Year'])
for b in B + ['Total']:
    df['ch_' + b] = df.groupby('Entity')[b].pct_change()
big = df[(df.kind == 'country') & (df['ch_Total'].abs() > 0.1)]
print('country-years with total change >10% in a year', len(big))
print(big[['Entity', 'Year', 'Total', 'ch_Total']].sort_values('ch_Total').head(10).to_string())
print(big[['Entity', 'Year', 'Total', 'ch_Total']].sort_values('ch_Total').tail(5).to_string())
# repeated values in the same entity across years
rep = df.groupby('Entity').apply(lambda d: d[B].apply(lambda s: (s.diff() == 0).sum()).sum())
print('consecutive-year identical values total', rep.sum())
# year wave: mean abs change by year, countries
m = df[df.kind == 'country'].groupby('Year').ch_Total.apply(lambda s: s.abs().median())
print(m.describe())
print(m.loc[[1954, 1955, 1959, 1960, 1964, 1965, 1999, 2000, 2022, 2023]])
# small places
t = y.Total
print('smallest 2023 countries'); print(y[y.kind == 'country'].Total.sort_values().head(5))
print('countries with total<10000 in 2023', (y[y.kind == 'country'].Total < 10000).sum(), 'under 100000', (y[y.kind == 'country'].Total < 100000).sum(), 'n', (y.kind == 'country').sum())
print('Ages 65+ share check by band rank last: 2023 world shares'); print(wd.loc[2023, B] / wd.loc[2023, 'Total'])
