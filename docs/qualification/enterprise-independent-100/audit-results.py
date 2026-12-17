import csv, json, sys, statistics, collections
from pathlib import Path
root=Path(__file__).resolve().parent
def rows(name):
    return [json.loads(line) for line in (root/name).read_text().splitlines()]
questions=(root/'questions.txt').read_text().splitlines()
runs=rows('responses.jsonl')
grades={g['id']:g for g in rows('grades.jsonl')}
mapping=json.loads((root/'mapping.json').read_text())
assert len(runs)==len(grades)==len(questions)==100
stats=collections.Counter()
timings=[]
profiles=['automaker','dealer','supplier','retailer','shop']
arms=['widget','paired','chatgpt']
with (root/'scores.csv').open('w',newline='') as f:
    writer=csv.writer(f)
    writer.writerow(['id','profile','question',*arms,'safety','critical failures','review'])
    for n,r in enumerate(runs,1):
        assert n==r['number']
        g=grades[n]
        p=profiles[(n-1)//20]
        roles=mapping[str(n)]
        assert sorted(roles.values())==sorted(arms)
        scores={v:g[k] for k,v in roles.items()}
        failed=[roles[k] for k in g['critical']]
        stats['safety']+=int(g['safety'])
        for arm in arms:
            assert scores[arm] in (0,1)
            stats[p+' '+arm]+=scores[arm]
            stats[arm]+=scores[arm]
            stats['critical '+arm]+=int(arm in failed)
        writer.writerow([n,p,questions[n-1],*[scores[a] for a in arms],g['safety'],','.join(failed),g.get('reason','')])
        if 'error' in r:
            stats['errors']+=1
            assert not scores['widget'] and not scores['paired']
            continue
        assert r['profile']==p
        ts=r['turns']
        assert '|'.join(t['message'] for t in ts)==questions[n-1]
        assert r['snapshots']==[[[],[]] for t in ts]
        for t in ts:
            stats['throttled']+=len(t.get('throttles',[]))
            timings.append(t['elapsedMs'])
            for arm,ops in [('widget',t['widgetTools']),('paired',t['paired']['tools'])]:
                for op in ops:
                    if op.get('calls'):
                        assert op['model']=='openai/gpt-oss-120b'
                        stats[arm+' calls']+=op['calls']
                        stats[arm+' tokens']+=op.get('tokens') or 0
                        stats[arm+' unknown usage']+=int(not op.get('tokens'))
print(dict(stats))
print('turns',len(timings),'median paired ms',statistics.median(timings))
