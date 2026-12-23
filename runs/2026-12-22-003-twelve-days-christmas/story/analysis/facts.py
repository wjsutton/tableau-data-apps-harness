"""Insight Facts. Run from the run folder. Last line: JSON of Fact IDs and values."""
import json
import pandas as pd

d = pd.read_csv("data/twelve-days-christmas.csv")
v = d["2026 Estimated Value"]
day = d["Day"]
times = 13 - day
tot = v * times
items = day * times
once = v.sum()
full = tot.sum()
bill = [v[day <= n].sum() for n in range(1, 13)]
run = pd.Series(bill).cumsum()
name = dict(zip(day, d["Gift Received"]))
at = lambda s, n: s[day == n].iloc[0]
birds = day.isin([1, 2, 3, 4, 6, 7])
people = day.isin([8, 9, 10, 11, 12])
r = lambda x: round(float(x), 2)
rank_once = v.rank(ascending=False)
rank_full = tot.rank(ascending=False)

out = {
    "F1": r(full),
    "F2": int(items.sum()),
    "F3": r(full / once),
    "F4": r(at(tot, 7)),
    "F5": r(100 * at(tot, 7) / full),
    "F6": r(at(tot, 10)),
    "F7": r(at(v, 10)),
    "F8": r(100 * at(v, 10) / once),
    "F9": r(at(v, 5)),
    "F10": int(at(rank_once, 5)),
    "F11": int(at(rank_full, 5)),
    "F12": r(at(v, 7) / 7),
    "F13": r(at(v, 8) / 8),
    "F14": r(bill[6]),
    "F15": r(sum(bill[:6])),
    "F16": int(at(items, 1)),
    "F17": int(at(times, 1)),
    "F18": r(at(tot, 8)),
    "F19": r(run.iloc[6]),
    "F20": r(100 * sum(bill[9:]) / full),
    "F21": int(at(rank_once, 12)),
    "F22": int((tot < at(tot, 12)).sum()),
    "F23": r(tot[birds].sum()),
    "F24": r(tot[people].sum()),
    "F25": int(items[birds].sum()),
    "F26": int(items[people].sum()),
    "F27": r(100 * sum(tot.nlargest(3)) / full),
    "F28": r(v[people].sum()),
    "F29": int(items.max()),
    "F30": r(at(v, 10) / 10),
}
out.update({
    "F31": r(at(v, 7)),
    "F32": r(at(tot, 5)),
    "F33": int(at(items, 5)),
    "F34": r(at(tot, 1)),
    "F35": r(bill[0]),
    "F36": r(bill[11]),
    "F37": int(at(rank_full, 7)),
    "F38": int(at(rank_once, 10)),
    "F39": int(at(rank_once, 7)),
    "F40": r(at(v, 9) / 9),
    "F41": r(100 * v[people].sum() / once),
    "F42": r(100 * tot[people].sum() / full),
    "F43": int(day.sum()),
    "F44": int(at(rank_once, 8)),
    "F45": r((at(v, 7) / 7) / (at(v, 8) / 8)),
    "F46": r(at(v, 8)),
    "F47": r(at(v, 11) / 11),
    "F48": r(tot[birds & (day != 1)].sum()),
})

print("bills", [r(b) for b in bill])
print("running", [r(x) for x in run])
print("top3 full", d.Day[tot.nlargest(3).index].tolist(), "max items days", day[items == items.max()].tolist())
print("rank_full", dict(zip(day, rank_full)), "rank_once", dict(zip(day, rank_once)))
print("per item", {int(n): r(x / n) for n, x in zip(day, v)})
print(json.dumps(out))
