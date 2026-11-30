import assert from "node:assert/strict";
import test from "node:test";
import { canApproveRecoveryCase, normalizeApprovalRationale, normalizeRecoveryDecision } from "../modules/demand-recovery/domain/recovery-approval-policy";

test("only explicit organization approver roles can approve recovery cases", () => {
  assert.equal(canApproveRecoveryCase("OWNER"), true);
  assert.equal(canApproveRecoveryCase("admin"), true);
  assert.equal(canApproveRecoveryCase("APPROVER"), true);
  assert.equal(canApproveRecoveryCase("DEVELOPER"), false);
});

test("approval input is bounded and explicit", () => {
  assert.equal(normalizeRecoveryDecision("APPROVED"), "APPROVED");
  assert.equal(normalizeRecoveryDecision("EXECUTE"), null);
  assert.equal(normalizeApprovalRationale("  reviewed  "), "reviewed");
  assert.equal(normalizeApprovalRationale("x".repeat(501)), undefined);
});
