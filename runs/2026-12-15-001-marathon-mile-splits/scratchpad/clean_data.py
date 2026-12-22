import csv
from tableauhyperapi import HyperProcess, Telemetry, Connection

HYPER_PATH = "runs/2026-12-15-001-marathon-mile-splits/data/source/unpacked/Data/TableauTemp/TEMP_02hvu501vkqc7j1bigzna1dynsd1.hyper"
OUT_PATH = "runs/2026-12-15-001-marathon-mile-splits/data/marathon_splits_clean.csv"


def ts_to_seconds(ts):
    if ts is None:
        return None
    return ts.hour * 3600 + ts.minute * 60 + ts.second


def mile_number(mile_text):
    return float(mile_text.replace("Mile ", ""))


with HyperProcess(telemetry=Telemetry.DO_NOT_SEND_USAGE_DATA_TO_TABLEAU) as hp:
    with Connection(endpoint=hp.endpoint, database=HYPER_PATH) as conn:
        rows = conn.execute_list_query(
            'SELECT "Place", "Number", "Gender", "First Name", "Last Name", "Mile", "Time", "Split Time" '
            'FROM "Extract"."Extract"'
        )

with open(OUT_PATH, "w", newline="", encoding="utf-8") as f:
    writer = csv.writer(f)
    writer.writerow([
        "place", "bib_number", "gender", "first_name", "last_name", "name",
        "mile_number", "split_distance_miles", "elapsed_time_seconds", "split_time_seconds",
    ])
    for place, number, gender, first, last, mile, time_ts, split_ts in rows:
        mnum = mile_number(mile)
        split_dist = 0.2 if mnum == 26.2 else 1.0
        writer.writerow([
            place, number, gender, first, last, f"{first} {last}",
            mnum, split_dist, ts_to_seconds(time_ts), ts_to_seconds(split_ts),
        ])

print("rows written: checking...")
with open(OUT_PATH, encoding="utf-8") as f:
    n = sum(1 for _ in f) - 1
print("data rows:", n)
