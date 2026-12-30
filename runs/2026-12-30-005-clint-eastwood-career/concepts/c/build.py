"""Writes sketch.html: rows from the CSV and small grayscale photo crops, inlined into template.html."""
import base64
import csv
import io
import json
import sys
from pathlib import Path

from PIL import Image

here = Path(__file__).resolve().parent
run = here.parent.parent
rows = []
with open(run / "data" / "clint-eastwood-career.csv", encoding="utf-8-sig", newline="") as f:
    for r in csv.DictReader(f):
        rows.append({
            "t": r["title"], "a": int(r["age_turned_that_year"]), "y": int(r["year"]),
            "w": r["is_western"] in ("Yes", "True", "true"), "h": r["dirty_harry_series"] in ("Yes", "True", "true"),
            "r": r["eastwood_role"],
            "s": int(r["critic_score_pct"]) if r["critic_score_pct"] else None,
            "n": int(r["oscar_nominations"]), "o": int(r["oscar_wins"]),
        })
rows.sort(key=lambda d: (d["y"], d["t"]))

# name, crop box (3:4)
crops = {
    "rawhide": (90, 60, 810, 1020),
    "josey-wales-barbecue-1976": (0, 0, 442, 589),
    "new-york-film-festival": (0, 0, 704, 939),
    "camp-pendleton-2019": (0, 20, 748, 1017),
}
photos = []
for name, box in crops.items():
    im = Image.open(run / "references" / "photos" / f"{name}.jpg").convert("L").crop(box).resize((420, 560))
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=80)
    photos.append("data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode())

html = (here / "template.html").read_text(encoding="utf-8")
html = html.replace("/*DATA*/[]", json.dumps(rows, ensure_ascii=False, separators=(",", ":")))
html = html.replace("/*PHOTOS*/[]", json.dumps(photos))
(here / "sketch.html").write_text(html, encoding="utf-8")
print(len(rows), "rows,", round(len(html) / 1024), "KB")
