import { verifiedDiagnosticResult, type DiagnosticFamily, type DiagnosticObservationDefinition } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";

const combustionVehicle = {
  reviewTrack: "OWNER_TEST",
  architectures: ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID"],
} as const;
const thermalConditions = ["exact-transmission-fluid-circuit-and-location-confirmed", "applicable-temperature-procedure-used",
  "warning-load-and-measurement-time-matched", "independent-temperature-evidence-validated"];
const measuredTemperature = { conditions: thermalConditions, readings: [{ id: "transmission-fluid-temperature-at-specified-location", unit: "K" }] };
const heatVerified = {
  ...verifiedDiagnosticResult("independent-transmission-temperature-above-limit",
    "A qualified, independent result shows transmission fluid temperature above the applicable event limit.", []),
  measurementRequirement: { ...measuredTemperature, comparison: "ANY_ABOVE_MAXIMUM" },
} as const satisfies DiagnosticObservationDefinition;
const temperatureMeetsLimit = {
  ...verifiedDiagnosticResult("independent-transmission-temperature-within-limit",
    "A qualified, independent result shows fluid temperature within the applicable limit during the indicated overheat event.", []),
  measurementRequirement: { ...measuredTemperature, comparison: "ALL_AT_OR_BELOW_MAXIMUM" },
} as const satisfies DiagnosticObservationDefinition;
const indicationFault = {
  ...verifiedDiagnosticResult("transmission-temperature-indication-fault-localized",
    "The indicated overheat conflicts with an applicable independent reading and inspection isolates an indication fault.",
    ["reported-temperature-compared-in-same-event", "temperature-signal-or-circuit-fault-localized"]),
  measurementRequirement: temperatureMeetsLimit.measurementRequirement,
} as const satisfies DiagnosticObservationDefinition;
const indicationValid = verifiedDiagnosticResult("transmission-temperature-indication-verified",
  "The reported temperature agrees with the qualified independent result within the applicable tolerance.",
  [...thermalConditions, "reported-and-independent-temperature-agree-within-tolerance"]);
const coolingPath = verifiedDiagnosticResult("transmission-heat-rejection-fault-localized",
  "A documented cooling path defect accounts for inadequate heat rejection during the qualified high-temperature event.",
  ["exact-transmission-fluid-circuit-and-location-confirmed", "applicable-cooling-path-procedure-used", "actual-overtemperature-verified",
    "fluid-condition-and-level-verified-by-applicable-procedure", "cooling-path-defect-localized"]);
const coolingPathClear = verifiedDiagnosticResult("transmission-cooling-path-verified-under-event-conditions",
  "The relevant fluid cooling path meets its applicable checks under the matched conditions.",
  ["exact-transmission-fluid-circuit-and-location-confirmed", "applicable-cooling-path-procedure-used",
    "fluid-condition-and-level-verified-by-applicable-procedure", "cooling-path-clear-under-matched-conditions"]);

const bearingConditions = ["exact-engine-and-bearing-location-confirmed", "applicable-engine-noise-inspection-used", "findings-linked-to-recorded-noise"];
const rotatingBearingDamage = verifiedDiagnosticResult("rod-or-main-bearing-damage-localized",
  "Inspection localizes damage or out-of-spec clearance to a crankshaft main or connecting-rod bearing and links it to the complaint.",
  [...bearingConditions, "rod-or-main-bearing-damage-or-clearance-verified", "recorded-noise-localized-to-bearing-area"]);
const bearingConditionClear = verifiedDiagnosticResult("suspected-rod-and-main-bearings-verified",
  "The relevant suspected bearing and journal areas meet the applicable checks.",
  [...bearingConditions, "suspected-bearing-and-journal-condition-within-specification"]);
const oilPathCause = verifiedDiagnosticResult("oil-delivery-fault-linked-to-bearing-inspection",
  "An oil delivery defect is traced to the affected bearing area and corroborated by its inspection.",
  [...bearingConditions, "oil-delivery-defect-traced-to-bearing", "bearing-evidence-consistent-with-delivery-fault"]);
const oilPathClear = verifiedDiagnosticResult("oil-delivery-path-verified-in-recorded-test",
  "The applicable local oil delivery checks pass under the documented conditions.",
  [...bearingConditions, "relevant-oil-delivery-path-tested", "oil-delivery-meets-applicable-criteria"]);
const alternateNoise = verifiedDiagnosticResult("non-bearing-engine-noise-source-localized",
  "An independent inspection localizes the reproduced sound to a source outside the rod and main bearings.",
  [...bearingConditions, "non-bearing-source-independently-localized"]);
const alternateNoiseExcluded = verifiedDiagnosticResult("suspected-non-bearing-noise-source-excluded",
  "Comparison during the reproduced complaint excludes the suspected alternative source of that sound.",
  [...bearingConditions, "suspected-alternative-noise-source-compared-and-excluded"]);

