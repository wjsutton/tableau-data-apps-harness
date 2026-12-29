import os, json, subprocess, sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
v = json.loads(subprocess.check_output([sys.executable, 'story/analysis/facts.py']).decode().strip().splitlines()[-1])
S = 'the 50 states and DC'
STR = 'the states with a rate (50 states, no DC)'
C = {
 'F1': ('In 1953 to 1962, {s} reported an average of {n} measles cases a year', 'cases', 'Reported cases, not infections. Some states missing in some years.'),
 'F2': ('In 2013 to 2022, {s} reported an average of {n} measles cases a year', 'cases', 'The data stops at 2022.'),
 'F3': ('In 1953 to 1962 the yearly reported rate across {r} was {n} cases per 100,000 people', 'per 100,000', 'Population worked back from count and rate.'),
 'F4': ('In 1968 to 1977 the yearly reported rate across {r} was {n} cases per 100,000 people', 'per 100,000', None),
 'F5': ('In 1933 to 1942 the yearly reported rate across {r} was {n} cases per 100,000 people', 'per 100,000', 'Reporting may have differed.'),
 'F6': ('{n} of the 50 states had their first year after 1962 below 10 reported cases per 100,000 by 1968', 'states', 'First year below the line; some went back above it later.'),
 'F7': ('{n} of the 50 states had a 1968 to 1977 reported rate under a fifth of their 1953 to 1962 rate', 'states', None),
 'F8': ('The median state had a 1953 to 1962 yearly reported rate of {n} cases per 100,000', 'per 100,000', None),
 'F9': ('The median state had a 2013 to 2022 yearly reported rate of {n} cases per 100,000', 'per 100,000', 'Very small counts.'),
 'F10': ('{n} of the 50 states had a 2013 to 2022 reported rate below 1% of their own 1953 to 1962 rate', 'states', None),
 'F11': ('In 1983, {s} reported {n} measles cases', 'cases', 'This file is 32% below OWID national figure for 1983.'),
 'F12': ('In 1990, {s} reported {n} measles cases in this file', 'cases', "OWID's national figure is 27,808: the file is well short."),
 'F13': ('In 1989 to 1991, {s} reported {n} measles cases in this file', 'cases', 'CDC says over 55,000: the file is short.'),
 'F14': ('California reported {n} cases per 100,000 people in 1990', 'per 100,000', 'A CDC report has 12,479 cases, about twice this file.'),
 'F15': ('California averaged {n} reported cases per 100,000 a year in 1953 to 1962', 'per 100,000', None),
 'F16': ('California reported {n} measles cases in 1958', 'cases', None),
 'F17': ('California reported {n} measles cases in 1968', 'cases', None),
 'F18': ('California reported {n} measles cases in 1990', 'cases', 'A CDC report has 12,479.'),
 'F19': ('California reported {n} measles cases in 2021 and 2022 together', 'cases', None),
 'F20': ('In 2019, {s} reported {n} measles cases', 'cases', None),
 'F21': ('New York reported {n} measles cases in 2019', 'cases', None),
 'F22': ('{n} of the 50 states and DC reported no measles cases in 2019', 'places', None),
 'F23': ('{n} of the 50 states and DC reported no measles cases in 2021', 'places', 'A pandemic year. A zero may mean none reported.'),
 'F24': ('{n} of the 50 states and DC reported no measles cases in 1990', 'places', None),
 'F25': ('In 1945, {s} reported {n} measles cases', 'cases', None),
 'F26': ('In 1938, {s} reported {n} measles cases', 'cases', None),
 'F27': ('Across the 44 states with a figure for every year from 1928, the 1933 to 1942 rate was {n} per 100,000', 'per 100,000', None),
 'F28': ('Across the same 44 states, the 1953 to 1962 rate was {n} per 100,000', 'per 100,000', None),
 'F29': ('In 2000, the year measles was declared eliminated, {s} still reported {n} cases', 'cases', 'OWID national figure is 85.'),
 'F30': ('The most cases {s} reported in any year from 1993 to 2022 was {n}', 'cases', None),
 'F31': ('The highest 2013 to 2022 reported rate in any state was {n} per 100,000 a year', 'per 100,000', None),
 'F32': ('New York reported {n}% of the measles cases in the 50 states and DC in 2019', '%', None),
 'F33': ('The year with the most cases from 1993 to 2022 was {n}', None, None),
 'F34': ('The yearly reported rate fell {n}% from 1953-62 to 1968-77', '%', None),
 'F35': ('In 2022, the last year of the data, {s} reported {n} cases', 'cases', None),
 'F36': ('In 1958, the state with most cases held {n}% of the cases in the 50 states and DC', '%', None),
}
f = json.load(open('facts.json', encoding='utf-8'))
facts = [x for x in f['facts'] if x['id'].startswith('Q')]
for k, (claim, unit, cav) in C.items():
    n = v[k]
    t = str(n) if k == 'F33' else (f'{int(n):,}' if float(n).is_integer() else f'{n:,}')
    facts.append({'id': k, 'kind': 'insight', 'claim': claim.format(n=t, s=S, r=STR), 'value': int(n) if float(n).is_integer() else n,
                  'unit': unit, 'check': None, 'script': 'story/analysis/facts.py', 'caveat': cav})
