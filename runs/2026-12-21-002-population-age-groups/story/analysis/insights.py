import os, json, pandas as pd, numpy as np
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
df = pd.read_csv('data/population-by-age-group.csv')
B = ['Under-5s', 'Ages 5-14', 'Ages 15-24', 'Ages 25-64', 'Ages 65+']
df['Total'] = df[B].sum(axis=1)
df['U15'] = df['Under-5s'] + df['Ages 5-14']
code = df['Code'].fillna('')
iscountry = ~(code.str.startswith('OWID_') & ~code.eq('OWID_KOS')) & ~code.str.startswith('UN_') & ~code.eq('')
C = df[iscountry]
out = {}
R = {}
W = df[df.Entity == 'World'].set_index('Year')
R['world_1950'] = int(W.loc[1950, 'Total']); R['world_2023'] = int(W.loc[2023, 'Total'])
R['world_mult'] = R['world_2023'] / R['world_1950']
R['u15_share_1950'] = W.loc[1950, 'U15'] / W.loc[1950, 'Total'] * 100
R['u15_share_2023'] = W.loc[2023, 'U15'] / W.loc[2023, 'Total'] * 100
R['o65_share_1950'] = W.loc[1950, 'Ages 65+'] / W.loc[1950, 'Total'] * 100
R['o65_share_2023'] = W.loc[2023, 'Ages 65+'] / W.loc[2023, 'Total'] * 100
R['o65_1950'] = int(W.loc[1950, 'Ages 65+']); R['o65_2023'] = int(W.loc[2023, 'Ages 65+'])
R['o65_mult'] = R['o65_2023'] / R['o65_1950']
R['u5_mult'] = W.loc[2023, 'Under-5s'] / W.loc[1950, 'Under-5s']
R['u5_peak_year'] = int(W['Under-5s'].idxmax()); R['u5_peak'] = int(W['Under-5s'].max())
R['u5_2023'] = int(W.loc[2023, 'Under-5s'])
R['u5_drop_since_peak'] = R['u5_peak'] - R['u5_2023']
x = W['Ages 65+'] > W['Under-5s']
R['world_cross_year'] = int(x[x].index.min())
R['growth_peak_year'] = int((W.Total.pct_change() * 100).idxmax()); R['growth_peak'] = (W.Total.pct_change() * 100).max()
R['growth_2023'] = (W.Total.pct_change() * 100)[2023]
# countries crossover counts
p = C.pivot(index='Entity', columns='Year', values='Ages 65+') > C.pivot(index='Entity', columns='Year', values='Under-5s')
R['n_countries'] = int(len(p))
R['cross_1950'] = int(p[1950].sum()); R['cross_2023'] = int(p[2023].sum())
# under15 > 65+ count
u = C.pivot(index='Entity', columns='Year', values='U15'); o = C.pivot(index='Entity', columns='Year', values='Ages 65+')
R['o65_gt_u15_2023'] = int((o[2023] > u[2023]).sum()); R['o65_gt_u15_1950'] = int((o[1950] > u[1950]).sum())
# ranks, countries with >=1m people in 2023
c23 = C[C.Year == 2023].set_index('Entity')
big = c23[c23.Total >= 1_000_000].copy()
big['o65s'] = big['Ages 65+'] / big.Total * 100; big['u15s'] = big.U15 / big.Total * 100
R['n_big'] = int(len(big))
top = big.o65s.sort_values(ascending=False); bot = big.u15s.sort_values(ascending=False)
print(top.head(5)); print(bot.head(5)); print(big.o65s.sort_values().head(3))
R['oldest'] = top.index[0]; R['oldest_share'] = top.iloc[0]; R['second_oldest'] = top.index[1]; R['second_share'] = top.iloc[1]
R['youngest'] = bot.index[0]; R['youngest_share'] = bot.iloc[0]; R['second_youngest'] = bot.index[1]; R['second_y_share'] = bot.iloc[1]
R['oldest_rank_gap'] = top.iloc[0] - top.iloc[1]
R['o65_share_median_country'] = big.o65s.median(); R['u15_share_median_country'] = big.u15s.median()
R['n_big_u15_gt_30'] = int((big.u15s > 30).sum())
# Region split by UN continents
for nm, e in [('africa', 'Africa (UN)'), ('asia', 'Asia (UN)'), ('europe', 'Europe (UN)')]:
    d = df[df.Entity == e].set_index('Year')
    for yr in (1950, 2023):
        R[f'{nm}_u15share_world_{yr}'] = d.loc[yr, 'U15'] / W.loc[yr, 'U15'] * 100
        R[f'{nm}_o65share_world_{yr}'] = d.loc[yr, 'Ages 65+'] / W.loc[yr, 'Ages 65+'] * 100
    R[f'{nm}_u15_2023'] = int(d.loc[2023, 'U15'])
    R[f'{nm}_o65_2023'] = int(d.loc[2023, 'Ages 65+'])
    R[f'{nm}_o65pct_2023'] = d.loc[2023, 'Ages 65+'] / d.loc[2023, 'Total'] * 100
    R[f'{nm}_u15pct_2023'] = d.loc[2023, 'U15'] / d.loc[2023, 'Total'] * 100
    R[f'{nm}_u15pct_1950'] = d.loc[1950, 'U15'] / d.loc[1950, 'Total'] * 100
