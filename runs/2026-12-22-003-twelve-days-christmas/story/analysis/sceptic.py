import os, pandas as pd
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
d = pd.read_csv("data/twelve-days-christmas.csv")
s = pd.read_csv("data/source/twelve-days-of-christmas.csv")
print("source equals clean", s.equals(d))
v = d.iloc[:, 2]
d["v"] = v
d["times"] = 13 - d.Day
d["per_item"] = v / d.Day
d["all"] = v * d.times
d["rows_total"] = [v[d.Day <= n].sum() for n in d.Day]
words = "A Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve".split()
print("day matches number word", all(g.split()[0] == words[n - 1] for n, g in zip(d.Day, d["Gift Received"])))
print("any negative/zero", (v <= 0).any(), "per item not whole cents", ((d.per_item * 100).round(6) % 1 != 0).sum())
# layout: is any row a total of others?
for r in d.itertuples():
    others = v.drop(r.Index)
    print(r.Day, "is sum of earlier rows", abs(r.v - v[d.Day < r.Day].sum()) < 0.005, "equals all others", abs(r.v - others.sum()) < 0.005)
med, q1, q3 = v.median(), v.quantile(.25), v.quantile(.75)
print("median", med, "iqr fence", q3 + 1.5 * (q3 - q1))
print(d[["Day", "v", "times", "per_item", "all", "rows_total"]].to_string(index=False))
