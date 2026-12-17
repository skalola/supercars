import assert from "node:assert/strict";
import test from "node:test";
import { resolveEngineeringRequest } from "../modules/mechanic-intelligence/domain/physics/engineering-request";

for (const audience of ["OWNER", "SHOP"] as const) {
  test(audience + " separates calculated input from proposed thermal outcome", () => {
    const result = resolveEngineeringRequest(["A heater has 8 V across its terminals and draws 2 A at the same instant. What electrical power does it consume, and does this establish that its surface reached 70 °C?"], audience);
    assert.equal(result?.title, "power: 16 W");
    assert.match(result.detail, /Measure the surface temperature/);
  });
  test(audience + " distinguishes ideal speed from shaft feedback", () => {
    const result = resolveEngineeringRequest(["A fixed 3:1 reduction receives 1200 rpm. What output speed is expected, and does this prove the actual output shaft reached it?"], audience);
    assert.match(result?.title ?? "", /400 rpm/);
    assert.match(result?.detail ?? "", /Measure the actual shaft speed/);
  });
}
test("a compound request does not convert a rating to an operating measurement", () => {
  const result = resolveEngineeringRequest(["A heater has a 2 A fuse and 8 V across its terminals. What electrical power does it consume, and does this prove its surface reached 70 °C?"], "SHOP");
  assert.doesNotMatch(result?.title ?? "", /16 W/);
});