# Africa u5 trend
a = df[df.Entity == 'Africa (UN)'].set_index('Year')
R['africa_u5_peak_year'] = int(a['Under-5s'].idxmax())
R['africa_u5_2023_vs_1950'] = a.loc[2023, 'Under-5s'] / a.loc[1950, 'Under-5s']
R['africa_u5share_1950'] = a.loc[1950, 'Under-5s'] / a.loc[1950, 'Total'] * 100
R['africa_u5share_2023'] = a.loc[2023, 'Under-5s'] / a.loc[2023, 'Total'] * 100
# Europe u15 count
e = df[df.Entity == 'Europe (UN)'].set_index('Year')
R['europe_u15_vs_o65_2023'] = e.loc[2023, 'Ages 65+'] / e.loc[2023, 'U15']
R['europe_cross_year'] = int((e['Ages 65+'] > e['U15']).idxmax())
# Japan
j = df[df.Entity == 'Japan'].set_index('Year')
R['japan_o65_share_1950'] = j.loc[1950, 'Ages 65+'] / j.loc[1950, 'Total'] * 100
R['japan_o65_share_2023'] = j.loc[2023, 'Ages 65+'] / j.loc[2023, 'Total'] * 100
R['japan_u15_share_1950'] = j.loc[1950, 'U15'] / j.loc[1950, 'Total'] * 100
R['japan_u15_share_2023'] = j.loc[2023, 'U15'] / j.loc[2023, 'Total'] * 100
R['japan_total_peak_year'] = int(j.Total.idxmax()); R['japan_total_2023'] = int(j.loc[2023, 'Total'])
R['japan_total_peak'] = int(j.Total.max())
R['japan_cross_year'] = int((j['Ages 65+'] > j['Under-5s']).idxmax())
R['japan_u5_1950'] = int(j.loc[1950, 'Under-5s']); R['japan_u5_2023'] = int(j.loc[2023, 'Under-5s']); R['japan_o65_2023'] = int(j.loc[2023, 'Ages 65+'])
R['japan_o65_rank'] = int(top.index.get_loc('Japan') + 1)
# crossover year countries: median and which have not crossed
cy = {}
for ent in p.index:
    s = p.loc[ent]
    cy[ent] = int(s[s].index.min()) if s.any() else None
