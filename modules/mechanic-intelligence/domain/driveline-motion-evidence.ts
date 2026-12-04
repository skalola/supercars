import { MECHANIC_ARCHITECTURES, type DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";
import { technicianCheck, verifiedDiagnosticHypothesis as finding } from "./verified-diagnostic-hypothesis";

const common = {
  architectures: MECHANIC_ARCHITECTURES, reviewTrack: "OWNER_TEST",
  escalation: "Stop safely and arrange assistance for loss of steering, braking or drive, or severe shaking that affects control.",
} as const;
const safety = "Use observations from a previous trip. Leave lifting, road testing and rotating-component inspections to a qualified shop.";
const turnConditions = ["driven-steered-wheel-confirmed", "repeated-click-localized-while-rolling-under-steering-load", "joint-and-wheel-end-compared"];
const outerJoint = finding("outer-joint-turning-noise", "An outer constant-velocity joint can click as it transmits torque through a turn.", turnConditions,
  "The joint inspection and sound localization identify the same joint.",
  "The joint passes its applicable checks and the click is localized elsewhere.", ["bmwTurningClick", "gmColdTurnClick"]);
const wheelContact = finding("turn-loaded-wheel-end-interface", "Contact between wheel-end mating surfaces can produce a similar click.", turnConditions,
  "An applicable wheel-end inspection isolates the clicking interface.",
  "The suspected interface is excluded while the same click is present.", ["bmwTurningClick"]);
const capture = ["wheel-and-shaft-speeds-established-for-fitted-driveline", "vibration-and-speed-recorded-together", "frequency-tracked-across-speeds"];
const shaft = finding("propeller-shaft-order-vibration", "A rotating propeller shaft or its joints can excite a vibration tied to shaft speed.", capture,
  "The vibration follows a shaft order and a separate inspection localizes its source to the shaft assembly.",
  "The vibration tracks a different rotating assembly and the shaft source is excluded.", ["gmVibrationOrders", "danaShaftVibration"]);
const wheel = finding("wheel-order-vibration", "A wheel or tire can produce a road-speed vibration felt through the vehicle.", capture,
  "The vibration tracks wheel rotation and a wheel or tire check confirms its contribution.",
  "The vibration persists after the suspected wheel or tire contribution is excluded.", ["gmVibrationOrders", "gmWheelVibration"]);
const lashConditions = ["torque-path-and-event-identified", "play-compared-at-individual-interfaces", "vehicle-specific-inspection-used"];
const lash = finding("cumulative-driveline-clearance", "Taking up normal clearance at several interfaces can produce a single clunk.", lashConditions,
  "Relevant interfaces meet their checks and the event is comparable on a like, known-good driveline.",
  "Inspection isolates abnormal play that accounts for the event.", ["gmTorqueReversal"]);
const play = finding("localized-driveline-play", "Excess movement at one connection can produce a clunk as torque reverses.", lashConditions,
  "Movement at the identified connection exceeds its applicable service criteria and coincides with the clunk.",
  "The suspected connection meets its criteria during the event and the source is localized elsewhere.", ["gmTorqueReversal"]);

export const drivelineMotionEvidence = {
  "outer-joint-click-on-turn": {
    ...common, relatedSystems: ["wheels-tires", "steering-suspension"], competencyIds: ["shaft-joint-articulation"],
    title: "Find where the turning click starts",
    requirements: ["A repeating click while rolling through a turn can come from an outer CV joint on a driven wheel or from the wheel end. The sound alone cannot identify an axle or side."],
    symptomVariants: ["clicking when I turn", "clicks on tight turns", "repeated clicking under power in a turn", "clicking while turning", "clicking on sharp turns"],
    hypotheses: [outerJoint, wheelContact],
    checks: [technicianCheck("localize-turning-click", "Tell the shop whether the click repeated as the wheels rolled, whether you were on the accelerator and whether it also happened while parked.",
      "Ask it to identify the driven wheels and compare the outer joint with the wheel-end contact surfaces before selecting parts.", safety, [outerJoint, wheelContact])],
    verifiedFinding: "A matched rolling event and a localized inspection distinguish the joint from a wheel-end interface.",
  },
  "driveshaft-speed-vibration": {
    ...common, relatedSystems: ["wheels-tires"], competencyIds: ["shaft-joint-articulation", "wheel-tire-uniformity"],
    title: "Compare the vibration with shaft and wheel speed",
    requirements: ["A vibration at a particular road speed can come from a wheel, tire or a fitted propeller shaft. Where you feel it in the cabin cannot distinguish them."],
    symptomVariants: ["driveshaft vibration", "propshaft speed vibration", "vibration at propeller shaft speed", "driveshaft shakes at highway speed"],
    hypotheses: [shaft, wheel],
    checks: [technicianCheck("compare-vibration-orders", "Have the shop confirm a propeller shaft is fitted, then compare the measured vibration frequency with wheel and shaft speeds from the same event.",
      "Share the speed range and any change on or off the throttle. A frequency match guides the inspection. The shop still needs to isolate the component.", safety, [shaft, wheel])],
    verifiedFinding: "A speed-related frequency match plus independent localization identifies the contributing assembly.",
  },
  "driveline-clunk-on-load-reversal": {
    ...common, relatedSystems: ["transmission"], competencyIds: ["shaft-joint-articulation"],
    title: "Locate the clunk as drive takes up",
    requirements: ["Lifting off and getting back on the accelerator reverses load through the driveline. A single clunk can reflect accumulated clearance or excess play at one connection."],
    symptomVariants: ["driveline clunk on load reversal", "clunk when I let off the gas", "clunk when I get back on the gas", "clunks going from coast to drive", "clunks when I lift off the throttle"],
    hypotheses: [lash, play],
    checks: [technicianCheck("localize-torque-reversal-play", "Tell the shop which throttle change produced the clunk. Ask it to locate the movement at individual connections and compare it with the service criteria for that driveline.",
      "If each connection checks out, a comparison with a like vehicle can help assess cumulative clearance. Total shaft movement alone cannot establish a failed joint or differential.", safety, [lash, play])],
    verifiedFinding: "A like-vehicle comparison or a localized out-of-spec movement distinguishes cumulative clearance from a specific defect.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
