import os, pathlib
import pandas as pd
os.chdir(pathlib.Path(__file__).resolve().parents[2])
d = pd.read_csv('data/clint-eastwood-career.csv')
d['age'] = d.age_turned_that_year
os.makedirs('story/charts', exist_ok=True)

def svg(name, w, h, body, title):
    pathlib.Path(f'story/charts/{name}.svg').write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" font-family="Arial" font-size="12">'
        f'<rect width="{w}" height="{h}" fill="white"/><text x="20" y="24" font-size="16" font-weight="bold">{title}</text>{body}</svg>', encoding='utf-8')
X = lambda a: 60 + (a - 24) * 11
def axis(y):
    s = f'<line x1="60" x2="850" y1="{y}" y2="{y}" stroke="#999"/>'
    for a in range(30, 95, 10):
        s += f'<text x="{X(a)}" y="{y+18}" text-anchor="middle">{a}</text>'
    return s + f'<text x="455" y="{y+36}" text-anchor="middle">Age he turned in the release year</text>'
def dot(x, y, c, r=4.5):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>'

# 1 roles by age with nominations
b = ''
for i, role in enumerate(['Acted only', 'Acted and directed', 'Directed only']):
    y0 = 90 + i * 70
    b += f'<text x="20" y="{y0-28}" font-weight="bold">{role}</text>'
    seen = {}
    for _, r in d[d.eastwood_role == role].iterrows():
        k = seen.get(r.age, 0); seen[r.age] = k + 1
        y = y0 - k * 10
        b += dot(X(r.age), y, '#d9822b' if r.oscar_nominations else '#888')
b += axis(270) + '<text x="520" y="60" fill="#d9822b" font-weight="bold">Orange: brought him an Oscar nomination</text>'
svg('roles-by-age', 880, 320, b, 'From acting to directing; the Oscar nominations came late')

# 2 critic score by age
Y = lambda s: 300 - s * 2.4
b = ''
for s in [0, 50, 100]:
    b += f'<line x1="60" x2="850" y1="{Y(s)}" y2="{Y(s)}" stroke="#ddd"/><text x="52" y="{Y(s)+4}" text-anchor="end">{s}%</text>'
for _, r in d.dropna(subset=['critic_score_pct']).iterrows():
    b += dot(X(r.age), Y(r.critic_score_pct), '#d9822b' if r.oscar_nominations else '#888')
for t, nm in [('The Rookie', 'The Rookie'), ('Unforgiven', 'Unforgiven'), ('Million Dollar Baby', 'Million Dollar Baby')]:
    r = d[d.title == t].iloc[0]
    b += f'<text x="{X(r.age)+7}" y="{Y(r.critic_score_pct)-5}">{nm}</text>'
b += axis(310)
svg('score-by-age', 880, 360, b, 'Critic scores went up and down all his life (scored titles only)')

# 3 westerns
b = ''
for i, (lab, g) in enumerate([('Before 40', d[d.age < 40]), ('40 and over', d[d.age >= 40])]):
    y = 60 + i * 60
    n = len(g); k = (g.is_western == 'Yes').sum()
    b += f'<text x="20" y="{y+18}">{lab}</text><rect x="120" y="{y}" width="600" height="28" fill="#ddd"/><rect x="120" y="{y}" width="{600*k/n}" height="28" fill="#a0522d"/><text x="{130+600*k/n}" y="{y+18}">{k} of {n} titles</text>'
svg('westerns-share', 760, 190, b, 'Westerns: a young man\'s share of the work')

# 4 Dirty Harry
b = ''
for i, (_, r) in enumerate(d[d.dirty_harry_series == 'Yes'].sort_values('year').iterrows()):
    y = 50 + i * 36
    b += f'<text x="20" y="{y+17}">{r.title} ({r.year})</text><rect x="230" y="{y}" width="{r.critic_score_pct*5}" height="24" fill="#555"/><text x="{238+r.critic_score_pct*5}" y="{y+17}">{int(r.critic_score_pct)}%</text>'
svg('dirty-harry', 760, 250, b, 'Dirty Harry: critic score, film by film')
