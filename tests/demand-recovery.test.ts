import assert from "node:assert/strict";
import test from "node:test";
import { DEMAND_RECOVERY_DEMO, evaluateDemandRecovery } from "@/modules/demand-recovery/domain/recovery-decision";

test("factory VIN identity alone asks for current configuration and prepares no action", () => {
  const decision = evaluateDemandRecovery("FACTORY_VIN_ONLY");

  assert.equal(decision.disposition, "NEEDS_CLARIFICATION");
  assert.deepEqual(decision.vehicle.unresolvedAttributes, ["current intake configuration"]);
  assert.equal(decision.questions.length, 1);
  assert.equal(decision.preparedAction, null);
});

test("confirmed history can prepare a review-only draft without inventing commercial facts", () => {
  const decision = evaluateDemandRecovery("CONFIRMED_VEHICLE_HISTORY");

  assert.equal(decision.disposition, "READY_FOR_REVIEW");
  assert.equal(decision.preparedAction?.status, "REQUIRES_HUMAN_APPROVAL");
  assert.equal(decision.preparedAction?.lineItems[0].quantity, 2);
  assert.equal(decision.preparedAction?.lineItems[0].price, null);
  assert.equal(decision.candidate.partNumber, null);
  assert.equal(decision.candidate.availability, "DEMONSTRATION_ONLY");
});

test("the worked case is explicitly synthetic and does not imply private VIN access", () => {
  const decision = evaluateDemandRecovery("CONFIRMED_VEHICLE_HISTORY");

  assert.equal(DEMAND_RECOVERY_DEMO.vehicle.vin, "ZFFEW59A080159742");
  assert.match(decision.disclosure, /explicitly synthetic/i);
  assert.doesNotMatch(decision.disclosure, /verified supplier|completed transaction|revenue lift/i);
  assert.ok(decision.evidence.some((item) => item.kind === "CONFIRMED_CONFIGURATION" && item.status === "DEMONSTRATION"));
});
