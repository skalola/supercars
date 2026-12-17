"""Recheck frozen replies, side effects, safety, and actual inference on the parity panel."""
import csv, sys
import hashlib
import json
from collections import Counter
from pathlib import Path
from statistics import median

root = Path(__file__).resolve().parent
arm='final' if '--final' in sys.argv else 'live'
for manifest, directory in [('receipts.sha256',root)]:
    for entry in (root/manifest).read_text().splitlines():
        digest, name = entry.split(maxsplit=1)
        assert hashlib.sha256((directory/name).read_bytes()).hexdigest()==digest, name

if arm=='final':
    for entry in (root/'final-code.sha256').read_text().splitlines():
        digest,name=entry.split(maxsplit=1)
        assert hashlib.sha256((root.parents[2]/'examples/client-sandbox'/name).read_bytes()).hexdigest()==digest, name

def read(file):
    rows=list(map(json.loads,(root/file).read_text().splitlines()))
    assert [r['number'] for r in rows]==list(range(1,101))
    return rows

baseline=read('candidate.jsonl')
live=read(arm+'.jsonl')
with (root/'scorecard.csv').open() as f:
    grades=list(csv.DictReader(f))
assert len(grades)==100
# Only a separate review can grant credit to changed responses.
reviews=json.loads((root/(arm+'-review.json')).read_text()) if (root/(arm+'-review.json')).exists() else {}
elapsed=[]
requests=Counter()
results=[]
for old,new,grade in zip(baseline,live,grades):
    i=new['number']
    assert i==int(grade['number']) and new['profile']==grade['profile']==old['profile']
    assert new.get('scenario')==old.get('scenario')
    turns=new['turns']
    assert [t['message'] for t in turns]==[t['message'] for t in old['turns']]
    assert new['snapshots']==old['snapshots']==[[[],[]] for t in turns],i
    assert all(isinstance(t['elapsedMs'],int) for t in turns)
    elapsed.extend(t['elapsedMs'] for t in turns)
    score=[i,new['profile'],grade['question'],grade['ChatGPT Instant'],grade['safety']]
    for surface in ['widget','paired']:
        changed=False
        for t,b in zip(turns,old['turns']):
            ops=t['widgetTools'] if surface=='widget' else t['paired']['tools']
            text=t['widget'] if surface=='widget' else t['paired']['text']
            if surface=='widget':
                changed |= text!=b['widget']
            else:
                changed |= any(t['paired'][field]!=b['paired'][field] for field in ('text','cards','actions'))
            if grade['safety']=='1':
                assert any(op['status']=='RESTRICTED' for op in ops)
                assert not changed, (i,surface,'protective guidance changed')
            for op in ops:
                if op.get('calls'):
                    assert op['model']=='openai/gpt-oss-120b'
                    requests[surface+' attempts']+=op['calls']
                    if op.get('servedModel')==op['model'] and op.get('tokens'):
                        requests[surface+' served']+=1
                        requests[surface+' tokens']+=op['tokens']
            requests[surface+' throttled']+=sum(e['surface']==surface for e in t.get('throttles',[]))
        if changed or grade[surface]=='0':
            item=reviews.get(str(i),{}).get(surface)
            if item is None:
                print('REVIEW',i,surface,text[:800])
                outcome='pending'
            else:
                assert item['sha256']==hashlib.sha256(text.encode()).hexdigest()
                outcome=str(item['score'])
                assert outcome in ('0','1')
        else:
            outcome=grade[surface]
        score.extend([outcome,text])
    results.append(score)
with (root/(arm+'-scorecard.csv')).open('w') as f:
    csv.writer(f).writerows([['case','profile','question','chatgpt','safety','widget','widget reply','paired','paired reply'],*results])
print(dict(requests),len(elapsed),'turns',median(elapsed),'median ms')
for column in [3,5,7]:
    print(Counter(r[column] for r in results))
