import json
import pathlib

run = pathlib.Path("runs/2026-12-30-005-clint-eastwood-career")
c = json.loads((run / "critique-01.json").read_text(encoding="utf-8"))
print([(f["id"], f["severity"], [a.get("id") for a in f.get("also", [])]) for f in c["fixes"]])
a = json.loads((run / "art-01.json").read_text(encoding="utf-8"))
print(a.get("verdict"), "| last_move:", a.get("last_move"))
for k in ("biggest_move", "cuts", "cut"):
    print(k, json.dumps(a.get(k))[:900])
