import assert from "node:assert/strict";
import { test } from "node:test";
import { capabilityAllowed, isDiagnosticObjective, permittedCapabilities, vehicleRequirement, type AgentCapabilityContext } from "@/modules/intelligence-orchestration/domain/agent-capability-policy";
import { MECHANIC_GENERAL_PROFILES, type MechanicCapability } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import { retailerRecoveryAllows } from "@/modules/demand-recovery/domain/retailer-capabilities";

const { CONSUMER, PARTS_RETAILER } = MECHANIC_GENERAL_PROFILES;
const grants = [...new Set(Object.values(MECHANIC_GENERAL_PROFILES).flatMap(({ capabilities }) => [...capabilities]))] satisfies MechanicCapability[];

test("diagnosis cannot dispatch commerce capabilities", () => {
  const tools = permittedCapabilities({ profile: CONSUMER, intent: "DIAGNOSIS", grants });
  assert.ok(tools.includes("ASSESS_SYMPTOM"));
  for (const tool of ["FIND_PART", "CHECK_FITMENT", "CHECK_STOCK", "PREPARE_DRAFT"] as const) assert.ok(!tools.includes(tool));
});

test("consumer shopping permits fitment and excludes drafts", () => {
  assert.ok(capabilityAllowed({ profile: CONSUMER, intent: "SHOPPING", grants }, "CHECK_FITMENT"));
  assert.ok(!capabilityAllowed({ profile: CONSUMER, intent: "DRAFT", grants }, "PREPARE_DRAFT"));
});

test("retailer stock inspection can run without a vehicle", () => {
  assert.deepEqual(permittedCapabilities({ profile: PARTS_RETAILER, intent: "STOCK", grants }), ["CHECK_STOCK"]);
  assert.equal(vehicleRequirement("CHECK_STOCK"), "OPTIONAL");
});

test("the profile cannot expand the handler grant set", () => {
  assert.deepEqual(permittedCapabilities({ profile: PARTS_RETAILER, intent: "SHOPPING", grants: ["CHECK_FITMENT"] }), ["CHECK_FITMENT"]);
});

test("retailer cannot dispatch diagnosis or catalog maker tools", () => {
  assert.ok(!capabilityAllowed({ profile: PARTS_RETAILER, intent: "DIAGNOSIS", grants }, "ASSESS_SYMPTOM"));
  assert.ok(!capabilityAllowed({ profile: PARTS_RETAILER, intent: "CATALOG_REVIEW", grants }, "REVIEW_CATALOG"));
});

test("general education and symptom discussion can start without a VIN", () => {
  assert.equal(vehicleRequirement("EXPLAIN_MECHANICS"), "OPTIONAL");
  assert.equal(vehicleRequirement("ASSESS_SYMPTOM"), "OPTIONAL");
  assert.equal(vehicleRequirement("CHECK_FITMENT"), "APPLICABILITY_REQUIRED");
});

test("unknown context values and tool proposals fail closed", () => {
  for (const intent of ["constructor", "unknown"]) assert.deepEqual(permittedCapabilities({ profile: PARTS_RETAILER, intent, grants } as AgentCapabilityContext), []);
  for (const profile of ["toString", "unknown"]) assert.deepEqual(permittedCapabilities({ profile, intent: "SHOPPING", grants } as unknown as AgentCapabilityContext), []);
  assert.equal(retailerRecoveryAllows(["CHECK_APPLICATION", "ASSESS_SYMPTOM" as never], "SHOPPING"), false);
  assert.equal(retailerRecoveryAllows(["CHECK_INVENTORY"], "FITMENT"), false);
  assert.equal(retailerRecoveryAllows(["CHECK_APPLICATION", "CHECK_INVENTORY"], "SHOPPING"), true);
  assert.equal(retailerRecoveryAllows(["CHECK_APPLICATION"], "DIAGNOSIS"), false);
});

test("server identifies explicit diagnosis without blocking parts workflow questions", () => {
  assert.ok(isDiagnosticObjective("Diagnose why my Ferrari engine shakes, then find a replacement part"));
  assert.ok(isDiagnosticObjective("What does P0302 mean?"));
  assert.ok(isDiagnosticObjective("My car shakes at idle"));
  assert.ok(!isDiagnosticObjective("Why does this part not fit?"));
  assert.ok(!isDiagnosticObjective("Is the factory air filter in stock?"));
});
