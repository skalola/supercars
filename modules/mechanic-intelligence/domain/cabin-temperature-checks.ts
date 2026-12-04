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
