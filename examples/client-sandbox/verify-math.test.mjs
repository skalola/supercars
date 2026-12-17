import test from "node:test";
import assert from "node:assert/strict";
import {verifyMath,calculate} from "./verify-math.mjs";

const verify=(turn,calculations,answer,facts={})=>verifyMath({
  calculations,answer,source:JSON.stringify({profile:"retailer",turns:[turn],facts})
});

test("verify every equation and displayed derived number",()=>{
  assert.equal(verify("3 from 5",["3/5*100=60"],"60%").ok,true);
  assert.equal(verify("3 from 5",["3/5*100=60"],"60% and 45%").ok,false);
  assert.equal(verify("3 from 5",["3/5=0.7","3/5*100=60"],"60%").ok,false);
  assert.equal(verify("3 from 5",["3+5","3/5*100=60"],"60%").ok,false);
  assert.equal(verify("3 from 5",["3+5","3/5*100=60"],"8 and 60%").ok,true);
});

test("grouped distances, signs and variables",()=>{
  const steps=["gap=12 140−13,340=−1 200","abs(gap)=1200"];
  const a=verify("12\u202f140 and 13,340",steps,"1 200 miles");
  assert.ok(a.ok);
  assert.deepEqual(a.checks.map(c=>c.value),["-1200","1200"]);
  assert.ok(verify("6 and 9",["6-9"],"−3").ok);
  assert.equal(verify("6 and 9",["6-9"],"3").ok,false);
});

test("USD line items round independently, including exact ties",()=>{
  assert.equal(calculate("round(17.125)+round(10.005)","$17.125 and $10.005"),"27.14");
  assert.ok(verify("$4.555",["round(4.555,2)=4.56"],"$4.56").ok);
  assert.equal(verify("$4.555",["round(4.555,2)=4.55"],"$4.55").ok,false);
  assert.ok(verify("$3.005 and $4.005",["3.005 + 4.005"],"Total $7.02").ok);
  assert.equal(verify("$3.005 and $4.005",["3.005 + 4.005"],"Total $7.01").ok,false);
});

test("minor units can be converted once, and verified discounts keep their sign",()=>{
  const facts={offers:[{amountMinor:5650,currency:"USD"}]};
  assert.ok(verify("3 sets",["5650*3"],"$169.50",facts).ok);
  assert.ok(verify("3 sets",["unit=5650/100","unit*3"],"USD 169.50",facts).ok);
  assert.ok(verify("3 sets",["56.50*3"],"$169.50",facts).ok);
  assert.equal(verify("3 sets",["5650*3"],"$16950.00",facts).ok,false);
  assert.ok(verify("3 and 8",["3-8"],"-$5.00").ok);
});

test("no arbitrary code, identifiers, undefined references or unconstrained arithmetic",()=>{
  for (const expression of ["DM-193","193","x=4+2","Infinity","5/0","5**2","sqrt(5)","toString()","process.exit()","constructor.constructor()","1;1","round(5,9)","5 +","(5","-".repeat(81)+"5"]) {
    assert.equal(verify("DM-193: 5", [expression], "5").ok,false,expression);
  }
  assert.equal(verify("5",["a=5","a=6"],"5").ok,false);
  assert.equal(verify("5",["5*1=5.001"],"5.001").ok,false);
});

test("cardinal quantities bind only to the request and preserve the mass scale",()=>{
  const q="Mass of seven 0.35kg mounts and a 2kg housing?";
  assert.ok(verify(q,["7*0.35 kg+2 kg=4.45 kg"],"4.45kg").ok);
  assert.equal(verify(q,["7*0.35+2"],"4.45 g").ok,false);
  assert.equal(verify(q,["7*0.35+2"],"4.45 lb").ok,false);
  assert.equal(verify("twenty seven clips",["7*1"],"7 clips").ok,false);
  assert.equal(verify("clip count",["7*1"],"7 clips",{name:"seven cylinders"}).ok,false);
});

test("amount arrows are limited to grounded, correctly rounded USD lines",()=>{
  const q="Line prices $2.125 and $0.225.";
  assert.ok(verify(q,["2.125→2.13","$0.225 -> $0.23","2.13+0.23=2.36"],"$2.36").ok);
  assert.equal(verify(q,["2.125->2.12"],"$2.12").ok,false);
  assert.equal(verify("Length 4.156",["4.156->4.16"],"4.16").ok,false);
  assert.equal(verify("Price $16",["1$6"],"$16").ok,false);
});

test("an interval response is independently reconstructed from the applicable visit and due threshold",()=>{
  const facts={maintenance:{intervalMiles:3400,serviceRecords:[{mileage:8100}]},mileageDue:11500,timing:{conflictingHistory:false}};
  const q="What distance interval is allowed between services?";
  const steps=["8100+3400=11500"];
  assert.ok(verify(q,steps,"3,400 miles",facts).ok);
  assert.equal(verify(q,steps,"8,100 miles",facts).ok,false);
  assert.equal(verify("How many miles remaining after the last service?",steps,"3400 miles",facts).ok,false);
  assert.equal(verify(q,steps,"3400 miles",{...facts,mileageDue:11000}).ok,false);
  assert.equal(verify(q,steps,"3400 miles",{...facts,timing:{conflictingHistory:true}}).ok,false);
});

test("ratio displays as percent only with the correct scale",()=>{
  const prompt="What percentage do 2 of 7 represent?";
  assert.ok(verify(prompt,["2/7"],"28.57%").ok);
  assert.ok(verify(prompt,["2/7*100"],"28.5714%").ok);
  assert.equal(verify(prompt,["2/7"],"0.2857%").ok,false);
  assert.equal(verify(prompt,["2/7"],"28.58%").ok,false);
  assert.equal(verify(prompt,["2/7"],"28.57").ok,false);
});

