import assert from "node:assert/strict";
import test from "node:test";
import {projectedQuantityDecision as resolve} from "../modules/mechanic-intelligence/domain/projected-quantity-decision";
import {incompatiblePublishedQuantity as reject} from "../modules/mechanic-intelligence/domain/physics/verify-published-quantity";

test("swept and total volumes are distinct operands, including across units",()=>{
  for(const clearance of [15,25,50]) for(const ratio of [4,7,11]){
    for(const report of [
      "The clearance volume is "+clearance+" mL. The swept volume is "+((ratio-1)*clearance/1000)+" L.",
      "The volume at bottom dead center is "+ratio*clearance+" mL. The volume at top dead center is "+clearance+" mL."
    ]){
      const turns=[report+" Calculate compression ratio."];
      const result=resolve(turns);
      assert.ok(result && result.status==="VALIDATED");
      assert.equal(result.calculations[0].value,ratio);
      assert.equal(reject(turns,result.calculations),undefined);
      assert.ok(reject(turns,[{...result.calculations[0],args:result.calculations[0].args.slice().reverse()}]));
    }
  }
  assert.equal(resolve(["Cylinder 1 swept volume is 250 mL. Cylinder 2 clearance volume is 50 mL. Find compression ratio."])?.status,"MISSING_EVIDENCE");
});

test("stock decisions compare the projected state and withhold ambiguous removal scope",()=>{
  for(const cut of [0.1,0.5,0.8]){
    const turns=["The minimum thickness is 2 mm. The plate measured 2.5 mm. Can we remove "+cut+" mm in total?"];
    const result=resolve(turns);
    assert.ok(result && result.status==="VALIDATED");
    assert.equal(result.calculations[0].value,2.5-cut);
    assert.match(result.title,cut<0.5?/meets/:cut===0.5?/no verified margin/:/Do not/);
    assert.ok(reject(turns,[{op:"compare",args:["q2","q0"],value:cut-2,unit:"mm"}]));
    assert.equal(resolve([turns[0].replace("in total","per side")])?.status,"MISSING_EVIDENCE");
  }
});
