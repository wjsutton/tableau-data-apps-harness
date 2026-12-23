import os, pandas as pd
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
d = pd.read_csv("data/twelve-days-christmas.csv")
print(d.dtypes)
print("rows", len(d), "missing", d.isna().sum().to_dict())
for c in d.columns:
    print(c, "distinct", d[c].nunique(), "min", d[c].min(), "max", d[c].max())
print("duplicate rows", d.duplicated().sum(), "dup gift", d["Gift Received"].duplicated().sum(), "dup day", d["Day"].duplicated().sum())
print(d.to_string(index=False))
print("sum", round(d.iloc[:, 2].sum(), 2))
v = d.iloc[:, 2]
print("sum over repeats", round((v * (13 - d["Day"])).sum(), 2))
print("swans out", round(v.sum() - v[d.Day == 7].iloc[0], 2))