test("hyphen variants in fleet IDs are citations, not invented measurements",()=>{
  const facts={population:{vehicles:[{unit:"TR-817",mileage:12545,service_at_miles:13678}]}};
  const prompt="What remains at 12,640 miles?";
  for(const hyphen of ["-","‑","–","‐"]) assert.ok(verify(prompt,["13678-12640"],"TR"+hyphen+"817 has 1,038 miles left.",facts).ok);
  assert.equal(verify(prompt,["13678-12640"],"TR‑199 has 1,038 miles left.",facts).ok,false);
  assert.equal(verify(prompt,["817-1"],"816 miles left.",facts).ok,false);
});

test("elapsed distance comparison independently proves a projected service point",()=>{
  const facts={maintenance:{mileage:14500,intervalMiles:3500},timing:{conflictingHistory:false}};
  const prompt="Suppose the last service occurred at 12,000 miles. Would we exceed the interval?";
  const verifyDue=(expr,answer)=>verify(prompt,["14500-12000",expr],answer,facts);
  assert.ok(verifyDue("14500 - 12000 < 3500","No, the due point is 15500 miles.").ok);
  assert.equal(verifyDue("14500-12000<3500","Yes, the due point is 15500 miles.").ok,false);
  assert.equal(verifyDue("14500-12000<3500","No, the due point is 15501 miles.").ok,false);
  assert.equal(verifyDue("14500-12000<4000","No, the due point is 16000 miles.").ok,false);
  assert.equal(verifyDue("14500-12000>3500","No, the due point is 15500 miles.").ok,false);
  assert.equal(verifyDue("14500-12001<3500","No, the due point is 15501 miles.").ok,false);
});

test("fleet shares derive unions and complements from unique service timing records",()=>{
  const vehicles=[-10,0,581,1000,2000,3100,4900].map((remaining,i)=>({
    unit:"TR-"+i,mileage:8000,service_at_miles:8000+remaining,tier:i<2?"red":i<4?"orange":"green"
  }));
  const metrics={count:7,counts:{red:2,orange:2,green:3}};
  const facts={population:{vehicles,metrics}};
  const q="What fraction of inventory is green or orange?";
  assert.ok(verify(q,["5/7"],"5 of the 7 (71.43%)",facts).ok);
  assert.ok(verify("What share is neither green nor orange?",["2/7"],"28.57%",facts).ok);
  assert.equal(verify(q,["3/7"],"42.86%",facts).ok,false);
  assert.equal(verify(q,["5/7"],"3 of 7 (71.43%)",facts).ok,false);
  assert.equal(verify(q,["5/7"],"71.43%",{population:{vehicles:[...vehicles.slice(1),vehicles[1]],metrics}}).ok,false);
  assert.equal(verify(q,["5/7"],"71.43%",{population:{vehicles,metrics:{...metrics,count:6}}}).ok,false);
});

test("dollar-denominated price fields are amounts rather than minor units",()=>{
  const facts={pricePerSetUSD:12.345};
  assert.ok(verify("What is the line price?",["12.345->12.35"],"$12.35",facts).ok);
  assert.equal(verify("What is the line price?",["12.345->12.34"],"$12.34",facts).ok,false);
  assert.equal(verify("What is the line price?",["12.345->12.35"],"$12.35",{pricePerSetEUR:12.345}).ok,false);
});

import {lineSubtotal} from "./verify-math.mjs";
test("only complete USD line lists yield an independent subtotal",()=>{
  assert.equal(lineSubtotal(["What subtotal results from separate lines $3.125 and $2.245?"]),5.38);
  assert.equal(lineSubtotal(["USD invoice lines $1,111.444, $4.558 and $0.005. Sum before tax?"]),1116.01);
  for(const t of [
    "Subtotal lines $3 and $4 with tax?", "Lines $5 and $7 minus $2. Total?",
    "Total lines $1 or $3?", "What subtotal for lines $10 each and $2?",
    "What subtotal for lines $10 and $2 per item?", "What subtotal for lines $3 and unknown?",
    "What subtotal for two $4 lines?", "Subtotal of $5,20 and $2 lines?", "Total lines USD $5 and €2?",
    "Subtotal of lines $3 and $4 with 15% discount?"
  ]) assert.equal(lineSubtotal([t]),null,t);
  assert.equal(lineSubtotal(["Lines $2 and $3","What subtotal?"]),null);
});
test("displayed simplification must preserve the verified numerator",()=>{
  const q="Average of three readings: 375, 208 and 497?";
  assert.ok(verify(q,["(375+208+497)/3"],"(375+208+497)/3 = 1080/3 = 360").ok);
  assert.equal(verify(q,["(375+208+497)/3"],"(375+208+497)/3 = 1081/3 = 360").ok,false);
});
test("tier annotations require a unique vehicle, matching threshold, sign and status",()=>{
  const facts={population:{vehicles:[{unit:"P-809",location:"Harbor",service_at_miles:41000}]}};
  const q="If Harbor reaches 41,080 miles, what tier applies?";
  const result=(expr,answer)=>verify(q,["remaining=41000-41080",expr],answer,facts);
  assert.ok(result("tier=red","Red, 80 miles overdue.").ok);
  assert.equal(result("tier=red","Red, 80 miles left.").ok,false);
  assert.equal(result("tier=green","Green, 80 miles overdue.").ok,false);
  assert.equal(result("tier=red","Orange, 80 miles overdue.").ok,false);
  assert.equal(verify("If Harbor reaches 41,081 miles?",["41000-41080","status=red"],"red, 80 miles overdue.",facts).ok,false);
});
