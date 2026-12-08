import test from "node:test";
import assert from "node:assert/strict";
import { resolveSiteComparison } from "../modules/mechanic-intelligence/domain/site-comparison-objective";
test("paired objectives bind sites, pressure reference and signed output independently",()=>{
  const facts="At the same instant the outlet was 300 kPa absolute and the inlet was 100 kPa absolute. ";
  const both=resolveSiteComparison([facts+"Give the inlet-to-outlet pressure ratio and the pressure increase."]);
  assert.deepEqual(both?.calculations.map(c=>[c.value,c.unit]),[[1/3,"1"],[200,"kPa"]]);
  assert.equal(resolveSiteComparison([facts.replaceAll("absolute","gauge")+"Give the inlet-to-outlet pressure ratio."]),undefined);
  assert.equal(resolveSiteComparison([facts+"Give the inlet-to-outlet pressure ratio and decide whether the pump is faulty."]),undefined);
});
test("the same operation binds speed across different shaft labels, ordering and units of measure",()=>{
 const title="Calculate the output-to-input speed ratio.";
 assert.equal(resolveSiteComparison(["In the same test input was 1200 rpm and output was 300 rpm. "+title])?.calculations[0].value,0.25);
 assert.equal(resolveSiteComparison(["Input was 1200 rpm before the test and output was 300 rpm later. "+title]),undefined);
 assert.equal(resolveSiteComparison(["In the same test input was 0 rpm and output was 300 rpm. "+title]),undefined);
});

test("feedback rejects the right number for the wrong sites, surplus conclusions and incomplete plans",async()=>{
 const {verifyPairedFindings}=await import("../modules/mechanic-intelligence/domain/verify-paired-findings");
 const values=new Map([["a",6],["b",3]]);
 const goals=[{operation:"site_ratio",operands:["a","b"],unit:"1"},{operation:"difference",operands:["a","b"],unit:"kPa"}] as const;
 const ratio={op:"site_ratio",args:["a","b"],unit:"1",value:2,ok:true as const};
 const difference={op:"difference",args:["a","b"],unit:"kPa",value:3,ok:true as const};
 assert.equal(verifyPairedFindings(goals,values,[ratio,difference]).complete,true);
 for(const candidates of [[ratio],[ratio,{...difference,args:["b","a"]}],[ratio,{...difference,value:2}],[ratio,ratio,difference]])
   assert.equal(verifyPairedFindings(goals,values,candidates).complete,false);
});

test("difference verification allows only the precision published by the measurement tool", async () => {
  const {verifyPairedFindings} = await import("../modules/mechanic-intelligence/domain/verify-paired-findings");
  const measurements = new Map([["in", 2], ["out", 3.23456789123]]);
  const goal = {operation: "difference", operands: ["out", "in"], unit: "kPa"} as const;
  const finding = {op: "difference", args: ["out", "in"], unit: "kPa", value: 1.23456789, ok: true} as const;
  assert.equal(verifyPairedFindings([goal], measurements, [{...finding, args: [...finding.args]}]).complete, true);
  assert.equal(verifyPairedFindings([goal], measurements, [{...finding, args: [...finding.args], value: 1.23456788}]).complete, false);
});
