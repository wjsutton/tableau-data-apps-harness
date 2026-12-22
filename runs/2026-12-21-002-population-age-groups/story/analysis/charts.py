import os, pandas as pd
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
os.makedirs('story/charts', exist_ok=True)
df = pd.read_csv('data/population-by-age-group.csv')
B = ['Under-5s', 'Ages 5-14', 'Ages 15-24', 'Ages 25-64', 'Ages 65+']
df['Total'] = df[B].sum(axis=1)
df['U15'] = df['Under-5s'] + df['Ages 5-14']
T = lambda x, y, s, size=12, anchor='start', fill='#222', w='normal': f'<text x="{x}" y="{y}" font-family="Arial" font-size="{size}" text-anchor="{anchor}" fill="{fill}" font-weight="{w}">{s}</text>'

def wrap(w, h, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><rect width="{w}" height="{h}" fill="white"/>{body}</svg>'

# chart 1: world lines
W = df[df.Entity == 'World'].set_index('Year')
x0, x1, y0, y1 = 70, 700, 380, 80
xs = lambda yr: x0 + (yr - 1950) / 73 * (x1 - x0)
ys = lambda v: y0 - v / 8e8 * (y0 - y1)
b = T(20, 30, 'Since 2019 the world has had more people over 65 than children under 5', 18, w='bold')
b += T(20, 52, 'People in the world, millions (UN estimates, 1950 to 2023)', 12)
for v in range(0, 900, 200):
    yy = ys(v * 1e6); b += f'<line x1="{x0}" x2="{x1}" y1="{yy}" y2="{yy}" stroke="#ddd"/>' + T(x0 - 8, yy + 4, str(v), 11, 'end')
for yr in range(1950, 2024, 10):
    b += T(xs(yr), y0 + 18, str(yr), 11, 'middle')
for col, c, lab in [('Under-5s', '#d95f02', 'Under-5s'), ('Ages 65+', '#1b9e77', 'Aged 65 and over')]:
    pts = ' '.join(f'{xs(yr):.1f},{ys(v):.1f}' for yr, v in W[col].items())
    b += f'<polyline points="{pts}" fill="none" stroke="{c}" stroke-width="3"/>'
b += T(xs(2023) - 130, ys(W.loc[2023, 'Ages 65+']) - 12, 'Aged 65+: 808m in 2023', 12, fill='#1b9e77', w='bold')
b += T(xs(1990), ys(W.loc[1990, 'Under-5s']) - 14, 'Under-5s: peak 698m in 2017', 12, fill='#d95f02', w='bold')
b += f'<line x1="{xs(2019)}" x2="{xs(2019)}" y1="{y1}" y2="{y0}" stroke="#555" stroke-dasharray="4"/>' + T(xs(2019) - 6, y1 + 6, 'lines cross: 2019', 11, 'end')
open('story/charts/world_crossover.svg', 'w').write(wrap(740, 430, b))

# chart 2: share of world under-15s by UN continent, 1950 vs 2023
regs = ['Asia (UN)', 'Africa (UN)', 'Europe (UN)', 'Latin America and the Caribbean (UN)', 'Northern America (UN)', 'Oceania (UN)']
cols = ['#7570b3', '#d95f02', '#1b9e77', '#e6ab02', '#66a61e', '#a6761d']
b = T(20, 30, "Africa's share of the world's under-15s rose from 10.9% to 28.8%", 18, w='bold')
b += T(20, 52, "Share of the world's people under 15, by UN region", 12)
for i, yr in enumerate([1950, 2023]):
    y = 100 + i * 90
    b += T(20, y + 28, str(yr), 14, w='bold')
    tot = W.loc[yr, 'U15']; x = 70
    for r, c in zip(regs, cols):
        d = df[(df.Entity == r) & (df.Year == yr)].iloc[0]
        sh = d.U15 / tot; wd = sh * 640
        b += f'<rect x="{x:.1f}" y="{y}" width="{wd:.1f}" height="40" fill="{c}"/>'
        if sh > 0.05: b += T(x + 4, y + 25, f'{sh*100:.1f}%', 12, fill='white', w='bold')
        x += wd
lx = 70
for r, c in zip(regs, cols):
    b += f'<rect x="{lx}" y="300" width="12" height="12" fill="{c}"/>' + T(lx + 16, 311, r.replace(' (UN)', '').replace(' and the Caribbean', ' + Carib.'), 11)
    lx += 115
open('story/charts/children_by_region.svg', 'w').write(wrap(780, 340, b))

# chart 3: age mix 2023 for three places
places = ['Japan', 'Ecuador', 'Central African Republic']
cols5 = ['#fdd0a2', '#fdae6b', '#a6bddb', '#3690c0', '#034e7b']
b = T(20, 30, 'The same year, three very different age mixes (2023)', 18, w='bold')
b += T(20, 52, 'Share of each place by age group', 12)
for i, p in enumerate(places):
    d = df[(df.Entity == p) & (df.Year == 2023)].iloc[0]
    y = 90 + i * 70
    b += T(20, y - 6, p, 13, w='bold'); x = 20
    for col, c in zip(B, cols5):
        wd = d[col] / d.Total * 700
        b += f'<rect x="{x:.1f}" y="{y}" width="{wd:.1f}" height="36" fill="{c}"/>'
        if wd > 30: b += T(x + 4, y + 23, f'{d[col]/d.Total*100:.0f}%', 12, fill='white' if c in cols5[3:] else '#222')
        x += wd
lx = 20
for col, c in zip(B, cols5):
    b += f'<rect x="{lx}" y="310" width="12" height="12" fill="{c}"/>' + T(lx + 16, 321, col, 11); lx += 110
open('story/charts/age_mix_three_places.svg', 'w').write(wrap(760, 345, b))

# chart 4: countries where 65+ > under-5s over time
code = df['Code'].fillna('')
iscountry = ~(code.str.startswith('OWID_') & ~code.eq('OWID_KOS')) & ~code.str.startswith('UN_') & ~code.eq('')
C = df[iscountry]
p = (C.pivot(index='Entity', columns='Year', values='Ages 65+') > C.pivot(index='Entity', columns='Year', values='Under-5s')).sum()
b = T(20, 30, 'More and more countries have more over-65s than under-5s', 18, w='bold')
b += T(20, 52, 'Number of the 237 countries and territories where over-65s outnumber under-5s', 12)
x0, x1, y0, y1 = 60, 700, 380, 80
xs = lambda yr: x0 + (yr - 1950) / 73 * (x1 - x0); ys = lambda v: y0 - v / 237 * (y0 - y1)
for v in (0, 50, 100, 150, 200):
    b += f'<line x1="{x0}" x2="{x1}" y1="{ys(v)}" y2="{ys(v)}" stroke="#ddd"/>' + T(x0 - 8, ys(v) + 4, str(v), 11, 'end')
for yr in range(1950, 2024, 10): b += T(xs(yr), y0 + 18, str(yr), 11, 'middle')
b += '<polyline fill="none" stroke="#1b9e77" stroke-width="3" points="' + ' '.join(f'{xs(yr):.1f},{ys(v):.1f}' for yr, v in p.items()) + '"/>'
b += T(xs(1950) + 6, ys(p[1950]) - 8, f'{p[1950]} in 1950', 12, fill='#1b9e77', w='bold') + T(xs(2023) - 90, ys(p[2023]) - 10, f'{p[2023]} in 2023', 12, fill='#1b9e77', w='bold')
open('story/charts/countries_crossed.svg', 'w').write(wrap(740, 430, b))
print('ok')
