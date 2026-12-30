import os, pathlib, json
import pandas as pd
os.chdir(pathlib.Path(__file__).resolve().parents[2])
d = pd.read_csv('data/clint-eastwood-career.csv')
d['age'] = d.age_turned_that_year
cs = 'critic_score_pct'
T = lambda t: d[d.title == t].iloc[0]
early, late = d[d.age < 62], d[d.age >= 62]
nom = d[d.oscar_nominations > 0]
u60, o60 = d[d.age < 60], d[d.age >= 60]
w = d[d.is_western == 'Yes']
ys = sorted(d[(d.year >= 1964) & (d.year <= 2021)].year.unique())
dh = d[d.dirty_harry_series == 'Yes'].sort_values('year')
F = {
 'F1': len(late), 'F2': len(early),
 'F3': int(early.oscar_nominations.sum()), 'F4': int(late.oscar_nominations.sum()), 'F5': int(late.oscar_wins.sum()),
 'F6': int(nom.age.min()), 'F7': int(nom.age.max()),
 'F8': int((early.directed == 'Yes').sum()), 'F9': int((late.directed == 'Yes').sum()), 'F10': int(len(nom[nom.age >= 62])),
 'F11': float(early[cs].median()), 'F12': float(late[cs].median()),
 'F13': int(T('Million Dollar Baby').age), 'F14': int(T('Million Dollar Baby').oscar_wins),
 'F15': int(d[d.directed == 'Yes'].age.min()),
 'F16': int((u60.eastwood_role == 'Acted only').sum()), 'F17': len(u60),
 'F18': int((o60.eastwood_role == 'Acted only').sum()), 'F19': len(o60),
 'F20': int(T('Flags of Our Fathers').age),
 'F21': int((d[cs] < 50).sum()), 'F22': int(T('The Rookie')[cs]), 'F23': int(T('Unforgiven')[cs]),
 'F24': int(max(b - a for a, b in zip(ys, ys[1:]))),
 'F25': int((d.age >= 50).sum()),
 'F26': int(((w.age < 40)).sum()), 'F27': int((d.age < 40).sum()),
 'F28': int((w.age >= 40).sum()), 'F29': int((d.age >= 40).sum()),
 'F30': float(w[cs].median()), 'F31': float(d[d.is_western == 'No'][cs].median()),
 'F32': int(T('For a Few Dollars More')[cs]),
 'F33': len(dh), 'F34': int(dh.iloc[0][cs]), 'F35': int(dh.iloc[1:][cs].max()), 'F36': int(T('Magnum Force')[cs]),
 'F37': int(((d.year >= 1971) & (d.year <= 1988)).sum()),
 'F38': int(w[cs].count()),
 'F39': int(d[(d.is_western == 'No')][cs].count()),
 'F40': int(T('Flags of Our Fathers')[cs]),
 'F41': int(T('The Rookie').age),
 'F42': int((d[d[cs] < 50].age // 10).nunique()),
 'F43': int(sum(((d.year > y) & (d.year <= y + 2)).any() for y in d[d[cs] < 50].year)),
 'F44': int(sum(((d.year > y) & (d.year <= y + 2)).any() for y in d.year)),
 'F45': int(((d.year >= 1977) & (d.is_western == 'Yes')).sum()),
 'F46': int((d.year >= 1977).sum()),
 'F47': int((d.genre == 'Crime and thriller').sum()),
 'F48': int((d.is_western == 'Yes').sum()),
 'F49': int(T('Million Dollar Baby').oscar_nominations),
 'F50': int(d[d.eastwood_role == 'Acted and directed'].age.max()),
 'F51': int(d[d.directed == 'Yes'].editor.str.contains('Joel Cox', na=False).sum()),
 'F52': int((d.directed == 'Yes').sum()),
}
if __name__ == '__main__':
    import sys
    if '--add' in sys.argv:
        p = pathlib.Path('facts.json'); j = json.loads(p.read_text(encoding='utf-8'))
        j['facts'] = [f for f in j['facts'] if not f['id'].startswith('F')]
        meta = json.loads(pathlib.Path('story/analysis/claims.json').read_text(encoding='utf-8'))
        for fid, (claim, unit, cav) in meta.items():
            v = F[fid]
            if isinstance(v, float) and v == int(v): v = int(v)
            j['facts'].append({'id': fid, 'kind': 'insight', 'claim': claim.replace('{v}', str(v)), 'value': v, 'unit': unit,
                               'check': None, 'script': 'story/analysis/facts.py', 'caveat': cav})
        p.write_text(json.dumps(j, indent=1, ensure_ascii=False), encoding='utf-8')
    print(json.dumps(F))
