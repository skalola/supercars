import type { DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";
import { technicianCheck, verifiedDiagnosticHypothesis as finding } from "./verified-diagnostic-hypothesis";

const gasoline = ["GASOLINE", "HYBRID", "PLUG_IN_HYBRID"] as const;
const engineVehicles = [...gasoline, "DIESEL"] as const;
const reviewTrack = "OWNER_TEST";
const escalation = "If power or throttle response becomes unsafe in traffic, pull over safely and arrange assistance. Follow any stop warning.";
const safety = "Use existing scan data. Leave loaded, pressurized and powered-actuator testing to qualified service.";

const loadedMixture = ["gasoline-control-mode-identified", "same-bank-and-load-event", "commanded-and-observed-mixture-compared"];
const fuelShortfall = finding("fuel-delivery-shortfall-under-load", "The fuel system may fall short of demand as load rises.",
  [...loadedMixture, "relevant-fuel-circuit-tested-under-load"], "Qualified testing verifies inadequate delivery during the lean event.",
  "Fuel delivery meets the applicable requirement during that same lean event.", ["kiaFuelSupply"]);
const airflowBias = finding("underreported-high-airflow", "An airflow input may underreport air entering the engine at higher load.",
  [...loadedMixture, "metering-design-confirmed", "independent-airflow-plausibility-check"], "A qualified comparison verifies airflow underreporting during the fault.",
  "The airflow input agrees with the applicable reference at the affected load.", ["fordHighFlowMixture"]);
const boostSetup = ["boost-equipped-engine-confirmed", "same-load-speed-and-time", "same-pressure-units-and-reference"];
const chargePath = finding("charge-air-path-loss", "A leak or restriction in the charge-air path may prevent pressure from reaching target.",
  [...boostSetup, "underboost-verified", "charge-path-tested-by-applicable-procedure"], "A qualified check localizes a path defect that accounts for the verified underboost.",
  "The relevant charge-air path passes the applicable leak and restriction checks.", ["gmBoostControl", "nissanChargeAir"]);
const lowBoostControl = finding("boost-control-shortfall", "The fitted boost control may fail to produce the requested response.",
  [...boostSetup, "underboost-independently-verified", "charge-path-checked", "actuator-command-and-response-tested"],
  "A qualified control test isolates a command-path or actuator fault that explains the pressure shortfall.",
  "The fitted control and actuator meet their response criteria during the shortfall.", ["gmBoostControl", "nissanChargeAir"]);
const poorRegulation = finding("boost-regulation-cannot-reduce-pressure", "The fitted boost-control mechanism may fail to reduce pressure when commanded.",
  [...boostSetup, "overboost-independently-verified", "fitted-control-layout-identified", "command-and-response-tested"], "Testing isolates loss of control response during a verified overboost event.",
  "The mechanism responds as specified during the matched command test.", ["gmBoostControl"]);
const pressureBias = finding("misleading-boost-pressure-input", "A biased pressure input may make the recorded boost departure misleading.",
  [...boostSetup, "independent-pressure-reference-validated"], "The indicated pressure differs from an independent reference outside the applicable tolerance.",
  "The indicated and reference pressures agree during the reported deviation.", ["gmBoostControl", "vwBoostSignals"]);
const intakeSetup = ["fitted-air-measurement-layout-confirmed", "same-operating-point", "engine-specific-monitor-identified"];
const intakeLeak = finding("intake-path-affects-load-calculation", "An intake-path fault may change the relationship between throttle, airflow and manifold pressure.",
  [...intakeSetup, "intake-path-tested"], "A localized air-path defect explains the mismatch under the applicable test.",
  "The relevant intake paths meet the applicable checks during the complaint.", ["fordAirPlausibility"]);
const intakeSignal = finding("implausible-intake-sensor-input", "One fitted intake input may report an implausible value for the operating state.",
  [...intakeSetup, "relevant-signal-independently-checked"], "An independent reference isolates a signal or circuit deviation.",
  "The fitted inputs meet their individual reference checks during the mismatch.", ["audiAirMonitor", "fordAirPlausibility", "hyundaiAirCorrelation"]);
const throttleSetup = ["electronic-throttle-confirmed", "pedal-command-and-angle-time-aligned", "actual-angle-feedback-validated"];
const limitedRequest = finding("controller-limits-throttle-request", "A control strategy may limit the throttle request despite valid pedal input.",
  [...throttleSetup, "engine-torque-control-state-recorded"], "The active control state accounts for the limited command and the plate follows it.",
  "No applicable torque limit is active and the command rises normally during the hesitation.", ["vwPedalOverride", "fordThrottleControl"]);
const slowPlate = finding("throttle-response-lags-command", "Actual throttle movement may lag the controller’s command.",
  [...throttleSetup, "commanded-movement-confirmed"], "The valid angle feedback and applicable actuator test verify a delay outside the vehicle’s criteria.",
  "Actual movement tracks the command within the vehicle’s criteria during the hesitation.", ["fordThrottleControl"]);

export const airAndBoostEvidence = {
  "high-load-lean-condition": {
    title: "Lean mixture under load", architectures: gasoline, reviewTrack, competencyIds: ["mixture-and-gas-exchange", "engine-control-feedback"],
    requirements: ["Confirm a gasoline engine, affected bank, load and fuel-control mode when the mixture was reported lean."],
    symptomVariants: ["lean under load", "runs lean under acceleration", "lean only at high load", "fuel trims rise under load", "lean at wide open throttle"],
    relatedSystems: ["fuel-delivery", "engine-combustion"], hypotheses: [fuelShortfall, airflowBias],
    checks: [technicianCheck("verify-loaded-mixture-and-delivery", "Compare commanded and measured mixture on the affected bank in the saved load event. If lean operation is confirmed, check fuel delivery at that load and verify the airflow input independently.", "Record whether the engine was in closed loop or enrichment. An idle fuel trim or a frozen trim value during open-loop operation cannot establish the mixture under load.", safety, [fuelShortfall, airflowBias])],
    verifiedFinding: "Matched mixture, delivery and airflow evidence can distinguish inadequate fuel supply from underreported air.", escalation,
  },
  "boost-below-request": {
    title: "Boost pressure below target", architectures: engineVehicles, reviewTrack, competencyIds: ["mixture-and-gas-exchange", "engine-control-feedback"],
    requirements: ["Confirm the engine has forced induction and identify the pressure measurement point."],
    symptomVariants: ["boost below request", "boost pressure below target", "actual boost lower than requested", "turbo is underboosting", "underboost", "boost is lower than requested", "low boost under load"],
    relatedSystems: ["engine-combustion", "electrical-electronics"], hypotheses: [chargePath, lowBoostControl, pressureBias],
    checks: [technicianCheck("verify-underboost-and-charge-path", "Compare requested and measured boost from the same event using the same units and pressure reference. If pressure is genuinely low, have the shop check the charge-air path for leakage or restriction and verify the fitted boost control.", "Gauge pressure is relative to atmosphere. A scan value in absolute pressure needs the local atmospheric reference before comparison.", safety, [chargePath, lowBoostControl, pressureBias])],
    verifiedFinding: "An independently verified pressure shortfall and a localized charge-path fault support a delivery loss.", escalation,
  },
  "boost-above-request": {
    title: "Boost pressure above target", architectures: engineVehicles, reviewTrack, competencyIds: ["engine-control-feedback", "mixture-and-gas-exchange"],
    requirements: ["Identify the forced-induction system, its control mechanism and the pressure reference used."],
    symptomVariants: ["boost above request", "boost pressure above target", "actual boost higher than requested", "turbo is overboosting", "overboost", "boost is higher than requested", "boost overshoots target"],
    relatedSystems: ["engine-combustion", "electrical-electronics"], hypotheses: [poorRegulation, pressureBias],
    checks: [technicianCheck("verify-overboost-and-control-response", "Have the shop verify actual pressure against the request in the same event and pressure reference. If overboost is real, compare the command to reduce boost with the response of the fitted actuator and its control circuit.", "Wastegate and variable-geometry systems use different controls. Avoid another hard acceleration to recreate the spike.", safety, [poorRegulation, pressureBias])],
    verifiedFinding: "A verified pressure overshoot plus an isolated control-response fault supports a regulation problem.", escalation,
  },
  "intake-air-measurement-disagreement": {
    title: "Intake airflow and pressure readings disagree", architectures: engineVehicles, reviewTrack, competencyIds: ["mixture-and-gas-exchange", "engine-control-feedback"],
    requirements: ["Identify which airflow, manifold pressure and throttle inputs this engine measures or calculates."],
    symptomVariants: ["maf and map disagree", "intake airflow mismatch", "airflow and manifold pressure disagree", "airflow does not match throttle position"],
    relatedSystems: ["electrical-electronics", "engine-combustion"], hypotheses: [intakeLeak, intakeSignal],
    checks: [technicianCheck("verify-intake-air-plausibility", "Compare the fitted airflow, manifold pressure and throttle signals at the same engine speed and load against the vehicle’s expected relationship. Check the air path and validate any suspect signal independently.", "Mass flow and pressure use different units. Their values cannot be compared for numerical equality. Confirm the monitor and applicable calibration before choosing a sensor.", safety, [intakeLeak, intakeSignal])],
    verifiedFinding: "Applicable air-path and signal checks localize the reason for a repeatable correlation failure.", escalation,
  },
  "throttle-response-delay": {
    title: "Delay between pedal input and throttle response", architectures: gasoline, reviewTrack, competencyIds: ["driveability-observations", "engine-control-feedback"],
    requirements: ["Confirm an electronic throttle on a gasoline engine and note the warning lamps and operating conditions."],
    symptomVariants: ["delayed throttle response", "throttle lag", "throttle response delay", "gas pedal responds late", "lag when i press the gas pedal", "throttle lags behind the pedal"],
    relatedSystems: ["electrical-electronics", "engine-combustion"], hypotheses: [limitedRequest, slowPlate],
    checks: [technicianCheck("separate-pedal-request-and-throttle-motion", "Compare time-aligned pedal input, commanded throttle angle and measured angle. If the command stays low, check brake input and active torque limits. If the command rises but the plate lags, verify feedback and actuator response.", "Pedal percentage and throttle angle need not match. Engine speed rising promptly while road speed lags points to a different investigation.", safety, [limitedRequest, slowPlate])],
    verifiedFinding: "A matched capture and the applicable verification distinguish an intentionally limited command from delayed plate motion.", escalation,
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
