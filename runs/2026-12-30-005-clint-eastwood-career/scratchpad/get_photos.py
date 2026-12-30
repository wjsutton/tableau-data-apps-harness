import json
import pathlib
import time
import urllib.request

OUT = pathlib.Path("runs/2026-12-30-005-clint-eastwood-career/references/photos")
OUT.mkdir(parents=True, exist_ok=True)
BASE = "https://upload.wikimedia.org/wikipedia/commons/"
PAGE = "https://commons.wikimedia.org/wiki/File:"
PHOTOS = [
    ("rawhide.jpg", "9/99/Clint_Eastwood-Rawhide_publicity.JPG", "Clint_Eastwood-Rawhide_publicity.JPG", "CBS Television", "Public domain (no notice)", "Rawhide publicity still, dated 1959 and 1961"),
    ("josey-wales-barbecue-1976.jpg", "3/35/Clint_Eastwood_1976_%28cropped%29.jpg", "Clint_Eastwood_1976_(cropped).jpg", "Colin Dangaard", "Public domain (no notice)", "1976, The Outlaw Josey Wales"),
    ("josey-wales-publicity-1976.jpg", "b/b6/Josey_Wales_publicity.jpg", "Josey_Wales_publicity.jpg", "Colin Dangaard", "Public domain (no notice)", "Josey Wales publicity, 1976"),
    ("new-york-film-festival.jpg", "7/7e/Clint_Eastwood_at_2010_New_York_Film_Festival.jpg", "Clint_Eastwood_at_2010_New_York_Film_Festival.jpg", "Raffi Asdourian", "CC BY 2.0 (https://creativecommons.org/licenses/by/2.0/)", "New York Film Festival (file date December 2009)"),
    ("camp-pendleton-2019.jpg", "9/9d/Clint_Eastwood_visits_MCB_Camp_Pendleton_%281%29_%28cropped%29.jpg", "Clint_Eastwood_visits_MCB_Camp_Pendleton_(1)_(cropped).jpg", "U.S. Marine Corps photo by Lance Cpl. Melissa I. Ugalde", "Public domain", "Camp Pendleton, December 2019"),
]
credits = []
for name, path, page, author, licence, what in PHOTOS:
    try:
        req = urllib.request.Request(BASE + path, headers={"User-Agent": "data-app-harness/1.0 (photo fetch)"})
        data = urllib.request.urlopen(req, timeout=60).read()
        if not data.startswith(b"\xff\xd8"):
            raise ValueError("not a JPEG")
        (OUT / name).write_bytes(data)
        credits.append({"file": name, "author": author, "licence": licence, "what": what, "page": PAGE + page})
        print(name, len(data))
    except Exception as e:
        print("FAILED", name, e)
    time.sleep(5)
(OUT / "credits.json").write_text(json.dumps(credits, indent=2), encoding="utf-8")
