import json, re, glob, collections
r = 'runs/2026-12-29-004-measles-came-back/'
c = json.load(open(r+'critique-03.json', encoding='utf-8'))
for f in c['fixes']:
    if f['severity'] != 'low':
        print(f['id'], f['severity'], f['issue'][:230])
print('LOW', ' | '.join(f['id']+' '+f['issue'][:70] for f in c['fixes'] if f['severity']=='low'))
s = c.get('strengths') or []
print('STRENGTHS', json.dumps(s)[:700], list(c.keys()))
for n,d in (c.get('domains') or {}).items() if isinstance(c.get('domains'), dict) else []:
    print(n, d.get('score'), str(d.get('evidence') or d.get('rationale') or d.get('justification'))[:120])
log = open(r+'gates/log.md', encoding='utf-8').read().splitlines()
bad = [l for l in log if re.search(r'FAIL|STOP', l)]
print('GATE lines', len(log), 'fails', len(bad))
for l in bad[::max(1,len(bad)//10)]: print(l[:200])
cl = json.load(open(r+'claims.json', encoding='utf-8'))['claims']
for q in cl:
    if q['verdict'] in ('not_found','will'): print(q['id'], q['verdict'], q['claim'][:150], '| say:', q.get('say','')[:100])
F = json.load(open(r+'facts.json', encoding='utf-8'))
F = F.get('facts', F) if isinstance(F, dict) else F
for x in F:
    if x['id'] in ('F1','F2','F7','F11','F12','F20','F30','F32','F45'): print(x['id'], json.dumps({k:v for k,v in x.items() if k in ('text','statement','claim','value')})[:200])
