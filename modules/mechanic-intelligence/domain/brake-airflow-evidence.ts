import { verifiedDiagnosticResult, type DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";

const common = {
  reviewTrack: "OWNER_TEST",
  architectures: ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID", "BATTERY_ELECTRIC"],
} as const;
const pedalTravel = {
  ...verifiedDiagnosticResult("brake-pedal-travel-above-maximum", "Pedal travel exceeds the applicable limit under the documented test conditions.", []),
  measurementRequirement: {
    conditions: ["applicable-brake-pedal-procedure-used", "specified-pedal-force-confirmed", "assist-and-ignition-state-match-procedure"],
    readings: [{ id: "brake-pedal-travel-at-specified-force", unit: "mm" }],
    comparison: "ANY_ABOVE_MAXIMUM",
  },
  sources: ["gmBrakePedalTravel"],
} as const;
const brakeConditions = ["applicable-hydraulic-brake-procedure-used", "findings-match-reported-pedal-event"];
const externalLeak = verifiedDiagnosticResult("external-brake-fluid-leak-traced",
  "Inspection identifies brake fluid escaping from a localized hydraulic leak.",
  [...brakeConditions, "escaped-fluid-identified-as-brake-fluid", "inspection-traces-external-source"]);
const externalLeakNotFound = verifiedDiagnosticResult("external-brake-leak-inspection-clear",
  "The relevant external hydraulic paths were checked and no leak was found under applicable conditions.",
  [...brakeConditions, "relevant-external-paths-inspected", "external-leak-check-clear"]);
const trappedAir = verifiedDiagnosticResult("trapped-brake-system-air-confirmed",
  "A documented service result confirms trapped air and restores pedal response during the matched verification.",
  [...brakeConditions, "air-confirmed-by-applicable-procedure", "post-service-pedal-response-verified"]);
const airExcluded = verifiedDiagnosticResult("trapped-air-evaluation-clear",
  "The applicable assessment rules out trapped air as the cause of the reproduced pedal symptom.",
  [...brakeConditions, "air-evaluation-completed", "pedal-symptom-remains-with-air-excluded"]);
const masterBypass = verifiedDiagnosticResult("master-cylinder-internal-bypass-isolated",
  "The applicable component assessment isolates internal bypass in the master cylinder.",
  [...brakeConditions, "master-cylinder-isolated-from-other-hydraulic-paths", "bypass-confirmed"]);
const masterHolds = verifiedDiagnosticResult("master-cylinder-holding-test-passed",
  "The master cylinder satisfies the applicable holding check under the reported conditions.",
  [...brakeConditions, "master-cylinder-isolated-from-other-hydraulic-paths", "applicable-holding-limit-met"]);

const airflowConditions = ["applicable-hvac-airflow-procedure-used", "same-vent-mode-and-intake-position",
  "weak-airflow-reproduced-at-recorded-command"];
const weakBlower = verifiedDiagnosticResult("blower-delivery-fault-localized",
  "Actual blower delivery is low for the selected command and testing localizes a blower or control fault.",
  [...airflowConditions, "actual-blower-delivery-checked", "blower-or-control-source-confirmed"]);
const blowerMeetsCommand = verifiedDiagnosticResult("blower-delivery-meets-command",
  "Blower delivery remains within the applicable criteria while vent airflow is weak.",
  [...airflowConditions, "actual-blower-delivery-checked", "blower-delivery-within-applicable-range"]);
const intakeOrDuctRestriction = verifiedDiagnosticResult("non-ice-airflow-restriction-localized",
  "A filter, intake, or air-distribution restriction is identified and accounts for the reduced flow.",
  [...airflowConditions, "blower-delivery-within-applicable-range", "airflow-restriction-localized", "evaporator-icing-excluded"]);
const airflowPathClear = verifiedDiagnosticResult("intake-and-duct-path-verified-clear",
  "The intake and affected distribution path are verified clear in the reproduced mode.",
  [...airflowConditions, "intake-filter-and-affected-distribution-path-checked", "no-non-ice-restriction-found"]);
const evaporatorIcing = verifiedDiagnosticResult("evaporator-icing-at-airflow-drop-confirmed",
  "Evaporator icing coincides with the recorded airflow loss while the blower continues delivering normally.",
  [...airflowConditions, "blower-delivery-within-applicable-range", "evaporator-ice-confirmed-during-airflow-loss"]);
const icingExcluded = verifiedDiagnosticResult("evaporator-icing-absent-during-airflow-drop",
  "The applicable check shows no evaporator icing while airflow loss is present.",
  [...airflowConditions, "evaporator-assessed-during-reproduced-loss", "evaporator-icing-excluded"]);

export const brakeAirflowEvidence = {
  "soft-brake-pedal": {
    ...common,
    title: "Soft or spongy hydraulic brake pedal",
    competencyIds: ["brake-pedal-pressure"],
    requirements: ["Identify the exact brake and assist architecture. Address any active braking concern before reviewing existing test records."],
    symptomVariants: ["brake pedal feels spongy", "pedal has too much travel", "pedal feel changed after brake work"],
    relatedSystems: ["electrical-electronics"],
    contextObservations: [pedalTravel],
    hypotheses: [
      { id: "external-hydraulic-fluid-loss", description: "An external hydraulic leak may contribute to the soft pedal.",
        supports: [externalLeak], contradicts: [externalLeakNotFound], sources: ["fordSoftBrakePedal"] },
      { id: "trapped-air-in-brake-hydraulics", description: "Trapped air may increase hydraulic pedal travel.",
        supports: [trappedAir], contradicts: [airExcluded], sources: ["gmBrakePedalTravel", "fordSoftBrakePedal"] },
      { id: "master-cylinder-internal-bypass", description: "Internal master cylinder bypass may impair hydraulic pressure.",
        supports: [masterBypass], contradicts: [masterHolds], sources: ["fordSoftBrakePedal", "mitsubishiBrakeBypass"] },
    ],
    checks: [{
      id: "review-hydraulic-findings-after-safety-triage", actor: "TECHNICIAN_TEST",
      action: "Review the applicable pedal travel result and separately document external leakage, trapped air, and component test findings.",
      prerequisite: "Match the brake architecture, applied force, and assist or ignition state. Use the exact vehicle's procedure.",
      safety: "Keep the vehicle parked after a new soft pedal or impaired braking. Leave hydraulic testing to qualified service.",
      distinguishes: ["external-hydraulic-fluid-loss", "trapped-air-in-brake-hydraulics", "master-cylinder-internal-bypass"],
      sources: ["gmBrakePedalTravel", "fordSoftBrakePedal", "mitsubishiBrakeBypass"], engineeringAssertionIds: ["hydraulic-piston-pressure-force"],
    }],
    verifiedFinding: "The documented inspection isolates the source of impaired hydraulic response. Pedal travel alone leaves the cause unresolved.",
    escalation: "Reduced braking, a new soft or sinking pedal, or an active stop warning takes precedence over parts and routine checks.",
  },
  "weak-vent-airflow": {
    ...common,
    title: "Weak cabin airflow from the vents",
    competencyIds: ["cabin-thermal-performance", "cabin-air-distribution", "refrigeration-heat-transfer"],
    requirements: ["Distinguish weak airflow from air at the wrong temperature. Identify the HVAC configuration, vent mode and blower command."],
    symptomVariants: ["weak airflow at every fan setting", "vent airflow fades after a long drive", "fan sounds normal but little air comes out"],
    relatedSystems: ["electrical-electronics"],
    contextObservations: [{
      id: "airflow-fades-after-extended-ac-use", kind: "SYMPTOM",
      description: "Vent airflow weakens after extended A/C use. The timing helps scope the check.",
      sources: ["porscheEvaporatorAirflow"],
    }],
    hypotheses: [
      { id: "low-blower-delivery", description: "The blower or its controls may provide too little airflow.",
        supports: [weakBlower], contradicts: [blowerMeetsCommand], sources: ["volvoAirflowDiagnostic"] },
      { id: "intake-or-distribution-restriction", description: "Restriction upstream or downstream of the blower may reduce vent airflow.",
        supports: [intakeOrDuctRestriction], contradicts: [airflowPathClear], sources: ["volvoAirflowDiagnostic"] },
      { id: "evaporator-icing-restricts-airflow", description: "Ice on the evaporator may temporarily obstruct airflow.",
        supports: [evaporatorIcing], contradicts: [icingExcluded], sources: ["porscheEvaporatorAirflow", "stellantisEvaporatorAirflow"] },
    ],
    checks: [{
      id: "review-blower-delivery-and-air-path", actor: "TECHNICIAN_TEST",
      action: "Compare actual blower delivery, air-path findings, and any verified evaporator icing under the same HVAC conditions.",
      prerequisite: "Match the outlets, settings and event timing. Distinguish reduced volume from wrong outlet temperature.",
      safety: "Use existing observations. Leave moving component checks and refrigerant work to qualified service.",
      distinguishes: ["low-blower-delivery", "intake-or-distribution-restriction", "evaporator-icing-restricts-airflow"],
      sources: ["volvoAirflowDiagnostic", "porscheEvaporatorAirflow", "stellantisEvaporatorAirflow"],
    }],
    verifiedFinding: "A matched inspection identifies low blower delivery, a localized air-path obstruction, or icing that coincides with the airflow loss.",
    escalation: "Electrical smoke or fire takes priority over HVAC inspection.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
