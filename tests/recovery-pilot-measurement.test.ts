import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parsePilotOutcome, parsePilotPeriod } from "../modules/demand-recovery/domain/pilot-measurement";

test("pilot periods are bounded to supported reporting windows", () => {
  assert.equal(parsePilotPeriod("7d"), 7);
  assert.equal(parsePilotPeriod("90d"), 90);
  assert.equal(parsePilotPeriod("365d"), 30);
});

test("pilot outcome attribution rejects invented or malformed commercial values", () => {
  const now = new Date("2026-11-30T12:00:00.000Z");
  assert.deepEqual(parsePilotOutcome({ outcome: "PURCHASED", revenueMinor: 12500, currency: "usd" }, now), { outcome: "PURCHASED", occurredAt: now, evidenceReference: null, revenueMinor: 12500, currency: "USD" });
  assert.equal(parsePilotOutcome({ outcome: "UNRESOLVED", revenueMinor: 100, currency: "USD" }, now), null);
  assert.equal(parsePilotOutcome({ outcome: "PURCHASED", revenueMinor: 100 }, now), null);
  assert.equal(parsePilotOutcome({ outcome: "PURCHASED", occurredAt: "2026-12-01T00:00:00.000Z" }, now), null);
});

test("pilot measurement uses one aggregate query and never invokes execution", () => {
  const source = readFileSync(join(import.meta.dirname, "../lib/enterprise/recovery-pilot-measurement.ts"), "utf8");
  assert.equal((source.match(/\$queryRaw/g) ?? []).length, 1);
  assert.match(source, /externalExecution: "BLOCKED"/);
  assert.doesNotMatch(source, /fetch\(|webhook|quote\.create|order\.create/i);
});
