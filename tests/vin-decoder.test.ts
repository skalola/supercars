import assert from "node:assert/strict";
import test from "node:test";
import { decodeVinWithNhtsa } from "../lib/vehicles/vin-decoder";
import { getDecodedVinIdentity } from "../lib/vehicles/public-vin-lookup";

test("VIN decoder returns the raw NHTSA record", async () => {
  let requestedUrl = "";
  const result = await decodeVinWithNhtsa("VIN/WITH SPACE", async (input, init) => {
    requestedUrl = String(input);
    assert.equal(init?.cache, "no-store");
    return Response.json({ Results: [{ Make: "Ferrari", Model: "296 GTB" }] });
  });

  assert.equal(requestedUrl.endsWith("VIN%2FWITH%20SPACE?format=json"), true);
  assert.deepEqual(result, {
    ok: true,
    record: { Make: "Ferrari", Model: "296 GTB" },
  });
});

test("VIN decoder preserves an upstream error status", async () => {
  const result = await decodeVinWithNhtsa("VIN", async () => new Response(null, { status: 503 }));
  assert.deepEqual(result, { ok: false, reason: "upstream_error", status: 503 });
});

test("VIN decoder distinguishes an empty result set", async () => {
  const result = await decodeVinWithNhtsa("VIN", async () => Response.json({ Results: [] }));
  assert.deepEqual(result, { ok: false, reason: "not_found" });
});

test("VIN decoder rejects malformed provider responses", async () => {
  const malformedJson = await decodeVinWithNhtsa("VIN", async () => new Response("not-json"));
  const malformedRecord = await decodeVinWithNhtsa("VIN", async () => Response.json({ Results: [42] }));

  assert.deepEqual(malformedJson, { ok: false, reason: "invalid_response" });
  assert.deepEqual(malformedRecord, { ok: false, reason: "invalid_response" });
});

test("VIN lookup accepts clean complete NHTSA identities", () => {
  assert.deepEqual(getDecodedVinIdentity({
    ErrorCode: "0",
    Make: " HONDA ",
    Model: " Accord ",
    ModelYear: "2003",
  }), { make: "HONDA", model: "Accord", year: 2003 });
});

test("VIN lookup rejects provider errors and incomplete identities", () => {
  assert.equal(getDecodedVinIdentity({
    ErrorCode: "1,14",
    Make: "HONDA",
    Model: "Accord",
    ModelYear: "2003",
  }), null);
  assert.equal(getDecodedVinIdentity({ ErrorCode: "0", Make: "HONDA", ModelYear: "2003" }), null);
});
