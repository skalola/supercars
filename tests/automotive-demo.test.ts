import assert from "node:assert/strict";
import test from "node:test";
import { automotiveDemoPrompts, automotiveDemoRecords } from "@/modules/demand-recovery/domain/automotive-demo";
import { inspectPartsDataset } from "@/modules/demand-recovery/domain/assistant-inspection";
import { explicitStockQuantity, routeAdviserEnquiry } from "@/modules/demand-recovery/domain/adviser-intent";
import { inferEnquiryVehicle } from "@/modules/demand-recovery/domain/enquiry-context";
import { PARTNER_IMPORT_VERSION, previewPartnerImport } from "@/modules/demand-recovery/domain/partner-import";
import { buildPartsSolution, expandSolutionContext, interpretSolutionRequest, reviseSolutionContext } from "@/modules/demand-recovery/domain/parts-solution";

const now = new Date("2026-11-30T12:00:00Z");
const records = automotiveDemoRecords(now);
const revision = "demo";

function contextFor(message: string) {
  const vehicle = inferEnquiryVehicle(message, records);
  assert.equal(vehicle?.mode, "MODEL");
  const context = interpretSolutionRequest(message, records, vehicle);
  assert.ok(context);
  return expandSolutionContext(context, records, revision);
}

test("the primary prompt produces a reviewable two-line basket with package pricing", () => {
  const result = buildPartsSolution(contextFor(automotiveDemoPrompts[0]), records, revision, now);
  assert.equal(result.basket?.state, "REVIEWABLE");
  assert.deepEqual(result.basket.lines.map(({ reference, packagesNeeded }) => [reference, packagesNeeded]), [["DEMO-458-PAD-A", 2], ["DEMO-458-ROTOR", 2]]);
  assert.deepEqual(result.basket.total, { currency: "USD", amountMinor: 95_000 });
  assert.equal(result.requirements.find(({ component }) => component === "brake hardware")?.relationship, "OPTIONAL");
});

test("the demo compares both eligible alternatives without requesting quantity or choice", () => {
  const result = buildPartsSolution(contextFor(automotiveDemoPrompts[1]), records, revision, now);
  assert.equal(result.requirements[0].candidates.filter(({ fitment }) => fitment.status === "SUPPORTED").length, 2);
  assert.equal(result.requirements[0].selected, null);
  assert.equal(result.clarification, null);
});

test("the 488 demo separates front pads and rotors and preserves missing stock", () => {
  const result = buildPartsSolution(contextFor(automotiveDemoPrompts[2]), records, revision, now);
  assert.deepEqual(result.requirements.map(({ component }) => component), ["front brake pads", "front brake rotors"]);
  assert.equal(result.requirements[0].candidates.find(({ reference }) => reference === "DEMO-488-PAD")?.commerce.availability, "UNKNOWN");
});

test("a configuration question uses an authorized choice; Not sure remains unknown", () => {
  const context = contextFor(automotiveDemoPrompts[3]);
  const first = buildPartsSolution(context, records, revision, now);
  assert.deepEqual(first.clarification, { type: "CONFIRM_CONFIGURATION", choices: ["demonstration brake package A"] });
  const answer = first.clarification!.choices[0];
  assert.equal(reviseSolutionContext("Not sure", context, records, answer)?.configuration, undefined);
  const next = reviseSolutionContext(answer, context, records, answer)!;
  assert.equal(buildPartsSolution(next, records, revision, now).requirements[0].candidates[0].fitment.status, "SUPPORTED");
});

test("exact demo SKU stock needs no vehicle and preserves packages", () => {
  const message = automotiveDemoPrompts[4];
  const route = routeAdviserEnquiry(message, records);
  assert.equal(route.task, "CHECK_STOCK");
  const result = inspectPartsDataset({ ...route, now, records, requestedQuantity: explicitStockQuantity(message, route.productReference) });
  assert.match(result.summary, /2 package/);
});

test("the explicit exclusion is distinct from missing application coverage", () => {
  const message = automotiveDemoPrompts[5];
  const route = routeAdviserEnquiry(message, records);
  const vehicle = inferEnquiryVehicle(message, records);
  assert.equal(route.task, "CHECK_FITMENT");
  assert.equal(vehicle?.mode, "MODEL");
  const result = inspectPartsDataset({ ...route, now, records, vehicle });
  assert.equal(result.qualification.fitmentStatus, "INCOMPATIBLE");
  assert.equal(result.qualification.fitmentSupported, false);
});

test("demo inventory distinguishes stale and missing stock", () => {
  for (const productReference of ["DEMO-458-PLUG", "DEMO-488-PAD"]) {
    const result = inspectPartsDataset({ task: "CHECK_STOCK", productReference, records, now });
    assert.equal(result.cases[0].status, "INVENTORY_REFRESH_REQUIRED");
  }
  assert.equal(previewPartnerImport({ version: PARTNER_IMPORT_VERSION, records }).valid, true);
});

test("basket edits are re-evaluated; old counts and totals remain reproducible", () => {
  const context = contextFor(automotiveDemoPrompts[0]);
  const before = buildPartsSolution(context, records, revision, now);
  const next = reviseSolutionContext("I already have the front brake rotors", context, records)!;
  const after = buildPartsSolution(next, records, revision, now);
  assert.equal(before.basket?.lines.length, 2);
  assert.equal(after.basket?.lines.length, 1);
  const changed = reviseSolutionContext("Change the front brake pads quantity to two", next, records)!;
  assert.equal(buildPartsSolution(changed, records, revision, now).basket?.lines[0].packagesNeeded, 1);
});

test("a singular rotor remains a priced line alongside plural pads", () => {
  const message="I need two front brake pads and one front brake rotor for a 2014 Ferrari 458 Italia with demonstration brake package A. OEM only.";
  const result=buildPartsSolution(contextFor(message),records,revision,now);
  assert.deepEqual(result.basket?.lines.map(line=>[line.reference,line.packagesNeeded]),[["DEMO-458-PAD-A",1],["DEMO-458-ROTOR",1]]);
  assert.equal(result.basket?.total?.amountMinor,47500);
});
