import type { DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";
import { technicianCheck, verifiedDiagnosticHypothesis as finding } from "./verified-diagnostic-hypothesis";

const engineCircuit = {
  architectures: ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID"], reviewTrack: "OWNER_TEST",
  escalation: "For a current overheat warning, red gauge or steam, stop safely and follow the vehicle manual. Leave hot cooling systems closed.",
} as const;
const safety = "Use saved observations. Leave hot caps closed, stay clear of fans that may start automatically, and leave live tests to qualified service.";
const thermal = ["engine-coolant-circuit-identified", "level-and-fill-condition-verified", "actual-temperature-independently-verified"];
const fan = finding("requested-fan-output-missing", "Fan output may be insufficient when the installed system calls for cooling.",
  [...thermal, "fan-design-identified", "cooling-demand-verified", "fan-response-checked-during-fault"],
  "An applicable response test confirms insufficient fan operation while cooling is demanded.",
  "Fan operation meets the demand during the recorded fault.", ["hellaEngineCooling", "gmFanControl"]);
const airflow = finding("radiator-airflow-obstructed", "An obstruction at the heat exchangers may reduce airflow through the radiator.",
  [...thermal, "heat-exchanger-stack-inspected", "operating-condition-matched"],
  "The shop localizes an air-side obstruction and verifies insufficient airflow during the fault.",
  "The air path passes the applicable inspection and airflow check under the same conditions.", ["hellaEngineCooling"]);
const circulation = finding("engine-coolant-flow-limited", "Coolant may circulate too slowly through the engine or radiator under sustained load.",
  [...thermal, "load-and-temperature-window-matched", "thermostat-and-circulation-tested"],
  "Vehicle-specific testing verifies a circulation restriction during the temperature rise.",
  "Circulation and thermostat operation meet the engine’s criteria through the event.", ["hellaEngineCooling"]);
const thermostat = finding("early-coolant-flow-through-radiator", "A thermostat that passes coolant too early can prolong warm-up.",
  [...thermal, "cold-start-baseline-recorded", "ambient-and-engine-run-time-accounted-for", "thermostat-response-verified"],
  "Verified early radiator flow accompanies a warm-up curve outside the applicable range.",
  "The thermostat regulates as specified during the matched warm-up test.", ["subaruCoolantWarmup", "hellaEngineCooling"]);
const sensor = finding("engine-temperature-input-biased", "The coolant-temperature input may misrepresent the temperature at the sensor.",
  ["engine-coolant-sensor-identified", "time-location-and-units-matched", "independent-temperature-reference-validated", "sensor-and-circuit-tested"],
  "A qualified comparison and circuit check isolate a temperature-input deviation.",
  "The input agrees with the independent reference during the reported discrepancy.", ["hellaEngineCooling", "audiCoolantSignal", "chryslerWarmupMonitor"]);
const fanCircuit = finding("intermittent-electric-fan-circuit", "An intermittent electrical fault may interrupt an otherwise valid fan command.",
  ["electric-fan-layout-confirmed", "command-present-during-dropout", "supply-ground-and-control-tested-under-load"],
  "A circuit interruption is localized while fan output drops.", "Supply, ground and control remain valid at the fan during the dropout.", ["gmFanControl", "hellaEngineCooling"]);
const display = finding("temperature-indication-path-fault", "The display or its signal path may disagree with a verified engine-temperature input.",
  ["gauge-mapping-confirmed", "same-circuit-and-time", "controller-temperature-independently-validated", "display-path-tested"],
  "The display path fails its applicable test despite a validated controller input.",
  "The display responds as specified to the validated input.", ["hellaEngineCooling"]);
const oil = finding("oil-enters-engine-coolant", "Oil may enter coolant through a fitted heat exchanger or internal engine passage.",
  ["affected-reservoir-confirmed", "contaminant-identified-as-oil", "fitted-crossover-path-tested"],
  "A qualified isolation test identifies the specific crossover route.",
  "The suspected crossover route passes its applicable isolation test under representative conditions.", ["mercedesOilInCoolant"]);
const residue = finding("solid-deposits-in-engine-coolant", "Corrosion products or service residue may discolor coolant.",
  ["affected-reservoir-confirmed", "representative-sample-examined", "fluid-and-service-history-reviewed"],
  "A qualified inspection identifies corrosion products or service residue in the affected circuit.",
  "The relevant sample inspection excludes the suspected deposits.", ["hellaCoolantContamination"]);

export const coolingEvidence = {
  "overheating-at-idle": {
    ...engineCircuit, title: "Engine temperature rises at idle", competencyIds: ["engine-heat-rejection", "engine-control-feedback"],
    requirements: ["Use the conditions from the previous trip. Note whether the temperature fell when the vehicle started moving."],
    symptomVariants: ["overheats at idle", "overheats in traffic", "runs hot at idle", "temperature climbs at stoplights", "temperature creeps up when stopped"],
    relatedSystems: ["engine-combustion", "electrical-electronics"], hypotheses: [fan, airflow],
    checks: [technicianCheck("verify-low-speed-cooling-airflow", "Ask the shop to verify the temperature, fan demand and response, and airflow through the radiator at low speed.", "A stopped fan by itself can be normal. Keep clear of fans, keep hot caps closed and avoid idling to recreate the problem.", safety, [fan, airflow])],
    verifiedFinding: "A confirmed temperature rise with inadequate fan response or an independently localized airflow obstruction supports the corresponding cause.",
  },
  "overheating-at-speed": {
    ...engineCircuit, title: "Engine temperature rises at road speed", competencyIds: ["engine-heat-rejection", "driveability-observations"],
    requirements: ["Describe speed, load and grade from the trip when the rise happened, and whether the temperature also climbed at idle."],
    symptomVariants: ["overheats at highway speed", "runs hot on the highway", "overheats on the freeway", "overheated on a long climb", "temperature climbs at road speed"],
    relatedSystems: ["engine-combustion"], hypotheses: [circulation, airflow],
    checks: [technicianCheck("verify-load-related-heat-rejection", "Have the shop verify the recorded temperature, coolant circulation and radiator airflow under the relevant load. The thermostat, pump and heat exchangers need checks specific to this engine.", "Use the earlier trip or saved data. Avoid another highway run to reproduce overheating.", safety, [circulation, airflow])],
    verifiedFinding: "Independent temperature and flow checks distinguish coolant-side restriction from insufficient air-side heat rejection.",
  },
  "slow-warm-up": {
    ...engineCircuit, title: "Engine takes too long to warm up", competencyIds: ["engine-heat-rejection", "engine-control-feedback"],
    requirements: ["Record the cold starting temperature, outside temperature and actual engine run time. Cabin heat alone cannot establish engine temperature."],
    symptomVariants: ["engine warms up slowly", "engine takes forever to warm up", "slow engine warm up", "coolant stays cold", "engine never reaches operating temperature"],
    relatedSystems: ["engine-combustion", "electrical-electronics"], hypotheses: [thermostat, sensor],
    checks: [technicianCheck("compare-warmup-curve-and-thermostat", "Compare the cold-start reading with a suitable reference, then compare the warm-up curve with the specification for the conditions. If the engine genuinely warms slowly, check whether the thermostat passes coolant too early.", "Account for cold weather, intermittent engine operation on hybrids and monitor calibration. Keep hot caps closed.", safety, [thermostat, sensor])],
    verifiedFinding: "A verified warm-up curve and thermostat response distinguish early flow from misleading temperature data.",
  },
  "intermittent-cooling-fan": {
    ...engineCircuit, title: "Intermittent engine cooling fan", competencyIds: ["engine-heat-rejection", "loaded-circuit-behavior"],
    requirements: ["Identify the engine radiator fan and its control design. Normal cycling depends on cooling demand."],
    symptomVariants: ["intermittent cooling fan", "radiator fan works intermittently", "cooling fan cuts out", "radiator fan only works sometimes"],
    relatedSystems: ["electrical-electronics"], hypotheses: [fan, fanCircuit],
    checks: [technicianCheck("capture-fan-command-and-response", "For an electric fan, ask the shop to capture fan command, power supply, ground and actual operation at the same moment. A fan that stops when demand ends is different from one that stops while commanded on.", "Keep hands and tools clear of the fan even with the engine off. Use the vehicle’s fan-drive procedure for a mechanical fan.", safety, [fan, fanCircuit])],
    verifiedFinding: "A matched command and response plus a localized electrical test distinguish a circuit interruption from normal cycling.",
  },
  "coolant-temperature-reading-disagreement": {
    ...engineCircuit, title: "Coolant temperature readings disagree", competencyIds: ["engine-control-feedback", "engine-heat-rejection"],
    requirements: ["Identify the sensor, coolant circuit, units, operating state and time for each reading. A dashboard gauge may be deliberately buffered."],
    symptomVariants: ["coolant temperature readings disagree", "temperature gauge disagrees with scanner", "scan tool and temperature gauge disagree", "coolant temperature reading jumps"],
    relatedSystems: ["electrical-electronics"], hypotheses: [sensor, display],
    checks: [technicianCheck("validate-temperature-and-display", "Have the shop compare the scan reading with an independent temperature reference for the same location and time. If the input is valid, check how the gauge is supposed to display it.", "A second display fed by the same sensor is not an independent measurement. Treat a red gauge or overheat warning as urgent.", safety, [sensor, display])],
    verifiedFinding: "Independent temperature evidence can separate sensor or wiring error from a display-path fault.",
  },
  "coolant-contamination": {
    ...engineCircuit, title: "Oil or deposits in engine coolant", competencyIds: ["engine-heat-rejection", "engine-mechanical-condition"],
    requirements: ["Confirm which reservoir is affected, what the fluid looked like and any recent coolant, oil or sealant service."],
    symptomVariants: ["oil in the coolant", "oily film in coolant reservoir", "sludge in coolant reservoir", "brown sludge in the coolant", "contaminated engine coolant"],
    relatedSystems: ["lubrication", "engine-combustion"], hypotheses: [oil, residue],
    checks: [technicianCheck("identify-coolant-contaminant-and-route", "Have the shop identify the contaminant before flushing or choosing parts. If oil is confirmed, isolate the fitted oil cooler and other possible crossover paths. For deposits, review coolant and service history.", "Color alone cannot identify the material or establish a head-gasket failure. Leave the reservoir closed while hot.", safety, [oil, residue])],
    verifiedFinding: "Identifying the contaminant and localizing its route support a specific repair.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
