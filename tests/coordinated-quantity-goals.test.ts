import assert from "node:assert/strict";
import test from "node:test";
import { coordinatedQuantityGoals } from "../modules/mechanic-intelligence/domain/coordinated-quantity-goals";
import { investigateEngineeringObjectives } from "../modules/mechanic-intelligence/domain/investigate-engineering-objectives";

test("coordinated scalar objectives retain verified results and unanswered obligations in either order", () => {
  for (const audience of ["OWNER", "SHOP"] as const) {
    for (const request of ["Calculate torque and current.", "Compute current and torque."]) {
      const report = "A perpendicular force of 16 N acts at a lever arm of 0.25 m. ";
      const inquiry = investigateEngineeringObjectives({turns:[report + request], audience, stage:"G", allowMeasurementTools:true});
      assert.equal(inquiry?.status, "MISSING_EVIDENCE");
      assert.match(inquiry.title, /4 N·m/);
      assert.match(inquiry.detail, /current/i);
      assert.equal(inquiry.objectives?.filter(x=>x.status==="CALCULATED").length, 1);
    }
  }
});

test("shared-observation parser declines qualified, unsafe and independently scoped objectives", () => {
  for (const report of [
    "An ohmic load draws 3 A. Calculate power and current at the other terminal.",
    "There is smoke from the 5 V circuit. Calculate voltage and power.",
    "The force is 2 N. Calculate force and decide whether to replace the shaft.",
    "A reading is 3 V. Calculate voltage and voltage."
  ]) assert.equal(coordinatedQuantityGoals([report]), undefined);
});
