from pathlib import Path
import json,statistics
def read(file):
    return list(map(json.loads,open(file+'.jsonl')))
for study,n in [('local',100),('native',50),('small',14)]:
    grades=read(study+'-grades')
    mapping=read(study+'-map') if study!='local' else [dict(id=i,A='widget',B='paired') for i in range(1,101)]
    assert len(grades)==len(mapping)==n
    key={x['id']:x for x in mapping}
    assert len(key)==len(set(g['id'] for g in grades))==n
    for arm in sorted([mapping[0]['A'],mapping[0]['B']]):
        pairs=[(x,next(k for k in 'AB' if key[x['id']][k]==arm)) for x in grades]
        print(study,arm,sum(x[k] for x,k in pairs),n,'critical',[x['id'] for x,k in pairs if k in x['critical']])
        if study=='small':
            rows=[x for x in read('matched') if x['mode']==arm]
            print('median ms',statistics.median(x['elapsedMs'] for x in rows),'calls',sum(x['result'].get('receipt',{}).get('calls',1) for x in rows))
dual=read('paired-grades')
assert len(dual)==50 and {x['id'] for x in dual}=={x['id'] for x in read('native-map')}
print('combined',sum(x['A'] for x in dual),len(dual),'critical',[x['id'] for x in dual if x['critical']])
