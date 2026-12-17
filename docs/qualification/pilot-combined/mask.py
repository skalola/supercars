"""Blind native proposals separately from rendered, verified replies. No provider access."""
import json, random, sys
from pathlib import Path
from collections import defaultdict

def read(file):
    return [json.loads(x) for x in Path(file).read_text().splitlines()]

out = Path(sys.argv[1])
out.mkdir(mode=0o700,exist_ok=True)
dual = Path('../enterprise-dual')
answers = defaultdict(dict)
if sys.argv[2]=='native':
    index={r['key']:r['i'] for r in read(dual/'inputs.jsonl')}
    for b in read(dual/'model.jsonl'):
        for row in b['items']:
            assert index[row['key']]==row['i']
            answers[row['i']]['groq']=json.loads(b['content'])[str(row['i'])]['answer']
    for row in read(dual/'gemini.jsonl'):
        answers[index[row['trace']['key']]]['gemini']=row['proposal']['answer']
else:
    for row in read('matched.jsonl'):
        result=row['result']
        answers[row['question']][row['mode']]=result.get('raw') or result.get('guidance') or 'UNAVAILABLE'
rng=random.SystemRandom()
with (out/'masked.jsonl').open('x') as f,(out/'map.jsonl').open('x') as m:
    for i,arms in answers.items():
        if len(arms)!=2:continue
        labels=dict(zip('AB',rng.sample(list(arms),2)))
        print(json.dumps(dict(id=i,**labels)),file=m)
        print(json.dumps(dict(id=i,**{key:arms[v] for key,v in labels.items()})),file=f)
