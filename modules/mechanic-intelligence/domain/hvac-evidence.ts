import { brakeAirflowEvidence } from "./brake-airflow-evidence";
import { cabinTemperatureChecks, sharedCoolingPerformance } from "./cabin-temperature-checks";
import { MECHANIC_ARCHITECTURES, type DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";
import { technicianCheck, verifiedDiagnosticHypothesis as finding } from "./verified-diagnostic-hypothesis";

const common = {
  architectures: MECHANIC_ARCHITECTURES, reviewTrack: "OWNER_TEST",
  escalation: "Stop safely for lost windshield visibility or a vehicle stop warning. Smoke, fire or an overheating engine takes priority over cabin comfort.",
} as const;
const safety = "Use existing observations. Leave refrigerant, hot coolant, moving blower parts and high-voltage equipment to qualified service.";
const condenser = finding("insufficient-condenser-airflow", "Insufficient airflow across the condenser can reduce cooling, particularly at low vehicle speed.",
  ["cooling-request-and-ambient-load-confirmed", "condensing-circuit-layout-verified", "actual-condenser-airflow-checked", "system-response-compared-under-matched-load"],
  "A verified condenser airflow fault coincides with poor heat rejection and correcting airflow restores performance.",
  "Condenser airflow and its controls meet the applicable requirements during the fault.", ["hellaCoolingCapacity"]);
const feed = finding("blower-supply-or-control-interruption", "A missing supply, return or speed-control output can stop the cabin blower.",
  ["fitted-blower-circuit-mapped", "fan-command-confirmed", "power-return-and-control-checked-under-load"],
  "Testing localizes loss of the required motor drive to the supply or control path.",
  "Valid drive reaches the motor throughout the reported failure.", ["vwBlowerDiagnosis"]);
const motor = finding("blower-motor-or-wheel-stalled", "A motor or obstructed blower wheel can stop moving air despite valid electrical drive.",
  ["fitted-motor-drive-verified-under-load", "blower-wheel-and-motor-inspected", "fault-present-during-inspection"],
  "The motor or wheel fails the applicable mechanical and functional checks with valid drive.",
  "The motor and wheel deliver the required airflow during the affected operating state.", ["vwBlowerDiagnosis"]);
const heatSupply = finding("heater-core-heat-delivery-limited", "A coolant-fed heater may receive insufficient heat or circulation at idle.",
  ["coolant-fed-heater-confirmed", "engine-heat-and-operating-mode-established", "heater-inlet-outlet-and-flow-checked-at-fault", "air-mix-position-verified"],
  "The shop isolates insufficient heat delivery at the heater circuit while the cabin loses heat.",
  "The core receives and delivers the required heat during the complaint.", ["hellaHeaterFlow", "gmIdleHeat"]);
const electricHeat = finding("insufficient-electric-cabin-heat-output", "An electric heat source may deliver less heat than requested.",
  ["electric-cabin-heat-source-identified", "ambient-load-and-vehicle-state-recorded", "heating-request-confirmed", "applicable-heat-source-output-test-performed", "air-mix-response-verified"],
  "Vehicle-specific testing confirms insufficient heat at the fitted electric source while heating is requested.",
  "The electric heat source passes its applicable performance test during the loss of cabin heat.", ["doeElectricHeat"]);
const airMix = finding("cabin-heater-air-mix-position", "A temperature door can divert air away from an available heat source.",
  ["heat-source-output-confirmed", "heat-setting-and-blower-held", "actual-temperature-door-travel-checked"],
  "The temperature door fails to reach the heat position and the mismatch explains the cold outlet air.",
  "The temperature door reaches and holds its specified position through the event.", ["hellaHeaterFlow", "gmModeLinkage"]);
const modePosition = finding("air-distribution-position-error", "The outlet selector or its actuator may fail to reach the requested mode.",
  ["fitted-mode-control-identified", "request-and-drive-checked", "actual-mode-position-compared", "door-movement-free"],
  "The control fails its applicable position test with the outlet door free to move.",
  "The command and drive reach the requested position while the routing fault remains.", ["gmModePosition"]);
const modeLink = finding("air-distribution-door-or-linkage-binds", "A sticking door or disconnected linkage can prevent a change in outlet.",
  ["mode-request-confirmed", "drive-motion-and-door-motion-compared", "outlet-door-and-linkage-inspected"],
  "Inspection localizes lost motion or binding between the selector drive and the distribution door.",
  "The door and linkage travel correctly and the incorrect outlet flow is traced elsewhere.", ["gmModeLinkage"]);
const airflow = brakeAirflowEvidence["weak-vent-airflow"].hypotheses;

export const hvacEvidence = {
  "both-sides-cooling-poorly": {
    ...common, title: "Check cooling output at both front vents", competencyIds: ["cabin-thermal-performance", "refrigeration-heat-transfer"], relatedSystems: ["cooling"],
    requirements: ["Strong airflow with warm air from both zones calls for a shared cooling performance check. Record whether cooling changes between a stop and a moving vehicle."],
    symptomVariants: ["AC warm on both sides", "AC is warm on both sides", "both front vents blow warm with AC on", "both sides of the AC blow warm", "both zones cool poorly", "air conditioning is warm on both sides"],
    hypotheses: [sharedCoolingPerformance, condenser],
    checks: [technicianCheck("check-shared-cooling-delivery", "Ask for an A/C performance check using both front outlet temperatures, matching settings and the specified ambient conditions. Have the shop verify airflow, temperature-door positions and condenser cooling.",
      "Vent warmth alone cannot establish the refrigerant charge or a failed compressor.", safety, [sharedCoolingPerformance, condenser]),
      technicianCheck("compare-condenser-airflow-at-idle", "Since cooling improves while moving, ask the shop to compare condenser fan command with actual airflow at idle and record A/C performance during the same event.",
        "Use observations from a previous trip. Fan operation depends on the system's demand and control strategy.", safety, [condenser]), cabinTemperatureChecks.coolingOutput],
    verifiedFinding: "Output outside both reviewed limits establishes underperformance. A separate matched check is needed to isolate the cause.",
  },
  "blower-inoperative": {
    ...common, title: "Check the cabin blower command and motor", competencyIds: ["cabin-air-distribution", "loaded-circuit-behavior"], relatedSystems: ["electrical-electronics"],
    requirements: ["A silent fan at every setting calls for checking motor drive. If you can hear the fan, the next check is where the air is going."],
    symptomVariants: ["cabin blower stopped working", "cabin blower inoperative", "blower does not run at any speed", "heater fan is dead", "cabin fan won't turn on", "blower motor won't run", "no blower on any speed"],
    hypotheses: [feed, motor], checks: [technicianCheck("verify-blower-command-and-drive", "Have the shop compare the selected fan speed with motor operation, then check the fitted power, ground and control circuit under load before selecting a motor or controller.",
      "Tell the shop if any speed works or if the fan can be heard with no air at the selected outlet.", safety, [feed, motor])],
    verifiedFinding: "Matched electrical and mechanical tests separate loss of motor drive from a stalled motor or wheel.",
  },
  "heater-cold-at-idle": {
    ...common, title: "Check what supplies cabin heat at idle", competencyIds: ["cabin-thermal-performance", "cabin-air-distribution"], relatedSystems: ["cooling"],
    requirements: ["Identify the cabin heat source and whether the vehicle was warmed up. Heat that fades at a stop can involve coolant delivery on a coolant-fed system or the way air is mixed."],
    symptomVariants: ["heater blows cold at idle", "heat goes cold at stoplights", "heater only warms up while driving", "heater gets cold when stopped", "heat goes cold at idle"],
    hypotheses: [heatSupply, airMix, electricHeat], checks: [technicianCheck("compare-heat-source-and-door-at-idle", "For a coolant-fed heater, have the shop compare heater inlet and outlet temperatures and flow at idle with the air-mix door response. For electric heating, identify the fitted heat source and check its requested and actual output.",
      "Share whether the engine was running or stopped automatically. Leave hot cooling systems closed.", safety, [heatSupply, airMix, electricHeat]),
      technicianCheck("verify-electric-cabin-heat-output", "Have a qualified shop identify the fitted electric heating system and compare requested heat with delivered heat and air-mix door response in the affected vehicle mode.",
        "Share the outside temperature, climate settings and whether the vehicle was in Ready mode. Leave high-voltage and refrigerant circuits closed.", safety, [electricHeat, airMix])],
    verifiedFinding: "The installed heat source and the air-mix response are checked in the operating state that produced the cold air.",
  },
  "vent-mode-will-not-change": {
    ...common, title: "Compare the selected outlet with the mode door's movement", competencyIds: ["cabin-air-distribution"], relatedSystems: ["electrical-electronics"],
    requirements: ["If air still flows but stays at the floor, dashboard or windshield regardless of the selected mode, the distribution control needs inspection."],
    symptomVariants: ["vents stuck on defrost", "air only comes out of the floor vents", "vent mode won't change", "vents stuck on floor", "air only blows through the defrost vents"],
    hypotheses: [modePosition, modeLink], checks: [technicianCheck("verify-mode-command-and-linkage", "Ask the shop to compare the selected mode, actuator or cable movement, and actual airflow at each outlet. Check the door and linkage before choosing a replacement.",
      "Record which outlets still work. Keep the vehicle parked if the windshield cannot be kept clear.", safety, [modePosition, modeLink])],
    verifiedFinding: "An observed difference between requested mode, drive movement and door travel localizes the fault.",
  },
  "evaporator-icing": {
    ...common, title: "Check for evaporator icing during the airflow loss", competencyIds: ["refrigeration-heat-transfer", "cabin-air-distribution"], relatedSystems: ["electrical-electronics"],
    requirements: ["Airflow that fades during A/C use and returns after the system rests can fit evaporator icing. A blower dropout or another air-path restriction can feel similar."],
    symptomVariants: ["AC airflow returns after thawing", "evaporator freezes up", "evaporator icing", "AC airflow returns after turning cooling off", "evaporator keeps freezing"],
    hypotheses: airflow, checks: [technicianCheck("compare-icing-with-blower-and-air-path", "Ask the shop to check for evaporator icing during the loss of airflow, while comparing blower delivery, evaporator temperature and non-ice obstructions under the same settings.",
      "Note whether the blower stayed audible and whether the air volume returned after cooling was switched off. Avoid opening the refrigerant circuit.", safety, airflow)],
    verifiedFinding: "Ice verified during the restriction, with normal blower delivery, supports icing. Timing alone cannot identify its underlying cause.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
