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

test("binds joined reports, numbered recipients, directional shorthand and an exchanged article", () => {
  for (const turns of [
    ["A vibration came from LF at 62 mph, we swapped the wheel assemblies between LF and RF, and the vibration shifted to RF at 62 mph. What does that mean?"],
    ["Originally the rattle was at station 3 at idle, then we swapped the bushings between stations 3 and 6, after the swap the rattle moved to the new location at idle. What does this indicate?"],
    ["The whine came from the rear left at 42 mph. We swapped the hub modules side to side.", "It moved to the opposite side at 42 mph. What does this show?"],
    ["The fault was on channel 4 under load. We swapped probes between channels 4 and 7.", "Under the same operating conditions the fault followed the probe. What does this mean?"],
  ]) assert.equal(substitutionComparison(turns)?.title, "The symptom followed the moved component", turns.join(" "));
});

test("separates continued localization from an attested absence at retest", () => {
  const setup = "The rattle came from the front left at 44 mph. We swapped wheel assemblies between left and right front. ";
  assert.match(substitutionComparison([setup +
    "At 44 mph the rattle stayed at the old location. What does that tell us?",
  ])?.title ?? "", /stayed/);
  for (const outcome of [
    "At 44 mph the rattle disappeared.",
    "At 44 mph the rattle was absent on the front left. The rattle was absent on the front right.",
  ]) assert.match(substitutionComparison([setup + outcome + " What does that tell us?"])?.title ?? "", /was not reproduced/);
  assert.match(substitutionComparison([setup + "The rattle was absent at 25 mph. What does this indicate?"])?.title ?? "", /conditions/);
});

test("a separate vehicle or wrong scope is not a transferable retest", () => {
  const setup = "The noise was on the left front at 32 mph, then we moved a wheel from left front to right front. ";
  assert.match(substitutionComparison([setup +
    "On another vehicle at 32 mph the noise moved to the right front. What does this indicate?",
  ])?.title ?? "", /does not link/);
  assert.match(substitutionComparison([setup +
    "The noise moved to the rear right at 32 mph. What does this indicate?",
  ])?.title ?? "", /inconclusive/);
});

test("a possessive transfer preserves baseline qualifiers across clause boundaries", () => {
  const setup = "On a cold rig, the fault was at station 4. We moved its probe to station 8. ";
  const result = substitutionComparison([setup, "At the same load station 4 shows the fault but station 8 does not. What does that suggest?"]);
  assert.match(result?.title ?? "", /original location/);
  assert.match(result?.detail ?? "", /temperature/);
  assert.equal(substitutionComparison(["The fault was at station 4. Another station was checked. We moved its probe to station 8. The fault stayed at station 4. What does that suggest?"]), undefined);
});

test("coordinated observations distinguish intermittent signal loss and audible symptoms at each site", () => {
  const signalSetup = "Under load, channel 2 intermittently lost signal. We swapped probes between channels 2 and 6.";
  const signal = substitutionComparison([signalSetup,
    "Under the same load channel 6 reports intermittent signal loss while channel 2 signal remained present. What does this indicate?"]);
  assert.match(signal?.title ?? "", /followed the moved component/);
  const audibleSetup = "At 33 mph I heard a chirp at the front left while the front right stayed quiet. We swapped wheels between front left and front right.";
  const audible = substitutionComparison([audibleSetup,
    "At 33 mph I heard the chirp at the front left but the front right stayed quiet. What does this show?"]);
  assert.match(audible?.title ?? "", /stayed at the original location/);
  assert.notEqual(substitutionComparison([audibleSetup,
    "At 33 mph the front-left chirp was not audible while the front right chirp was not audible. What does that show?"])?.title,
  "The symptom stayed at the original location");
});

test("one recorded site produces a specific evidence gap, and a planned swap is not an intervention", () => {
  const baseline = "Under load, channel 2 intermittently lost signal.";
  const observation = "Under the same load channel 6 reports intermittent signal loss. What does this indicate?";
  const incomplete = substitutionComparison([baseline, "We swapped probes between channels 2 and 6.", observation]);
  assert.match(incomplete?.title ?? "", /inconclusive/);
  assert.match(incomplete?.nextChecks[0] ?? "", /original site/);
  assert.equal(substitutionComparison([baseline, "We intended to swap probes between channels 2 and 6.", observation]), undefined);
});

test("simultaneous readings are observations, not additional changes", () => {
  const prefix = "The chirp was at the front left at 33 mph. We swapped the wheels between front left and front right.";
  const result = substitutionComparison([prefix,
    "At 33 mph we simultaneously heard the chirp at the front right while the front left stayed quiet. What does this indicate?"]);
  assert.match(result?.title ?? "", /followed the moved component/);
  const confounded = substitutionComparison([prefix,
    "We adjusted the mounting at the same time. At 33 mph we heard the chirp at the front right while the front left stayed quiet. What does this indicate?"]);
  assert.match(confounded?.title ?? "", /does not isolate/);
});
