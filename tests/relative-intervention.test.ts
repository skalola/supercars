import assert from "node:assert/strict";
import test from "node:test";
import { misfireExchange } from "../modules/mechanic-intelligence/domain/misfire-exchange";
import { unmatchedOperatingPoint } from "../modules/mechanic-intelligence/domain/measurement-sample";

test("a relative swap must track the component actually moved", () => {
  const base = "one cylinder misfires. after exchanging its spark plug with another cylinder, the misfire followed the ";
  assert.match(misfireExchange(base + "plug", "what does this suggest?")?.detail ?? "", /plug a stronger suspect/);
  assert.equal(misfireExchange(base + "coil", "what does this suggest?"), undefined);
});

test("an intermediate outcome prevents joint repair attribution", () => {
  const report = "both mount and bracket were replaced together. the rattle stopped";
  assert.match(unmatchedOperatingPoint(report, "which repair helped?")?.detail ?? "", /before the second/);
  assert.equal(unmatchedOperatingPoint(report + ". it stopped between repairs", "which repair helped?"), undefined);
});
