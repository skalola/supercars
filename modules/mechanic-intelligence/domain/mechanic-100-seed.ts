import type { DiagnosticComponentComparisonRequirement, DiagnosticFamily, DiagnosticMeasurementRequirement, DiagnosticObservationDefinition } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";
import { automaticTransmissionEvidence } from "./automatic-transmission-evidence";
import { drivelineChassisEvidence } from "./driveline-chassis-evidence";
import { lubricationNetworkEvidence } from "./lubrication-network-evidence";
import { brakeAirflowEvidence } from "./brake-airflow-evidence";
import { fuelTrimCatalystEvidence } from "./fuel-trim-catalyst-evidence";
import { timingParkingBrakeEvidence } from "./timing-parking-brake-evidence";
import { wheelLightEvidence } from "./wheel-light-evidence";
import { drumFourWheelDriveEvidence } from "./drum-four-wheel-drive-evidence";
import { thermalBearingEvidence } from "./thermal-bearing-evidence";
import { cabinElectricalEvidence } from "./cabin-electrical-evidence";

const combustion = ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID"] as const;
const allArchitectures = [...combustion, "BATTERY_ELECTRIC"] as const;
const starterCircuit = ["A conventional 12-volt starter circuit is fitted."];
const safeStarterTest = "A technician follows the vehicle’s securing and starter test procedure.";
const symptom = (id: string, description: string): DiagnosticObservationDefinition => ({ id, description, kind: "SYMPTOM" });
const testResult = (id: string, description: string, measurementRequirement?: DiagnosticMeasurementRequirement): DiagnosticObservationDefinition => ({
  id, description, kind: "TEST_RESULT", ...(measurementRequirement ? { measurementRequirement } : {}),
});
const inspectionResult = (id: string, description: string, requiredTestConditions: readonly string[]): DiagnosticObservationDefinition => ({
  id, description, kind: "TEST_RESULT", requiredTestConditions,
});

const starterDrop = {
  readings: [{ id: "positive-circuit-drop", unit: "V" }, { id: "ground-circuit-drop", unit: "V" }],
  conditions: ["slow-crank-reproduced", "both-drops-from-same-attempt", "manufacturer-test-points-used"],
};
const batteryLoad = {
  readings: [{ id: "loaded-battery-terminal-voltage", unit: "V" }],
  conditions: ["battery-charge-prepared", "battery-temperature-accounted-for", "specified-load-and-duration-used"],
};
const parkedCurrent = {
  readings: [{ id: "post-wait-battery-discharge-current", unit: "mA" }],
  prerequisiteMinimums: [{ id: "shutdown-wait-duration", unit: "s" }],
  conditions: ["vehicle-parked-in-specified-state", "no-test-induced-wakeups", "specified-current-metric-used"],
};
const chargingOutput = {
  readings: [{ id: "battery-side-charging-voltage", unit: "V" }],
  conditions: ["battery-condition-checked", "manufacturer-voltage-test-applies", "specified-charge-mode-and-load-used"],
};
const lowVoltageOnly = "Use the approved low-voltage procedure. Leave traction-voltage components untouched.";
const coolantCircuit = ["affected-coolant-circuit-confirmed"];
const coolantPressureHold = {
  readings: [{ id: "stabilized-coolant-pressure-drop", unit: "kPa" }],
  prerequisiteMinimums: [{ id: "stabilized-coolant-hold-duration", unit: "s" }],
  conditions: [...coolantCircuit, "specified-test-temperature-confirmed", "specified-pressure-stabilized", "test-equipment-leak-excluded"],
};
const coolantTestSafety = "Use the applicable shop procedure. Leave hot or pressurized cooling systems closed.";
const brakeShopSafety = "Leave lifting, wheel removal, and any brake-system testing to a qualified shop.";
const brakeThickness = {
  readings: [{ id: "disc-thickness-variation", unit: "mm" }],
  conditions: ["friction-disc-braking-confirmed-during-symptom", "brake-corner-confirmed", "approved-disc-thickness-method-used"],
};
const brakeRunout = {
  readings: [{ id: "installed-disc-lateral-runout", unit: "mm" }],
  conditions: ["brake-corner-confirmed", "approved-installed-runout-method-used", "disc-mounting-and-fixation-confirmed"],
};
const absEvent = ["pulsation-reproduced", "abs-modulation-and-wheel-speed-trace-recorded"];
const matchedOutlets = ["corresponding-front-outlets-confirmed", "matched-zone-and-blower-settings", "same-test-run"];
const zoneCommand = ["physical-temperature-door-response-observed", "matched-vent-temperature-split-reproduced",
  "applicable-zone-command-test-completed"];
const sharedCabinCooling = {
  readings: [{ id: "left-front-cooling-outlet-temperature", unit: "K" }, { id: "right-front-cooling-outlet-temperature", unit: "K" }],
  conditions: [...matchedOutlets, "approved-two-outlet-cooling-test-used", "ambient-conditions-match-limits",
    "cooling-stabilized-with-adequate-airflow", "both-zones-confirmed-in-commanded-cooling-position"],
};
const comparableChargingConditions = ["same-vehicle-and-compatible-equipment-confirmed", "comparable-vehicle-charge-conditions",
  "normal-completion-or-scheduled-stop-excluded", "shared-external-cable-or-adapter-excluded"];
