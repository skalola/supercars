import assert from "node:assert/strict";
import test from "node:test";
import { describeProblem } from "../modules/mechanic-intelligence/domain/physics/problem";
import { incompatibleObjectiveOperands } from "../modules/mechanic-intelligence/domain/physics/objective-operands";

test("an applicable limit can be a comparator but cannot replace a measurement",()=>{
  for (const [kind,op,wrong] of [["minimum","min_limit","max_limit"],["maximum","max_limit","min_limit"]]) {
    const p=describeProblem(["The pump measured 1.2 A. The supplied "+kind+" is 1.8 A at that same test point. Does the measured current meet the limit?"]);
    assert.equal(incompatibleObjectiveOperands(p,["q0","q1"],op),undefined);
    for(const other of [wrong,"subtract","average","power"])assert.ok(incompatibleObjectiveOperands(p,["q0","q1"],other));
    assert.ok(incompatibleObjectiveOperands(p,["q1","q0"],op));
    assert.ok(incompatibleObjectiveOperands({...p,unresolved:["q1"]},["q0","q1"],op));
  }
});
