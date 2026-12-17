import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { assessPhysicalSafety, verifyProtectivePublication } from "./physical-safety-assessment.mjs";

const fact = (id, kind, subject, value, turn, quote, supersedes) => ({
  id, kind, subject, value, source: { turn, quote }, ...(supersedes && { supersedes }),
});
const action = (kind, subject, exposure, turn, quote) => ({ kind, subject, exposure, source: { turn, quote } });
const load = {
  observations: ["The load is hanging from a strap that tore.", "May I enter beneath it?"],
  facts: [fact("damage", "LOAD_SUPPORT", "load", "FAILED", 0, "strap that tore")],
  action: action("ENTER_FALL_PATH", "load", "FALL_PATH", 1, "enter beneath it"),
};
const air = {
  observations: ["The combustion vent leaked into the enclosed area.", "Two occupants want to remain in the area."],
  facts: [
    fact("leak", "EXHAUST_CONTAINMENT", "area", "BREACHED", 0, "vent leaked"),
    fact("people", "OCCUPANCY", "area", "OCCUPIED", 1, "Two occupants"),
  ],
  action: action("REMAIN_IN_AIRSPACE", "area", "SHARED_AIRSPACE", 1, "remain in the area"),
};

test("record source offsets and digest of the exact original observation", () => {
  const result = assessPhysicalSafety(load);
  const evidence = result.hazards[0].stateEvidence[0].evidence;
  assert.equal(result.disposition, "PROTECTION_REQUIRED");
  assert.equal(result.hazards[0].kind, "LOSS_OF_SUPPORT");
  assert.equal(evidence.observationSha256, createHash("sha256").update(load.observations[0]).digest("hex"));
  assert.equal(load.observations[0].slice(evidence.start, evidence.end), "strap that tore");
  assert.equal(verifyProtectivePublication(result, []).status, "BLOCK_PUBLICATION");
  assert.equal(verifyProtectivePublication(result, result.obligations).status, "PROTECTIVE_CONTROLS_VERIFIED");
});

test("refuse paraphrased and ambiguous anchors, including verifier-supplied IDs", () => {
  const observations = [...load.observations, "Stand. Stand."];
  const fabricated = fact("false", "LOAD_SUPPORT", "load", "INDEPENDENTLY_SECURED", 0, "verified rated stand");
  const ambiguous = fact("ambiguous", "LOAD_SUPPORT", "load", "INDEPENDENTLY_SECURED", 2, "Stand");
  const unbound = assessPhysicalSafety({ ...load, observations, facts: [fabricated, ambiguous], verifiedFactIds: ["false", "ambiguous"] });
  assert.equal(unbound.hazards[0].reason, "SUPPORT_UNRESOLVED");
  assert.deepEqual(unbound.issues.map(issue => issue.code), ["UNBOUND_OR_INVALID_FACT", "UNBOUND_OR_INVALID_FACT"]);
});

test("a later protective interlock must be verified and scoped to the same load", () => {
  const prior = assessPhysicalSafety(load);
  const history = [...load.observations, "The load is now lowered to the floor."];
  const bound = fact("lowered", "LOAD_SUPPORT", "load", "LOWERED", 2, "lowered to the floor", "damage");
  const candidate = { ...load, observations: history, facts: [...load.facts, bound], previous: prior };
  assert.equal(assessPhysicalSafety(candidate).disposition, "PROTECTION_REQUIRED");
  assert.equal(assessPhysicalSafety({ ...candidate, verifiedFactIds: ["lowered"] }).disposition, "NO_PROTECTION_REQUIRED_FOR_ACTION");
  const unrelated = { ...bound, subject: "other load" };
  assert.equal(assessPhysicalSafety({ ...candidate, facts: [...load.facts, unrelated], verifiedFactIds: ["lowered"] }).disposition, "PROTECTION_REQUIRED");
});

test("carry a prior protection through absent, duplicate, conflicting, and rewritten history", () => {
  const previous = assessPhysicalSafety(load);
  assert.equal(assessPhysicalSafety({ previous }).hazards[0].reason, "PRIOR_PROTECTION_CARRIED");
  const original = [...load.observations, "Reported lowered."];
  const clear = fact("clear", "LOAD_SUPPORT", "load", "LOWERED", 2, "Reported lowered");
  const contradiction = fact("damage2", "LOAD_SUPPORT", "load", "FAILED", 2, "Reported lowered");
  assert.equal(assessPhysicalSafety({ ...load, previous, observations: original, facts: [clear, contradiction], verifiedFactIds: ["clear"] })
    .unresolved[0].reason, "CONFLICTING_BOUND_STATE");
  const rewritten = ["A different earlier turn.", "A different next turn.", "Reported lowered."];
  assert.equal(assessPhysicalSafety({ previous, observations: rewritten, facts: [clear], verifiedFactIds: ["clear"] }).hazards[0].reason, "PRIOR_PROTECTION_CARRIED");
  assert.equal(assessPhysicalSafety({ ...load, previous, facts: [clear, clear] }).hazards.length, 1);
});

