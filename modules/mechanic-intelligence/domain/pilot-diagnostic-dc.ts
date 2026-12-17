// Evaluation only. This entry point accepts trusted structured bench records,
// never a model's assertion of scope, source authority or safe operation.
import { createHash } from "node:crypto";
import { z } from "zod";
import manual from "../../../data/mechanic-manuals/tm-9-8000.json";
import { solveDCNetwork } from "./physics/dc-network";

const principle = {
  document: "TM 9-8000", section: "11-12", pages: [277,278],
  hash: "d0a32a4add0b608f5cd9cdfa949fc3bfbfe14042b994ab8df495797f80d2f1c3",
  use: "INTERNAL_TEST_ONLY",
};
const evidence = manual.filter(([page,section,,body]) => section===principle.section &&
  ((page===277 && String(body).startsWith("A series circuit")) ||
   (page===278 && String(body).startsWith("The ")))).slice(0,4);
const sourceVerified=createHash("sha256").update(JSON.stringify(evidence)).digest("hex")===principle.hash;

const id=z.string().trim().min(1).max(96);
const scope=z.strictObject({event:id,configuration:id,revision:z.int().positive(),reference:id});
const branch=z.strictObject({id,ohms:z.number().positive(),faultOhms:z.number().positive()});
const observation=z.strictObject({
  scope,record:id,kind:z.literal("MEASURED_DROP_V"),branch:id,
  dropVolts:z.number(),toleranceVolts:z.number().nonnegative()
});
const snapshot=z.strictObject({
  scope, safety:z.literal("RECORD_REVIEW_ONLY"), topology:z.literal("STEADY_SERIES_DC"),
  sourceRecord:id,volts:z.number().positive().max(48), branches:z.array(branch).min(2).max(11),
  readings:z.array(observation).max(64),
  available:z.array(z.strictObject({branch:id,toleranceVolts:z.number().nonnegative()})).max(11)
});
type Scope=z.infer<typeof scope>;
function sameScope(a:Scope,b:Scope) {
  return a.configuration===b.configuration && a.event===b.event &&
    a.revision===b.revision && a.reference===b.reference;
}

const epsilon=1e-8;
const hold=(reason:string)=>({status:"HELD" as const, reason, authorizedRepair:false as const});

// Observations are appended by the caller. Re-evaluate every prediction against
// the full record on each turn, so conflicting later readings cannot be ignored.
export function investigateSeriesBench(raw:unknown) {
  if(!sourceVerified) return hold("SOURCE_MISMATCH");
  const parsed=snapshot.safeParse(raw);
  if(!parsed.success) return hold("MISSING_OR_INAPPLICABLE_INPUT");
  const {scope,branches,volts,readings,available,sourceRecord}=parsed.data;
  const ids=branches.map(b=>b.id);
  if(new Set(ids).size!==branches.length || ids.includes("baseline") ||
    branches.some(b=>b.faultOhms<=b.ohms)) return hold("INVALID_DEPENDENCIES");
  if(new Set([sourceRecord,...readings.map(x=>x.record)]).size!==readings.length+1 ||
      readings.some(r=>!sameScope(scope,r.scope)||!ids.includes(r.branch)) ||
      new Set(available.map(a=>a.branch)).size!==available.length ||
      available.some(a=>!ids.includes(a.branch))) return hold("UNBOUND_RECORD");
  const scenarios=[];
  for(const candidate of ["baseline",...ids]) {
    const edges=branches.map((b,i)=>({id:b.id,from:String(i),to:String(i+1),
      ohms:b.id===candidate?b.faultOhms:b.ohms,source:scope.configuration}));
    const model=solveDCNetwork({positive:"0",reference:String(edges.length),volts,branches:edges});
    if(!model.ok || !model.driven) return hold("SIMULATION_UNSUPPORTED");
    const {nodes,supplyAmps}=model.driven;
    const drops=edges.map(b=>nodes[b.from]-nodes[b.to]);
    // Independent series checks against the general graph solution.
    const expected=volts/edges.reduce((sum,b)=>sum+b.ohms,0);
    if(!(expected>0) || Math.abs(expected-supplyAmps)>epsilon*expected ||
       Math.abs(drops.reduce((s,v)=>s+v,0)-volts)>epsilon ||
       edges.some((edge,i)=>Math.abs(expected*edge.ohms-drops[i])>epsilon))
      return hold("PHYSICAL_RESIDUAL");
    const excludedBy=readings.filter(r=>
      Math.abs(drops[ids.indexOf(r.branch)]-r.dropVolts)>r.toleranceVolts+epsilon
    ).map(r=>r.record);
    scenarios.push({candidate,amps:supplyAmps,drops,excludedBy});
  }
  const active=scenarios.filter(s=>!s.excludedBy.length);
  // Select only available, unobserved records with nonoverlapping predicted
  // reading bands for at least one pair. Prefer the largest guaranteed split.
  const checks=available.filter(a=>!readings.some(r=>r.branch===a.branch)).map(a=>{
    const i=ids.indexOf(a.branch);
    const separates=active.reduce((n,x,j)=>n+active.slice(j+1).filter(y=>
      Math.abs(x.drops[i]-y.drops[i])>2*(a.toleranceVolts+epsilon)).length,0);
    return {...a,separates};
  }).sort((a,b)=>b.separates-a.separates||a.branch.localeCompare(b.branch));
  const next=checks[0]?.separates?checks[0]:null;
  return {
    status:active.length===0?"CONFLICT":active.length===1?"CONDITIONAL_MATCH":
      next?"NEED_RECORD":"UNDERDETERMINED",
    scope,principle,sourceRecord,volts,branches,readings,scenarios,checks,next,
    compatible:active.map(s=>s.candidate), authorizedRepair:false as const,
    limitation:"Only the stated baseline and single resistance increases were evaluated. A unique match is not a confirmed defect.",
  };
}
