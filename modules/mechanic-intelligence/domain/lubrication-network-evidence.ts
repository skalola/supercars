import { verifiedDiagnosticResult, type DiagnosticFamily, type DiagnosticObservationDefinition } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";

const oilPressureMeasurement = {
  conditions: ["applicable-engine-pressure-procedure-used", "specified-test-port-and-calibrated-instrument-used",
    "oil-temperature-engine-speed-and-operating-mode-matched", "reported-warning-conditions-reproduced"],
  readings: [{ id: "engine-oil-pressure-at-specified-port", unit: "kPa" }],
};
const oilPressureLow = {
  ...verifiedDiagnosticResult("physical-oil-pressure-below-minimum", "Physical oil pressure is below the applicable minimum under the warning conditions.", []),
  measurementRequirement: { ...oilPressureMeasurement, comparison: "ANY_BELOW_MINIMUM" },
} as const satisfies DiagnosticObservationDefinition;
const oilPressureMeetsMinimum = {
  ...verifiedDiagnosticResult("physical-oil-pressure-meets-minimum", "Physical oil pressure meets its applicable minimum under the warning conditions.", []),
  measurementRequirement: { ...oilPressureMeasurement, comparison: "ALL_AT_OR_ABOVE_MINIMUM" },
} as const satisfies DiagnosticObservationDefinition;
const oilSignalFault = {
  ...verifiedDiagnosticResult("oil-pressure-signal-fault-isolated",
    "The indicated pressure disagrees with the qualifying physical reading, and inspection localizes a fault in the indication path.",
    ["indication-compared-with-physical-pressure-during-same-event", "pressure-indication-path-fault-localized"]),
  measurementRequirement: oilPressureMeetsMinimum.measurementRequirement,
} as const satisfies DiagnosticObservationDefinition;

const networkConditions = ["affected-and-reporting-modules-mapped-to-vehicle-topology",
  "measurements-match-current-or-reproduced-event", "applicable-network-configuration-confirmed"];
const sharedSupplyFault = verifiedDiagnosticResult("shared-module-supply-fault-localized",
  "A common power or ground defect was documented under load and accounts for the affected modules.",
  [...networkConditions, "shared-feed-or-ground-verified-under-load", "affected-module-supply-fault-localized"]);
const segmentFault = verifiedDiagnosticResult("network-segment-fault-localized",
  "The relevant modules retain valid power and ground during the fault, and testing localizes a communication path problem.",
  [...networkConditions, "affected-module-power-and-ground-valid-under-load", "communication-path-fault-localized"]);

export const lubricationNetworkEvidence = {
  "low-oil-pressure-warning": {
    title: "Engine oil-pressure warning",
    reviewTrack: "OWNER_TEST",
    architectures: ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID"],
    competencyIds: ["oil-circulation"],
    requirements: ["Identify the exact warning and engine configuration. Review only existing qualified records after addressing any active warning."],
    symptomVariants: ["red oil light while running", "oil pressure drops at idle", "oil pressure warning with the dipstick full"],
    relatedSystems: ["engine-combustion", "electrical-electronics"],
    contextObservations: [{
      id: "oil-level-correct-as-reported", kind: "SYMPTOM",
      description: "The reported oil level is within range. That observation describes quantity in the sump.",
      sources: ["hondaOilPressureWarning"],
    }],
    hypotheses: [
      { id: "physical-engine-oil-pressure-loss", description: "The engine may have insufficient oil pressure under the reported conditions.",
        supports: [oilPressureLow], contradicts: [oilPressureMeetsMinimum], sources: ["gmOilPressureMeasurement"] },
      { id: "oil-pressure-indication-fault", description: "The pressure indication path may report an incorrect result.",
        supports: [oilSignalFault], contradicts: [oilPressureLow], sources: ["gmOilPressureMeasurement"] },
    ],
    checks: [{
      id: "review-matched-oil-pressure-record", actor: "TECHNICIAN_TEST",
      action: "Review documented physical pressure and indicated pressure from the same event with the exact engine’s limits.",
      prerequisite: "Match test port, instrument, oil temperature, engine speed and any specified operating mode.",
      safety: "Follow the vehicle's stop instructions for an active warning. Leave pressure-test setup and operation to qualified service.",
      distinguishes: ["physical-engine-oil-pressure-loss", "oil-pressure-indication-fault"],
      sources: ["gmOilPressureMeasurement", "hondaOilPressureWarning"],
    }],
    verifiedFinding: "Applicable records distinguish physical pressure below the limit from a verified fault in how the pressure is reported.",
    escalation: "An active low-pressure warning takes priority even when oil level is normal.",
  },
  "multiple-module-communication-loss": {
    title: "Communication loss affecting multiple modules",
    reviewTrack: "OWNER_TEST",
    architectures: ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID", "BATTERY_ELECTRIC"],
    competencyIds: ["vehicle-module-networks", "loaded-circuit-behavior"],
    requirements: ["Identify the vehicle's network configuration and separate modules that report communication codes from modules that are unreachable."],
    symptomVariants: ["multiple modules lost communication", "scan shows several U-codes", "several control modules offline"],
    relatedSystems: ["starting-charging"],
    contextObservations: [{
      id: "multiple-network-codes-recorded", kind: "SYMPTOM",
      description: "The scan records multiple communication codes. Each code identifies a report that needs to be correlated with module reachability and event status.",
      sources: ["subaruNetworkCodes"],
    }],
    hypotheses: [
      { id: "shared-module-power-or-ground-fault", description: "A shared power or ground fault may have interrupted several modules.",
        supports: [sharedSupplyFault], contradicts: [segmentFault], sources: ["subaruNetworkCodes"] },
      { id: "localized-network-path-fault", description: "A fault in the affected communication path may explain the reports.",
        supports: [segmentFault], contradicts: [sharedSupplyFault], sources: ["subaruNetworkTopology", "stellantisNetworkSplice"] },
    ],
    checks: [{
      id: "map-lost-modules-and-review-shared-paths", actor: "TECHNICIAN_TEST",
      action: "Compare reporting and unreachable modules with the applicable topology and verified supply and network findings.",
      prerequisite: "Match ignition and network wake state and distinguish current from historical communication records.",
      safety: "Review a saved scan. Leave electrical testing at safety-system or high-voltage modules to qualified service.",
      distinguishes: ["shared-module-power-or-ground-fault", "localized-network-path-fault"],
      sources: ["subaruNetworkCodes", "subaruNetworkTopology", "stellantisNetworkSplice"],
    }],
    verifiedFinding: "The relevant supply or network fault accounts for the affected modules in the recorded event.",
    escalation: "Active warnings affecting vehicle control or instructions to stop take priority.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