json.dump({'facts': facts}, open('facts.json', 'w', encoding='utf-8'), indent=1)
for x in facts:
    if x['id'].startswith('F'): print(x['id'], x['claim'])
W, H = 900, 420
import pandas as pd, numpy as np
exec(open('story/analysis/common.py').read())
os.makedirs('story/charts', exist_ok=True)


def svg(name, title, ylab, series, years, note='', h=H):
    mx = max(series); x = lambda yr: 70 + (yr - years[0]) / (years[-1] - years[0]) * 800; yy = lambda val: h - 50 - val / mx * (h - 110)
    s = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{h}" font-family="Arial" font-size="13"><rect width="100%" height="100%" fill="white"/>',
         f'<text x="20" y="24" font-size="17">{title}</text><text x="20" y="46">{ylab}. {note}</text>']
    for yr, val in zip(years, series):
        s.append(f'<rect x="{x(yr)-2:.1f}" y="{yy(val):.1f}" width="{800/(years[-1]-years[0])-1:.1f}" height="{h-50-yy(val):.1f}" fill="#b0413e"/>')
    for yr in range((years[0] // 10 + 1) * 10, years[-1], 10):
        s.append(f'<text x="{x(yr):.0f}" y="{h-30}" text-anchor="middle">{yr}</text>')
    s.append(f'<text x="70" y="{h-8}">Year</text><text x="68" y="{yy(mx)+4:.0f}" text-anchor="end">{mx:,.0f}</text><text x="68" y="{h-46}" text-anchor="end">0</text>')
    if years[0] < 1963:
        s.append(f'<line x1="{x(1963):.0f}" x2="{x(1963):.0f}" y1="60" y2="{h-50}" stroke="black" stroke-dasharray="4"/><text x="{x(1963)+5:.0f}" y="75">1963 first vaccine</text>')
    open(f'story/charts/{name}.svg', 'w').write(''.join(s) + '</svg>')


y = d[d.st].groupby('year').case_count.sum()
yrs = list(range(1928, 2023))
a = nat_rate()
svg('national_rate', 'Reported measles rate, 50 states', 'Cases per 100,000 people', [a[t] for t in yrs], yrs)
yrs2 = list(range(1975, 2023))
svg('came_back', 'It came back: 50 states and DC, 1975 to 2022', 'Reported cases', [y[t] for t in yrs2], yrs2, 'The file is well short in 1989 and 1990')
ca = d[d.country == 'California'].set_index('year').case_count
svg('california', 'California, the middle state before the vaccine', 'Reported cases', [ca.get(t, 0) for t in yrs], yrs)
# heatmap
states = sorted(R.country.unique())
cell = 8
s = [f'<svg xmlns="http://www.w3.org/2000/svg" width="900" height="{80+len(states)*9}" font-family="Arial" font-size="9"><rect width="100%" height="100%" fill="white"/><text x="10" y="20" font-size="16">Reported cases per 100,000, 1928 to 2022 (dark = more, log scale; grey = no data)</text>']
p = R.assign(r=R.case_count / R.p * 1e5).set_index(['country', 'year']).r.to_dict()
import math
for i, st_ in enumerate(states):
    s.append(f'<text x="110" y="{48+i*9}" text-anchor="end">{st_}</text>')
    for j, t in enumerate(yrs):
        val = p.get((st_, t))
        if val is None:
            col = '#ddd'
        else:
            q = max(0, min(1, (math.log10(val + 0.1) + 1) / 4.3)); col = f'rgb({int(255-q*135)},{int(247-q*237)},{int(235-q*215)})'
        s.append(f'<rect x="{115+j*cell}" y="{41+i*9}" width="{cell}" height="8" fill="{col}"/>')
for t in range(1930, 2021, 10):
    s.append(f'<text x="{115+(t-1928)*cell}" y="38">{t}</text>')
open('story/charts/state_heatmap.svg', 'w').write(''.join(s) + '</svg>')
