import csv
from collections import defaultdict

rows = list(csv.DictReader(open("runs/2026-12-15-001-marathon-mile-splits/data/marathon_splits_clean.csv", encoding="utf-8")))
by_runner = defaultdict(dict)
for r in rows:
    name = r["name"]
    mile = float(r["mile_number"])
    by_runner[name]["gender"] = r["gender"]
    by_runner[name]["place"] = r["place"]
    by_runner[name].setdefault("splits", {})[mile] = int(r["split_time_seconds"])
    by_runner[name].setdefault("elapsed", {})[mile] = int(r["elapsed_time_seconds"])

pos_a, neg_a, total_a = 0, 0, 0
pos_b, neg_b, total_b = 0, 0, 0

for name, info in by_runner.items():
    if info["place"] == "DNF":
        continue
    splits = info["splits"]
    elapsed = info["elapsed"]
    if not all(m in splits for m in range(1, 27)):
        continue
    first_sum = sum(splits[m] for m in range(1, 14))
    second_sum = sum(splits[m] for m in range(14, 27))
    total_a += 1
    if first_sum > second_sum:
        pos_a += 1
    else:
        neg_a += 1

    e13 = elapsed[13]
    e26 = elapsed[26]
    first_elapsed = e13
    second_elapsed = e26 - e13
    total_b += 1
    if first_elapsed > second_elapsed:
        pos_b += 1
    else:
        neg_b += 1

print("Route A (sum of mile splits): second-half-faster =", pos_a, "second-half-slower =", neg_a, "of", total_a)
print("Route B (cumulative elapsed diff): second-half-faster =", pos_b, "second-half-slower =", neg_b, "of", total_b)
