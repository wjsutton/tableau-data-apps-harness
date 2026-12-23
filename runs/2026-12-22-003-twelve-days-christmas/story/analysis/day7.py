"""F61, F62. Run from the run folder. Last line: JSON of Fact IDs and values."""
import json
import pandas as pd

d = pd.read_csv("data/twelve-days-christmas.csv").sort_values("Day")
upto = d[d["Day"] <= 7]
times = 8 - upto["Day"]
print(json.dumps({
    "F61": int((upto["Day"] * times).sum()),
    "F62": round(float((upto["2026 Estimated Value"] * times).sum()), 2),
}))