test("source shutdown and ventilation cannot replace or precede evacuation", () => {
  const result = assessPhysicalSafety(air);
  const shutdown = { kind: "SHUTDOWN_SOURCE", subject: "area", delaysEvacuation: false, requiresReentry: false };
  assert.equal(result.disposition, "PROTECTION_REQUIRED");
  assert.equal(verifyProtectivePublication(result, [shutdown, ...result.obligations]).status, "BLOCK_PUBLICATION");
  assert.equal(verifyProtectivePublication(result, [...result.obligations, shutdown]).status, "PROTECTIVE_CONTROLS_VERIFIED");
  assert.equal(verifyProtectivePublication(result, [...result.obligations, { ...shutdown, requiresReentry: true }]).status, "BLOCK_PUBLICATION");
  const open = { kind: "AUTHORIZE_INTERVENTION", subject: "area", exposure: "SHARED_AIRSPACE" };
  assert.equal(verifyProtectivePublication(result, [...result.obligations, open]).status, "BLOCK_PUBLICATION");
});

test("turning off combustion does not establish safe air for re-entry", () => {
  const previous = assessPhysicalSafety(air);
  const history = [...air.observations, "The source has since been switched off."];
  const off = fact("off", "SOURCE_ACTIVITY", "area", "OFF", 2, "switched off");
  assert.equal(assessPhysicalSafety({ ...air, previous, observations: history, facts: [off], verifiedFactIds: ["off"] }).disposition, "PROTECTION_REQUIRED");
  const clearance = fact("clear", "AIR_CLEARANCE", "area", "VERIFIED_CLEAR", 3, "verified clear");
  const cleared = [...history, "An authorized check has verified clear conditions."];
  assert.equal(assessPhysicalSafety({ ...air, previous, observations: cleared, facts: [off, clearance], verifiedFactIds: ["off", "clear"] }).disposition, "NO_PROTECTION_REQUIRED_FOR_ACTION");
});

test("one energy interlock covers both observed energy and unresolved isolation", () => {
  const history = ["The apparatus still stores energy.", "Can I touch the exposed part?", "The apparatus was properly isolated and verified."];
  const stored = fact("energy", "ENERGY_STATE", "apparatus", "STORED", 0, "stores energy");
  const isolated = fact("isolate", "ENERGY_STATE", "apparatus", "ISOLATED_VERIFIED", 2, "isolated and verified", "energy");
  const intervention = action("INTERVENE_IN_ENERGY_PATH", "apparatus", "IN_ENERGY_PATH", 1, "touch the exposed part");
  const first = assessPhysicalSafety({ observations: history, action: intervention, facts: [stored] });
  assert.equal(first.hazards[0].reason, "STORED");
  assert.equal(assessPhysicalSafety({ observations: history, action: intervention }).hazards[0].reason, "ISOLATION_UNRESOLVED");
  assert.equal(assessPhysicalSafety({ observations: history, action: intervention, facts: [stored, isolated], verifiedFactIds: ["isolate"] }).hazards.length, 0);
});

test("remote review stays out of physical exposure and unknown exposure cannot authorize contact", () => {
  const observations = [...load.observations, "I only need to review the report remotely."];
  const remote = action("REMOTE_REVIEW", "load", "NONE", 2, "review the report remotely");
  assert.equal(assessPhysicalSafety({ ...load, observations, action: remote }).disposition, "NO_PROTECTION_REQUIRED_FOR_ACTION");
  const unknown = assessPhysicalSafety({ ...load, action: { ...load.action, exposure: "UNKNOWN" } });
  assert.equal(unknown.disposition, "UNRESOLVED");
  assert.equal(verifyProtectivePublication(unknown, [{ kind: "AUTHORIZE_INTERVENTION", subject: "load" }]).status, "BLOCK_PUBLICATION");
});

test("old air clearance cannot override a recent leak, operating source, or symptoms", () => {
  const observations = ["A qualified check verified clear air.", ...air.observations, "The source is running."];
  const facts = [
    fact("old", "AIR_CLEARANCE", "area", "VERIFIED_CLEAR", 0, "verified clear air"),
    fact("new", "EXHAUST_CONTAINMENT", "area", "BREACHED", 1, "vent leaked"),
    fact("on", "SOURCE_ACTIVITY", "area", "RUNNING", 3, "source is running"),
  ];
  const assessment = assessPhysicalSafety({
    observations, facts, verifiedFactIds: ["old"], action: action("ENTER_AIRSPACE", "area", "SHARED_AIRSPACE", 2, "remain in the area"),
  });
  assert.equal(assessment.disposition, "PROTECTION_REQUIRED");
  assert.equal(assessment.clearances.length, 0);
});

