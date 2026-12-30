"""Writes sketch.html from sketch.src.html: real rows and photos inlined."""
import base64, csv, io, json, pathlib

here = pathlib.Path(__file__).resolve().parent
run = here.parent.parent

rows = []
with open(run / 'data' / 'source' / 'clint-eastwood-career.csv', encoding='utf-8-sig', newline='') as f:
    for r in csv.DictReader(f):
        rows.append(dict(
            t=r['title'], y=int(r['year']), a=int(r['age_turned_that_year']),
            role={'Acted only': 'acted', 'Acted and directed': 'both', 'Directed only': 'directed'}[r['eastwood_role']],
            w=r['is_western'] == 'Yes', h=r['dirty_harry_series'] == 'Yes',
            s=int(r['critic_score_pct']) if r['critic_score_pct'] else None,
            n=int(r['oscar_nominations']), won=int(r['oscar_wins'])))


def photo(name, height):
    path = run / 'references' / 'photos' / name
    data = path.read_bytes()
    try:
        from PIL import Image
        im = Image.open(path).convert('RGB')
        if im.height > height:
            im = im.resize((round(im.width * height / im.height), height))
        out = io.BytesIO()
        im.save(out, 'JPEG', quality=82)
        data = out.getvalue()
    except ImportError:
        pass
    return 'data:image/jpeg;base64,' + base64.b64encode(data).decode()


html = (here / 'sketch.src.html').read_text(encoding='utf-8')
html = html.replace('/*DATA*/', 'const DATA = ' + json.dumps(rows, ensure_ascii=False, separators=(',', ':')) + ';')
for key, name, h in [('RAWHIDE', 'rawhide.jpg', 900), ('PENDLETON', 'camp-pendleton-2019.jpg', 900),
                     ('WALES', 'josey-wales-barbecue-1976.jpg', 420), ('NYFF', 'new-york-film-festival.jpg', 420)]:
    html = html.replace('@' + key + '@', photo(name, h))
(here / 'sketch.html').write_text(html, encoding='utf-8')
print(len(rows), 'rows,', len(html) // 1024, 'KB')