export const thermalBearingEvidence = {
  "transmission-temperature-warning": {
    ...combustionVehicle,
    transmission: "STEPPED_TORQUE_CONVERTER",
    title: "Automatic transmission temperature warning",
    competencyIds: ["automatic-installed-service", "automatic-controls"],
    requirements: ["Confirm the stepped automatic configuration, exact warning, and whether the record reports fluid rather than clutch or coolant temperature."],
    symptomVariants: ["transmission overtemperature warning while towing", "transmission too hot stop safely", "P0711 with an implausible fluid temperature"],
    relatedSystems: ["cooling", "electrical-electronics"],
    contextObservations: [{
      id: "transmission-temperature-warning-recorded", kind: "SYMPTOM",
      description: "A transmission temperature warning or signal-range code is present in the case record.",
      sources: ["fordTransmissionStop", "hyundaiTransmissionTemperatureSensor"],
    }],
    hypotheses: [
      { id: "physical-transmission-fluid-overheat", description: "The transmission fluid may actually be overheating at the specified location.",
        supports: [heatVerified], contradicts: [temperatureMeetsLimit], sources: ["bmwTransmissionCooling", "gmTransmissionFluidLevel"] },
      { id: "transmission-temperature-indication-fault", description: "The temperature indication may be inaccurate or electrically invalid.",
        supports: [indicationFault], contradicts: [indicationValid], sources: ["hyundaiTransmissionTemperatureSensor"] },
      { id: "transmission-heat-rejection-fault", description: "A fault in the fluid cooling path may contribute to verified overheating.",
        supports: [coolingPath], contradicts: [coolingPathClear], sources: ["bmwTransmissionCooling", "gmTransmissionFluidLevel"] },
    ],
    checks: [{
      id: "compare-temperature-indication-and-cooling-path", actor: "TECHNICIAN_TEST",
      action: "Review the independent fluid temperature, reported signal and qualified cooling path findings for the same event.",
      prerequisite: "Use the applicable fluid, measurement location, event load, and vehicle-specific temperature limits or tolerances.",
      safety: "Follow the displayed stop instructions. Leave live testing and work around hot fluids to qualified service.",
      distinguishes: ["physical-transmission-fluid-overheat", "transmission-temperature-indication-fault", "transmission-heat-rejection-fault"],
      sources: ["fordTransmissionStop", "bmwTransmissionCooling", "gmTransmissionFluidLevel", "hyundaiTransmissionTemperatureSensor"],
    }],
    verifiedFinding: "Matched records establish whether the fluid was too hot, the signal was inaccurate, or a localized cooling fault contributed.",
    escalation: "An overtemperature stop warning or loss of drive takes priority.",
  },
  "oil-starvation-noise": {
    ...combustionVehicle,
    title: "Engine noise after a possible oil-delivery problem",
    competencyIds: ["rotating-assembly-geometry", "oil-circulation"],
    requirements: ["Identify the exact engine and noise event. Address any active oil-pressure warning before reviewing existing records."],
    symptomVariants: ["engine started knocking after an oil change", "deep knock with an oil-pressure warning", "metal in oil after an engine knock"],
    relatedSystems: ["engine-combustion", "starting-charging"],
    contextObservations: [{
      id: "engine-knock-after-oil-service-reported", kind: "SYMPTOM",
      description: "The noise followed oil service. The timing of the report leaves the mechanical cause unresolved.",
      sources: ["gmInternalOilNoise"],
    }, {
      id: "unclassified-metal-in-oil-reported", kind: "SYMPTOM",
      description: "Metal debris is reported in the oil. Its origin needs verification.",
      sources: ["gmBearingEvidence"],
    }],
    hypotheses: [
      { id: "crankshaft-bearing-damage-linked-to-noise", description: "A rod or main bearing may contribute to the reported noise.",
        supports: [rotatingBearingDamage], contradicts: [bearingConditionClear], sources: ["gmBearingEvidence", "gmBearingClearance", "mahleBearingOilFilm"] },
      { id: "oil-delivery-fault-contributed-to-bearing-damage", description: "A verified loss of local oil delivery may have contributed to the bearing condition.",
        supports: [oilPathCause], contradicts: [oilPathClear], sources: ["gmInternalOilNoise", "mahleBearingOilFilm"] },
      { id: "non-bearing-source-of-engine-noise", description: "A different independently verified source may account for the sound.",
        supports: [alternateNoise], contradicts: [alternateNoiseExcluded], sources: ["gmIntakeKnock"] },
    ],
    checks: [{
      id: "review-noise-localization-bearing-and-oil-path", actor: "TECHNICIAN_TEST",
      action: "Review the saved noise localization, bearing and journal findings, and any verified oil delivery defect separately.",
      prerequisite: "Match the engine, bearing location and event. Verify the source of debris before using it as supporting evidence.",
      safety: "Keep the engine off after a new knock with a suspected lubrication problem. Leave mechanical inspection to qualified service.",
      distinguishes: ["crankshaft-bearing-damage-linked-to-noise", "oil-delivery-fault-contributed-to-bearing-damage", "non-bearing-source-of-engine-noise"],
      sources: ["gmInternalOilNoise", "gmBearingEvidence", "gmBearingClearance", "gmIntakeKnock"],
    }],
    verifiedFinding: "A localized finding ties the sound to bearing damage or another source. A separate oil path finding establishes a lubrication contribution.",
    escalation: "A new knock with an active low oil-pressure warning takes precedence over routine diagnostics.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
