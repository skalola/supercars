import { verifiedDiagnosticResult, type DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";
import { fuelAndDieselSources } from "./fuel-and-diesel-sources";

const fuelSources = ["kiaFuelSupply", "volvoLowFuelPressure"] as const;
const dpfSources = ["gmDpfSoot"] as const;
const defSetup = ["fitted-def-scr-configuration-confirmed", "exact-warning-and-code-status-documented", "applicable-def-diagnostic-procedure-used"];
const dieselStartSetup = ["diesel-engine-configuration-confirmed", "cold-start-symptom-reproduced", "cranking-speed-meets-applicable-requirement"];
const dieselRailSetup = ["diesel-common-rail-layout-confirmed", "same-pressure-event-reproduced", "applicable-rail-pressure-procedure-used"];

const railSources = ["vwDieselRailDiagnostics", "gmDieselHardStart", "volvoLowFuelPressure"] as const;
export const railPressureCheck = {
  id: "verify-rail-pressure-request-and-signal", actor: "TECHNICIAN_TEST",
  action: "Ask the shop to compare requested and reported rail pressure during the same event and validate the pressure signal against the vehicle’s procedure.",
  prerequisite: "Keep both readings in the same units and operating state. Where the vehicle uses a separate feed circuit, check its pressure separately.",
  safety: "Use saved scan data and leave pressurized fuel lines closed. Have a qualified technician perform fuel-system testing.",
  distinguishes: ["diesel-rail-pressure-control-deviation", "diesel-rail-pressure-signal-implausible"], sources: railSources,
} as const satisfies DiagnosticFamily["checks"][number];

export const dieselColdStartChecks = {
  preheat: {
    id: "verify-diesel-preheat-during-cold-start", actor: "TECHNICIAN_TEST",
    action: "Ask the shop to verify the commanded and actual operation of the fitted preheat system during the cold-start fault.",
    prerequisite: "Identify the fitted system and use the applicable test. The dashboard indicator alone cannot confirm that preheat operated.",
    safety: "Follow your owner’s manual for starting. Leave electrical and fuel-system testing to qualified service.",
    distinguishes: ["diesel-cold-preheat-insufficient"], sources: ["fordDieselColdStart", "gmDieselColdPreheat"],
  },
  fuel: {
    id: "verify-diesel-fuel-pressure-during-cold-start", actor: "TECHNICIAN_TEST",
    action: "If the engine uses common-rail injection, ask the shop to compare requested and reported rail pressure during the cold-start fault.",
    prerequisite: "Use the exact engine procedure and verify the readings and fuel supply before choosing parts.",
    safety: "Leave pressurized fuel lines closed and use saved scan data where available.",
    distinguishes: ["diesel-cold-cranking-fuel-pressure-low"], sources: ["gmDieselHardStart", "volvoLowFuelPressure"],
  },
} as const satisfies Record<string, DiagnosticFamily["checks"][number]>;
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

export const defLevelCheck = {
  id: "verify-def-level-and-level-signal", actor: "TECHNICIAN_TEST",
  action: "Ask the shop to compare the actual DEF level with the level reported by the vehicle and review any stored level-sensor faults.",
  prerequisite: "Identify the exact warning and any refill already performed. Use the level check for the fitted system.",
  safety: "Follow the exact dash restriction and owner’s manual. Arrange assistance if the vehicle cannot be moved safely.",
  distinguishes: ["def-supply-low"], sources: ["fordDefWarnings", "volvoDefWarnings"],
} as const satisfies DiagnosticFamily["checks"][number];

export const defSystemCheck = {
  id: "verify-def-quality-and-scr-evidence", actor: "TECHNICIAN_TEST",
  action: "Record the exact warning and any restriction. Ask diesel service to check the DEF and SCR system using the saved codes, level and applicable fluid-quality and sensor checks.",
  prerequisite: "Identify the monitor used by this vehicle before interpreting its data or evaluating a component.",
  safety: defLevelCheck.safety,
  distinguishes: ["def-quality-or-monitor-fault"], sources: ["volvoDefWarnings", "ramDefQuality"],
} as const satisfies DiagnosticFamily["checks"][number];

export function fuelAndDieselReferences(ids: readonly (keyof typeof fuelAndDieselSources)[]) {
  return ids.map((id) => ({ label: fuelAndDieselSources[id].title, href: fuelAndDieselSources[id].href }));
}

export const fuelAndDieselEvidence = {
  "diesel-rail-pressure-disagreement": {
    title: "Diesel rail pressure disagrees with the controller’s request", architectures: ["DIESEL"],
    competencyIds: ["mixture-and-gas-exchange", "engine-control-feedback"],
    requirements: ["Confirm the fitted common-rail system, identify the pressure circuit, and compare the same operating event."],
    symptomVariants: ["diesel rail pressure does not match requested", "commanded rail pressure differs from actual", "rail pressure sensor range performance", "P0191 with P0088"],
    relatedSystems: ["fuel-delivery", "electrical-electronics"],
    hypotheses: [
      { id: "diesel-rail-pressure-control-deviation", description: "Rail pressure may genuinely deviate from the requested pressure during the reported event.",
        supports: [verifiedDiagnosticResult("diesel-rail-control-deviation-verified", "A validated pressure signal and the applicable procedure verify a rail-pressure deviation.", [...dieselRailSetup, "rail-pressure-signal-validated", "verified-pressure-differs-from-request"])],
        contradicts: [verifiedDiagnosticResult("diesel-rail-pressure-tracks-request-verified", "A qualified check verifies acceptable pressure response during the reproduced event.", [...dieselRailSetup, "rail-pressure-signal-validated", "verified-pressure-tracks-request"])], sources: railSources },
      { id: "diesel-rail-pressure-signal-implausible", description: "The pressure sensor or its circuit may report misleading data.",
        supports: [verifiedDiagnosticResult("diesel-rail-pressure-signal-error-isolated", "The applicable comparison isolates an error in the sensing path.", [...dieselRailSetup, "pressure-reference-and-reported-signal-compared", "sensing-path-fault-localized"])],
        contradicts: [verifiedDiagnosticResult("diesel-rail-pressure-sensor-path-verified", "The relevant sensor path agrees with the applicable reference during the fault.", [...dieselRailSetup, "pressure-reference-and-reported-signal-compared", "sensing-path-check-passes"])], sources: railSources },
    ],
    checks: [railPressureCheck],
    verifiedFinding: "A qualified, matched comparison separates a true pressure-control deviation from an unreliable pressure reading.",
    escalation: "A reported stop warning, fire or suspected fuel leak takes priority over routine pressure diagnosis.",
  },
  "diesel-hard-cold-start": {
    title: "Diesel engine is hard to start when cold", architectures: ["DIESEL"],
    competencyIds: ["driveability-observations", "battery-starting-load"],
    requirements: ["Identify the fitted diesel starting system and separate a slow crank or no crank from normal cranking without starting."],
    symptomVariants: ["diesel hard start when cold", "diesel cranks normally but won't start cold", "diesel struggles to start on cold mornings"],
    relatedSystems: ["starting-charging", "fuel-delivery"],
    hypotheses: [
      { id: "diesel-cold-preheat-insufficient", description: "The fitted cold-start heating system may fail to deliver the assistance the controller requests.",
        supports: [verifiedDiagnosticResult("diesel-cold-preheat-fault-isolated", "The applicable test isolates insufficient preheat during the cold fault.", [...dieselStartSetup, "preheat-command-and-output-checked", "preheat-fault-localized"])],
        contradicts: [verifiedDiagnosticResult("diesel-cold-preheat-verified-operating", "The fitted preheat system meets the applicable checks during the cold fault.", [...dieselStartSetup, "preheat-command-and-output-checked", "preheat-output-meets-applicable-criteria"])], sources: dieselColdStartChecks.preheat.sources },
      { id: "diesel-cold-cranking-fuel-pressure-low", description: "A common-rail engine may fail to build the pressure required during cold cranking.",
        supports: [verifiedDiagnosticResult("diesel-cold-crank-pressure-verified-low", "The applicable test verifies inadequate rail pressure during the cold fault.", [...dieselStartSetup, "common-rail-layout-confirmed", "rail-pressure-reading-validated", "cranking-pressure-below-applicable-requirement"])],
        contradicts: [verifiedDiagnosticResult("diesel-cold-crank-pressure-verified-adequate", "Verified rail pressure meets the applicable requirement during the cold fault.", [...dieselStartSetup, "common-rail-layout-confirmed", "rail-pressure-reading-validated", "cranking-pressure-meets-applicable-requirement"])], sources: dieselColdStartChecks.fuel.sources },
    ],
    checks: [dieselColdStartChecks.preheat, dieselColdStartChecks.fuel],
    verifiedFinding: "Measurements made during the cold fault isolate the affected system against the exact vehicle’s requirements.",
    escalation: "A stop warning, visible smoke from the vehicle, or an unsafe location takes priority over further starting attempts.",
  },
  "def-warning-or-derate": {
    title: "Diesel exhaust fluid warning or operating restriction", architectures: ["DIESEL"],
    competencyIds: ["emissions-reaction-and-containment", "engine-control-feedback"],
    requirements: ["Confirm the fitted DEF and SCR system, exact dashboard warning, and any current operating restriction."],
    symptomVariants: ["DEF level low refill now", "exhaust fluid system fault", "DEF warning remains after refill", "AdBlue no restart countdown"],
    relatedSystems: ["exhaust-emissions", "electrical-electronics"],
    hypotheses: [
      { id: "def-supply-low", description: "Actual low fluid supply can trigger a level warning or restriction.",
        supports: [verifiedDiagnosticResult("def-level-verified-low", "The tank is independently verified below the applicable level.", [...defSetup, "actual-def-level-below-applicable-range"])],
        contradicts: [verifiedDiagnosticResult("def-level-verified-adequate", "The tank has adequate fluid during the reproduced warning.", [...defSetup, "actual-def-level-adequate-during-warning"])], sources: defLevelCheck.sources },
      { id: "def-quality-or-monitor-fault", description: "A fluid-quality or monitor-input issue can remain with adequate fluid in the tank.",
        supports: [verifiedDiagnosticResult("def-quality-or-sensing-fault-isolated", "The applicable tests isolate a quality or sensing issue during the fault.", [...defSetup, "quality-or-sensing-fault-localized"])],
        contradicts: [verifiedDiagnosticResult("def-quality-and-sensing-path-verified", "The applicable checks confirm acceptable fluid quality and sensing during the warning.", [...defSetup, "quality-and-sensing-pass-during-warning"])], sources: defSystemCheck.sources },
    ],
    checks: [defLevelCheck, defSystemCheck],
    verifiedFinding: "Vehicle-specific checks distinguish actual fluid level from a misleading indication or a separately documented quality or monitoring fault.",
    escalation: "A stop warning takes priority. A no-restart or existing speed restriction affects whether the vehicle can be moved safely.",
  },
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
