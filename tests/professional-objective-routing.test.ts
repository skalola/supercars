import assert from "node:assert/strict";
import test from "node:test";
import { prepareSharedInquiry } from "../lib/mechanic-assistant/prepare-shared-inquiry";
import { evaluateMechanicReasoningTrial } from "../lib/mechanic-assistant/evaluate-provider-trial";
import { prepareCognitiveSelection } from "../modules/mechanic-intelligence/domain/cognitive-investigation";
import { fluidStandardObjective } from "../modules/mechanic-intelligence/application/review-fluid-standard";

test("method selection requires evidence for the relevant physical relationship", () => {
  const methods = (text: string) => prepareCognitiveSelection([text], [], "SHOP").schema.properties.method.enum;
  assert.ok(!methods("Which reading changed?").includes("identify_layout"));
  assert.ok(methods("Which installed configuration should I verify?").includes("identify_layout"));
  assert.ok(!methods("The dashboard display moved. What is missing?").includes("relative_motion"));
  assert.ok(methods("An input moves before the output turns. Is there lost motion?").includes("relative_motion"));
  assert.ok(!methods("Is a single force measurement enough?").includes("isolate_force"));
  assert.ok(methods("Measured force 20 N left and 28 N right under the same load. What explains the imbalance?").includes("isolate_force"));
});

test("federal grade minimums cannot answer vehicle application or compound questions", () => {
  assert.deepEqual(fluidStandardObjective("What is the minimum wet boiling point for DOT 4 brake fluid?"),
    { grade: "DOT 4", metric: "WET_ERBP" });
  for (const query of ["Should I use DOT 4 in this vehicle?", "Minimum wet ERBP of DOT 5.1?",
    "Minimum ERBP for DOT 3 and DOT 4?", "Minimum boiling point for DOT 3?", "Minimum ERBP for DOT 4 after a brake upgrade?"]) {
    assert.equal(fluidStandardObjective(query), undefined);
  }
});

test("an unmatched observation retains its specific retest requirement across both shared paths", async () => {
  const inquiry = "Before repair, the shudder was present hot under load. After repair, the shudder was absent cold at idle. Does that verify the repair?";
  for (const audience of ["SERVICE_SHOP", "CONSUMER"] as const) {
    const trial = await prepareSharedInquiry([inquiry], audience);
    const reply = await evaluateMechanicReasoningTrial(trial, { reserve: async () => assert.fail("unexpected inference") });
    assert.match(reply.guidance.detail, /loaded, hot/);
    assert.equal(reply.usage, undefined);
  }
});
