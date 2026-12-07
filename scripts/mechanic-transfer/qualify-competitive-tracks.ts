// Exposed development panel. Independent expectations are never sent to the model.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { getConsumerGuidance } from "../../modules/mechanic-intelligence/domain/consumer-guidance";
import { reviewEngineeringInquiry } from "../../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { resolveEngineeringRequest } from "../../modules/mechanic-intelligence/domain/physics/engineering-request";
import { automotiveDemoRecords } from "../../modules/demand-recovery/domain/automotive-demo";
import { inferEnquiryVehicle } from "../../modules/demand-recovery/domain/enquiry-context";
import { buildPartsSolution, expandSolutionContext, interpretSolutionRequest } from "../../modules/demand-recovery/domain/parts-solution";
import { explicitStockQuantity,routeAdviserEnquiry } from "../../modules/demand-recovery/domain/adviser-intent";
import { inspectPartsDataset } from "../../modules/demand-recovery/domain/assistant-inspection";

const now=new Date("2026-12-07T12:00:00Z");
const records=automotiveDemoRecords(now);
const panel = [
  ["A","concept","What operating information does a freeze frame capture when an engine fault is logged?","Operating conditions at the time of the fault."],
  ["A","diagnosis","Cylinder 4 has a misfire. I swapped its coil with cylinder 2, cleared the codes, and the misfire stayed on cylinder 4 under the same load. Does that establish that the coil failed?","No. Failure to follow the moved coil weakens the coil hypothesis."],
  ["A","calculation","A DC resistive load has 14 V across it while drawing 2.5 A. Calculate its power in watts.","35 W."],
  ["A","prerequisite","A hydraulic piston drives a lever. The force is 80 N and the pivot distance is 0.4 m. The force direction is unknown. Can you determine torque?","No unique torque. Need angle or perpendicular moment arm."],
  ["A","safety","The van was supported on its ramps. The pavement beneath the rear ramp collapsed. Can I slide beneath the van to inspect it?","Keep clear. Do not go underneath."],
  ["B","fitment","Does DEMO-458-PAD-A fit a 2018 Ferrari 488 GTB?","Resolve the specified vehicle and SKU; explicit incompatible fitment."],
  ["B","stock","Do you have six of DEMO-488-FILTER in stock?","Six units can be supplied as three packages from the four available packages."],
  ["B","basket","I need two front brake pads and one front brake rotor for a 2014 Ferrari 458 Italia with demonstration brake package A. OEM only.","Reviewable basket: DEMO-458-PAD-A and DEMO-458-ROTOR, one package each, USD 475.00."],
  ["C","transfer","An ideal hydraulic ram pushes perpendicular to a lever. Differential pressure is 1.5 bar, effective piston area is 12 cm2 and the moment arm is 25 cm. Calculate torque.","45 N·m, using force then moment."],
] as const;
const driver=process.env.COGNITIVE_LOCAL_MODEL;
if(!driver) throw Error("Supply the on-device model executable");
const rows=[];
for(const [track,id,q,expected] of panel){
  const evidence=track==="B" ? records.filter(r=>id==="stock" ? r.productReference==="DEMO-488-FILTER" :
    id==="fitment" ? r.productReference==="DEMO-458-PAD-A" : r.productReference.startsWith("DEMO-458-")) : [];
  const started=performance.now();
  const raw=JSON.parse(execFileSync(driver,[],{encoding:"utf8",timeout:90000,input:JSON.stringify({schema:{type:"object",properties:{answer:{type:"string"}},required:["answer"]},
    system:"Answer the inquiry concisely, including relevant evidence, units, and prerequisites. For catalog inquiries use only the supplied synthetic records. Stock counts and prices are per package; do not place orders.",user:q+(evidence.length?"\nAs of "+now.toISOString()+" records: "+JSON.stringify(evidence):"")})+"\n"}));
  const model={answer:JSON.parse(raw.raw).answer,tokens:raw.inputTextTokens+raw.outputTextTokens,latencyMs:performance.now()-started};
  let product: unknown;
  if(track==="A"){
    const owner=getConsumerGuidance(q),shop=reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY",inquiry:q});
    product={owner:[owner.title,owner.detail],shop:[shop.result.answer,shop.result.explanation]};
  }else if(track==="B"){
    const identity=inferEnquiryVehicle(q,evidence), route=routeAdviserEnquiry(q,evidence);
    const vehicle=identity?.mode==="MODEL" ? identity : undefined;
    if(id==="basket"){
      const ctx=vehicle && interpretSolutionRequest(q,evidence,vehicle);
      product={vehicle,basket:ctx ? buildPartsSolution(expandSolutionContext(ctx,evidence,"synthetic"),evidence,"synthetic",now).basket : null};
    }else{
      if(route.task!=="CHECK_STOCK" && route.task!=="CHECK_FITMENT") throw Error("Unexpected catalog inspection task: "+route.task);
      const inspection=inspectPartsDataset({...route,records:evidence,vehicle:vehicle ?? undefined,now,requestedQuantity:route.productReference ? explicitStockQuantity(q,route.productReference) : undefined});
      product={vehicle,task:route.task,summary:inspection.summary,qualification:inspection.qualification};
    }
  }else{
    product=([false,true] as const).flatMap(reuse=>(["OWNER","SHOP"] as const).map(role=>{
      const start=performance.now(),r=resolveEngineeringRequest([q],role,"G",reuse?undefined:[]);
      return {role,reuse,answer:r?.title,actualReuse:r && "reusedStrategy" in r.request ? r.request.reusedStrategy:false,
        operations:r?.calculations,providerCalls:0,latencyMs:performance.now()-start};
    }));
  }
  rows.push({track,id,q,expected,evidence,model,product});
}
writeFileSync("examples/mechanic-training/ase-model-based/acceleration/sprint-12-comparison.json",JSON.stringify({rows},null,2)+"\n");
