import json
from pathlib import Path
def read(file):
    return list(map(json.loads,Path(file).read_text().splitlines()))
bound={x['id'] for x in read('native-map.jsonl')}
records=read('../enterprise-dual/partial.jsonl')+read('../enterprise-dual/partial-extra.jsonl')
matched=[x for x in records if x['number'] in bound]
assert len(matched)==len(bound)==50 and {x['number'] for x in matched}==bound
with open('paired-masked.jsonl','x') as f:
 for x in matched:
    t,=x['turns']
    assert x['snapshots']==[[[],[]]] and t['match']
    tool=t['widgetTools'][0]
    assert tool['modelTrace']['key']==tool['reviewTrace']['key']
    print(json.dumps(dict(id=x['number'],A=t['paired']['text'])),file=f)
