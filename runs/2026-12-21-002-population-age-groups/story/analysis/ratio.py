import os, json, pandas as pd
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
df = pd.read_csv('data/population-by-age-group.csv')
def per100(entity, year):
    r = df[(df.Entity == entity) & (df.Year == year)].iloc[0]
    return round(float(r['Ages 65+']) / float(r['Under-5s']) * 100)
print(json.dumps({'F63': per100('World', 2023), 'F64': per100('World', 1950), 'F65': per100('Ecuador', 2023), 'F66': per100('Ecuador', 1950)}))
