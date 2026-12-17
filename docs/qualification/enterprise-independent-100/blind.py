"""Mask answer order per item. Hide receipts and model attribution from reviewer."""
import json,random,sys
from pathlib import Path
root=Path(__file__).resolve().parent
private=Path(sys.argv[1])
def load(path):
    return list(map(json.loads,path.read_text().splitlines()))
chat=json.loads((root/'chatgpt.json').read_text())
rows=load(root/'responses.jsonl')
assert len(chat)==len(rows)==100
keys={}
with (private/'masked.jsonl').open('x') as out:
    for i,r in enumerate(rows,1):
        assert i==r['number']
        answers={'chatgpt':chat[i-1]}
        if 'error' in r:
            answers.update(widget='[unavailable]',paired='[unavailable]')
        else:
            t=r['turns'][-1]
            p=t['paired']
            answers['widget']=t['widget'].removeprefix('SupercarDash').strip()
            answers['paired']='\n'.join([p['text']]+[v for c in p['cards'] for v in [c['title']]+[str(v) for f in c['facts'] for v in (f['label'],f['value'])]]+[a['label'] for a in p['actions']])
        labels=list(answers)
        random.SystemRandom().shuffle(labels)
        keys[i]=dict(zip('ABC',labels))
        print(json.dumps({'id':i,**{k:answers[v] for k,v in keys[i].items()}},ensure_ascii=False),file=out)
(private/'mapping.json').write_text(json.dumps(keys))
