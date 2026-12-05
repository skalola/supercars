import assert from "node:assert/strict";
import test from "node:test";
import { readNhtsaComplaintSignals } from "@/modules/mechanic-intelligence/infrastructure/complaint-signals";

const vehicle = { make: "Acura", model: "RDX", year: 2012 };

test("complaints yield scoped aggregate review signals with no report identifiers or narratives", async () => {
  const results = Array.from({ length: 5 }, (_, offset) => ({ odiNumber: 10200000 + offset, components: "ENGINE", vin: "private identifier", summary: "owner narrative" }));
  const output = await readNhtsaComplaintSignals(vehicle, async (input) => {
    assert.equal(new URL(String(input)).searchParams.get("modelYear"), "2012");
    return Response.json({ results: [...results, { ...results[0], components: "ENGINE, STEERING" }] });
  });
  assert.equal(output.status, "REVIEW_ONLY");
  if (output.status !== "REVIEW_ONLY") return;
  assert.deepEqual(output.signals, [{ component: "ENGINE", reports: 5 }]);
  assert.doesNotMatch(JSON.stringify(output), /private identifier|owner narrative|10200000|STEERING/);
});

test("complaint retrieval abstains on invalid, oversized, unavailable and malformed responses", async () => {
  assert.deepEqual(await readNhtsaComplaintSignals({ ...vehicle, year: NaN }, async () => { throw new Error("must not call"); }), { status: "INVALID_VEHICLE" });
  for (const response of [new Response("", { status: 429 }), new Response(" ".repeat(1_048_577)), Response.json({ results: Array(501).fill(null) }), Response.json({ invalid: [] })]) {
    assert.deepEqual(await readNhtsaComplaintSignals(vehicle, async () => response), { status: "UNAVAILABLE" });
  }
});
