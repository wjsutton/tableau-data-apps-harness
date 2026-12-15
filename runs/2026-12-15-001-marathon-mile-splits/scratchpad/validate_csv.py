import csv
from collections import defaultdict

path = r"data/marathon_mile_splits.csv"

rows = []
with open(path, newline='', encoding='utf-8') as f:
    r = csv.DictReader(f)
    for row in r:
        row['mile'] = float(row['mile'])
        row['cumulative_time_seconds'] = int(row['cumulative_time_seconds'])
        row['split_time_seconds'] = int(row['split_time_seconds'])
        row['pace_seconds_per_mile'] = float(row['pace_seconds_per_mile'])
        row['dnf'] = row['dnf'] == 'True'
        rows.append(row)

print('total rows:', len(rows))
bibs = set(r['bib'] for r in rows)
print('distinct bibs:', len(bibs))

by_bib = defaultdict(list)
for r in rows:
    by_bib[r['bib']].append(r)

finishers = [b for b, rs in by_bib.items() if any(rr['mile'] == 26.2 for rr in rs) and not rs[0]['dnf']]
dnfs = [b for b, rs in by_bib.items() if rs[0]['dnf']]
print('finishers:', len(finishers))
print('dnfs:', len(dnfs))
print('finishers+dnfs == total bibs:', len(finishers) + len(dnfs) == len(bibs))

# finish times
finish_times = {}
for b in finishers:
    rs = by_bib[b]
    final = [rr for rr in rs if rr['mile'] == 26.2][0]
    finish_times[b] = final['cumulative_time_seconds']

# gender of each bib
gender_of = {b: by_bib[b][0]['gender'] for b in by_bib}

male_finishers = [b for b in finishers if gender_of[b] == 'Male']
female_finishers = [b for b in finishers if gender_of[b] == 'Female']
print('male finishers:', len(male_finishers), 'female finishers:', len(female_finishers))

def fmt(s):
    h = s // 3600
    m = (s % 3600) // 60
    sec = s % 60
    return f"{h}:{m:02d}:{sec:02d}"

fastest_male = min(male_finishers, key=lambda b: finish_times[b])
fastest_female = min(female_finishers, key=lambda b: finish_times[b])
slowest_male = max(male_finishers, key=lambda b: finish_times[b])
slowest_female = max(female_finishers, key=lambda b: finish_times[b])

def name_of(b):
    return by_bib[b][0]['name']

print('fastest male:', name_of(fastest_male), fmt(finish_times[fastest_male]))
print('fastest female:', name_of(fastest_female), fmt(finish_times[fastest_female]))
print('slowest male finisher:', name_of(slowest_male), fmt(finish_times[slowest_male]))
print('slowest female finisher:', name_of(slowest_female), fmt(finish_times[slowest_female]))

avg_male = sum(finish_times[b] for b in male_finishers) / len(male_finishers)
avg_female = sum(finish_times[b] for b in female_finishers) / len(female_finishers)
print('avg male finish:', fmt(int(avg_male)))
print('avg female finish:', fmt(int(avg_female)))

# negative split analysis: first 13 miles vs last 13 (mile 14-26.2), using avg pace
neg_split_count = 0
pos_split_count = 0
for b in finishers:
    rs = sorted(by_bib[b], key=lambda rr: rr['mile'])
    first_half = [rr['pace_seconds_per_mile'] for rr in rs if rr['mile'] < 14]
    second_half = [rr['pace_seconds_per_mile'] for rr in rs if rr['mile'] >= 14]
    if not first_half or not second_half:
        continue
    avg_first = sum(first_half) / len(first_half)
    avg_second = sum(second_half) / len(second_half)
    if avg_second < avg_first:
        neg_split_count += 1
    else:
        pos_split_count += 1
print('negative split (2nd half faster) finishers:', neg_split_count, 'of', neg_split_count + pos_split_count)

# biggest single-mile outlier split (excluding mile 26.2 scaling, use raw split_time_seconds for miles 1-26)
whole_mile_rows = [r for r in rows if r['mile'] != 26.2]
biggest = max(whole_mile_rows, key=lambda r: r['split_time_seconds'])
print('biggest single whole-mile split:', biggest['name'], biggest['bib'], 'mile', biggest['mile'], 'split', fmt(biggest['split_time_seconds']), 'place', biggest['place'])

avg_pace_all = sum(r['pace_seconds_per_mile'] for r in rows) / len(rows)
print('avg pace seconds/mile all rows:', round(avg_pace_all, 1), '->', fmt(int(avg_pace_all)))

# DNF mile distribution: where do DNF runners drop off (max mile reached)
dnf_last_mile = []
for b in dnfs:
    rs = by_bib[b]
    dnf_last_mile.append(max(rr['mile'] for rr in rs))
print('DNF count:', len(dnfs), 'avg last mile reached by DNFs:', round(sum(dnf_last_mile)/len(dnf_last_mile), 1))
print('min/max rows per runner:', min(len(v) for v in by_bib.values()), max(len(v) for v in by_bib.values()))