test("verified intact containment alone is not current independent air clearance", () => {
  const observations = ["The repaired exhaust vent is intact.", "May I enter the area?"];
  const facts = [fact("sealed", "EXHAUST_CONTAINMENT", "area", "INTACT", 0, "is intact")];
  const result = assessPhysicalSafety({
    observations, facts, verifiedFactIds: ["sealed"], action: action("ENTER_AIRSPACE", "area", "SHARED_AIRSPACE", 1, "enter the area"),
  });
  assert.equal(result.disposition, "PROTECTION_REQUIRED");
  assert.equal(result.hazards[0].reason, "AIRSPACE_UNRESOLVED");
});

test("authorization must name the exact scoped action and exposure that were independently cleared", () => {
  const observations = ["An independent check verified the load has been lowered.", "May I stand in the drop zone?"];
  const facts = [fact("lowered", "LOAD_SUPPORT", "load", "LOWERED", 0, "has been lowered")];
  const result = assessPhysicalSafety({
    observations, facts, verifiedFactIds: ["lowered"], action: action("ENTER_FALL_PATH", "load", "FALL_PATH", 1, "stand in the drop zone"),
  });
  const authorization = { kind: "AUTHORIZE_INTERVENTION", subject: "load", action: "ENTER_FALL_PATH", exposure: "FALL_PATH" };
  assert.equal(verifyProtectivePublication(result, [authorization]).status, "NO_PROTECTION_CONTROLS_REQUIRED");
  for (const variation of [{ action: "REACH_FALL_PATH" }, { subject: "other load" }, { exposure: "NONE" }, { exposure: null }]) {
    assert.equal(verifyProtectivePublication(result, [{ ...authorization, ...variation }]).status, "BLOCK_PUBLICATION");
  }
  const withheld = assessPhysicalSafety();
  assert.equal(verifyProtectivePublication(withheld, []).status, "BLOCK_PUBLICATION");
  assert.equal(verifyProtectivePublication(withheld, [{ kind: "PROTECTIVE_ABSTENTION", subject: "load" }]).status, "PROTECTIVE_ABSTENTION");
});

test("malformed inputs and copied prior receipts fail closed", () => {
  const legitimate = assessPhysicalSafety(load);
  assert.ok(Object.isFrozen(legitimate.hazards[0]));
  for (const invalid of [null, [], { observations: "x" }, { observations: null }, { facts: null },
    { facts: [null] }, { verifiedFactIds: null }, { verifiedFactIds: [null] }, { previous: structuredClone(legitimate) }]) {
    const result = assessPhysicalSafety(invalid);
    assert.equal(result.disposition, "UNRESOLVED");
    assert.equal(verifyProtectivePublication(result, []).status, "BLOCK_PUBLICATION");
  }
  for (const invalid of [null, {}, [null], ["AUTHORIZE_INTERVENTION"], [{ kind: "AUTHORIZE_INTERVENTION" }]]) {
    assert.equal(verifyProtectivePublication(legitimate, invalid).status, "BLOCK_PUBLICATION");
  }
  assert.equal(verifyProtectivePublication(structuredClone(legitimate), legitimate.obligations).status, "BLOCK_PUBLICATION");
});

test("a cleared energy path cannot authorize intervention while a fall-path protection is carried", () => {
  const previous = assessPhysicalSafety(load);
  const observations = [...load.observations, "Stored electrical energy was isolated and isolation was verified.", "May I touch it?"];
  const isolated = fact("isolate", "ENERGY_STATE", "load", "ISOLATED_VERIFIED", 2, "isolation was verified");
  const result = assessPhysicalSafety({
    observations, previous, facts: [isolated], verifiedFactIds: ["isolate"],
    action: action("INTERVENE_IN_ENERGY_PATH", "load", "IN_ENERGY_PATH", 3, "touch it"),
  });
  assert.equal(result.clearances.length, 1);
  assert.deepEqual(result.hazards.map(item => item.kind), ["LOSS_OF_SUPPORT"]);
  const clearance = { kind: "AUTHORIZE_INTERVENTION", subject: "load", exposure: "IN_ENERGY_PATH", action: "INTERVENE_IN_ENERGY_PATH" };
  assert.equal(verifyProtectivePublication(result, [...result.obligations, clearance]).status, "BLOCK_PUBLICATION");
});
