import json,random
from pathlib import Path
rng=random.SystemRandom()
arms=['primary','review','dual']
responses={}
for arm in arms:
    rows=list(map(json.loads,open(arm+'.jsonl')))
    assert len(rows)==100
    responses[arm]=[]
    for n,row in enumerate(rows,1):
        assert row['number']==n and 'error' not in row,(arm,n)
        assert row['snapshots']==[[[],[]]]
        t,=row['turns']
        assert t['match'],(arm,n)
        tool=t['widgetTools'][0]
        assert tool['modelTrace']['key']==t['paired']['tools'][0]['modelTrace']['key']
        if arm=='dual':
            assert tool['reviewTrace']['key']==tool['modelTrace']['key']
        responses[arm].append(t['paired']['text'])
with open('mapping.jsonl','x') as m,open('masked.jsonl','x') as f:
    for i in range(100):
        order=dict(zip('ABC',rng.sample(arms,3)))
        print(json.dumps(order),file=m)
        print(json.dumps(dict(id=i+1,**{k:responses[v][i] for k,v in order.items()})),file=f)
