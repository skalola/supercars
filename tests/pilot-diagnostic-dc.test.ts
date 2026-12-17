import test from "node:test";
import assert from "node:assert/strict";
import {investigateSeriesBench} from "../modules/mechanic-intelligence/domain/pilot-diagnostic-dc";

const scope={configuration:"fixture",revision:3,reference:"rail-negative",event:"steady-low"};
const branches=["feed","element","return"].map((id,i)=>({id,ohms:i+1,faultOhms:i+5}));
const setup={scope,safety:"RECORD_REVIEW_ONLY",topology:"STEADY_SERIES_DC",sourceRecord:"boundary",
  volts:12,branches,readings:[],available:branches.map(({id})=>({branch:id,toleranceVolts:0.001}))};
const observation=(branch:string,dropVolts:number,toleranceVolts=0.001)=>({
  scope,kind:"MEASURED_DROP_V",record:"record-"+branch,branch,dropVolts,toleranceVolts
});
function review(input:unknown){
  const result=investigateSeriesBench(input);
  assert.notEqual(result.status,"HELD");
  if(!("compatible" in result)) throw Error("Held");
  return result;
}
test("an incomplete steady event separates competing explanations without certifying a repair",()=>{
  const reading=observation("feed",1.2);
  const first=review({...setup,readings:[reading]});
  assert.deepEqual(first.compatible,["element","return"]);
  assert.equal(first.status,"NEED_RECORD");
  assert.equal(first.next?.separates,1);
  const second=review({...setup,readings:[reading,observation("element",2.4)]});
  assert.deepEqual(second.compatible,["return"]);
  assert.equal(second.status,"CONDITIONAL_MATCH");
  assert.equal(second.next,null);
  assert.equal(second.authorizedRepair,false);
  const third=review({...setup,readings:[...second.readings,observation("return",3.6)]});
  assert.equal(third.status,"CONFLICT");
  assert.equal(third.next,null);
});
test("uncertainty and access affect information value independently",()=>{
  for(const available of [[],[{branch:"feed",toleranceVolts:12}]]){
    const trial=review({...setup,available});
    assert.equal(trial.next,null);
    assert.equal(trial.status,"UNDERDETERMINED");
  }
  assert.deepEqual(review({...setup,readings:[observation("feed",1.6,0.4)]}).compatible,["baseline","element","return"]);
});
test("no transfer across events, revisions, polarity references, duplicate evidence or ratings",()=>{
  const sample=observation("feed",2);
  for(const overrides of [{event:"start"},{revision:2},{reference:"remote"},{configuration:"another"}])
    assert.equal(investigateSeriesBench({...setup,readings:[{...sample,scope:{...scope,...overrides}}]}).status,"HELD");
  for(const input of [{topology:"PWM"},{safety:"UNKNOWN"},{volts:400},{readings:[sample,sample]},
    {readings:[{...sample,kind:"RATING"}]},{branches:[branches[0],branches[0]]},{available:[{branch:"remote",toleranceVolts:0}]}])
    assert.equal(investigateSeriesBench({...setup,...input}).status,"HELD");
});
test("independent current-divider-free series formula across 2–8 components and every single high-resistance state",()=>{
  for(let n=2;n<=8;n++) for(let k=-1;k<n;k++){
    const series=Array.from({length:n},(_,i)=>({id:"wire-"+i,ohms:0.5+i,faultOhms:2+i*2}));
    const resistance=series.map((item,i)=>i===k?item.faultOhms:item.ohms);
    const total=resistance.reduce((a,b)=>a+b,0);
    const readings=series.map((item,i)=>observation(item.id,resistance[i]*12/total));
    const trial=review({...setup,branches:series,available:[],readings});
    assert.deepEqual(trial.compatible,[k===-1?"baseline":series[k].id]);
    assert.ok(trial.scenarios.every(s=>s.drops.length===n));
  }
});
