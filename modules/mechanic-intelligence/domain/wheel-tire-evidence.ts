import { MECHANIC_ARCHITECTURES, type DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";
import { technicianCheck, verifiedDiagnosticHypothesis as finding, withDiagnosticMeasurement } from "./verified-diagnostic-hypothesis";

const common = {
  architectures: MECHANIC_ARCHITECTURES, reviewTrack: "OWNER_TEST",
  escalation: "Stop safely for a blowout, rapid deflation, outward sidewall bulge, exposed tire cords or loss of vehicle control. Arrange roadside assistance.",
} as const;
const safety = "Use parked observations or existing shop records. Leave lifting, dismounting and controlled vibration tests to a qualified shop.";
const treadLeak = finding("air-loss-through-tread", "Air can escape through an injury in the tread.",
  ["affected-tire-identified", "recurrent-cold-pressure-loss-documented", "active-leak-localized-at-tread"],
  "A leak test identifies escaping air at the tread injury.", "The tread holds under test and the loss is localized elsewhere.", ["michelinTread", "nhtsaTireSafety"]);
const beadLeak = finding("air-loss-at-bead-seat", "A leak can occur where the tire seals against the wheel.",
  ["affected-wheel-identified", "active-leak-localized-to-bead", "tire-and-wheel-interface-inspected"],
  "Testing and inspection identify a leak at the bead seat.", "The bead seals correctly and the active leak is localized elsewhere.", ["gmBeadLeak"]);
const imbalance = finding("wheel-assembly-mass-imbalance", "Uneven mass distribution can excite the vehicle as wheel speed rises.",
  ["wheel-speed-related-vibration-confirmed", "wheel-mounted-and-centered-correctly", "calibrated-balance-check", "same-event-rechecked"],
  "Correcting the measured assembly imbalance resolves the same vibration.",
  "Balance meets specification and an independent test isolates a different contributor.", ["gmVibrationOrders"]);
const force = withDiagnosticMeasurement(finding("excessive-tire-radial-force-variation", "A loaded tire can vary in stiffness around its circumference even when its mass is balanced.",
  ["balance-verified", "same-vibration-localized-to-assembly"], "Loaded force variation exceeds the applicable service limit.",
  "The assembly stays within its applicable force-variation limit.", ["gmVibrationOrders"]), {
  readings: [{ id: "assembly-radial-force-variation", unit: "N" }],
  conditions: ["calibrated-load-roller", "specified-tire-conditioning-and-pressure", "assembly-centered", "vehicle-specific-force-limit-in-matching-units"],
}, "ANY_ABOVE_MAXIMUM", "ALL_AT_OR_BELOW_MAXIMUM");
const alignment = finding("alignment-associated-tread-wear", "Axle geometry can contribute to asymmetric tread wear.",
  ["wear-depths-mapped-by-wheel-and-groove", "correct-load-and-ride-height", "steering-and-suspension-play-checked", "alignment-measured"],
  "Measured alignment is outside the applicable range in a direction consistent with the documented wear.",
  "Geometry meets the applicable criteria over the documented wear period and another cause is confirmed.", ["toyotaRoadCrown", "michelinTread"]);
const inflation = finding("inflation-and-load-associated-wear", "Operating pressure relative to load can change the distribution of tread wear.",
  ["wear-depths-mapped-by-wheel-and-groove", "pressure-and-load-history-reviewed", "actual-tire-application-confirmed"],
  "Documented pressure and loading history account for the observed pattern.",
  "Recorded cold pressures and loading match requirements through the wear period and another cause is identified.", ["nhtsaTireSafety", "michelinTread"]);
const direct = finding("direct-tpms-sensor-registration", "A direct monitor may lack the correct transmitter identity after wheel service.",
  ["direct-system-fitted", "all-cold-pressures-checked-against-placard", "wheel-transmissions-tested", "actual-and-registered-ids-compared"],
  "A functioning fitted transmitter is absent or mismatched in the registered set and correct matching resolves the fault.",
  "Transmitter identities, data and registered wheel locations agree during the warning.", ["gmDirectTpms", "nhtsaTireSafety"]);
const indirect = finding("indirect-tpms-calibration-baseline", "An indirect monitor may need a new reference after tire or pressure changes.",
  ["indirect-system-fitted", "correct-tires-and-cold-pressures-confirmed", "relevant-service-history-verified", "vehicle-specific-calibration-verified"],
  "The baseline was missing or invalid and the warning resolves after the specified calibration.",
  "The baseline is valid under the specified conditions and another fault explains the warning.", ["hondaIndirectTpms"]);

export const wheelTireEvidence = {
  "repeated-tire-pressure-loss": {
    ...common, title: "Locate the recurring tire leak", competencyIds: ["wheel-tire-uniformity"], relatedSystems: ["steering-suspension"],
    requirements: ["If the same tire drops repeatedly after inflation, compare it with the other cold tires and the placard for that axle. Temperature can change several readings together."],
    symptomVariants: ["tire keeps losing air", "same tire keeps going low", "slow leak in my tire", "one tire loses pressure overnight", "tire keeps losing pressure"],
    hypotheses: [treadLeak, beadLeak],
    checks: [technicianCheck("localize-recurring-pressure-loss", "Record each cold reading and when the tire was last filled. Have the shop leak-test the tread, valve and both bead seats before deciding on a repair.",
      "Keep a flat or rapidly deflating tire parked. A nail or an alert alone cannot establish leak location or repairability.", safety, [treadLeak, beadLeak])],
    verifiedFinding: "A localized leak test identifies where air escapes from the affected assembly.",
  },
  "speed-related-vibration": {
    ...common, title: "Compare wheel balance and loaded tire uniformity", competencyIds: ["wheel-tire-uniformity"], relatedSystems: ["driveline", "steering-suspension"],
    requirements: ["A vibration that follows road speed can come from imbalance or a tire that rolls unevenly under load. The speed range and changes with braking or throttle help narrow the source."],
    symptomVariants: ["vibration at highway speed", "steering wheel shakes at highway speeds", "car shakes at road speed", "wheel vibration at speed", "shakes at road speed", "vibrates at road speed", "vibration at road speed", "shakes at highway speed", "vibrates at highway speed"],
    hypotheses: [imbalance, force],
    checks: [technicianCheck("compare-balance-and-loaded-uniformity", "Share the speed range from a previous trip. Ask the shop to inspect the tires and wheels, verify mounting and balance, and check loaded tire uniformity if the vibration persists.",
      "The shop can compare the measured vibration with wheel speed. A speed match alone cannot identify a tire or exclude a driveline source.", safety, [imbalance, force])],
    verifiedFinding: "A matched event and assembly-specific testing distinguish imbalance from excessive loaded force variation.",
  },
  "uneven-tire-wear": {
    ...common, title: "Map tread wear before choosing an alignment or tire repair", competencyIds: ["wheel-tire-uniformity", "alignment-geometry"], relatedSystems: ["steering-suspension"],
    requirements: ["Where the tread has worn matters. One inner edge, both shoulders and the center are different clues. Today's pressure alone cannot establish how the tire wore."],
    symptomVariants: ["uneven tire wear", "uneven tread wear", "tires wear unevenly", "inner edge of my tire is worn", "tires wearing on the inside", "both shoulders are wearing"],
    hypotheses: [alignment, inflation],
    checks: [technicianCheck("map-depths-and-operating-history", "Ask the shop to record inner, center and outer tread depths for each wheel. Compare the wear map with pressure and load history, suspension play and measured alignment.",
      "Identify the wheel positions and any recent rotation. Exposed cords or a bulge require immediate attention.", safety, [alignment, inflation])],
    verifiedFinding: "The wear map, operating history and actual geometry support a specific contributor.",
  },
  "tire-pressure-warning-with-normal-pressure": {
    ...common, title: "Verify cold pressures before diagnosing the tire warning", competencyIds: ["wheel-tire-uniformity", "vehicle-module-networks"], relatedSystems: ["electrical-electronics"],
    requirements: ["Check each road tire with a gauge when cold against its axle's placard pressure. A warm reading or a dashboard number can hide an inflation problem."],
    symptomVariants: ["tire pressure warning with normal pressure", "TPMS light stays on", "tire light flashes then stays on", "TPMS light flashes then stays on", "TPMS light is on", "tire pressure light is on", "tire pressure light stays on", "TPMS warning despite correct pressure", "tire light stays on after filling", "tire pressure light won't go off"],
    hypotheses: [direct, indirect],
    checks: [technicianCheck("check-actual-pressures-and-monitor-type", "Record the cold gauge readings and the lamp sequence at startup. Ask which monitor is fitted. Direct systems use transmitters, while indirect systems infer changes from wheel rotation.",
      "Follow the manual's prerequisites before calibration or relearn. Check for recurring air loss before clearing any warning.", safety, [direct, indirect]),
      technicianCheck("check-monitor-malfunction-sequence", "A lamp that flashes and then stays on can signal a monitor malfunction. Have the shop save the TPMS faults and identify the system before any reset or parts decision.",
        "Continue checking pressures with a gauge while monitoring is unreliable. For direct systems verify transmitter data and IDs. For indirect systems verify tire setup, wheel-speed inputs and calibration.", safety, [direct, indirect]),
      technicianCheck("inspect-monitor-after-cold-pressure-comparison", "Give the shop the readings that matched the placard and any recent tire service history. On a direct monitor, compare the installed sensor IDs and transmitted pressures. On an indirect monitor, check tire setup and calibration history.",
        "Use the procedure for the installed monitor. A matching gauge reading at one moment cannot establish a failed sensor.", safety, [direct, indirect])],
    verifiedFinding: "With actual inflation established, system-specific checks verify a registration or baseline problem.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
