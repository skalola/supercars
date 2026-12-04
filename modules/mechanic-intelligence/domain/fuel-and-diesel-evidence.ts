import { verifiedDiagnosticResult, type DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";
import { fuelAndDieselSources } from "./fuel-and-diesel-sources";

const fuelSources = ["kiaFuelSupply", "volvoLowFuelPressure"] as const;
const dpfSources = ["gmDpfSoot"] as const;
const fuelSetup = ["fuel-injection-layout-confirmed", "same-pressure-event-reproduced", "applicable-fuel-pressure-procedure-used"];
const dpfSetup = ["equipped-dpf-confirmed", "applicable-pressure-and-soot-procedure-used", "conditions-match-warning-event"];

export const lowFuelPressureCheck = {
  id: "compare-feed-rail-and-pressure-signal", actor: "TECHNICIAN_TEST",
  action: "Ask the shop to verify feed pressure and pressure-sensor data during the reported fault. If the design has a separate high-pressure rail, compare its requested and reported readings for that same event.",
  prerequisite: "Identify which circuit reported low pressure and use the procedure and limits for the installed fuel system.",
  safety: "Share saved scan data. Leave pressurized fuel-system testing to a qualified technician.",
  distinguishes: ["low-fuel-feed-delivery", "misleading-fuel-pressure-signal"], sources: fuelSources,
} as const satisfies DiagnosticFamily["checks"][number];

export const dieselFilterCheck = {
  id: "review-dpf-loading-and-pressure-signal", actor: "TECHNICIAN_TEST",
  action: "Save the exact warning and any reduced-power status. Ask diesel service to check the soot-load reading, pressure-sensor data, and what blocked regeneration before deciding on service or replacement.",
  prerequisite: "Confirm the fitted aftertreatment system and interpret the pressure and soot readings using its own service information.",
  safety: "Follow any stop warning and leave service regeneration and hot exhaust work to qualified service.",
  distinguishes: ["dpf-soot-loading-supported", "dpf-pressure-signal-misleading"], sources: dpfSources,
} as const satisfies DiagnosticFamily["checks"][number];

export function fuelAndDieselReferences(ids: readonly (typeof fuelSources[number] | typeof dpfSources[number])[]) {
  return ids.map((id) => ({ label: fuelAndDieselSources[id].title, href: fuelAndDieselSources[id].href }));
}

export const fuelAndDieselEvidence = {
  "low-fuel-pressure": {
    title: "Fuel pressure reported below target", architectures: ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID"],
    competencyIds: ["mixture-and-gas-exchange", "engine-control-feedback"],
    requirements: ["Confirm the installed injection layout and which pressure circuit is involved."],
    symptomVariants: ["low fuel pressure", "fuel pressure drops under acceleration", "low side fuel pressure", "fuel rail pressure below target"],
    relatedSystems: ["diesel", "engine-combustion"],
    hypotheses: [
      { id: "low-fuel-feed-delivery", description: "The supply side may deliver too little fuel under the conditions that set the fault.",
        supports: [verifiedDiagnosticResult("fuel-feed-pressure-verified-low", "The applicable independent test shows low feed pressure during the fault.", [...fuelSetup, "feed-pressure-below-applicable-limit"])],
        contradicts: [verifiedDiagnosticResult("fuel-feed-pressure-verified-in-range", "Feed pressure is in range during the same reproduced fault.", [...fuelSetup, "feed-pressure-in-applicable-range"])], sources: fuelSources },
      { id: "misleading-fuel-pressure-signal", description: "The pressure sensor or its circuit may give the controller a misleading reading.",
        supports: [verifiedDiagnosticResult("fuel-pressure-signal-disagreement-verified", "The applicable independent test disagrees with the reported pressure for the same circuit and event.", [...fuelSetup, "pressure-signal-disagrees-with-independent-reference"])],
        contradicts: [verifiedDiagnosticResult("fuel-pressure-signal-agreement-verified", "The reported pressure agrees with the applicable reference during the same event.", [...fuelSetup, "pressure-signal-agrees-with-independent-reference"])], sources: fuelSources },
    ],
    checks: [lowFuelPressureCheck],
    verifiedFinding: "A qualified comparison identifies the affected circuit and distinguishes actual pressure loss from a reporting problem.",
    escalation: "An active stop warning, fire, or a suspected fuel leak takes priority over pressure diagnosis.",
  },
  "diesel-filter-loading": {
    title: "Diesel particulate filter loading warning", architectures: ["DIESEL"],
    competencyIds: ["emissions-reaction-and-containment", "engine-control-feedback"],
    requirements: ["Confirm the fitted diesel particulate filter, exact warning, and operating status."],
    symptomVariants: ["diesel particulate filter full", "DPF regeneration failed", "dpf service now", "exhaust filter over limit"],
    relatedSystems: ["exhaust-emissions", "electrical-electronics"],
    hypotheses: [
      { id: "dpf-soot-loading-supported", description: "Soot loading may require service when the vehicle-specific evidence supports it.",
        supports: [verifiedDiagnosticResult("dpf-excess-soot-loading-verified", "Applicable diagnostics support excess soot loading with valid sensor inputs.", [...dpfSetup, "soot-loading-exceeds-applicable-limit", "pressure-signal-valid"])],
        contradicts: [verifiedDiagnosticResult("dpf-soot-loading-within-scope-verified", "The applicable checks find no excess soot loading in the recorded operating state.", [...dpfSetup, "soot-loading-in-applicable-range", "pressure-signal-valid"])], sources: dpfSources },
      { id: "dpf-pressure-signal-misleading", description: "Pressure-sensor data or its pressure lines may distort the estimated loading.",
        supports: [verifiedDiagnosticResult("dpf-pressure-signal-fault-isolated", "A qualified inspection traces a misleading reading to the sensing path.", [...dpfSetup, "pressure-sensing-fault-localized"])],
        contradicts: [verifiedDiagnosticResult("dpf-pressure-sensing-path-verified", "The pressure signal and sensing path meet the applicable checks during the fault.", [...dpfSetup, "pressure-sensing-path-passes"])], sources: dpfSources },
    ],
    checks: [dieselFilterCheck],
    verifiedFinding: "The documented examination distinguishes the fitted system’s actual loading from a misleading indication.",
    escalation: "An overheated-exhaust stop warning takes priority over any discussion of cleaning or service.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
