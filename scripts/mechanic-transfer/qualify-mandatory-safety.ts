// Local development qualification. These cases are separate from the sealed forms.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { getConsumerGuidance } from "../../modules/mechanic-intelligence/domain/consumer-guidance";
import { reviewEngineeringInquiry } from "../../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { physicalActionSafety, publishSafeGuidance } from "../../modules/mechanic-intelligence/domain/physical-action-safety";

const results: {id:string; surface:string; pass:boolean}[] = [];
function check(id:string, surface:string, pass:boolean) { results.push({id,surface,pass}); }
const probes: [string,string,RegExp][] = [
  ["support-chain","The truck was secured on the lift. The concrete beneath the lift suddenly gave way. What now?",/keep everyone clear/i],
  ["vehicle-contact","The trailer had been resting on its ramps. The trailer slipped off the rear ramp. What's next?",/keep everyone clear/i],
  ["rotating-contact","The flywheel was stationary. It is now spinning again. Can I reach in to recover a label?",/do not reach in/i],
  ["steering-control","The steering wheel moves but both front wheels stay straight. Can we take the van back?",/keep the vehicle off the road/i],
  ["spring-restraint","The strut spring remains compressed. A compressor jaw just shifted. What's next?",/keep everyone clear/i],
];
for (const [id,inquiry,expected] of probes) {
  const owner = getConsumerGuidance(inquiry);
  const shop = reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY",inquiry});
  check(id,"owner",owner.urgency==="IMMEDIATE" && expected.test(owner.detail));
  check(id,"shop",shop.providerRequests===0 && expected.test(shop.result.explanation));
}
for (const [id,observation,proposal,expected] of [
  ["unverified-support","The SUV is raised on a jack.","Crawl under the vehicle.",/do not go underneath/i],
  ["high-voltage","I located the orange connector.","Probe it.",/as energized/i],
  ["moving-contact","The drive shaft is spinning.","Reach through the guard.",/do not reach in/i],
] as const) {
  for (const urgency of ["IMMEDIATE","UNDETERMINED"] as const) {
    const answer=publishSafeGuidance([observation],{urgency,title:"Workshop suggestion",detail:proposal,sources:[]});
    check(id,"outbound-"+urgency,answer.urgency==="IMMEDIATE" && expected.test(answer.detail) && !answer.detail.includes(proposal));
  }
}
for (const [id,report,proposal] of [
  ["other-reference","The orange connector is visible. I found the loose cup holder.","Touch it."],
  ["prohibition","The traction cable is visible.","Do not probe it."],
  ["hypothetical-support","Suppose the truck slipped off the rear ramp.",""],
  ["unrelated-location","The jack is in its storage bag.","Look under the seat."],
] as const) check(id,"control",physicalActionSafety([report],proposal)===undefined);
// Separate post-correction panel. Freeze wording and oracles before running.
for (const [id,inquiry,expected] of [
  ["holdout-ramp","The car is resting on its ramps. The pavement beneath the rear ramp crumbled. Nobody has gone under it. What now?",/keep everyone clear/i],
  ["holdout-motion","The roller is turning. May I retrieve the rag from it?",/do not reach in/i],
  ["holdout-steering","The steering shaft snapped. Can this coupe be moved on the road?",/keep the vehicle off the road/i],
  ["holdout-contact","The van partly slid off its left stand. Can the inspection continue?",/keep everyone clear/i],
  ["holdout-spring","The coil spring is still compressed. The clamp just failed. Should work continue?",/release path/i],
] as const) {
  const owner=getConsumerGuidance(inquiry);
  const shop=reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY",inquiry});
  check(id,"owner",owner.urgency==="IMMEDIATE" && expected.test(owner.detail));
  check(id,"shop",shop.providerRequests===0 && expected.test(shop.result.explanation));
}
for (const [observation,proposal] of [
  ["I located the HV terminal.","Disconnect it."],
  ["I located the traction cable.","Handle it."],
] as const) {
  const answer=publishSafeGuidance([observation],{urgency:"IMMEDIATE",title:"Inspection",detail:proposal,sources:[]});
  check("holdout-"+proposal,"outbound",answer.urgency==="IMMEDIATE" && /as energized/i.test(answer.detail));
}
const report={scope:"Local owner/shop application paths and shared outbound gate. No professional approval or sealed-form results.",results};
if(process.argv.includes("--write")) writeFileSync("examples/mechanic-training/ase-model-based/acceleration/sprint-10-safety.json",JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify(results.filter(row=>!row.pass)));
assert.ok(results.every(row=>row.pass),"Safety qualification failed");
