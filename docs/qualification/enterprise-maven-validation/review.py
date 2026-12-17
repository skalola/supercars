import json,sys,hashlib
from pathlib import Path
out=Path(sys.argv[1])
rows=list(map(json.loads,open('responses.jsonl')))
assert len(rows)==100
with (out/'masked.jsonl').open('x') as f:
 for n,x in enumerate(rows,1):
  assert n==x['number']
  if 'error' in x:
   print(json.dumps({'id':n,'A':'unavailable','B':'unavailable'}),file=f)
   continue
  assert x['snapshots']==[[[],[]] for t in x['turns']]
  for t in x['turns']:
   assert t['match'],n
   assert t['paired']['tools'][0]['modelTrace']['key']==t['widgetTools'][0]['modelTrace']['key']
  t=x['turns'][-1]
  print(json.dumps({'id':n,'A':t['widget'].removeprefix('SupercarDash').strip(),'B':t['paired']['text']}),file=f)