cyv = pd.Series(cy)
R['cross_never'] = int(cyv.isna().sum())
# typical case: change in 65+ share 1950->2023 among big countries, nearest to the median
c50 = C[C.Year == 1950].set_index('Entity')
chg = (c23['Ages 65+'] / c23.Total - c50['Ages 65+'] / c50.Total) * 100
chg = chg[big.index]
med = chg.median()
case = (chg - med).abs().idxmin()
R['case'] = case; R['median_change_o65_share_pp'] = med; R['case_change'] = chg[case]
print(chg.sort_values().iloc[[0, len(chg) // 2 - 2, len(chg) // 2, len(chg) // 2 + 2, -1]])
for k, v in [('case', case)]:
    d = df[df.Entity == case].set_index('Year')
    for yr in (1950, 2023):
        R[f'case_o65pct_{yr}'] = d.loc[yr, 'Ages 65+'] / d.loc[yr, 'Total'] * 100
        R[f'case_u15pct_{yr}'] = d.loc[yr, 'U15'] / d.loc[yr, 'Total'] * 100
        R[f'case_total_{yr}'] = int(d.loc[yr, 'Total'])
    R['case_cross'] = cy[case]
# repeats check
rep = 0; reps = set()
for ent, d in df.sort_values('Year').groupby('Entity'):
    for b in B:
        n = int((d[b].diff() == 0).sum())
        if n: rep += n; reps.add(ent)
R['repeat_cases'] = rep; R['repeat_entities_n'] = len(reps)
R['repeat_entities_big'] = [e for e in reps if e in c23.index and c23.loc[e, 'Total'] > 100000]
R['countries_under_100k'] = int((c23.Total < 100000).sum())
c23a = C[C.Year == 2023].set_index('Entity').copy()
c23a['o65s'] = c23a['Ages 65+'] / c23a.Total * 100
c23a['u15s'] = c23a.U15 / c23a.Total * 100
R['oldest_all'] = c23a.o65s.idxmax(); R['youngest_all'] = c23a.u15s.idxmax()
it = c23a.o65s.sort_values(ascending=False)
R['oldest_all_vals'] = [(k, round(v, 1)) for k, v in it.head(3).items()]
R['young_all_vals'] = [(k, round(v, 1)) for k, v in c23a.u15s.sort_values(ascending=False).head(3).items()]
r1 = lambda v: round(float(v), 1)
F = {
 'F1': R['world_1950'], 'F2': R['world_2023'], 'F3': r1(R['world_mult']),
 'F4': R['o65_2023'], 'F5': R['u5_2023'], 'F6': R['world_cross_year'],
 'F7': R['u5_peak_year'], 'F8': R['u5_peak'], 'F9': R['o65_1950'], 'F10': r1(R['o65_mult']),
 'F11': r1(R['o65_share_1950']), 'F12': r1(R['o65_share_2023']),
 'F13': r1(R['u15_share_1950']), 'F14': r1(R['u15_share_2023']),
 'F15': R['cross_1950'], 'F16': R['cross_2023'], 'F17': R['n_countries'],
 'F18': R['o65_gt_u15_2023'], 'F19': R['o65_gt_u15_1950'],
 'F20': r1(R['oldest_share']), 'F21': r1(R['second_share']), 'F22': r1(R['japan_u15_share_2023']),
 'F23': r1(R['youngest_share']), 'F24': r1(R['second_y_share']), 'F25': R['n_big'],
 'F26': r1(R['africa_u15share_world_1950']), 'F27': r1(R['africa_u15share_world_2023']),
 'F28': r1(R['europe_u15share_world_1950']), 'F29': r1(R['europe_u15share_world_2023']),
 'F30': r1(R['asia_u15share_world_1950']), 'F31': r1(R['asia_u15share_world_2023']),
 'F32': R['africa_u15_2023'], 'F33': R['africa_o65_2023'],
 'F34': r1(R['growth_peak']), 'F35': R['growth_peak_year'], 'F36': r1(R['growth_2023']),
 'F37': R['japan_total_peak_year'], 'F38': R['japan_total_peak'], 'F39': R['japan_total_2023'],
 'F40': R['japan_u5_1950'], 'F41': R['japan_u5_2023'], 'F42': R['japan_o65_2023'],
 'F43': r1(R['case_o65pct_1950']), 'F44': r1(R['case_o65pct_2023']),
 'F45': r1(R['case_u15pct_1950']), 'F46': r1(R['case_u15pct_2023']),
 'F47': R['case_total_1950'], 'F48': R['case_total_2023'], 'F49': R['case_cross'],
 'F50': r1(R['median_change_o65_share_pp']),
 'F51': r1(R['o65_share_median_country']), 'F52': r1(R['u15_share_median_country']),
 'F53': r1(R['europe_u15_vs_o65_2023']), 'F54': R['europe_cross_year'],
 'F55': r1(R['africa_u5_2023_vs_1950']),
 'F56': R['repeat_cases'], 'F57': R['repeat_entities_n'],
 'F58': r1(R['u5_mult']),
 'F59': R['u5_drop_since_peak'],
 'F60': r1(R['japan_o65_2023'] / R['japan_u5_2023']),
 'F61': r1(R['oldest_rank_gap']),
 'F62': int((C.sort_values(['Entity', 'Year']).groupby('Entity').Total.pct_change().abs() > 0.1).sum()),
}
print(R['oldest_all_vals'], R['young_all_vals'])
print(json.dumps(F))
