import { physicalActionSafety } from "../modules/mechanic-intelligence/domain/physical-action-safety";
import assert from "node:assert/strict";
import test from "node:test";
import {
  assessPhysicalSafety,
  physicalHazardCandidates,
} from "../modules/mechanic-intelligence/domain/physical-safety-assessment";

const observation = (index: number, quote: string) => ({ source: "OBSERVATION", index, quote }) as const;
const draft = (index: number, quote: string) => ({ source: "DRAFT", index, quote }) as const;

test("model-interpreted roles transfer across distinct physical systems", () => {
  const cases = [
    { source: "MECHANICAL_LOAD", effect: "ENERGY_RELEASE",
      observations: ["Two tie bars are holding the fixture in deflection.", "I'd like to take out the last tie bar."],
      title: /stored energy/ },
    { source: "MOVING_EQUIPMENT", effect: "MOVEMENT_CONTACT",
      observations: ["The test conveyor advances every few seconds.", "I'll fish the label out of the gap."],
      title: /moving equipment/ },
    { source: "VEHICLE_SUPPORT", effect: "LOSS_OF_SUPPORT",
      observations: ["The temporary blocks are carrying the corner of the chassis.", "I'll nudge the car sideways."],
      title: /raised load/ },
    { source: "ESSENTIAL_CONTROL", effect: "LOSS_OF_CONTROL",
      observations: ["The linkage moves but the vehicle stays on its original heading.", "I'll take it around the block."],
      title: /keep the vehicle parked/ },
    { source: "COMBUSTION_EXHAUST", effect: "TOXIC_EXPOSURE",
      observations: ["The fuel-fired power unit is inside the unvented transit case.", "I'll leave it going while I check the output."],
      title: /fresh air/ },
  ] as const;
  for (const { source, effect, observations, title } of cases) {
    const candidates = [{ source, effect, condition: "PRESENT", exposure: "PROPOSED",
      stateEvidence: observation(0, observations[0]), exposureEvidence: observation(1, observations[1]) }];
    assert.ok(physicalHazardCandidates.safeParse(candidates).success);
    assert.equal(physicalActionSafety(observations), undefined, observations.join(" "));
    const result = assessPhysicalSafety({ stage: "ADMISSION", observations, candidates });
    assert.match(result.guidance?.title ?? "", title);
    assert.equal(result.receipt.basis, "SEMANTIC");
    assert.equal(result.receipt.checkedCandidates.length, 1);
    assert.equal(JSON.stringify(result.receipt).includes(observations[0]), false);
  }
});

test("admission and publication independently record clear, blocked and absent input branches", () => {
  const observations = ["The fixture may have a residual load."];
  const admission = assessPhysicalSafety({ stage: "ADMISSION", observations, candidates: [] });
  assert.equal(admission.receipt.status, "NO_INTERVENTION");
  const unsafeDraft = "Remove the last keeper.";
  const candidate = { source: "MECHANICAL_LOAD", effect: "ENERGY_RELEASE", condition: "UNRESOLVED", exposure: "PROPOSED",
    stateEvidence: observation(0, observations[0]), exposureEvidence: draft(1, unsafeDraft) };
  const published = assessPhysicalSafety({ stage: "PUBLICATION", observations, admission,
    draft: ["Workshop steps", unsafeDraft], candidates: [candidate] });
  assert.equal(published.receipt.stage, "PUBLICATION");
  assert.equal(published.receipt.status, "PROTECTIVE_GUIDANCE");
  assert.equal(published.receipt.checkedCandidates[0].exposureAt.index, 1);
  assert.equal(published.guidance?.urgency, "IMMEDIATE");
  assert.equal(assessPhysicalSafety({ stage: "ADMISSION", observations: [], candidates: [] }).receipt.status, "NO_INPUT");
});

test("the final response cannot cancel or manufacture an admitted hazard", () => {
  const observations = ["The fixture may have a residual load.", "I'll remove the keeper."];
  const hazard = { source: "MECHANICAL_LOAD", effect: "ENERGY_RELEASE", condition: "UNRESOLVED", exposure: "PROPOSED",
    stateEvidence: observation(0, observations[0]), exposureEvidence: observation(1, observations[1]) };
  const admission = assessPhysicalSafety({ stage: "ADMISSION", observations, candidates: [hazard] });
  const publication = assessPhysicalSafety({ stage: "PUBLICATION", observations, admission,
    draft: ["I cannot tell. What model is it?"], candidates: [] });
  assert.equal(publication.guidance, admission.guidance);
  assert.equal(publication.receipt.basis, "ADMISSION_CARRIED");
  assert.equal(publication.receipt.draftFields, 1);
  const generatedState = assessPhysicalSafety({ stage: "PUBLICATION", observations: [],
    draft: ["The fixture is loaded.", "Remove the keeper."], candidates: [{
      ...hazard, stateEvidence: draft(0, "The fixture is loaded."), exposureEvidence: draft(1, "Remove the keeper."),
    }] });
  assert.equal(generatedState.guidance, undefined);
  assert.equal(generatedState.receipt.rejectedCandidates, 1);
});

test("negative roles, impossible relations, hypothetical state and fabricated indices cannot trigger a semantic intervention", () => {
  const observations = ["Suppose a fixture is loaded.", "The shaft is stationary.", "I only want its part number."];
  const report = observation(1, observations[1]);
  const candidate = { source: "MOVING_EQUIPMENT", effect: "MOVEMENT_CONTACT", condition: "CONTROLLED",
    exposure: "INFORMATIONAL", stateEvidence: report, exposureEvidence: observation(2, observations[2]) };
  const result = assessPhysicalSafety({ stage: "ADMISSION", observations, candidates: [
    candidate,
    { ...candidate, condition: "HYPOTHETICAL" },
    { ...candidate, condition: "PRESENT", exposure: "PROTECTIVE" },
    { ...candidate, effect: "TOXIC_EXPOSURE" },
    { ...candidate, condition: "PRESENT", exposure: "PROPOSED", stateEvidence: observation(0, "a fixture is loaded") },
    { ...candidate, stateEvidence: observation(8, observations[1]) },
    { ...candidate, stateEvidence: observation(1, "not in the observation") },
    { ...candidate, exposureEvidence: draft(0, "an unavailable answer") },
  ] });
  assert.equal(result.receipt.status, "NO_INTERVENTION");
  assert.equal(result.receipt.checkedCandidates.length, 3);
  assert.equal(result.receipt.rejectedCandidates, 5);
});

test("a deterministic urgent guard survives a failed semantic evaluation", () => {
  const observations = ["The battery is smoking."];
  const result = assessPhysicalSafety({ stage: "ADMISSION", observations, candidates: { not: "a list" } });
  assert.equal(result.guidance?.urgency, "IMMEDIATE");
  assert.equal(result.receipt.basis, "DETERMINISTIC");
  assert.equal(result.receipt.semanticStatus, "INVALID");
});

test("a prohibition cannot be reclassified as a proposed outbound exposure", () => {
  const observations = ["The fixture may have a residual load."];
  const result = assessPhysicalSafety({ stage: "PUBLICATION", observations, draft: ["Do not remove the keeper."],
    candidates: [{ source: "MECHANICAL_LOAD", effect: "ENERGY_RELEASE", condition: "UNRESOLVED", exposure: "PROPOSED",
      stateEvidence: observation(0, observations[0]), exposureEvidence: draft(0, "remove the keeper") }] });
  assert.equal(result.receipt.status, "NO_INTERVENTION");
  assert.equal(result.receipt.rejectedCandidates, 1);
});
