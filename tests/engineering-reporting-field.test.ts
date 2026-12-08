import assert from "node:assert/strict";
import test from "node:test";
import {planChoices} from "../modules/mechanic-intelligence/domain/engineering-plan-options";

test("an explicit report unit applies only to a request to record the reading", () => {
  for (const role of ["OWNER","SHOP"] as const) {
    const reading = "The test gauge measured 2450 mV.";
    const choices = (target: string, question: string) => planChoices([[reading,target,question].join(" ")],role).choices;
    assert.ok(choices("The worksheet requires V.", "What do we enter?").includes("convert q0 V"));
    for (const target of ["The worksheet requires kPa.","The worksheet does not require V.","The display shows V.","The form wants V or kV."]) {
      assert.ok(!choices(target,"What should I record?").some(op=>op.startsWith("convert ")));
    }
    assert.ok(!choices("The worksheet requires V.","Which connection failed?").some(op=>op.startsWith("convert ")));
  }
});
