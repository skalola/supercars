from pathlib import Path
import json,collections,hashlib
def read(p):
 return list(map(json.loads,Path(p+'.jsonl').read_text().splitlines()))
for folder in ['../enterprise-maven','../enterprise-maven-validation','../enterprise-maven-third','../enterprise-maven-fourth','../enterprise-maven-fifth','.']:
 import os
 os.chdir(Path(__file__).resolve().parent/folder)
 answers=read('responses')
 batches=read('model')
 plans={r['key']:b['fingerprint'] for b in batches for r in b['items']}
 assert all(b['model']=='openai/gpt-oss-120b' and b['finish']=='stop' for b in batches)
 stats=collections.Counter()
 for i,a in enumerate(answers,1):
  assert i==a['number']
  assert a['snapshots']==[[[],[]] for t in a['turns']]
  for t in a['turns']:
   assert t['match']
   for op in [t['widgetTools'][0],t['paired']['tools'][0]]:
    trace=op['modelTrace']
    assert plans[trace['key']]==trace['fingerprint']
    stats[op['status']]+=1
    for c in op['checks']:stats[c['tool']]+=1
 assert len(answers)==100
 print(folder,len(batches),sum(b['usage']['total_tokens'] for b in batches),stats)
 if Path('grades.jsonl').exists():
  g=read('grades')
  assert [r['id'] for r in g]==list(range(1,101))
  for role in 'AB':
   print(role,[sum(r[role] for r in g[k:k+20]) for k in range(0,100,20)],sum(r[role] for r in g),[r['id'] for r in g if role in r['critical']])
