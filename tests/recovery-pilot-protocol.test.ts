import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isPilotCohortAssignmentAllowed, isPilotProtocolActive, nextPilotProtocolStatus, parsePilotProtocol } from "../modules/demand-recovery/domain/pilot-protocol";

test("pilot protocols require bounded scope, dates, and sample thresholds", () => {
  const now = new Date("2026-12-01T12:00:00.000Z");
  const parsed = parsePilotProtocol({ action: "MARK_READY", name: "Air filter recovery", productFamily: "Engine air filters", eligibilityDefinition: "Unresolved fitment requests for supported Ferrari F430 configurations.", minimumCompletedOutcomes: 30, startsAt: "2026-12-02", endsAt: "2027-01-02" }, now);
  assert.equal(parsed?.action, "MARK_READY");
  assert.equal(parsed && "assignmentMethod" in parsed ? parsed.assignmentMethod : null, "PARTNER_ASSIGNED");
  assert.equal(parsePilotProtocol({ ...(parsed ?? {}), action: "MARK_READY", minimumCompletedOutcomes: 5 }, now), null);
  assert.equal(parsePilotProtocol({ ...(parsed ?? {}), action: "MARK_READY", startsAt: "2026-01-01", endsAt: "2027-01-01" }, now), null);
});

test("pilot protocol lifecycle is explicit and terminal after close", () => {
  assert.equal(nextPilotProtocolStatus(null, "SAVE_DRAFT"), "DRAFT");
  assert.equal(nextPilotProtocolStatus("DRAFT", "MARK_READY"), "READY");
  assert.equal(nextPilotProtocolStatus("READY", "CLOSE"), "CLOSED");
  assert.equal(nextPilotProtocolStatus("CLOSED", "SAVE_DRAFT"), null);
});

test("cohort assignment requires an active protocol and cannot be changed", () => {
  const now = new Date("2026-12-15T12:00:00.000Z");
  assert.equal(isPilotProtocolActive({ status: "READY", startsAt: new Date("2026-12-01"), endsAt: new Date("2026-12-31") }, now), true);
  assert.equal(isPilotProtocolActive({ status: "DRAFT", startsAt: new Date("2026-12-01"), endsAt: new Date("2026-12-31") }, now), false);
  assert.equal(isPilotCohortAssignmentAllowed(undefined, "ASSISTED", "protocol-1"), true);
  assert.equal(isPilotCohortAssignmentAllowed({ pilotCohort: "ASSISTED", pilotProtocolId: "protocol-1" }, "ASSISTED", "protocol-1"), true);
  assert.equal(isPilotCohortAssignmentAllowed({ pilotCohort: "ASSISTED", pilotProtocolId: "protocol-1" }, "BASELINE", "protocol-1"), false);
  assert.equal(isPilotCohortAssignmentAllowed({ pilotCohort: "ASSISTED", pilotProtocolId: "protocol-1" }, "ASSISTED", "protocol-2"), false);
});

test("pilot configuration is audited without activating billing or execution", () => {
  const source = readFileSync(join(import.meta.dirname, "../lib/enterprise/recovery-pilot-protocol.ts"), "utf8");
  assert.match(source, /enterpriseAuditEvent\.create/);
  assert.match(source, /billingActivation: "NOT_REQUESTED"/);
  assert.match(source, /externalExecution: "BLOCKED"/);
  assert.doesNotMatch(source, /enterpriseBillingSubscription\.(create|update|upsert)|enterpriseEntitlement\.(create|update|upsert)|fetch\(/i);
});
