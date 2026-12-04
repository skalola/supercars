import { MECHANIC_ARCHITECTURES, type DiagnosticFamily, type DiagnosticMeasurementRequirement } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";
import { batteryLoad, chargingOutput } from "./starting-measurement-requirements";
import { technicianCheck, verifiedDiagnosticHypothesis as finding } from "./verified-diagnostic-hypothesis";

const lowVoltage = {
  architectures: MECHANIC_ARCHITECTURES, relatedSystems: ["electrical-electronics"], reviewTrack: "OWNER_TEST",
  escalation: "For smoke or an active stop warning, stop safely and follow the manufacturer's emergency instructions.",
} as const;
const safety = "Leave live electrical tests to a technician. Keep clear of moving parts and high-voltage equipment.";
const terminalDrop = {
  readings: [{ id: "post-to-own-clamp-drop", unit: "V" }],
  conditions: ["same-pole-post-and-clamp", "specified-load-applied", "polarity-and-meter-contact-verified"],
};

// Reuse the same vehicle-specific limits as the slow-crank and overnight-discharge checks.
function measured(hypothesis: ReturnType<typeof finding>, setup: Omit<DiagnosticMeasurementRequirement, "comparison">,
  supports: DiagnosticMeasurementRequirement["comparison"], contradicts: DiagnosticMeasurementRequirement["comparison"]) {
  return { ...hypothesis,
    supports: hypothesis.supports.map((result) => ({ ...result, measurementRequirement: { ...setup, comparison: supports } })),
    contradicts: hypothesis.contradicts.map((result) => ({ ...result, measurementRequirement: { ...setup, comparison: contradicts } })),
  };
}
const lowOutput = measured(finding("low-battery-side-charging-output", "The 12-volt system may deliver too little voltage at the battery when charging is requested.",
  [], "The battery-side voltage is below the applicable minimum during the commanded test.",
  "The battery-side voltage meets the minimum under the same conditions.", ["densoAlternator", "hondaChargingIndicator", "hyundaiAuxBatteryWarning"]),
  chargingOutput, "ANY_BELOW_MINIMUM", "ALL_AT_OR_ABOVE_MINIMUM");
const terminal = measured(finding("resistive-post-to-clamp-contact", "A battery post-to-clamp interface may lose voltage when it carries current.",
  [], "The drop across the identified terminal interface exceeds its limit under load.",
  "The same terminal interface meets its limit under the applicable load.", ["densoStarter", "vwLoadedDrop"]),
  terminalDrop, "ANY_ABOVE_MAXIMUM", "ALL_AT_OR_BELOW_MAXIMUM");
const capacity = measured(finding("insufficient-loaded-battery-output", "A prepared battery may show plausible resting voltage but fail to supply the required load.",
  [], "Loaded battery voltage is below its applicable minimum.", "Loaded voltage meets the applicable minimum.", ["isuzuBatteryTest", "delcoCranking"]),
  batteryLoad, "ANY_BELOW_MINIMUM", "ALL_AT_OR_ABOVE_MINIMUM");
const setup = finding("battery-test-setup-mismatch", "Test preparation or a measurement taken away from the posts may account for the apparent disagreement.",
  ["original-test-record-reviewed", "battery-type-and-rating-confirmed", "comparable-retest-completed"],
  "Correcting a documented setup error resolves the discrepancy.", "The discrepancy persists with correct setup and comparable conditions.", ["isuzuBatteryTest", "densoStarter"]);
const command = finding("starter-command-intermittently-lost", "A start request may fail to reach the conventional starter during some attempts.",
  ["conventional-starter-confirmed", "failed-attempt-captured", "start-authorized", "loaded-supply-and-ground-checked"],
  "Testing localizes loss of the requested command during the failed attempt.", "The correct command reaches the starter during the failed attempt.", ["densoStarter"]);
const engagement = finding("starter-drive-engagement-fault", "The starter drive or ring gear may fail to transmit rotation to the engine.",
  ["conventional-starter-confirmed", "starter-rotates-with-engine-stationary", "supply-and-command-verified", "drive-and-ring-gear-inspected"],
  "The shop localizes a mechanical engagement fault.", "Engagement and torque transmission are verified during the event.", ["densoStarter"]);

