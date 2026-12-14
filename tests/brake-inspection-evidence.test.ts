import assert from "node:assert/strict";
import test from "node:test";
import { reviewBrakeInspectionEvidence as review, type BrakeInspectionRecord } from "../modules/mechanic-intelligence/domain/brake-inspection-evidence";

const pin = {vehicleId: "fixture", configurationRevision: 2};
const vehicle = {...pin, category: "MOTOR_VEHICLE", serviceBrake: "HYDRAULIC", gvwrLb: 10000, inUse: true} as const;
const check = (record: BrakeInspectionRecord) => review({vehicle, record, safety: "UNDETERMINED"});
const force = {unit: "N", axle: "FRONT", captureId: "same-run", independentlyReviewed: true} as const;
const axle = {...pin, kind: "AXLE_FORCE", equipment: "ROLLER", inspectedTireInflation: true,
  equipmentProcedureVerified: true, equalizationCapable: true, documentedVarianceBasis: "HIGHER_WHEEL_FORCE",
  left: {...force, side: "LEFT", value: 2000, reference: "roller report left"},
  right: {...force, side: "RIGHT", value: 1600, reference: "roller report right"}} as const;

test("compares same-capture left and right force at the documented analyzer boundary", t => {
  const exact = check(axle);
  assert.equal(exact.status, "COMPARED");
  assert.deepEqual(exact.comparison, {value: 20, limit: 20, unit: "%"});
  assert.equal(exact.disposition, "WITHIN_CRITERION");
  assert.equal(exact.scopeOfConclusion, "RECORDED_CRITERION_ONLY");
  const outside = check({...axle, right: {...axle.right, value: 1599}});
  assert.equal(outside.status, "COMPARED");
  assert.equal(outside.disposition, "OUTSIDE_CRITERION");
  assert.deepEqual(outside.scope, {axle: "FRONT", lowerForceSide: "RIGHT"});
  assert.match(outside.nextEvidence.join(" "), /hydraulic pressure and friction/);
  t.diagnostic(JSON.stringify(outside));
});

test("withholds axle comparisons when equipment, readings, conditions or provenance are inapplicable", () => {
  for (const record of [
    {...axle, right: {...axle.right, axle: "REAR"}},
    {...axle, right: {...axle.right, side: "LEFT"}},
    {...axle, right: {...axle.right, captureId: "other-run"}},
    {...axle, right: {...axle.right, unit: "lbf"}},
    {...axle, left: {...axle.left, value: 0}, right: {...axle.right, value: 0}},
    {...axle, left: {...axle.left, independentlyReviewed: false}},
    {...axle, equalizationCapable: false},
    {...axle, documentedVarianceBasis: "UNKNOWN"},
    {...axle, inspectedTireInflation: false},
    {...axle, configurationRevision: 1},
  ] as const) assert.equal(check(record).status, "MISSING_EVIDENCE");
});

test("honors federal scope and preserves urgent safety priority", () => {
  for (const changed of [{gvwrLb: 10001}, {serviceBrake: "AIR"}, {category: "TRAILER"}, {category: "MOTORCYCLE"}, {inUse: false}] as const) {
    assert.equal(review({vehicle: {...vehicle, ...changed}, record: axle, safety: "UNDETERMINED"}).status, "OUT_OF_SCOPE");
  }
  assert.equal(review({vehicle: {...vehicle, gvwrLb: undefined}, record: axle, safety: "UNDETERMINED"}).status, "MISSING_EVIDENCE");
  assert.deepEqual(review({vehicle, record: axle, safety: "IMMEDIATE"}), {status: "SAFETY_FIRST"});
});

const part = {position: "left-front", installedPartId: "fixture-disc"};
const reading = {unit: "mm", independentlyReviewed: true, reference: "inspection record"} as const;
const rotor = {...pin, kind: "DISC_OR_DRUM", part: {...part, kind: "ROTOR"},
  measurement: {...reading, ...part, kind: "ROTOR", measurement: "MINIMUM_THICKNESS", value: 25.4},
  embossing: "PRESENT", limit: {...pin, ...reading, ...part, kind: "ROTOR", measurement: "MINIMUM_THICKNESS",
    unit: "in", value: 1, origin: "EMBOSSED", reference: "installed mark photo"}} as const;

test("uses the installed rotor's marking or the manufacturer limit for an unmarked component", () => {
  assert.match(JSON.stringify(check(rotor)), /WITHIN_CRITERION/);
  assert.match(JSON.stringify(check({...rotor, measurement: {...rotor.measurement, value: 25.39}})), /OUTSIDE_CRITERION/);
  assert.match(JSON.stringify(check({...rotor, embossing:"ABSENT", limit: {...rotor.limit, origin:"MANUFACTURER"}})), /WITHIN_CRITERION/);
  for (const record of [
    {...rotor, limit: undefined},
    {...rotor, limit: {...rotor.limit, installedPartId: "wrong-disc"}},
    {...rotor, limit: {...rotor.limit, origin: "MANUFACTURER"}},
    {...rotor, embossing: "UNCONFIRMED"},
  ] as const) assert.equal(check(record).status, "MISSING_EVIDENCE");
  const drum = {...rotor, part: {...part, kind: "DRUM"},
    measurement: {...rotor.measurement, kind: "DRUM", measurement: "MAXIMUM_DIAMETER", value: 25.41},
    limit: {...rotor.limit, kind: "DRUM", measurement: "MAXIMUM_DIAMETER"}} as const;
  assert.match(JSON.stringify(check(drum)), /OUTSIDE_CRITERION/);
});

test("compares bonded and riveted friction material against the correct reference surfaces", () => {
  const lining = {...pin, kind: "FRICTION_MATERIAL", part,
    measurement: {...reading, ...part, attachment: "BONDED", thinnestPoint: true,
      referenceSurface: "SHOE_OR_PAD_PLATE", unit: "in", value: 0.03125}} as const;
  const result = check(lining);
  assert.equal(result.status, "COMPARED");
  assert.equal(result.disposition, "WITHIN_CRITERION");
  assert.equal(result.source.clause, "§ 570.5(g)");
  assert.match(result.nextEvidence.join(" "), /attachment and cracking/);
  assert.equal(check({...lining, measurement: {...lining.measurement, thinnestPoint: false}}).status, "MISSING_EVIDENCE");
  assert.match(JSON.stringify(check({...lining, measurement: {...reading, ...part, attachment: "RIVETED",
    referenceSurface: "RIVET_HEAD", value: 0.7}})), /OUTSIDE_CRITERION/);
});
