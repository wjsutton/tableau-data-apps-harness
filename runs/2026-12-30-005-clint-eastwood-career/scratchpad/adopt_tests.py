import json
import pathlib
import sys

run = pathlib.Path("runs/2026-12-30-005-clint-eastwood-career")
out = run / "interactions.json"
merged = {t["name"]: t for t in json.loads(out.read_text(encoding="utf-8"))}
merged.update({t["name"]: t for t in json.loads((run / "tmp" / sys.argv[1]).read_text(encoding="utf-8"))})
merged["keys-square"]["steps"][0] = {"hover": "Each square is a title, by the age he turned that year: 25 in 1955 to 94 in 2024."}
out.write_text(json.dumps(list(merged.values()), indent=1), encoding="utf-8")
print(len(merged))
