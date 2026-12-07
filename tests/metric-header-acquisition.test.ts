import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { inspectMetricHeader } from "../modules/mechanic-intelligence/infrastructure/knowledge/verify-metric-header";

test("metric-source inspection extracts an unregistered pressure unit and rejects bad correspondence", () => {
  const bytes = readFileSync("data/mechanic-manuals/boost-units/atmosphere.hpp");
  const reference = inspectMetricHeader(bytes, "7a4b186acd8f47cba9f72a601ea5c3b995f6217cb4716e4c965f2ad49f61b526");
  assert.equal(reference.factor, 101325);
  assert.equal(reference.symbol, "atm");
  assert.equal(reference.line, 17);
  assert.throws(() => inspectMetricHeader(bytes, "0".repeat(64)), /approved bytes/);
  for (const altered of [bytes.toString().replace("1.01325e5", "1.01325e4"), bytes.toString() + reference.support]) {
    const changed = Buffer.from(altered);
    assert.throws(() => inspectMetricHeader(changed, createHash("sha256").update(changed).digest("hex")));
  }
});
