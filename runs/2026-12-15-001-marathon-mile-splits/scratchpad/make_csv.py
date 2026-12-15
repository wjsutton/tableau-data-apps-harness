import csv
from tableauhyperapi import HyperProcess, Telemetry, Connection, TableName

hyper_path = r"data/source/Data/TableauTemp/TEMP_02hvu501vkqc7j1bigzna1dynsd1.hyper"
out_path = r"data/marathon_mile_splits.csv"

def ts_to_seconds(ts):
    if ts is None:
        return None
    return ts.hour * 3600 + ts.minute * 60 + ts.second

rows_out = []
with HyperProcess(telemetry=Telemetry.DO_NOT_SEND_USAGE_DATA_TO_TABLEAU) as hyper:
    with Connection(endpoint=hyper.endpoint, database=hyper_path) as conn:
        t = TableName('Extract', 'Extract')
        query = 'SELECT "Place","Number","Gender","First Name","Last Name","Mile","Time","Split Time" FROM ' + str(t)
        with conn.execute_query(query) as res:
            for r in res:
                place, number, gender, first, last, mile_label, time_ts, split_ts = r
                mile_num = float(mile_label.replace('Mile ', ''))
                seg_dist = 0.2 if mile_num == 26.2 else 1.0
                cumulative_s = ts_to_seconds(time_ts)
                split_s = ts_to_seconds(split_ts)
                pace_s_per_mile = split_s / seg_dist if split_s is not None else None
                rows_out.append({
                    'bib': number,
                    'gender': gender,
                    'first_name': first,
                    'last_name': last,
                    'name': first + ' ' + last,
                    'place': place,
                    'dnf': place == 'DNF',
                    'mile': mile_num,
                    'segment_distance_miles': seg_dist,
                    'cumulative_time_seconds': cumulative_s,
                    'split_time_seconds': split_s,
                    'pace_seconds_per_mile': round(pace_s_per_mile, 2) if pace_s_per_mile is not None else None,
                })

fieldnames = ['bib', 'gender', 'first_name', 'last_name', 'name', 'place', 'dnf', 'mile',
              'segment_distance_miles', 'cumulative_time_seconds', 'split_time_seconds', 'pace_seconds_per_mile']
with open(out_path, 'w', newline='', encoding='utf-8') as f:
    w = csv.DictWriter(f, fieldnames=fieldnames)
    w.writeheader()
    for row in rows_out:
        w.writerow(row)

print('rows written:', len(rows_out))
