"""F60. Run from the run folder. Last line: JSON of Fact IDs and values."""
import json
import pandas as pd

d = pd.read_csv("data/twelve-days-christmas.csv")
day = d.loc[d["Gift Received"] == "Seven swans a-swimming", "Day"].iloc[0]
print(json.dumps({"F60": int(day * (13 - day))}))
