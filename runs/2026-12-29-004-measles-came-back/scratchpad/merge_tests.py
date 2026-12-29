import json, sys
run = 'runs/2026-12-29-004-measles-came-back/'
a = json.load(open(run + 'interactions.json', encoding='utf-8'))
new = {t['name']: t for t in json.load(open(run + 'tmp/' + sys.argv[1], encoding='utf-8'))}
out = [new.pop(t['name'], t) for t in a] + list(new.values())
json.dump(out, open(run + 'interactions.json', 'w', encoding='utf-8'), indent=1)
print(len(out))
