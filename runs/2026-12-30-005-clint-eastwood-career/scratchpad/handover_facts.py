import collections
import json
import pathlib
import re

run = pathlib.Path("runs/2026-12-30-005-clint-eastwood-career")
c = json.loads((run / "critique-03.json").read_text(encoding="utf-8"))
for f in c["fixes"]:
    if f["severity"] != "low":
        print(f["id"], f["severity"], f["issue"][:160])
print("LOW:", "; ".join(f["id"] + " " + f["issue"][:55] for f in c["fixes"] if f["severity"] == "low"))
print("REG", c["regressions"])
print("STRENGTHS", json.dumps(c.get("strengths", c.get("top_strengths")))[:900])
facts = json.loads((run / "facts.json").read_text(encoding="utf-8"))
facts = facts.get("facts", facts)
for x in facts:
    if x.get("id") in {"F3", "F4", "F5", "F11", "F12", "F16", "F18", "F26", "F28", "F34", "F35"}:
        print(x["id"], json.dumps({k: v for k, v in x.items() if k not in ("check", "script", "id")})[:150])
q = json.loads((run / "claims.json").read_text(encoding="utf-8"))["claims"]
print(collections.Counter(x["verdict"] for x in q))
for x in q:
    if x["verdict"] in ("contradicted", "not_found", "will"):
        print(x["id"], x["claim"][:100], "->", str(x.get("say"))[:80])
brief = (run / "story/06_story_brief.md").read_text(encoding="utf-8")
m = re.search(r"(?is)\n#+[^\n]*(for will|open questions)[^\n]*\n(.*?)(\n#|$)", brief)
print("QUESTIONS", m.group(2)[:900] if m else None)
log = (run / "gates/log.md").read_text(encoding="utf-8").splitlines()
fails = [l for l in log if re.search(r"FAIL|STOP", l)]
print("GATE lines", len(log), "fails", len(fails))
for l, n in collections.Counter(re.sub(r"^[^a-zA-Z]*\S*T\S*Z", "", l)[:150] for l in fails).most_common(10):
    print(n, l)
