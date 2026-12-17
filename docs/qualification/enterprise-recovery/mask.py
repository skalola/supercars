from pathlib import Path
import json,sys
name=sys.argv[1]
rows=list(map(json.loads,Path(name+'.jsonl').read_text().splitlines()))
assert len(rows)==(20 if name.startswith('unseen') else 30 if name.startswith('transfer') else 100)
with open(name+'-answers.jsonl','w') as f:
 for i,r in enumerate(rows,1):
  assert i==r['number']
  if 'error' in r: print(json.dumps(dict(id=i,A='unavailable',B='unavailable')),file=f);continue
  assert all(x==[[],[]] for x in r['snapshots'])
  assert not any(o.get('calls') for t in r['turns'] for o in t['widgetTools']+t['paired']['tools'])
  t=r['turns'][-1]
  p=t['paired']
  a=t['widget'].removeprefix('SupercarDash').strip()
  b=p['text']+' '+json.dumps(p['cards']) if not t['match'] else a
  print(json.dumps(dict(id=i,A=a,B=b)),file=f)
