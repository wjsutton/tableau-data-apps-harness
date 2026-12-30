import base64, csv, io, json, pathlib
from PIL import Image, ImageEnhance

here = pathlib.Path(__file__).resolve().parent
run = here.parent.parent
rows = list(csv.DictReader(open(run / "data" / "clint-eastwood-career.csv", encoding="utf-8-sig")))
rows.sort(key=lambda r: (int(r["year"]), r["title"]))
data = [{"title": r["title"], "year": int(r["year"]), "age": int(r["age_turned_that_year"]), "role": r["eastwood_role"],
         "genre": r["genre"], "dh": r["dirty_harry_series"].lower() in ("yes", "true"),
         "s": int(float(r["critic_score_pct"])) if r["critic_score_pct"] else None,
         "n": int(r["oscar_nominations"]), "w": int(r["oscar_wins"])} for r in rows]


def photo(name, box, contrast=1.08):
    im = Image.open(run / "references" / "photos" / name).convert("L").crop(box).resize((560, 800), Image.LANCZOS)
    im = ImageEnhance.Contrast(im).enhance(contrast)
    b = io.BytesIO()
    im.save(b, "JPEG", quality=80)
    return "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode()


young = photo("rawhide.jpg", (110, 60, 810, 1060))
old = photo("camp-pendleton-2019.jpg", (0, 20, 748, 1089), 1.15)
html = (here / "src.html").read_text(encoding="utf-8")
html = html.replace("__DATA__", json.dumps(data, separators=(",", ":"))).replace("__YOUNG__", young).replace("__OLD__", old)
(here / "sketch.html").write_text(html, encoding="utf-8")
print(len(data), "rows")
