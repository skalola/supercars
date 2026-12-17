import assert from "node:assert/strict";
import test from "node:test";
import { applyCognitiveSelection, reviewCognitiveSelection } from "../modules/mechanic-intelligence/domain/cognitive-investigation";
import { coupledChangeComparison, traceOriginComparison } from "../modules/mechanic-intelligence/domain/comparison-evidence";

const arithmetic = { calculation: "difference q0 q1", method: "none", facts: [], contradiction: "none", passage: "none" };
const method = { ...arithmetic, calculation: "none", method: "command_feedback" };

for (const audience of ["OWNER","SHOP"] as const) {
  test(audience + " checks the entire objective without trusting a method or valid number", () => {
    const reports = [
      [["The carriage squealed at 30 mph. The shop exchanged rollers.", "At 30 mph it squealed on the opposite side. What can we infer?"], arithmetic, "TRANSFER_EVIDENCE_REQUIRED"],
      [["The drive moved at the original command after adjustment. Later the mount was changed.", "Can the mount account for the earlier result?"], method, "UNRELATED_METHOD"],
      [["The scanner readout changed during the command. An independent camera shows the mechanism did not move.", "What does this establish about actual movement?"], method, "UNBOUND_PHYSICAL_RESPONSE"],
      [["The input pressure was 96 kPa and output pressure was 87 kPa.", "What is the difference? Is the valve faulty?"], arithmetic, "INCOMPLETE_DIAGNOSTIC_OBJECTIVE"],
    ] as const;
    for (const [turns, plan, reason] of reports) {
      const verdict = reviewCognitiveSelection(turns,plan,[],audience);
      assert.equal(verdict.result,null);
      assert.equal(verdict.reason,reason);
      assert.equal(applyCognitiveSelection(turns,plan,[],audience),null);
    }
    // Recovery that removes an invalid citation cannot silently retain a partial answer.
    const fallback = reviewCognitiveSelection(reports[3][0],{...arithmetic,passage:"e8"},[],audience);
    assert.equal(fallback.result,null);
    assert.equal(fallback.reason,"INCOMPLETE_DIAGNOSTIC_OBJECTIVE");
    const scalar = reviewCognitiveSelection([reports[3][0][0],"What is the difference?"],arithmetic,[],audience);
    assert.equal(scalar.result?.calculations[0].value,9);
    const bound = reviewCognitiveSelection(["The arm visibly follows the command, but feedback stays fixed."],method,[],audience);
    assert.match(bound.result?.finding ?? "",/physical movement/);
  });
}

test("motion is not an intervention, and normal ambient conditions are not a successful retest", () => {
  const ask = "Can the second intervention explain the first result?";
  const report = "The guide moved slowly. The bracket was centred and the next check was normal. Afterwards the rail was lubricated.";
  assert.match(coupledChangeComparison([report,ask])?.title ?? "", /later intervention/);
  assert.equal(coupledChangeComparison([report.replace("check was normal","check temperature was normal"),ask]), undefined);
});

test("first appearance in a single image cannot order two paths", () => {
  const seen = "A technician recorded mist at both test joints in one frame.";
  assert.match(traceOriginComparison([seen,"Can either escape point be identified as first?"])?.title ?? "",/timing/);
  assert.equal(traceOriginComparison([seen,"What is the torque for the joint?"]), undefined);
});

test("coordinated questions cannot hide a diagnostic obligation or discard valid arithmetic-only requests", () => {
  const observed = "Pressure was 240 kPa and then 225 kPa.";
  for (const question of [
    "What is the difference and is the screen restricted?",
    "What is the difference, and what should I check next?",
    "What is the difference? What does that indicate?",
  ]) assert.equal(reviewCognitiveSelection([observed,question],arithmetic,[],"SHOP").result,null);
  assert.equal(reviewCognitiveSelection([observed,"What does the pressure difference equal?"],arithmetic,[],"SHOP").status,"VALIDATED");
});

test("chat boundaries preserve evidence, but a question cannot become a subsequent observation", () => {
  const report = "The clamp was tightened. The alignment was adjusted. Both steps were done before any check";
  assert.match(coupledChangeComparison([report,"The sound disappeared during the same test. Which change fixed it?"])?.detail ?? "", /individual|interaction/);
  assert.equal(coupledChangeComparison(["Was the clamp tightened? The alignment was adjusted and the sound stopped. Which change fixed it?"]),undefined);
});

test("chronology and visibility determine whether a site can be localized", () => {
  const ask = "Which interface was the source?";
  assert.match(traceOriginComparison(["The outer flange became wet first. The inner rim remained dry",ask])?.title ?? "",/Localize/);
  assert.match(traceOriginComparison(["Only after the test ended the outer flange was already wet. The rim remained dry", ask])?.title ?? "",/unobserved/);
});

test("repeated trial and a separate later action preserve chronology", () => {
  const finding = coupledChangeComparison(["A slide buzzed. They aligned the rail and cycled it again. The buzz disappeared. Later the guide was lubricated.", "Which action caused the improvement?"]);
  assert.match(finding?.title ?? "", /later intervention cannot explain/);
});

test("trace shape requires a medium and the onset window must be observed", () => {
  const report = "A new streak appeared first around the sensor. The other rim remained dry. Which site showed the trace first?";
  assert.equal(traceOriginComparison([report]), undefined);
  assert.match(traceOriginComparison(["They watched for dye.", report])?.title ?? "", /Localize/);
  assert.match(traceOriginComparison(["Logging paused. Mist was present at both seams. Which site leaked first?"])?.title ?? "", /missing time interval/);
});

test("a diagnostic request without a question mark still binds the method", () => {
  const facts = "The drive moved at the original command after adjustment. Later the mount was changed.";
  for (const request of ["Explain which change caused the earlier result.", "Can the mount account for the earlier result"]) {
    assert.equal(reviewCognitiveSelection([facts,request],method,[],"SHOP").reason, "UNRELATED_METHOD");
  }
});

test("a recording gap cannot turn negative observations into two detections", () => {
  for (const statement of ["Mist was absent at both seams.", "Mist was not seen at either of the two seams."]) {
    assert.equal(traceOriginComparison(["Recording paused.", statement, "Which site leaked first?"]), undefined);
  }
});

test("an open next check can accompany a partial plan but cannot certify completion", () => {
  const turns = ["A fan has 20 V across it and draws 3 A. Calculate the power and give me the next check."];
  const plan = {...arithmetic, calculation:"power q0 q1"};
  assert.equal(applyCognitiveSelection(turns,plan,[],"SHOP")?.calculations[0].value,60);
  assert.equal(reviewCognitiveSelection(turns,plan,[],"SHOP").reason,"INCOMPLETE_DIAGNOSTIC_OBJECTIVE");
});
