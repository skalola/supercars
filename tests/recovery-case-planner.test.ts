import assert from "node:assert/strict";
import test from "node:test";
import { planRecoveryCases } from "@/modules/demand-recovery/domain/recovery-case-planner";

const now = new Date("2026-11-30T12:00:00.000Z");
const application = { kind: "APPLICATION", externalId: "a1", productReference: "p1", component: "engine air filter", make: "Ferrari", model: "F430", yearStart: 2005, yearEnd: 2009, requiredConfiguration: "Factory airbox installed", evidenceReference: "reviewed-row-1" };
const inventory = { kind: "INVENTORY", externalId: "i1", productReference: "p1", availableQuantity: 2, unitsPerPackage: 1, checkedAt: "2026-11-30T10:00:00.000Z" };

function payload(request: Record<string, unknown>, inventoryRecord = inventory) {
  return { version: "1.0.0", records: [request, application, inventoryRecord] };
}

test("review planner requests configuration instead of promoting VIN identity into fitment", () => {
  const cases = planRecoveryCases(payload({ kind: "UNRESOLVED_REQUEST", externalId: "r1", requestText: "Need filters", requestedComponent: "engine air filter", quantity: 2, vin: "ZFFEW59A080159742", make: "Ferrari", model: "F430", year: 2008 }), now);
  assert.equal(cases[0].status, "NEEDS_CLARIFICATION");
  assert.equal(cases[0].proposedAction, null);
  assert.equal(cases[0].decisionContext, "FACTORY_IDENTITY_ONLY");
  assert.match(cases[0].questions[0], /factory airbox/i);
});

test("review planner prepares only a blocked approval proposal when evidence and inventory pass", () => {
  const cases = planRecoveryCases(payload({ kind: "UNRESOLVED_REQUEST", externalId: "r1", requestText: "Need filters", requestedComponent: "engine air filter", quantity: 2, make: "Ferrari", model: "F430", year: 2008, currentConfiguration: "Factory airbox installed", pilotCohort: "ASSISTED" }), now);
  assert.equal(cases[0].status, "READY_FOR_APPROVAL");
  assert.deepEqual(cases[0].evidenceReferences, ["reviewed-row-1"]);
  assert.equal(cases[0].proposedAction?.approval, "REQUIRED");
  assert.equal(cases[0].proposedAction?.execution, "BLOCKED");
  assert.equal(cases[0].proposedAction?.price, null);
  assert.equal(cases[0].pilotCohort, "ASSISTED");
  assert.equal(cases[0].decisionContext, "CONFIRMED_CONFIGURATION");
  assert.equal(cases[0].proposedAction?.quantity, 2);
  assert.equal(cases[0].proposedAction?.requestedUnits, 2);
});

test("stale inventory and unsupported model years never produce a proposed action", () => {
  const request = { kind: "UNRESOLVED_REQUEST", externalId: "r1", requestText: "Need filters", requestedComponent: "engine air filter", quantity: 2, make: "Ferrari", model: "F430", year: 2008, currentConfiguration: "Factory airbox installed" };
  const stale = planRecoveryCases(payload(request, { ...inventory, checkedAt: "2026-11-28T10:00:00.000Z" }), now);
  assert.equal(stale[0].status, "INVENTORY_REFRESH_REQUIRED");
  assert.equal(stale[0].proposedAction, null);
  const wrongYear = planRecoveryCases(payload({ ...request, year: 2012 }), now);
  assert.equal(wrongYear[0].status, "UNSUPPORTED");
});

test("planner never substitutes a different requested component or first matching product", () => {
  const brakeRequest = { kind: "UNRESOLVED_REQUEST", externalId: "r2", requestText: "Need brake pads", requestedComponent: "brake pad", quantity: 4, make: "Ferrari", model: "F430", year: 2008, currentConfiguration: "Factory airbox installed" };
  const cases = planRecoveryCases(payload(brakeRequest), now);
  assert.equal(cases[0].status, "UNSUPPORTED");
  assert.equal(cases[0].productReference, null);
  assert.match(cases[0].reasons[0], /brake pad/i);
  const ambiguous = planRecoveryCases({ version: "1.0.0", records: [
    { kind: "UNRESOLVED_REQUEST", externalId: "r2b", requestText: "Need filters", requestedComponent: "engine air filter", quantity: 2, make: "Ferrari", model: "F430", year: 2008, currentConfiguration: "Factory airbox installed" },
    application,
    { ...application, externalId: "a2", productReference: "p2", evidenceReference: "reviewed-row-2" },
    inventory,
    { ...inventory, externalId: "i2", productReference: "p2" },
  ] }, now);
  assert.equal(ambiguous[0].status, "NEEDS_CLARIFICATION");
  assert.equal(ambiguous[0].productReference, null);
  assert.deepEqual(ambiguous[0].questions, ["Which listed product should we check?"]);
});

