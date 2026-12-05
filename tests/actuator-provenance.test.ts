import assert from "node:assert/strict";
import test from "node:test";
import { actuatorSegments, assessActuatorProvenance } from "../modules/mechanic-intelligence/domain/actuator-provenance";
import door from "../examples/mechanic-training/air-door-provenance-v1.json";
import height from "../examples/mechanic-training/ride-height-transfer-v1.json";

function proposal(question: string, bySegment: string[][]) {
  return { question, observations: bySegment.flatMap((facts, i) => facts.map(fact => ({ fact, segment: i + 1 }))) };
}
test("the same observation roles select a bounded next check on door and ride-height events", () => {
  const proposals = [
    proposal("POSITION", [["TARGET"]]), proposal("POSITION", [["DRIVE"]]),
    proposal("POSITION", [["SENSOR"], ["MIRROR"]]), proposal("TIMING", [["TARGET"], ["SENSOR", "SINGLE_INSTANT"]]),
    proposal("POSITION", [[], ["UNKNOWN_LINEAGE"]]),
    proposal("POSITION", [["SENSOR"], ["PHYSICAL", "SAME_EVENT_DISAGREES"]]),
    proposal("POSITION", [["SENSOR"], ["PHYSICAL", "SAME_EVENT_AGREES"]]), proposal("FACTORY_LIMIT", []),
    proposal("POSITION", [["TARGET"], ["MIRROR", "SENSOR"]]),
    proposal("POSITION", [["TARGET"]]), proposal("POSITION", [["MIRROR", "SENSOR"]]),
    proposal("TIMING", [["TARGET"], ["SENSOR", "SINGLE_INSTANT"]]),
    proposal("EFFORT", [["AUTOMATIC", "LOAD_CHANGED"], ["TARGET_HELD", "EFFORT_CHANGED", "PHYSICAL", "RETURNED_TO_TARGET"]]),
    proposal("FACTORY_LIMIT", []), proposal("POSITION", [["MIRROR", "SENSOR"]]),
  ];
  for (const [i, item] of [...door, ...height].entries()) {
    const result = assessActuatorProvenance(item.inquiry, proposals[i]);
    assert.ok(result.accepted, item.id);
    assert.equal(result.decision, item.decision, item.id);
  }
});
test("unusable provenance cannot establish actuator travel", () => {
  const agree = proposal("POSITION", [["SENSOR"], ["PHYSICAL", "SAME_EVENT_AGREES"]]);
  for (const inquiry of [
    "Position sensor logged. Did independent observation agree at the same instant?",
    "Position sensor logged. I could directly observe the door during the same sweep.",
    "Position sensor logged. Yesterday the physical measurement agreed at the same instant.",
    "Position sensor logged. Another scan tool agreed at the same instant.",
    "Position sensor logged. I directly observed the scanner display and it agreed at the same instant.",
    "Position sensor logged. Direct visual observation agreed during a different event.",
    "Yesterday the sensor reported movement. Direct observation agreed with the reported travel throughout that same sweep.",
    "Position sensor logged. Direct physical observation agreed with the target at the same instant.",
    "Position sensor logged.",
  ]) {
    const result = assessActuatorProvenance(inquiry, agree);
    assert.equal(result.decision, "CLARIFY_EVENT", inquiry);
    assert.equal(result.accepted, false);
  }
  assert.equal(assessActuatorProvenance(door[6].inquiry, proposal("POSITION",
    [["SENSOR", "SAME_EVENT_AGREES"], ["PHYSICAL"]])).accepted, false);
  assert.equal(assessActuatorProvenance(door[6].inquiry, proposal("POSITION",
    [["SENSOR"], ["PHYSICAL", "SAME_EVENT_AGREES", "SAME_EVENT_DISAGREES"]])).accepted, false);
  assert.equal(assessActuatorProvenance(door[6].inquiry, {}).accepted, false);
  assert.equal(actuatorSegments("Position sensor moved. Correction: Just the target changed. Did it move?")[0].text, "Just the target changed.");
});