const alternateChargingCompletes = {
  ...inspectionResult("alternative-station-works", "Charging completes on independent equipment in the same mode and passes the original failure window.",
    [...comparableChargingConditions, "alternate-passed-original-failure-window"]),
  chargingComparisonRequirement: { outcome: "ALTERNATE_COMPLETES" },
} as const satisfies DiagnosticObservationDefinition;
const chargingInterruptionRepeats = {
  ...inspectionResult("failure-repeats-across-stations", "A matching interruption recurs in the same charging mode and phase on independent, compatible equipment.",
    [...comparableChargingConditions, "independent-equipment-verified-operational", "matching-interruption-pattern-confirmed"]),
  chargingComparisonRequirement: { outcome: "INTERRUPTION_REPEATS" },
} as const satisfies DiagnosticObservationDefinition;
const alternateAcChargingCompletes = {
  ...alternateChargingCompletes,
  description: "Charging completes on independent AC equipment and passes the original AC failure window.",
  chargingComparisonRequirement: { outcome: "ALTERNATE_COMPLETES", mode: "AC" },
} as const satisfies DiagnosticObservationDefinition;
const acChargingInterruptionRepeats = {
  ...chargingInterruptionRepeats,
  description: "The same interruption recurs in the same phase on independent, compatible AC equipment.",
  chargingComparisonRequirement: { outcome: "INTERRUPTION_REPEATS", mode: "AC" },
} as const satisfies DiagnosticObservationDefinition;
const stationFaultConditions = ["station-operator-isolated-fault", "station-fault-matches-session"];
const stationFaultDescription = "The equipment operator documented an external fault that accounts for this particular interruption.";
const stationFaultIsolated = inspectionResult("failure-isolated-to-station", stationFaultDescription, stationFaultConditions);
const acStationFaultIsolated = inspectionResult("ac-external-fault-isolated", stationFaultDescription,
  [...stationFaultConditions, "affected-session-ac-mode-confirmed"]);
const isolationTestConditions = ["exact-configuration-isolation-procedure-used", "alert-event-conditions-matched",
  "relevant-sections-evaluated-under-procedure"];
const isolationWithinPack = {
  ...inspectionResult("pack-isolation-fault-localized", "Qualified test records localize the isolation loss to the battery pack.",
    [...isolationTestConditions, "fault-localized-inside-pack"]),
  requiresVerifiedTest: true,
} as const satisfies DiagnosticObservationDefinition;
const isolationOutsidePack = {
  ...inspectionResult("outside-pack-isolation-fault-localized", "Qualified test records localize the isolation loss to a high-voltage branch outside the pack.",
    [...isolationTestConditions, "fault-localized-outside-pack"]),
  requiresVerifiedTest: true,
} as const satisfies DiagnosticObservationDefinition;
const coldSealingConditions = ["affected-cylinder-confirmed", "temperature-matches-failure-window"];
const coldCompression = {
  readings: [{ id: "cold-cylinder-compression-pressure", unit: "kPa" }],
  conditions: [...coldSealingConditions, "specified-cranking-conditions-used"],
};
const coldLeakage = {
  readings: [{ id: "cold-cylinder-leakage", unit: "%", maximumPossibleValue: 100 }],
  conditions: [...coldSealingConditions, "compression-stroke-position-confirmed", "specified-leakage-tester-setup-used"],
};
const coldInjectorBalance = {
  readings: [{ id: "cold-injector-pressure-drop-deficit", unit: "%", maximumPossibleValue: 100 }],
  conditions: ["affected-cylinder-confirmed", "temperature-matches-failure-window", "approved-injector-balance-procedure-used",
    "specified-rail-pressure-and-actuation-matched", "reference-injector-group-confirmed", "no-unresolved-shared-rail-fault"],
};
const compareColdComponent = (component: "ignition-component" | "fuel-injector", id: string, description: string,
  outcome: DiagnosticComponentComparisonRequirement["outcome"]): DiagnosticObservationDefinition => ({
  id, description, kind: "TEST_RESULT",
  componentComparisonRequirement: {
    conditions: [`one-compatible-${component}-moved`, "destination-cylinder-unaffected-at-baseline",
      "temperature-matches-failure-window", "cold-misfire-reproduced"],
    outcome,
  },
});

