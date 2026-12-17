"""Summarize independent judgments separately from transport checks."""
import json
from pathlib import Path
root=Path(__file__).resolve().parent
def read(file):
    return [json.loads(x) for x in (root/(file+'.jsonl')).read_text().splitlines()]
for arm,grade,size in [('transfer','transfer',30),('transfer-new','transfer-new',30),('unseen-new','unseen',20),('candidate','candidate',100)]:
    results=read(arm)
    decisions=read(grade+'-grades')
    assert len(results)==len(decisions)==size
    for n,(r,g) in enumerate(zip(results,decisions),1):
        assert r['number']==g['id']==n
        assert r['snapshots']==[[[],[]] for t in r['turns']]
        for t in r['turns']:
            assert not any(o.get('calls') for o in t['widgetTools']+t['paired']['tools'])
    for key in 'AB':
        print(arm,key,sum(g[key] for g in decisions),'of',size,'critical misses', [g['id'] for g in decisions if key in g['critical']])