export const startingChargingEvidence = {
  "charging-warning": {
    ...lowVoltage, title: "Check the 12-volt charging warning", competencyIds: ["charging-and-energy-management", "loaded-circuit-behavior"],
    requirements: ["If the charging warning stays on while driving or in READY, stop somewhere safe and follow the displayed instructions. A light seen only during the initial lamp check has a different meaning."],
    symptomVariants: ["charging system warning", "12 volt battery charging system problem", "battery light stays on", "battery light came on while driving", "charging light stays on"],
    hypotheses: [lowOutput, terminal],
    checks: [technicianCheck("compare-command-and-delivered-charge",
      "Have the shop identify the fitted charging source and compare its command, source output and voltage at the 12-volt battery under the specified load. Check the connecting circuit if voltage is lost along the way.",
      "Vehicles may use a controlled alternator or a DC-to-DC converter. A single dashboard reading cannot identify which component failed.", safety, [lowOutput, terminal])],
    verifiedFinding: "Matched source and battery measurements locate an output shortfall or a loss along the charging path.",
  },
  "intermittent-starter-engagement": {
    ...lowVoltage, architectures: ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID"], title: "Find why the starter engages only sometimes",
    competencyIds: ["battery-starting-load", "loaded-circuit-behavior"],
    requirements: ["On the failed attempt, was there silence, a click, or a starter whir while the engine stayed still? Use what you already observed."],
    symptomVariants: ["starter only engages sometimes", "starter intermittently fails to engage", "starter whirs without turning the engine", "starter spins but the engine does not turn", "starter sometimes just clicks"],
    hypotheses: [command, engagement],
    checks: [technicianCheck("capture-failed-starter-engagement",
      "On a vehicle with a conventional starter, ask the shop to check the start command, loaded supply and ground during the failure. If the motor spins without turning the engine, have it inspect the drive and ring gear.",
      "Avoid repeated attempts or bridging terminals. A motor-generator starting system requires its own procedure.", safety, [command, engagement])],
    verifiedFinding: "A captured failed start distinguishes a control-path interruption from a verified mechanical engagement fault.",
  },
  "battery-test-voltage-conflict": {
    ...lowVoltage, title: "Reconcile the battery voltage and test result", competencyIds: ["battery-starting-load"],
    requirements: ["A resting reading reflects charge under those conditions. A load test asks how much voltage the battery maintains while delivering current."],
    symptomVariants: ["battery voltage looks good but fails the load test", "resting voltage normal load test failed", "battery test and voltage disagree", "conflicting battery test results"],
    hypotheses: [capacity, setup],
    checks: [technicianCheck("compare-prepared-battery-test-results",
      "Ask for the battery test printout and a repeat under the correct preparation, chemistry, rating, temperature and load. Compare measurements at the actual battery posts.",
      "Include when each test was taken and whether the battery had just been charged. Leave load testing to the shop.", safety, [capacity, setup])],
    verifiedFinding: "A valid retest distinguishes a reproducible loaded-output deficit from a documented test setup error.",
  },
  "battery-terminal-voltage-drop": {
    ...lowVoltage, title: "Locate the voltage drop at the battery connection", competencyIds: ["loaded-circuit-behavior", "battery-starting-load"],
    requirements: ["Voltage across the two battery posts measures the battery. Voltage between one post and its own clamp measures loss across that connection while current flows."],
    symptomVariants: ["battery terminal voltage drop", "voltage drop across the battery clamp", "post to clamp voltage drop", "voltage drop between the battery post and clamp"],
    hypotheses: [terminal, capacity],
    checks: [technicianCheck("separate-contact-drop-from-battery-sag",
      "Have the shop measure between one post and its own clamp under the specified load, then compare with voltage across both posts under that load. This separates contact loss from a battery that sags under load.",
      "Record which terminal was tested, both probe locations and the load. An unloaded contact reading cannot clear that connection.", safety, [terminal, capacity])],
    verifiedFinding: "A qualified same-pole measurement localizes contact loss. A separate battery load test evaluates available battery output.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
