import assert from "node:assert/strict";
import test from "node:test";
import { substitutionComparison } from "../modules/mechanic-intelligence/domain/substitution-comparison";

test("isolates what followed an exchanged article without declaring a component defect", () => {
  const result = substitutionComparison([
    "The vibration came from the left rear at 55 mph.",
    "We exchanged the wheels between the left rear and right rear.",
    "The vibration shifted to the right rear at 55 mph. What does that show?",
  ]);
  assert.equal(result?.title, "The symptom followed the moved component");
  assert.match(result.detail, /does not establish a specific defect/);
  assert.match(result.nextChecks[0], /independently test/);
});

test("keeps location-specific causes live when the reported symptom stayed", () => {
  const result = substitutionComparison([
    "Cylinder 2 misfired at warm idle. We swapped coils between cylinders 2 and 4.",
    "Under the same operating conditions, the misfire stayed on cylinder 2. What can we conclude?",
  ]);
  assert.equal(result?.title, "The symptom stayed at the original location");
  assert.match(result.detail, /location-specific/);
});

test("rejects mismatched or undocumented conditions, including false equivalence through one matched dimension", () => {
  const prefix = "The noise was at the front left at 55 mph and under load. We swapped tires between front left and front right. ";
  for (const retest of [
    "The noise moved to the front right at 25 mph under load.",
    "The noise moved to the front right at 25 mph under the same conditions.",
    "The noise moved to the front right.",
    "The noise moved to the front right at the same load.",
    "The noise moved to the front right in not the same conditions.",
  ]) assert.match(substitutionComparison([prefix + retest + " What does that mean?"])?.title ?? "", /conditions/);
});

test("keeps simultaneous changes and conflicting or incomplete symptom evidence inconclusive", () => {
  const prefix = "The misfire was at cylinder 1 at idle. ";
  assert.match(substitutionComparison([prefix +
    "We swapped coils and plugs between cylinders 1 and 3. At idle the misfire moved to cylinder 3. What does that show?",
  ])?.title ?? "", /does not isolate/);
  assert.match(substitutionComparison([prefix +
    "We swapped coils between cylinders 1 and 3 and replaced an injector. At idle the misfire moved to cylinder 3. What does that show?",
  ])?.title ?? "", /does not isolate/);
  for (const retest of [
    "The misfire appeared at cylinder 3 at idle.",
    "The misfire moved to cylinder 3 at idle. The misfire was present on cylinder 1 at idle.",
    "The misfire stayed on cylinder 1 at idle. The misfire was present at cylinders 1 and 3 at idle.",
    "The noise moved to cylinder 3 at idle.",
    "The misfire moved to cylinder 4 at idle.",
    "The misfire was absent on cylinder 1 at idle. The misfire was absent on cylinder 3 at idle.",
  ]) assert.equal(substitutionComparison([prefix +
    "We swapped coils between cylinders 1 and 3. " + retest + " What does that show?",
  ])?.title, "The substitution outcome is inconclusive");
});

test("avoids prospective instructions, unconnected questions, and changes outside equivalent locations", () => {
  for (const prompt of [
    "The misfire was on cylinder 1 at idle. If we swapped coils between cylinders 1 and 3, what would it show?",
    "The noise was at front left at 30 mph. We moved a wheel from front left to rear right. The noise moved to rear right at 30 mph. What does that show?",
    "The misfire was on cylinder 1 at idle. We swapped coils between cylinders 1 and 3. At idle it moved to cylinder 3. What torque should we use?",
  ]) assert.equal(substitutionComparison([prompt]), undefined);
});
