import json
import pathlib

run = pathlib.Path("runs/2026-12-30-005-clint-eastwood-career")
tests = json.loads((run / "tmp/tests-01.json").read_text(encoding="utf-8"))
out = run / "interactions.json"
merged = {t["name"]: t for t in (json.loads(out.read_text(encoding="utf-8")) if out.exists() else [])}
merged.update({t["name"]: t for t in tests})
# Numbers checked by the coordinator with tools/csv_sql.py
merged["headings"] = {"name": "headings", "expect": [
    {"text": "No Oscar nomination until he was 62. Then 11"},
    {"text": "7 westerns in 57 titles"},
    {"text": "89% with critics. No sequel passed 69%"},
    {"text": "for another director only twice"},
]}
merged["critics-scores"] = {"name": "critics-scores", "steps": [
    {"click": "See what he made"},
    {"hover": "Critics did not score his later work any higher"},
], "expect": [{"text": "79%"}, {"text": "76%"}]}
out.write_text(json.dumps(list(merged.values()), indent=1), encoding="utf-8")
print(len(merged))
