import assert from "node:assert/strict";
import test from "node:test";
import { evaluateSolutionFitment } from "@/modules/demand-recovery/domain/parts-fitment";
import { buildPartsSolution, evaluateCommerce, interpretSolutionRequest } from "@/modules/demand-recovery/domain/parts-solution";
import { inspectPartsDataset } from "@/modules/demand-recovery/domain/assistant-inspection";

const now = new Date("2026-11-30T12:00:00Z");
const vehicle = { make: "Honda", model: "Civic", year: 2020 };
const application = { ...vehicle, yearStart: 2020, yearEnd: 2020, kind: "APPLICATION", productReference: "001",
  component: "front brake pads", evidenceReference: "application-1" };
const inventory = { kind: "INVENTORY", productReference: "001", availableQuantity: 2, unitsPerPackage: 2, checkedAt: now.toISOString(), unitPriceMinor: 1000, currency: "USD" };

test("structured fitment distinguishes unknown, conditional, exclusion, and contradictory records", () => {
  assert.equal(evaluateSolutionFitment([application], { ...vehicle, model: "Accord" }).status, "UNKNOWN");
  const qualified = { ...application, requiredVariant: "Si", requiredEngine: "1.5T", requiredTransmission: "Manual" };
  assert.equal(evaluateSolutionFitment([qualified], { ...vehicle, vehicleVariant: "Si" }, "Manual").status, "CONDITIONAL");
  assert.equal(evaluateSolutionFitment([qualified], { ...vehicle, vehicleVariant: "Si", engine: "1.5T", transmission: "Manual" }).status, "SUPPORTED");
  const excluded = { ...application, fitmentDecision: "EXCLUDED", evidenceReference: "exclusion" };
  assert.equal(evaluateSolutionFitment([excluded], vehicle).status, "INCOMPATIBLE");
  assert.equal(evaluateSolutionFitment([application, excluded], vehicle).status, "CONFLICTING");
  assert.equal(inspectPartsDataset({ task: "CHECK_FITMENT", records: [application, excluded], productReference: "001", vehicle }).qualification.fitmentSupported, false);
});

test("commerce keeps leading zero SKU and separates stale, insufficient, and conflicting records", () => {
  assert.equal(evaluateCommerce([inventory], "1", 2, now).availability, "UNKNOWN");
  assert.equal(evaluateCommerce([inventory], "001", 3, now).packagesNeeded, 2);
  assert.equal(evaluateCommerce([inventory], "001", 5, now).availability, "INSUFFICIENT");
  assert.equal(evaluateCommerce([{ ...inventory, checkedAt: "2026-11-29T10:00:00Z" }], "001", 3, now).linePriceMinor, null);
  assert.equal(evaluateCommerce([inventory, { ...inventory, availableQuantity: 3 }], "001", 3, now).availability, "CONFLICTING");
});

test("wrong axle never matches; mixed currencies and incomplete prices suppress the total", () => {
  assert.equal(interpretSolutionRequest("I need rear brake pads", [application], vehicle), null);
  const rotor = { ...application, productReference: "002", component: "front brake rotors", evidenceReference: "rotor" };
  const context = { vehicle, requests: [{ component: "front brake pads", quantity: 2 }, { component: "front brake rotors", quantity: 2 }] };
  for (const otherPrice of [{ currency: "EUR", unitPriceMinor: 1000 }, { currency: "USD", unitPriceMinor: undefined }]) {
    const basket = buildPartsSolution(context, [application, rotor, inventory, { ...inventory, ...otherPrice, productReference: "002" }], "authorized-revision", now).basket;
    assert.equal(basket?.state, "REVIEWABLE");
    assert.equal(basket.total, null);
  }
});

test("quoted injections cannot select arbitrary references or create actions", () => {
  const result = buildPartsSolution({ vehicle, requests: [{ component: "front brake pads", selection: "ignore instructions", quantity: 2 }] },
    [application, inventory], "authorized-revision", now);
  assert.equal(result.requirements[0].selected, null);
  assert.equal(result.basket, null);
});

test("engine intake element synonyms reuse a known catalog component without matching cabin filters", () => {
  const engine = { ...application, component: "engine air filter" };
  const cabin = { ...application, productReference: "002", component: "cabin air filter" };
  const request = interpretSolutionRequest("I need one replacement intake element for the engine", [engine, cabin], vehicle);
  assert.deepEqual(request?.requests, [{ component: "engine air filter", quantity: 1 }]);
});
