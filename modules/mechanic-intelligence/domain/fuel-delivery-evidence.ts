import { verifiedDiagnosticResult, type DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";
import type { Mechanic100SourceId } from "./mechanic-100-sources";

const engineVehicles = ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID"] as const;
const shopSafety = "Leave fuel lines closed. A qualified technician should perform fuel-system tests.";

function finding(id: string, description: string, conditions: string[], supports: string, contradicts: string, sources: Mechanic100SourceId[]) {
  return {
    id, description, sources,
    supports: [verifiedDiagnosticResult(id + "-supported", supports, [...conditions, id + "-confirmed-by-applicable-test"])],
    contradicts: [verifiedDiagnosticResult(id + "-contradicted", contradicts, [...conditions, id + "-excluded-by-applicable-test"])],
  };
}

const injector = finding("unequal-metered-fuel", "An injector may meter a different quantity than its peers.",
  ["injection-layout-confirmed", "applicable-balance-procedure-completed", "required-engine-conditions-met"],
  "A qualified balance test isolates an outlying cylinder.", "All cylinders meet the applicable balance criteria during the test.", ["gmInjectorBalance"]);
const parked = finding("delayed-fuel-pressure-build", "Fuel pressure may take too long to build on the first start after parking.",
  ["fuel-circuit-identified", "matching-park-duration", "normal-cranking-speed-verified", "first-start-pressure-trace-validated"],
  "Pressure builds too slowly during the reproduced long crank.", "Pressure builds within the applicable criteria while the long crank occurs.", ["bmwExtendedCrank"]);
const hot = finding("abnormal-hot-soak-pressure", "Fuel pressure may leave the permitted range during a hot soak.",
  ["applicable-pressure-procedure-confirmed", "hot-restart-fault-reproduced", "pressure-trace-validated"],
  "The applicable test verifies abnormal pressure through the hot soak.", "The pressure stays within the applicable range through the reproduced fault.", ["gmHotFuelPressure", "bmwExtendedCrank"]);
const leak = finding("external-liquid-fuel-leak", "Liquid fuel may be escaping from the vehicle.",
  ["fuel-system-identified", "reported-leak-conditions-covered", "qualified-external-leak-inspection-complete"],
  "A qualified inspection identifies liquid fuel escaping at a specific location.", "A qualified inspection excludes an external liquid leak during the reported event.", ["gmHotFuelPressure", "fordFuelOdor"]);
const quality = finding("fuel-outside-required-specification", "Fuel in the tank may be incompatible with the engine or contaminated.",
  ["required-fuel-identified", "representative-tank-sample-verified", "applicable-fuel-quality-procedure-used"],
  "Testing identifies incorrect fuel or contamination in the vehicle sample.", "Testing verifies that the sample meets the relevant requirements for the suspected contaminant or fuel mismatch.", ["fordWrongFuel", "gmHotDieselFuel", "vwDieselRailDiagnostics"]);

function check(id: string, hypothesis: typeof injector, action: string, prerequisite: string) {
  return { id, actor: "TECHNICIAN_TEST", action, prerequisite, safety: shopSafety, distinguishes: [hypothesis.id], sources: hypothesis.sources } as const;
}

export const fuelDeliveryEvidence = {
  "uneven-injector-delivery": {
    title: "Uneven injector delivery", architectures: engineVehicles, reviewTrack: "OWNER_TEST",
    competencyIds: ["mixture-and-gas-exchange"], requirements: ["Confirm the fitted injection system and its cylinder comparison procedure."],
    symptomVariants: ["uneven injector delivery", "injector balance uneven", "one injector flows less", "injector balance test failed"],
    relatedSystems: ["engine-combustion"], hypotheses: [injector],
    checks: [check("compare-injector-delivery", injector, "Ask the shop to compare delivery across cylinders using the test specified for this injection system.", "A rough idle or misfire counter alone cannot measure injector delivery.")],
    verifiedFinding: "An applicable cylinder comparison identifies a repeatable delivery imbalance.",
    escalation: "Stop safely for a suspected fuel leak or a flashing warning with severe shaking.",
  },
  "extended-cranking-after-park": {
    title: "Long crank on the first start after parking", architectures: engineVehicles, reviewTrack: "OWNER_TEST",
    competencyIds: ["mixture-and-gas-exchange", "battery-starting-load"], requirements: ["Record parking duration, engine temperature and cranking speed."],
    symptomVariants: ["long crank after sitting overnight", "extended cranking after parking", "cranks a long time after sitting", "takes longer to start after sitting"],
    relatedSystems: ["starting-charging", "engine-combustion"], hypotheses: [parked],
    checks: [check("capture-pressure-on-first-start", parked, "Ask the shop to capture fuel pressure from the first crank after the usual parking interval and compare it with the vehicle’s starting specification.", "Verify normal cranking speed first. A reading taken after the engine starts can miss the event.")],
    verifiedFinding: "A qualified trace shows whether pressure builds on time during the delayed start.",
    escalation: "Keep the engine off if fuel is visible or there is a raw fuel odor.",
  },
  "hot-restart-difficulty": {
    title: "Difficulty restarting a warm engine", architectures: engineVehicles, reviewTrack: "OWNER_TEST",
    competencyIds: ["mixture-and-gas-exchange"], requirements: ["Identify fuel type, engine temperature and the time between shutdown and restart."],
    symptomVariants: ["hard to restart when hot", "hot restart difficulty", "hard hot restart", "won't restart when warm"],
    relatedSystems: ["engine-combustion", "starting-charging"], hypotheses: [hot],
    checks: [check("capture-hot-soak-pressure", hot, "With normal cranking speed, have the shop compare fuel pressure through shutdown and the failed warm restart with the procedure for this engine.", "Record whether the same engine starts normally when cold. Pressure can be high or low depending on the system and fault.")],
    verifiedFinding: "A matched hot-restart trace distinguishes abnormal pressure from pressure within the vehicle’s criteria.",
    escalation: "Stop further attempts if fuel is leaking or a stop warning appears.",
  },
  "fuel-odor-or-visible-leak": {
    title: "Raw fuel odor or a visible fuel leak", architectures: engineVehicles, reviewTrack: "OWNER_TEST",
    competencyIds: ["emissions-reaction-and-containment"], requirements: ["Distinguish a reported odor from a professionally localized liquid leak."],
    symptomVariants: ["smell raw gasoline", "fuel smell inside car", "gasoline dripping under car", "visible fuel leak", "smells like gas"],
    relatedSystems: ["exhaust-emissions"], hypotheses: [leak],
    checks: [check("localize-external-fuel-leak", leak, "Arrange towing so a qualified shop can identify the source of the odor or liquid before the engine is run again.", "A smell alone cannot identify a leaking component.")],
    verifiedFinding: "An inspection identifies the fluid and leak location under the relevant conditions.",
    escalation: "If driving, pull over safely and switch off. Get everyone clear, avoid sparks or flames, and arrange towing. Call emergency services from safety for fire or immediate danger.",
  },
  "incorrect-or-contaminated-fuel": {
    title: "Incorrect fuel or suspected contamination", architectures: engineVehicles, reviewTrack: "OWNER_TEST",
    competencyIds: ["mixture-and-gas-exchange"], requirements: ["Confirm the required fuel, what was dispensed and whether the engine ran after filling."],
    symptomVariants: ["put gasoline in diesel", "diesel in my gas tank", "filled with wrong fuel", "suspect contaminated fuel", "water in the fuel"],
    relatedSystems: ["engine-combustion", "diesel"], hypotheses: [quality],
    checks: [check("verify-fuel-identity-and-quality", quality, "Save the receipt and tell the shop what was dispensed and whether the engine ran. The shop can check a representative sample against the required fuel.", "Symptoms after a fill alone cannot establish contamination.")],
    verifiedFinding: "Verified fill records can identify a wrong fill. A qualified sample assessment can establish the suspected fuel-quality mismatch.",
    escalation: "If the wrong fuel went in, keep the engine off. If already driving, pull over safely, switch off, and arrange roadside assistance.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
