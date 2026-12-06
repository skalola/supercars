import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { operatingPrincipleSubject } from "../modules/mechanic-intelligence/domain/operating-principle-index";
import { workshopTheorySubject } from "../modules/mechanic-intelligence/domain/workshop-relationship-index";
import { planChoices } from "../modules/mechanic-intelligence/domain/engineering-plan-options";
import { timedVolumeCalculation } from "../modules/mechanic-intelligence/domain/timed-volume";

test("both audiences compute average volumetric flow from an observed collection event", () => {
  for (const [report, question, expected] of [
    ["The washer nozzle delivered 375 millilitres in 15 seconds", "What is the flow rate in litres per minute?", "1.5 L/min"],
    ["In 2 minutes we collected 3.6 litres", "What is the discharge rate in milliliters per second?", "30 mL/s"],
    ["Our transfer pump discharged 0.45 L over 9 s", "What was the average flow rate?", "3 L/min"],
  ]) {
    const inquiry = report + ". " + question;
    assert.equal(getConsumerGuidance(inquiry).title, expected);
    assert.equal(reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry }).result.answer, expected);
    assert.ok(planChoices([inquiry]).choices.some(c => c.startsWith("flow ")));
  }
});

test("a rate needs measured volume and a linked positive interval", () => {
  for (const report of ["The reservoir holds 2 litres for 1 minute", "We collected 2 L after a delay of 5 seconds",
    "We could collect 2 L in 10 seconds", "We collected 2 L in 0 seconds"]) {
    const question = "What is the flow rate?";
    assert.equal(timedVolumeCalculation(report, question), undefined);
    assert.ok(!planChoices([report + ". " + question]).choices.some(c => c.startsWith("flow ")));
  }
  for (const question of ["Is the discharge rate adequate?", "What is the flow rate in gallons per hour?"]) {
    assert.equal(timedVolumeCalculation("We collected 2 litres in 12 seconds", question), undefined);
  }
});

test("qualitative retrieval requires the physical process and an applicable system", () => {
  assert.equal(operatingPrincipleSubject("Why does water drip from the A/C case in humid weather?"), "principle:evaporator");
  assert.equal(operatingPrincipleSubject("What pressure change occurs between the inlet and outlet of the refrigerant compressor?"), "principle:refrigerant-compressor");
  assert.equal(operatingPrincipleSubject("Why does water drip from the door in humid weather?"), undefined);
  assert.equal(operatingPrincipleSubject("What pressure change occurs at a shop air compressor inlet?"), undefined);
  assert.equal(workshopTheorySubject("In a fluid-filled rig the pistons have identical effective areas. What distance does the other travel?"), "principle:hydraulic-piston-travel");
  assert.equal(workshopTheorySubject("Two hydraulic pistons have identical areas with trapped air in the line. What happens?"), undefined);
});

test("verified derived quantities can be compared with one explicitly applicable bound", async () => {
  const { applyCognitiveSelection } = await import("../modules/mechanic-intelligence/domain/cognitive-investigation");
  const base = { method: "none", passage: "none", contradiction: "none", facts: [] };
  for (const audience of ["OWNER", "SHOP"] as const) {
    for (const [report, tool, margin] of [
      ["The pump delivered 600 mL in 20 seconds. The minimum for this test is 1.4 L/min. Does the delivery meet the minimum?", "flow", 0.4],
      ["The same resistive load draws 3 A with 7 V across it. The maximum for this test is 18 W. Does the power exceed the maximum?", "power", 3],
    ] as const) {
      const calculation = planChoices([report]).choices.find(c => c.startsWith(tool + " "))!;
      const evaluate = (q: string) => applyCognitiveSelection([q], { ...base, calculation }, [], audience);
      const trace = evaluate(report);
      assert.equal(trace?.calculations.length, 2);
      assert.equal(trace?.calculations[1].value, margin);
      assert.deepEqual(trace?.calculations[1].args, ["r0", "q2"]);
      assert.equal(evaluate(report.replace("this test", "another test"))?.calculations.length, 1);
    }
  }
});