test("planner asks for missing year and quantity instead of confirming fitment", () => {
  const missingYear = planRecoveryCases(payload({ kind: "UNRESOLVED_REQUEST", externalId: "r3", requestText: "Need filters", requestedComponent: "engine air filter", quantity: 2, make: "Ferrari", model: "F430" }), now);
  assert.equal(missingYear[0].status, "NEEDS_CLARIFICATION");
  assert.match(missingYear[0].questions[0], /year/i);
  const missingQuantity = planRecoveryCases(payload({ kind: "UNRESOLVED_REQUEST", externalId: "r4", requestText: "Need filters", requestedComponent: "engine air filter", make: "Ferrari", model: "F430", year: 2008 }), now);
  assert.equal(missingQuantity[0].status, "NEEDS_CLARIFICATION");
  assert.match(missingQuantity[0].questions[0], /how many/i);
});

test("a selected reference filters candidates without bypassing configuration requirements", () => {
  const request = { kind: "UNRESOLVED_REQUEST", externalId: "selected", requestText: "Choose part p2", requestedComponent: "engine air filter", selectedProductReference: "p2", quantity: 2, make: "Ferrari", model: "F430", year: 2008 };
  const rows = [application, { ...application, externalId: "a2", productReference: "p2", evidenceReference: "reviewed-row-2" }, inventory, { ...inventory, externalId: "i2", productReference: "p2" }];
  const evaluate = (record: Record<string, unknown>) => planRecoveryCases({ version: "1.0.0", records: [record, ...rows] }, now)[0];
  assert.equal(evaluate(request).status, "NEEDS_CLARIFICATION");
  const resolved = evaluate({ ...request, currentConfiguration: "Factory airbox installed" });
  assert.equal(resolved.status, "READY_FOR_APPROVAL");
  assert.equal(resolved.productReference, "p2");
  assert.deepEqual(resolved.evidenceReferences, ["reviewed-row-2"]);
});

test("planner derives quote packages from requested units and packaging", () => {
  const cases = planRecoveryCases(payload({ kind: "UNRESOLVED_REQUEST", externalId: "r5", requestText: "Need three filters", requestedComponent: "engine air filter", quantity: 3, make: "Ferrari", model: "F430", year: 2008, currentConfiguration: "Factory airbox installed" }, { ...inventory, availableQuantity: 2, unitsPerPackage: 2 }), now);
  assert.equal(cases[0].status, "READY_FOR_APPROVAL");
  assert.equal(cases[0].proposedAction?.quantity, 2);
  assert.equal(cases[0].proposedAction?.suppliedUnits, 4);
});

test("the retailer planner separates explicit exclusions, contradictions and missing trim", () => {
  const request = { kind: "UNRESOLVED_REQUEST", externalId: "r1", requestText: "Need filters", requestedComponent: application.component,
    quantity: 1, make: "Ferrari", model: "F430", year: 2008 };
  const exclude = { ...application, fitmentDecision: "EXCLUDED", requiredConfiguration: "" };
  const evaluate = (rows: object[], input: object = request) => planRecoveryCases({ version: "1.0.0", records: [input, ...rows, inventory] }, now)[0];
  const excluded = evaluate([exclude]);
  assert.equal(excluded.status, "UNSUPPORTED");
  assert.deepEqual(excluded.questions, []);
  assert.deepEqual(excluded.evidenceReferences, [application.evidenceReference]);
  const conflict = evaluate([exclude, { ...exclude, externalId: "b", evidenceReference: "another", fitmentDecision: "SUPPORTED" }]);
  assert.match(conflict.reasons.join(" "), /conflict/);
  assert.equal(conflict.proposedAction, null);
  const trim = evaluate([{ ...application, requiredVariant: "Sport" }], { ...request, currentConfiguration: application.requiredConfiguration });
  assert.equal(trim.status, "NEEDS_CLARIFICATION");
  assert.match(trim.questions.join(" "), /trim: Sport/);
});