export const mechanic100Seed = {
  ...automaticTransmissionEvidence,
  ...drivelineChassisEvidence,
  ...lubricationNetworkEvidence,
  ...brakeAirflowEvidence,
  ...fuelTrimCatalystEvidence,
  ...timingParkingBrakeEvidence,
  ...wheelLightEvidence,
  ...drumFourWheelDriveEvidence,
  ...thermalBearingEvidence,
  ...cabinElectricalEvidence,
  "no-crank": {
    title: "Starter does not rotate the engine", architectures: combustion, requirements: starterCircuit,
    competencyIds: ["battery-starting-load", "loaded-circuit-behavior"],
    symptomVariants: ["one click and nothing", "key turns but the motor never spins", "silent when I press start"],
    relatedSystems: ["electrical-electronics", "engine-combustion"],
    hypotheses: [
      { id: "battery-supply-limited", description: "The 12-volt supply may collapse under starter load.",
        supports: [symptom("lights-dim-on-crank", "Lights fade during the attempt."), testResult("battery-load-fails", "An approved load test shows limited battery output.")],
        contradicts: [testResult("battery-load-passes", "Battery output stays within specification under the relevant load.")], sources: ["densoStarter"] },
      { id: "starter-command-missing", description: "The starter may be missing its control signal.",
        supports: [testResult("starter-command-missing", "The battery holds voltage and the starter command is absent.")],
        contradicts: [testResult("starter-command-present", "The correct command reaches the starter during the fault.")], sources: ["densoStarter"] },
    ],
    checks: [{ id: "load-and-command", actor: "TECHNICIAN_TEST", action: "Test battery output under load and verify the starter command during the fault.",
      prerequisite: "Verify the correct starter architecture and confirm that the engine does not turn.", safety: safeStarterTest,
      distinguishes: ["battery-supply-limited", "starter-command-missing"], sources: ["densoStarter"] }],
    verifiedFinding: "A repeatable load or command test identifies the unsupported circuit function.",
    escalation: "Battery smoke, fire, or damaged high-voltage components require existing urgent guidance.",
  },
  "slow-crank": {
    title: "Engine turns slowly during a start", architectures: combustion, requirements: starterCircuit,
    competencyIds: ["battery-starting-load", "loaded-circuit-behavior"],
    symptomVariants: ["starter drags", "turns over sluggishly", "takes longer to spin when cold"],
    relatedSystems: ["electrical-electronics"],
    hypotheses: [
      { id: "starter-cable-resistance", description: "A supply or ground connection may drop voltage under load.",
        supports: [testResult("starter-drop-high", "At least one measured path drop exceeds its limit during slow cranking.",
          { ...starterDrop, comparison: "ANY_ABOVE_MAXIMUM" })],
        contradicts: [testResult("starter-drop-normal", "Both measured paths meet their limits during the same slow-crank attempt.",
          { ...starterDrop, comparison: "ALL_AT_OR_BELOW_MAXIMUM" })], sources: ["densoStarter"] },
      { id: "battery-output-low", description: "The battery may have insufficient current output.",
        supports: [testResult("battery-load-fails", "Loaded battery voltage is below its minimum under the specified test conditions.",
          { ...batteryLoad, comparison: "ANY_BELOW_MINIMUM" })],
        contradicts: [testResult("battery-load-passes", "Loaded battery voltage meets its minimum under the specified test conditions.",
          { ...batteryLoad, comparison: "ALL_AT_OR_ABOVE_MINIMUM" })], sources: ["densoStarter"] },
    ],
    checks: [
      { id: "measure-loaded-start", actor: "TECHNICIAN_TEST", action: "Compare supply and ground voltage drops with their vehicle-specific limits during the same slow-crank attempt.",
        prerequisite: "Reproduce the slow crank and use the test points specified for both current paths.", safety: safeStarterTest,
        distinguishes: ["starter-cable-resistance"], sources: ["densoStarter"],
        engineeringAssertionIds: ["resistive-loaded-voltage-drop"] },
      { id: "verify-battery-under-load", actor: "TECHNICIAN_TEST", action: "Compare the loaded battery terminal voltage with the limit for the battery and test.",
        prerequisite: "Follow the battery-specific charge preparation, temperature correction, load and test duration.", safety: safeStarterTest,
        distinguishes: ["battery-output-low"], sources: ["densoStarter", "delcoCranking"],
        engineeringAssertionIds: ["battery-supplies-starting-energy"] },
    ],
    verifiedFinding: "The symptom is reproduced and measurements isolate an out-of-spec portion of the circuit.",
    escalation: "Battery smoke or fire takes priority over cranking tests.",
  },
  "overnight-battery-discharge": {
    title: "12-volt battery runs down while parked", architectures: allArchitectures,
    competencyIds: ["loaded-circuit-behavior", "battery-starting-load", "charging-and-energy-management"],
    requirements: ["The affected battery is the 12-volt auxiliary or starter battery.", "Identify the battery type and the installed charging architecture."],
    symptomVariants: ["dead every morning", "battery flat after sitting", "needs a boost after parking"],
    relatedSystems: ["electrical-electronics", "high-voltage"],
    hypotheses: [
      { id: "parked-current-high", description: "The vehicle may draw too much 12-volt current after the specified shutdown interval.",
        supports: [testResult("sleep-current-high", "The specified parked-current metric exceeds its maximum after the required wait.",
          { ...parkedCurrent, comparison: "ANY_ABOVE_MAXIMUM" })],
        contradicts: [testResult("sleep-current-normal", "The specified parked-current metric meets its limit over the relevant observation period.",
          { ...parkedCurrent, prerequisiteMinimums: [...parkedCurrent.prerequisiteMinimums, { id: "post-wait-observation-duration", unit: "s" }],
            comparison: "ALL_AT_OR_BELOW_MAXIMUM" })], sources: ["toyotaBattery"] },
      { id: "battery-capacity-low", description: "The prepared battery may be unable to deliver the specified output under load.",
        supports: [testResult("battery-load-fails", "The prepared battery falls below its minimum terminal voltage under the specified load.",
          { ...batteryLoad, comparison: "ANY_BELOW_MINIMUM" })],
        contradicts: [testResult("battery-load-passes", "The prepared battery meets its minimum terminal voltage under the specified load.",
          { ...batteryLoad, comparison: "ALL_AT_OR_ABOVE_MINIMUM" })], sources: ["toyotaBattery"] },
      { id: "charging-output-low", description: "The 12-volt charging system may be delivering insufficient voltage to the battery in its commanded charging state.",
        supports: [testResult("charge-voltage-below-minimum", "Battery-side voltage is below the applicable charging-test minimum.",
          { ...chargingOutput, comparison: "ANY_BELOW_MINIMUM" })],
        contradicts: [testResult("charge-voltage-meets-minimum", "Battery-side voltage meets the minimum for the specified charging test.",
          { ...chargingOutput, comparison: "ALL_AT_OR_ABOVE_MINIMUM" })], sources: ["toyotaBattery", "densoAlternator"] },
    ],
    checks: [
      { id: "verify-battery-charge-sleep", actor: "TECHNICIAN_TEST", action: "Compare the specified parked-current metric with the applicable maximum.",
        prerequisite: "Record the required shutdown wait, exclude test-induced wakeups, and cover the relevant drain window before treating a result as normal.",
        safety: lowVoltageOnly, distinguishes: ["parked-current-high"], sources: ["toyotaBattery"] },
      { id: "verify-parked-battery-output", actor: "TECHNICIAN_TEST", action: "Compare the prepared battery’s loaded terminal voltage with its test limit.",
        prerequisite: "Use the installed battery’s charge preparation, temperature correction, load, and duration.",
        safety: lowVoltageOnly, distinguishes: ["battery-capacity-low"], sources: ["toyotaBattery"] },
      { id: "verify-battery-side-charge", actor: "TECHNICIAN_TEST", action: "Compare battery-side charging voltage with the minimum in the applicable manufacturer test.",
        prerequisite: "Confirm that the voltage test applies to the charging architecture and run it in the specified charging mode and load.",
        safety: lowVoltageOnly, distinguishes: ["charging-output-low"], sources: ["toyotaBattery", "densoAlternator"] },
    ],
    verifiedFinding: "A battery, charging, or parked-load fault is reproduced and isolated during an applicable test.",
    escalation: "Electrical burning, smoke, flooding, or traction-battery warnings need separate safety assessment.",
  },
  "cold-start-cylinder-misfire": {
    title: "Cylinder misfire after a cold start", architectures: ["GASOLINE", "HYBRID", "PLUG_IN_HYBRID"],
    competencyIds: ["engine-mechanical-condition", "driveability-observations", "spark-energy-and-timing", "mixture-and-gas-exchange"],
    requirements: ["A spark-ignition engine actually starts and misfires during the initial cold period."],
    symptomVariants: ["rough for the first few seconds", "shakes right after a cold soak", "cold engine reports a cylinder misfire"],
    relatedSystems: ["fuel-delivery", "air-and-boost"],
    hypotheses: [
      { id: "spark-delivery-fault", description: "The moved ignition component may be contributing to the cold misfire.",
        supports: [compareColdComponent("ignition-component", "cold-misfire-follows-component", "The misfire follows the one ignition component to the comparison cylinder.", "FOLLOWED_COMPONENT")],
        contradicts: [compareColdComponent("ignition-component", "cold-misfire-remains-after-component-move", "The misfire remains on the original cylinder during the matched cold comparison.", "REMAINED_ON_ORIGINAL_CYLINDER")],
        sources: ["gmColdMisfire"] },
      { id: "cylinder-sealing-loss", description: "The affected cylinder may have a mechanical compression or sealing problem when cold.",
        supports: [
          testResult("cold-compression-below-minimum", "Cranking compression falls below the applicable cold-test minimum.",
            { ...coldCompression, comparison: "ANY_BELOW_MINIMUM" }),
          testResult("cold-leakage-above-maximum", "Measured cylinder leakage exceeds the applicable cold-test maximum.",
            { ...coldLeakage, comparison: "ANY_ABOVE_MAXIMUM" }),
        ],
        contradicts: [
          testResult("cold-compression-meets-minimum", "Cranking compression meets the applicable cold-test minimum.",
            { ...coldCompression, comparison: "ALL_AT_OR_ABOVE_MINIMUM" }),
          testResult("cold-leakage-within-maximum", "Measured cylinder leakage is within the applicable cold-test maximum.",
            { ...coldLeakage, comparison: "ALL_AT_OR_BELOW_MAXIMUM" }),
        ],
        sources: ["gmColdMisfire"],
      },
      { id: "fuel-injector-associated-misfire", description: "The moved injector may be contributing to the cold misfire.",
        supports: [compareColdComponent("fuel-injector", "cold-misfire-follows-injector", "The misfire follows the tested injector to the comparison cylinder.", "FOLLOWED_COMPONENT")],
        contradicts: [compareColdComponent("fuel-injector", "cold-misfire-remains-after-injector-move", "The misfire remains on the original cylinder after the injector comparison.", "REMAINED_ON_ORIGINAL_CYLINDER")],
        sources: ["gmColdMisfire"],
      },
      { id: "cylinder-fuel-delivery-low", description: "The affected injector may deliver less fuel than expected during the specified balance test.",
        supports: [testResult("cold-injector-deficit-reaches-threshold", "The pressure-drop deficit reaches the applicable action threshold.",
          { ...coldInjectorBalance, comparison: "ANY_AT_OR_ABOVE_UPPER_THRESHOLD" })],
        contradicts: [testResult("cold-injector-deficit-below-threshold", "The pressure-drop deficit is below the applicable action threshold.",
          { ...coldInjectorBalance, comparison: "ALL_BELOW_UPPER_THRESHOLD" })],
        sources: ["gmInjectorBalance"],
      },
    ],
    checks: [
      { id: "capture-cold-misfire", actor: "TECHNICIAN_TEST", action: "Record affected cylinders and conditions at failure. If the applicable procedure permits, check whether the misfire follows one compatible ignition component.",
        prerequisite: "Compare an unaffected cylinder and reproduce the fault in the same temperature window. Keep other test variables unchanged.",
        safety: "Leave ignition and fuel-system work to a qualified technician.", distinguishes: ["spark-delivery-fault"], sources: ["gmColdMisfire"],
        engineeringAssertionIds: ["spark-initiates-combustion"] },
      { id: "verify-cold-cylinder-sealing", actor: "TECHNICIAN_TEST", action: "Compare compression or cylinder leakage against the limit for the specific test.",
        prerequisite: "Identify the affected cylinder, match the cold failure window, and verify the cranking conditions or leakage tester setup for that test.",
        safety: "Use the applicable shop procedure for testing a secured engine.", distinguishes: ["cylinder-sealing-loss"], sources: ["gmColdMisfire"],
        engineeringAssertionIds: ["closed-valves-and-cylinder-compression"] },
      { id: "compare-cold-injector-misfire", actor: "TECHNICIAN_TEST", action: "Record whether the original cold misfire follows the one compatible injector when the vehicle procedure permits that comparison.",
        prerequisite: "Keep the ignition variables unchanged, verify that the comparison cylinder had no original misfire, and reproduce the same cold conditions.",
        safety: "Leave fuel-system testing and any injector handling to a qualified technician.", distinguishes: ["fuel-injector-associated-misfire"],
        sources: ["gmColdMisfire"], engineeringAssertionIds: ["injection-location-and-mixture"] },
      { id: "check-cold-injector-balance", actor: "TECHNICIAN_TEST", action: "Compare the affected injector’s pressure-drop deficit with the threshold for the approved balance procedure.",
        prerequisite: "Use comparable rail pressure and actuation, the specified reference group, and the matching failure conditions. Resolve shared rail-pressure faults first.",
        safety: "Leave work on pressurized fuel systems to a qualified technician.", distinguishes: ["cylinder-fuel-delivery-low"],
        sources: ["gmInjectorBalance"], engineeringAssertionIds: ["injection-location-and-mixture"] },
    ],
    verifiedFinding: "The relevant cold-start condition is reproduced and a targeted check isolates the cause.",
    escalation: "A flashing engine warning with severe shaking or loss of power requires prompt safety guidance.",
  },
  "repeated-low-coolant": {
    title: "Coolant level repeatedly falls", architectures: combustion, requirements: ["Confirm which liquid-coolant circuit and reservoir are affected."],
    competencyIds: ["engine-heat-rejection"],
    symptomVariants: ["top it up every week", "expansion bottle goes low again", "coolant level falls when checked cold"],
    relatedSystems: ["engine-combustion", "hvac", "lubrication"],
    contextObservations: [
      { ...testResult("coolant-pressure-drop-above-limit", "The circuit loses more pressure than allowed in the specified hold test. The result does not localize the loss.",
        { ...coolantPressureHold, comparison: "ANY_ABOVE_MAXIMUM" }), sources: ["fordCoolingHold"] },
      { ...testResult("coolant-pressure-drop-within-limit", "The circuit held pressure within the applicable limit for this test window.",
        { ...coolantPressureHold, comparison: "ALL_AT_OR_BELOW_MAXIMUM" }), sources: ["fordCoolingHold"] },
    ],
    hypotheses: [
      { id: "coolant-external-loss", description: "The circuit or cap may allow coolant to escape externally.",
        supports: [inspectionResult("external-leak-observed", "Coolant from the affected circuit is traced to an external source.",
          [...coolantCircuit, "external-coolant-path-traced"])],
        contradicts: [inspectionResult("external-leak-test-clear", "Inspection found no external leak under conditions representative of the loss.",
          [...coolantCircuit, "representative-leak-conditions-confirmed", "external-paths-inspected"])], sources: ["detroitCooling", "fordCoolingHold"] },
      { id: "coolant-internal-loss", description: "Coolant may cross into a chamber or another circuit through the internal route being tested.",
        supports: [inspectionResult("coolant-crossover-confirmed", "Testing traces coolant from the affected circuit into an unintended circuit or chamber.",
          [...coolantCircuit, "fluid-identified-as-coolant", "internal-crossover-path-traced"])],
        contradicts: [inspectionResult("internal-crossover-test-clear", "The applicable targeted check found no crossover along the investigated route.",
          [...coolantCircuit, "internal-route-identified", "applicable-crossover-test-completed", "representative-leak-conditions-confirmed"])],
        sources: ["detroitCooling"] },
    ],
    checks: [
      { id: "trace-coolant-loss", actor: "TECHNICIAN_TEST", action: "Compare the circuit’s post-stabilization pressure loss with the applicable hold-test limit. Inspect the exterior for a traceable leak.",
        prerequisite: "Identify the circuit, confirm test temperature and stabilization, and use the applicable hold time and verified test equipment.",
        safety: coolantTestSafety, distinguishes: ["coolant-external-loss", "coolant-internal-loss"], sources: ["fordCoolingHold", "detroitCooling"],
        engineeringAssertionIds: ["two-port-fluid-mass-balance"] },
      { id: "verify-coolant-crossover", actor: "TECHNICIAN_TEST", action: "Check the suspected crossover route using the applicable service test and record where coolant is identified.",
        prerequisite: "Name the suspected route and distinguish a traced coolant path from an unidentified fluid or a pressure drop alone.",
        safety: coolantTestSafety, distinguishes: ["coolant-internal-loss"], sources: ["detroitCooling"] },
    ],
    verifiedFinding: "A test or direct inspection isolates the actual leak or crossover.",
    escalation: "Overheating, steam, or a stop warning takes priority over a routine leak check.",
  },
  "brake-pedal-pulsation": {
    title: "Brake pedal pulses during ordinary braking", architectures: allArchitectures, requirements: ["Confirm the pulsation happens during brake application and identify the brake architecture."],
    competencyIds: ["disc-friction-and-runout", "braking-and-stability-feedback"],
    symptomVariants: ["pedal throbs under light braking", "pulsing through the brake pedal", "shudder only when slowing with the brakes"],
    relatedSystems: ["wheels-tires", "steering-suspension"],
    contextObservations: [
      { ...testResult("installed-disc-runout-above-maximum", "Installed disc lateral runout exceeds the reviewed limit. The result identifies a geometry concern, with the source and cause of the current pulsation still open.",
        { ...brakeRunout, comparison: "ANY_ABOVE_MAXIMUM" }), sources: ["nissanBrake", "bmwBrakeGeometry"] },
      { ...testResult("installed-disc-runout-within-maximum", "Installed disc lateral runout meets its reviewed limit. Disc thickness variation is a separate measurement.",
        { ...brakeRunout, comparison: "ALL_AT_OR_BELOW_MAXIMUM" }), sources: ["nissanBrake", "bmwBrakeGeometry"] },
      { ...symptom("vibration-while-coasting", "The same vibration was observed at a comparable speed with the service brakes released."),
        requiredTestConditions: ["same-vibration-and-speed-range-confirmed", "service-brakes-released"], sources: ["nissanBrake"] },
    ],
    hypotheses: [
      { id: "rotor-variation", description: "Disc thickness variation may contribute to the pulsation during friction braking.",
        supports: [testResult("disc-thickness-variation-above-maximum", "Disc thickness variation exceeds the limit for the specified test.",
          { ...brakeThickness, comparison: "ANY_ABOVE_MAXIMUM" })],
        contradicts: [testResult("disc-thickness-variation-within-maximum", "The measured disc thickness variation meets its limit at the tested corner.",
          { ...brakeThickness, comparison: "ALL_AT_OR_BELOW_MAXIMUM" })], sources: ["nissanBrake", "bmwBrakeGeometry"] },
      { id: "unwanted-abs-modulation", description: "The brake controller may be modulating during the pulsation in response to an implausible wheel-speed signal.",
        supports: [inspectionResult("abs-modulation-with-implausible-wheel-speed",
          "ABS modulation coincides with pulsation and an implausible wheel-speed signal without verified wheel slip.",
          [...absEvent, "modulation-coincides-with-pulsation", "implausible-wheel-speed-confirmed", "genuine-wheel-slip-excluded"])],
        contradicts: [inspectionResult("pulsation-without-abs-modulation",
          "The captured pulsation occurs without ABS modulation.", [...absEvent, "no-abs-modulation-during-pulsation"])],
        sources: ["gmAbsFeedback"] },
    ],
    checks: [
      { id: "measure-rotor-and-hub", actor: "TECHNICIAN_TEST", action: "Evaluate disc thickness variation and installed lateral runout separately using the specified procedures and limits.",
        prerequisite: "Identify the affected corner and brake equipment. Confirm friction braking during the reported event and verify the installed measurement setup.",
        safety: brakeShopSafety, distinguishes: ["rotor-variation"], sources: ["nissanBrake", "bmwBrakeGeometry"],
        engineeringAssertionIds: ["sliding-brake-friction"] },
      { id: "compare-brake-control-event", actor: "TECHNICIAN_TEST", action: "Compare the captured pulsation with ABS modulation and wheel-speed behavior.",
        prerequisite: "Capture the same symptom with the brake-controller data. Distinguish normal modulation during actual wheel slip from an implausible signal.",
        safety: brakeShopSafety, distinguishes: ["unwanted-abs-modulation"], sources: ["gmAbsFeedback"],
        engineeringAssertionIds: ["tire-longitudinal-slip"] },
    ],
    verifiedFinding: "A repeatable shop measurement and the symptom pattern identify the affected brake or hub condition.",
    escalation: "A sinking pedal, reduced stopping response, or loss of braking triggers immediate guidance.",
  },
  "unequal-vent-temperature": {
    title: "Matching cabin vents blow different temperatures", architectures: allArchitectures, requirements: ["Check like-for-like front outlets during the same test with matching settings."],
    competencyIds: ["cabin-thermal-performance", "cabin-air-distribution"],
    symptomVariants: ["passenger side warm driver side cold", "left vent cool and right vent warm", "different center vent readings"],
    relatedSystems: ["electrical-electronics", "cooling"],
    contextObservations: [
      { ...symptom("matched-vent-split-persists", "A temperature split persists under matched test conditions."),
        requiredTestConditions: matchedOutlets, sources: ["mazdaVent", "hvacTest"] },
      { ...symptom("matched-vent-split-disappears", "The difference disappears with matching test conditions."),
        requiredTestConditions: matchedOutlets, sources: ["hvacTest"] },
    ],
    hypotheses: [
      { id: "zone-temperature-control-fault", description: "A zone control may fail to blend air as commanded.",
        supports: [inspectionResult("zone-command-test-fails", "The affected temperature door does not physically follow its command during the reproduced split.",
          [...zoneCommand, "temperature-door-command-mismatch-confirmed"])],
        contradicts: [inspectionResult("zone-command-test-passes", "The affected temperature door physically follows the relevant commands during the reproduced split.",
          [...zoneCommand, "temperature-door-travel-matches-command"])], sources: ["mazdaVent", "hvacTest"] },
      { id: "shared-cabin-cooling-underperformance", description: "Cooling output may be weak at both tested front outlets under the same operating conditions.",
        supports: [testResult("both-cooling-outlets-above-maximum", "Both tested outlets are warmer than their respective reviewed limits.",
          { ...sharedCabinCooling, comparison: "ALL_ABOVE_MAXIMUM" })],
        contradicts: [testResult("both-cooling-outlets-within-maximum", "Both tested outlets meet their reviewed upper limits.",
          { ...sharedCabinCooling, comparison: "ALL_AT_OR_BELOW_MAXIMUM" })], sources: ["hvacTest", "subaruCoolingPerformance"] },
    ],
    checks: [
      { id: "compare-matching-outlets", actor: "OWNER_OBSERVATION", action: "Report matching front vent readings, the units, and test settings.",
        prerequisite: "Compare corresponding outlets during one test, with the same temperature and fan setting.", safety: "Collect the readings while parked safely.",
        distinguishes: ["zone-temperature-control-fault", "shared-cabin-cooling-underperformance"], sources: ["hvacTest"] },
      { id: "compare-temperature-door-command", actor: "TECHNICIAN_TEST", action: "Compare commanded and actual temperature-door movement during the reproduced split.",
        prerequisite: "Confirm the installed zone-control architecture and the manufacturer's method for observing door response.",
        safety: "Leave HVAC component access to a qualified technician.", distinguishes: ["zone-temperature-control-fault"], sources: ["mazdaVent", "hvacTest"] },
      { id: "verify-two-outlet-cooling", actor: "TECHNICIAN_TEST", action: "Compare both front outlet temperatures with the reviewed maxima from the applicable performance test.",
        prerequisite: "Use the specified test setup and ambient conditions. Verify steady cooling, adequate airflow, and both temperature doors in the commanded position.",
        safety: "Leave refrigerant system testing to a qualified technician.", distinguishes: ["shared-cabin-cooling-underperformance"],
        sources: ["hvacTest", "subaruCoolingPerformance"], engineeringAssertionIds: ["conductance-and-heat-flow"] },
    ],
    verifiedFinding: "A technician reproduces the split and isolates the zone or system fault with the appropriate procedure.",
    escalation: "Electrical smoke or fire overrides normal climate troubleshooting.",
  },
  "plug-in-charging-interrupted": {
    title: "Plug-in charging is interrupted", architectures: ["PLUG_IN_HYBRID", "BATTERY_ELECTRIC"],
    competencyIds: [],
    requirements: ["Identify the charging mode and the phase at which the session stopped."],
    symptomVariants: ["starts charging then quits", "charger drops out", "will not charge at one stall"],
    relatedSystems: ["electrical-electronics", "starting-charging"],
    contextObservations: [{
      ...inspectionResult("station-fault-reported", "The station displayed an alert during the interrupted session.",
        ["alert-matches-interrupted-session"]),
      sources: ["teslaCharge"],
    }, {
      ...inspectionResult("vehicle-alert-repeats", "The vehicle displayed the same charging alert across attempts.",
        ["alerts-match-interrupted-sessions"]),
      sources: ["teslaCharge"],
    }],
    hypotheses: [
      { id: "station-or-connection-fault", description: "The interruption may be specific to the original equipment, connection, or supply.",
        supports: [alternateChargingCompletes], contradicts: [chargingInterruptionRepeats], sources: ["teslaCharge"] },
      { id: "vehicle-side-charge-fault", description: "A vehicle-side charging or communication issue may warrant qualified investigation.",
        supports: [chargingInterruptionRepeats],
        contradicts: [stationFaultIsolated], sources: ["teslaCharge"] },
    ],
    checks: [{ id: "compare-existing-charge-attempts", actor: "OWNER_OBSERVATION", action: "Review the alerts and outcomes from charging sessions already recorded.",
      prerequisite: "Identify each session’s mode, phase, equipment, and whether the equipment shared a power supply.", safety: "Leave damaged connectors and high-voltage components untouched.",
      distinguishes: ["station-or-connection-fault", "vehicle-side-charge-fault"], sources: ["teslaCharge"] }],
    verifiedFinding: "A documented station fault or qualified vehicle test isolates which side of the charging connection caused the interruption.",
    escalation: "A vehicle stop alert, damaged high-voltage hardware, heat, or smoke overrides comparison of charging attempts.",
  },
  "ac-only-charging-failure": {
    title: "AC charging fails while DC charging may work", architectures: ["PLUG_IN_HYBRID", "BATTERY_ELECTRIC"],
    competencyIds: [],
    requirements: ["Confirm a plug-in configuration and an actual AC charging interruption. Confirm DC support for the exact configuration before interpreting a DC session."],
    symptomVariants: ["home charging stops but fast charging works", "won’t charge on Level 2", "AC charging drops out"],
    relatedSystems: ["electrical-electronics", "starting-charging"],
    contextObservations: [{
      ...inspectionResult("ac-interrupts-dc-completes", "An AC session interrupted and a comparable DC session delivered energy and completed on the same vehicle.",
        [...comparableChargingConditions, "dc-charging-supported-by-configuration", "dc-energy-delivery-recorded"]),
      chargingComparisonRequirement: { outcome: "AC_INTERRUPTS_DC_COMPLETES" },
      sources: ["afdcChargingModes", "teslaCharge"],
    }],
    hypotheses: [
      { id: "original-ac-equipment-or-supply", description: "The original AC equipment, connection, or supply may be causing the interruption.",
        supports: [alternateAcChargingCompletes, acStationFaultIsolated], contradicts: [acChargingInterruptionRepeats], sources: ["teslaCharge"] },
      { id: "vehicle-ac-path", description: "The vehicle’s AC charging or communication path warrants investigation.",
        supports: [acChargingInterruptionRepeats], contradicts: [acStationFaultIsolated], sources: ["afdcChargingModes", "teslaCharge"] },
    ],
    checks: [{
      id: "compare-existing-ac-session-records", actor: "OWNER_OBSERVATION",
      action: "Compare existing AC session records and save the exact vehicle and station alerts. If recorded, note whether a compatible DC session actually delivered energy.",
      prerequisite: "Confirm each session’s mode, interruption phase, and the vehicle’s supported charging modes.",
      safety: "Leave damaged connectors and high-voltage components untouched.",
      distinguishes: ["original-ac-equipment-or-supply", "vehicle-ac-path"], sources: ["afdcChargingModes", "teslaCharge"],
    }],
    verifiedFinding: "An operator traces the fault to the original AC equipment or a qualified technician isolates a vehicle-side cause with the applicable procedure.",
    escalation: "A vehicle stop alert, damaged high-voltage hardware, heat, or smoke takes priority over reviewing charging records.",
  },
  "high-voltage-isolation-alert": {
    title: "High-voltage electrical isolation alert", architectures: ["HYBRID", "PLUG_IN_HYBRID", "BATTERY_ELECTRIC"],
    competencyIds: [],
    requirements: ["Confirm the high-voltage configuration and whether the exact warning or full scan code refers to electrical isolation."],
    symptomVariants: ["scan shows P0AA6", "high-voltage isolation warning", "charging disabled with a confirmed isolation code"],
    relatedSystems: ["high-voltage", "electrical-electronics"],
    contextObservations: [{
      ...inspectionResult("isolation-alert-recorded",
        "The exact applicable isolation warning or code was recorded with its event state, such as current or historical.",
        ["isolation-alert-or-module-confirmed", "current-or-history-status-recorded"]),
      sources: ["gmIsolation", "pacificaIsolation"],
    }],
    hypotheses: [
      { id: "isolation-loss-within-pack", description: "Electrical isolation may be compromised inside the high-voltage battery pack.",
        supports: [isolationWithinPack], contradicts: [isolationOutsidePack], sources: ["gmIsolation"] },
      { id: "isolation-loss-outside-pack", description: "Electrical isolation may be compromised in a vehicle-side high-voltage branch outside the pack.",
        supports: [isolationOutsidePack], contradicts: [isolationWithinPack], sources: ["pacificaIsolation"] },
    ],
    checks: [{
      id: "review-qualified-isolation-findings", actor: "TECHNICIAN_TEST",
      action: "Review the qualified technician’s documented fault localization for the applicable high-voltage system.",
      prerequisite: "Match the report to the vehicle configuration and warning event. Require a documented result for the relevant sections.",
      safety: "Keep hands-on diagnosis with qualified high-voltage service personnel. Follow the vehicle’s exact stop or service warning.",
      distinguishes: ["isolation-loss-within-pack", "isolation-loss-outside-pack"], sources: ["gmIsolation", "pacificaIsolation"],
    }],
    verifiedFinding: "Qualified vehicle-specific testing documents which high-voltage section contributed to the observed isolation loss.",
    escalation: "Follow active stop instructions. Smoke, fire, exposed or damaged high-voltage hardware, or submersion overrides evidence review.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
