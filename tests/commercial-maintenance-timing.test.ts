import assert from "node:assert/strict";
import test from "node:test";
import { evaluateMaintenanceTiming } from "@/modules/intelligence-orchestration/domain/maintenance-timing";
import type { CommercialMaintenanceRule } from "@/modules/intelligence-orchestration/domain/contracts";

const now = new Date("2026-02-28T12:00:00Z");
const rule = { serviceName: "Fixture service", intervalMiles: 10_000, intervalMonths: 1 } as CommercialMaintenanceRule;
test("schedule remains available without asserting that a vehicle is overdue", () => {
  const result = evaluateMaintenanceTiming(rule, { now, mileage: 100_000, serviceRecords: [] });
  assert.equal(result.status, "SCHEDULE_ONLY");
  assert.equal(result.interval, "10000 miles or 1 months");
});
test("confirmed history supports elapsed-time and mileage calculations", () => {
  const result = evaluateMaintenanceTiming(rule, { now, mileage: 12_000, serviceRecords: [
    { mileage: 6_000, serviceDate: "2026-01-31", description: "[Fixture service] completed" },
  ] });
  assert.equal(result.calendarDate, "2026-02-28");
  assert.equal(result.mileageRemaining, 4_000);
  assert.equal(result.status, "DUE");
});
