import assert from "node:assert/strict";
import test from "node:test";
import { planRecoveryCases } from "@/modules/demand-recovery/domain/recovery-case-planner";

const now = new Date("2026-11-30T12:00:00.000Z");
const application = { kind: "APPLICATION", externalId: "a1", productReference: "p1", make: "Ferrari", model: "F430", yearStart: 2005, yearEnd: 2009, requiredConfiguration: "Factory airbox installed", evidenceReference: "reviewed-row-1" };
const inventory = { kind: "INVENTORY", externalId: "i1", productReference: "p1", availableQuantity: 2, checkedAt: "2026-11-30T10:00:00.000Z" };

function payload(request: Record<string, unknown>, inventoryRecord = inventory) {
  return { version: "1.0.0", records: [request, application, inventoryRecord] };
}

test("review planner requests configuration instead of promoting VIN identity into fitment", () => {
  const cases = planRecoveryCases(payload({ kind: "UNRESOLVED_REQUEST", externalId: "r1", requestText: "Need filters", vin: "ZFFEW59A080159742", make: "Ferrari", model: "F430", year: 2008 }), now);
  assert.equal(cases[0].status, "NEEDS_CLARIFICATION");
  assert.equal(cases[0].proposedAction, null);
  assert.equal(cases[0].decisionContext, "FACTORY_IDENTITY_ONLY");
  assert.match(cases[0].questions[0], /factory airbox/i);
});

test("review planner prepares only a blocked approval proposal when evidence and inventory pass", () => {
  const cases = planRecoveryCases(payload({ kind: "UNRESOLVED_REQUEST", externalId: "r1", requestText: "Need filters", make: "Ferrari", model: "F430", year: 2008, currentConfiguration: "Factory airbox installed", pilotCohort: "ASSISTED" }), now);
  assert.equal(cases[0].status, "READY_FOR_APPROVAL");
  assert.deepEqual(cases[0].evidenceReferences, ["reviewed-row-1"]);
  assert.equal(cases[0].proposedAction?.approval, "REQUIRED");
  assert.equal(cases[0].proposedAction?.execution, "BLOCKED");
  assert.equal(cases[0].proposedAction?.price, null);
  assert.equal(cases[0].pilotCohort, "ASSISTED");
  assert.equal(cases[0].decisionContext, "CONFIRMED_CONFIGURATION");
});

test("stale inventory and unsupported model years never produce a proposed action", () => {
  const request = { kind: "UNRESOLVED_REQUEST", externalId: "r1", requestText: "Need filters", make: "Ferrari", model: "F430", year: 2008, currentConfiguration: "Factory airbox installed" };
  const stale = planRecoveryCases(payload(request, { ...inventory, checkedAt: "2026-11-28T10:00:00.000Z" }), now);
  assert.equal(stale[0].status, "INVENTORY_REFRESH_REQUIRED");
  assert.equal(stale[0].proposedAction, null);
  const wrongYear = planRecoveryCases(payload({ ...request, year: 2012 }), now);
  assert.equal(wrongYear[0].status, "UNSUPPORTED");
});
