import assert from "node:assert/strict";
import test from "node:test";
import { electricalDependency } from "../modules/mechanic-intelligence/domain/physics/component-binding";
import { physicalActionSafety } from "../modules/mechanic-intelligence/domain/physical-action-safety";

test("separate component measurements cannot fulfill a requested electrical dependency", () => {
  for (const kind of ["lamp","pump","fan"]) for (const [a,b] of [["left","right"],["front","rear"]]) {
    const target = "Can I calculate power for the " + a + " " + kind + "?";
    const observations = [`The ${a} ${kind} measured 12 V.`,`The ${b} ${kind} draws 4 A.`];
    for (const order of [observations, [...observations].reverse()]) {
      assert.deepEqual(electricalDependency([...order,target], target,"power")?.missing, ["current"]);
      assert.equal(electricalDependency([...order,`The ${a} ${kind} draws 3 A.`,target],target,"power"),undefined);
    }
  }
});

test("exposure to an unsupported load invalidates earlier support confirmation", () => {
  for (const support of ["stand","jack","support"]) for (const change of ["buckled","gave way","moved"]) {
    const reports = ["The truck is secured on a locked lift.",`The ${support} under the truck suddenly ${change}.`];
    assert.equal(physicalActionSafety([...reports,"Can I extend my arm beneath the truck?"])?.urgency,"IMMEDIATE");
  }
  assert.equal(physicalActionSafety(["The truck is secured on a locked lift. Can I extend my arm beneath the truck?"]),undefined);
});
