import type { DiagnosticFamily } from "./mechanic-100-family";

export const cabinTemperatureChecks = {
  zoneResponse: {
    id: "compare-temperature-door-command",
    actor: "TECHNICIAN_TEST",
    action: "Compare commanded and actual temperature-door movement during the reproduced split.",
    prerequisite: "Confirm the installed zone-control architecture and the manufacturer's method for observing door response.",
    safety: "Leave HVAC component access to a qualified technician.",
    distinguishes: ["zone-temperature-control-fault"],
    sources: ["mazdaVent", "hvacTest"],
  },
  coolingOutput: {
    id: "verify-two-outlet-cooling",
    actor: "TECHNICIAN_TEST",
    action: "Compare both front outlet temperatures with the reviewed maxima from the applicable performance test.",
    prerequisite: "Use the specified test setup and ambient conditions. Verify steady cooling, adequate airflow, and both temperature doors in the commanded position.",
    safety: "Leave refrigerant system testing to a qualified technician.",
    distinguishes: ["shared-cabin-cooling-underperformance"],
    sources: ["hvacTest", "subaruCoolingPerformance"],
    engineeringAssertionIds: ["conductance-and-heat-flow"],
  },
} as const satisfies Record<string, DiagnosticFamily["checks"][number]>;

export const matchedOutlets = ["corresponding-front-outlets-confirmed", "matched-zone-and-blower-settings", "same-test-run"];

const sharedCabinCooling = {
  readings: [{ id: "left-front-cooling-outlet-temperature", unit: "K" }, { id: "right-front-cooling-outlet-temperature", unit: "K" }],
  conditions: [...matchedOutlets, "approved-two-outlet-cooling-test-used", "ambient-conditions-match-limits",
    "cooling-stabilized-with-adequate-airflow", "both-zones-confirmed-in-commanded-cooling-position"],
};

export const sharedCoolingPerformance = {
  id: "shared-cabin-cooling-underperformance", description: "Cooling output may be weak at both tested front outlets under the same operating conditions.",
  supports: [{ id: "both-cooling-outlets-above-maximum", kind: "TEST_RESULT", description: "Both tested outlets are warmer than their respective reviewed limits.",
    measurementRequirement: { ...sharedCabinCooling, comparison: "ALL_ABOVE_MAXIMUM" } }],
  contradicts: [{ id: "both-cooling-outlets-within-maximum", kind: "TEST_RESULT", description: "Both tested outlets meet their reviewed upper limits.",
    measurementRequirement: { ...sharedCabinCooling, comparison: "ALL_AT_OR_BELOW_MAXIMUM" } }],
  sources: ["hvacTest", "subaruCoolingPerformance"],
} as const satisfies DiagnosticFamily["hypotheses"][number];
