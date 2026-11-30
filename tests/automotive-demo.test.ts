import assert from "node:assert/strict";
import test from "node:test";
import { automotiveDemoPrompts, automotiveDemoRecords, findDemoApplications } from "@/modules/demand-recovery/domain/automotive-demo";
import { inspectPartsDataset } from "@/modules/demand-recovery/domain/assistant-inspection";
import { routeAdviserEnquiry } from "@/modules/demand-recovery/domain/adviser-intent";
import { inferEnquiryVehicle } from "@/modules/demand-recovery/domain/enquiry-context";
import { PARTNER_IMPORT_VERSION, previewPartnerImport } from "@/modules/demand-recovery/domain/partner-import";

const now = new Date("2026-11-30T12:00:00Z");
const records = automotiveDemoRecords(now);
const expected = ["NEEDS_CLARIFICATION", "NEEDS_CLARIFICATION", "UNSUPPORTED", null, null, null];

for (const [index, message] of automotiveDemoPrompts.entries()) {
  test(`Ferrari demo prompt ${index + 1} reaches its expected evidence-backed outcome`, () => {
    const route = routeAdviserEnquiry(message, records);
    const vehicle = inferEnquiryVehicle(message, records);
    const model = vehicle?.mode === "MODEL" ? vehicle : undefined;
    const result = route.task === "CHECK_FITMENT" || route.task === "CHECK_STOCK"
      ? inspectPartsDataset({ ...route, records, now, vehicle: model, requestedQuantity: index === 3 ? 4 : undefined })
      : model ? findDemoApplications(message, records, model) : null;
    assert.ok(result);
    assert.equal(result.cases[0].status, expected[index]);
    if (index === 4) assert.equal(result.qualification?.applications.length, 2);
    if (index === 3) assert.match(result.summary, /2 package/);
  });
}

test("the demo fixture is valid, with stale and missing inventory represented honestly", () => {
  assert.equal(previewPartnerImport({ version: PARTNER_IMPORT_VERSION, records }).valid, true);
  for (const productReference of ["DEMO-458-PLUG", "DEMO-488-PAD"]) {
    const result = inspectPartsDataset({ task: "CHECK_STOCK", productReference, records, now });
    assert.equal(result.cases[0].status, "INVENTORY_REFRESH_REQUIRED");
  }
});
