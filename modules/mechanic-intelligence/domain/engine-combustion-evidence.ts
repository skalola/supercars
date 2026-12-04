import type { DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";
import { verifiedDiagnosticHypothesis as finding } from "./verified-diagnostic-hypothesis";

const spark = ["GASOLINE", "HYBRID", "PLUG_IN_HYBRID"] as const;
const engines = [...spark, "DIESEL"] as const;
const stopWarning = "A flashing engine light, oil-pressure warning or sudden severe loss of power takes priority. Pull over safely and arrange assistance.";
const shopSafety = "Use observations already made and saved scan data. Leave running-engine, pressure and ignition tests to a qualified technician.";

type Hypothesis = ReturnType<typeof finding>;
function check(id: string, action: string, prerequisite: string, hypotheses: Hypothesis[]) {
  return {
    id, actor: "TECHNICIAN_TEST", action, prerequisite, safety: shopSafety,
    distinguishes: hypotheses.map(({ id }) => id),
    sources: [...new Set(hypotheses.flatMap(({ sources }) => sources))],
  } as const;
}

const idleLeak = finding("warm-idle-unmetered-air", "An intake leak can upset mixture most at idle.",
  ["closed-loop-operation-confirmed", "idle-and-raised-speed-same-bank", "warm-fault-present"],
  "Trim changes with speed and the applicable leak test localizes unmetered air.",
  "The relevant air path passes the applicable leak check during the fault.", ["fordIdleTrim"]);
const loadedIgnition = finding("load-sensitive-ignition-fault", "A single ignition component may lose spark reliability under load.",
  ["spark-ignition-confirmed", "same-load-window", "one-compatible-component-compared", "comparison-cylinder-originally-unaffected"],
  "The misfire moves to the comparison cylinder with the one ignition component tested.",
  "The misfire remains on the original cylinder during the matched comparison.", ["vwMisfireDistribution"]);
const sharedFuel = finding("multi-cylinder-supply-deviation", "Several cylinders may be affected by the same fuel-supply disturbance.",
  ["affected-cylinder-distribution-recorded", "same-misfire-event", "relevant-pressure-circuit-validated"],
  "The applicable test confirms a common supply shortfall while multiple cylinders misfire.",
  "The common supply meets the applicable pressure requirement during the misfires.", ["vwMisfireDistribution", "kiaFuelSupply"]);
const crankSignal = finding("cranking-speed-signal-missing", "A rotating engine can lack a valid speed input at the controller.",
  ["engine-rotation-verified", "engine-controller-powered", "cranking-event-captured"],
  "A qualified signal check isolates loss of the speed input while the engine turns.",
  "The controller receives a valid speed input throughout the unsuccessful start.", ["mackCrankingSignal"]);
const crankFuel = finding("insufficient-starting-fuel-pressure", "Fuel pressure may fail to reach the requirement during the start attempt.",
  ["fuel-system-architecture-identified", "correct-cranking-speed", "applicable-pressure-circuit-verified", "failed-start-event-captured"],
  "Pressure in the relevant circuit falls below the applicable cranking requirement.",
  "The relevant circuit meets its starting-pressure requirement during the unsuccessful start.", ["bmwExtendedCrank", "gmDieselHardStart"]);
const idleAir = finding("idle-airflow-limited", "Available airflow may be insufficient when the engine must carry an accessory load at idle.",
  ["idle-control-architecture-confirmed", "engine-commanded-to-run", "accessory-state-matches-stall"],
  "The applicable inspection and control test verify an airflow restriction during the stall.",
  "The airflow path and idle control meet the applicable checks under the same load.", ["gmIdleLoad"]);
const sealingSetup = ["cylinder-identified", "compression-test-setup-validated", "applicable-leakage-test-performed"];
const valveLeak = finding("valve-sealing-loss", "Pressure can escape through an intake or exhaust valve.",
  sealingSetup, "Excess leakage is localized to the intake or exhaust path.", "The valves seal within the applicable leakage criteria.", ["gmCylinderLeakage"]);
const boreLeak = finding("piston-cylinder-sealing-loss", "Pressure can escape past the piston into the crankcase.",
  sealingSetup, "Excess leakage is localized to the crankcase.", "Crankcase leakage meets the applicable criteria.", ["gmCylinderLeakage"]);
const grade = finding("gasoline-grade-below-requirement", "Fuel below the required octane rating increases susceptibility to spark knock.",
  ["spark-ignition-confirmed", "required-grade-from-vehicle-manual", "actual-tank-grade-verified", "same-octane-rating-scale"],
  "The verified fuel grade is below the engine’s required minimum.", "The verified fuel grade meets or exceeds the engine’s requirement.", ["doeFuelOctane"]);

export const engineCombustionEvidence = {
  "warm-idle-misfire": {
    title: "Misfire at warm idle", architectures: spark, reviewTrack: "OWNER_TEST",
    competencyIds: ["mixture-and-gas-exchange", "driveability-observations"],
    requirements: ["Confirm a gasoline engine, normal operating temperature and closed-loop operation before interpreting fuel trims."],
    symptomVariants: ["misfires at warm idle", "warm idle misfire", "misfires at idle when warm", "misfire at idle once warmed up"],
    relatedSystems: ["air-and-boost", "fuel-delivery"], hypotheses: [idleLeak],
    checks: [check("compare-warm-idle-mixture", "Ask the shop to record which cylinders misfire and compare fuel correction on the same bank at warm idle and at higher engine speed. If the correction eases, verify the intake path for leaks.", "Fuel correction is a clue. A cylinder-specific misfire with normal trims calls for cylinder-level checks.", [idleLeak])],
    verifiedFinding: "Testing localizes a leak under the conditions where the idle complaint occurs.", escalation: stopWarning,
  },
  "misfire-under-load": {
    title: "Misfire under engine load", architectures: spark, reviewTrack: "OWNER_TEST",
    competencyIds: ["spark-energy-and-timing", "driveability-observations"],
    requirements: ["Confirm spark ignition and record the load and affected cylinders from saved data."],
    symptomVariants: ["misfire under load", "misfires under load", "misfires when accelerating", "misfires going uphill"],
    relatedSystems: ["fuel-delivery", "electrical-electronics"], hypotheses: [loadedIgnition, sharedFuel],
    checks: [check("isolate-load-sensitive-misfire", "Use the saved load, speed and cylinder counts. For one affected cylinder, have the shop isolate ignition one component at a time. If several cylinders are affected together, check their common fuel supply during the fault.", "A normal idle check can miss a fault that appears only under load. Avoid deliberately provoking it on the road.", [loadedIgnition, sharedFuel])],
    verifiedFinding: "Matched-event tests distinguish a cylinder-specific ignition fault from a shared supply deviation.", escalation: stopWarning,
  },
  "intermittent-multiple-cylinder-misfire": {
    title: "Intermittent misfires across cylinders", architectures: engines, reviewTrack: "OWNER_TEST",
    competencyIds: ["driveability-observations", "engine-control-feedback"],
    requirements: ["Identify the engine and confirm which cylinders actually missed in the same event."],
    symptomVariants: ["intermittent multiple cylinder misfire", "random misfires on several cylinders", "intermittent misfires across cylinders", "random misfires on multiple cylinders"],
    relatedSystems: ["fuel-delivery"], hypotheses: [sharedFuel],
    checks: [check("compare-misfire-event-distribution", "Ask the shop to compare saved fault conditions and per-cylinder counts, where available. If several cylinders miss together, check common fuel delivery. If one cylinder repeatedly leads, isolate that cylinder first.", "A random-misfire code alone cannot show that all cylinders missed together.", [sharedFuel])],
    verifiedFinding: "A common supply deviation is verified during the event involving several cylinders.", escalation: stopWarning,
  },
  "cranks-without-starting": {
    title: "The engine turns but doesn’t start", architectures: engines, reviewTrack: "OWNER_TEST",
    competencyIds: ["engine-support-systems", "engine-control-feedback"],
    requirements: ["Confirm the engine physically turns and fails to fire. Identify the powertrain and any start authorization warning."],
    symptomVariants: ["cranks but won't start", "cranks without starting", "turns over but won't start", "cranks but will not start", "cranks but doesn't start", "cranks normally but won't start"],
    relatedSystems: ["starting-charging", "fuel-delivery", "electrical-electronics"], hypotheses: [crankSignal, crankFuel],
    checks: [check("verify-speed-during-no-start", "Share the exact warning and any saved scan. Have the shop verify that the controller sees engine speed during cranking. With speed present, the engine-specific next checks include fuel delivery, compression and spark on gasoline engines.", "A missing scan reading alone cannot distinguish sensor, wiring, module power or tool support.", [crankSignal, crankFuel])],
    verifiedFinding: "The speed signal is independently verified during actual engine rotation.", escalation: "Stop attempting to start if fuel is leaking, smoke appears or there is a new mechanical rattle.",
  },
  "stall-at-idle": {
    title: "Engine stalls at idle", architectures: spark, reviewTrack: "OWNER_TEST",
    competencyIds: ["driveability-observations", "engine-control-feedback"],
    requirements: ["For a gasoline engine, establish whether it should have stayed running. Identify the fitted idle control and accessory state."],
    symptomVariants: ["stalls at idle", "engine dies at stoplights", "engine stalls when idling", "stalls with the air conditioning on at idle"],
    relatedSystems: ["air-and-boost", "hvac"], hypotheses: [idleAir],
    checks: [check("compare-idle-load-response", "Tell the shop whether the A/C was on and whether the engine restarted by itself. If it should have kept running, compare actual idle speed with the commanded speed and inspect the fitted idle-control system during the load change.", "A normal automatic stop/start event can look like a stall. If stalling recurs in traffic, pull over safely and arrange assistance.", [idleAir])],
    verifiedFinding: "A qualified test isolates the airflow restriction during the unintended stall.", escalation: "Recurrent stalling in traffic calls for roadside assistance.",
  },
  "low-cylinder-compression": {
    title: "Low cylinder compression", architectures: engines, reviewTrack: "OWNER_TEST",
    competencyIds: ["engine-mechanical-condition", "head-valve-motion"],
    requirements: ["Record the affected cylinders, units, temperature and cranking conditions."],
    symptomVariants: ["low cylinder compression", "one cylinder has low compression", "compression low on one cylinder", "low compression on cylinder"],
    relatedSystems: ["starting-charging"], hypotheses: [valveLeak, boreLeak],
    checks: [check("verify-compression-and-localize-leakage", "Share every cylinder reading, its units and the test conditions. Have the shop verify the low reading against this engine’s specification, then use the applicable leakage test to distinguish a valve leak from leakage past the piston.", "An isolated number or an audible hiss cannot establish which component needs repair.", [valveLeak, boreLeak])],
    verifiedFinding: "Verified low compression and a separately localized excess leak establish a sealing path.", escalation: stopWarning,
  },
  "spark-knock": {
    title: "Pinging under load on a gasoline engine", architectures: spark, reviewTrack: "OWNER_TEST",
    competencyIds: ["spark-energy-and-timing", "mixture-and-gas-exchange"],
    requirements: ["Confirm gasoline operation and distinguish a light load-related ping from a deep mechanical knock."],
    symptomVariants: ["spark knock", "pinging under load", "engine pings going uphill", "pinging when accelerating"],
    relatedSystems: ["fuel-delivery"], hypotheses: [grade],
    checks: [check("compare-required-and-used-grade", "Compare the fuel grade on the receipt with the minimum required in the owner’s manual, using the same rating scale. If the grade matches or the noise persists, have the shop identify the noise before buying parts.", "A sound alone cannot establish detonation. Avoid heavy load until the noise is assessed.", [grade])],
    verifiedFinding: "A verified grade mismatch supports increased knock risk. Identifying the noise itself requires separate evidence.", escalation: stopWarning,
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
