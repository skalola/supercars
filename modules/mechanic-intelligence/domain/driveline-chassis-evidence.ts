import { verifiedDiagnosticResult, type DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";
import { vibrationComparisonId } from "./driveline-check-progression";

const roadVehicle = {
  reviewTrack: "OWNER_TEST",
  architectures: ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID", "BATTERY_ELECTRIC"],
} as const;
const manual = {
  ...roadVehicle,
  architectures: ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID"],
  transmission: "MANUAL_FRICTION_CLUTCH",
} as const;
const technicianSafety = "Review existing records. Leave road testing, lifting, and component inspection to qualified service.";
const clutchConditions = ["same-gear-and-pedal-released-confirmed", "recorded-engine-speed-separates-from-driven-speed",
  "wheel-slip-excluded", "applicable-clutch-inspection-used"];
const releaseHoldingClutch = verifiedDiagnosticResult("release-system-holds-clutch-partly-disengaged",
  "The release system leaves the clutch partly disengaged with the pedal released.",
  [...clutchConditions, "release-system-fault-isolated"]);
const clutchFrictionLoss = verifiedDiagnosticResult("clutch-friction-capacity-loss-isolated",
  "Inspection isolates reduced friction or holding capacity, with release-system operation verified.",
  [...clutchConditions, "release-system-meets-specification", "friction-or-clamping-defect-confirmed"]);
const vibrationConditions = ["same-vibration-confirmed", "vehicle-speed-gear-and-road-matched", "drive-and-coast-compared",
  "vibration-source-checked-by-applicable-procedure"];
const drivelineLoad = verifiedDiagnosticResult("load-vibration-localized-to-driven-shaft-or-joint",
  "The vibration changes with applied torque and is localized to a driven shaft or joint.",
  [...vibrationConditions, "vibration-changes-with-torque", "driven-shaft-or-joint-source-confirmed"]);
const speedVibration = verifiedDiagnosticResult("speed-vibration-localized-to-wheel-or-tire",
  "The same vibration persists during matched-speed coast and is localized to a wheel or tire.",
  [...vibrationConditions, "vibration-persists-at-matched-speed-on-coast", "wheel-or-tire-source-confirmed"]);
const rollingNoiseConditions = ["integrated-manual-transaxle-confirmed", "same-rolling-noise-reproduced",
  "drive-coast-speed-and-load-documented", "applicable-noise-localization-used"];
const gearboxNoise = verifiedDiagnosticResult("manual-transaxle-gearbox-source-confirmed",
  "A qualified comparison and inspection localize the reproduced noise to the manual gearbox section.",
  [...rollingNoiseConditions, "gear-and-clutch-state-compared-at-matched-road-speed", "gearbox-section-source-verified"]);
const finalDriveNoise = verifiedDiagnosticResult("final-drive-noise-and-defect-localized",
  "The recorded noise is localized to the final drive and a matching defect is verified in its gears or bearings.",
  [...rollingNoiseConditions, "noise-localized-to-final-drive", "final-drive-defect-verified"]);
const rollingWheelNoise = verifiedDiagnosticResult("coast-noise-wheel-or-tire-source-confirmed",
  "A qualified comparison isolates the same rolling noise to a wheel end or tire.",
  [...rollingNoiseConditions, "wheel-ends-tires-and-driveline-compared", "wheel-end-or-tire-source-verified"]);
const steeringConditions = ["constant-pull-distinguished-from-wander", "road-surface-and-load-accounted-for",
  "tire-condition-and-cold-pressure-checked", "applicable-steering-procedure-used"];
const steeringPlay = verifiedDiagnosticResult("excess-steering-play-localized",
  "Inspection measures excess play and isolates it in the steering or suspension linkage.",
  [...steeringConditions, "play-exceeds-vehicle-specific-limit", "steering-or-suspension-play-localized"]);
const steeringGeometry = verifiedDiagnosticResult("wander-linked-to-alignment-geometry",
  "The documented steering geometry is outside specification and correcting it reduces the same wander.",
  [...steeringConditions, "steering-and-suspension-play-within-specification", "alignment-outside-vehicle-specific-range",
    "comparison-isolates-geometry-change"]);
const geometryWithinLimits = verifiedDiagnosticResult("alignment-geometry-within-limits",
  "The alignment readings remain within the applicable ranges under the documented inspection setup.",
  [...steeringConditions, "alignment-setup-matches-vehicle-specification", "relevant-alignment-readings-within-range"]);
const gearSelectionConditions = ["affected-gears-and-engine-state-documented", "applicable-manual-shift-inspection-used"];
const clutchDrag = verifiedDiagnosticResult("incomplete-clutch-release-confirmed",
  "The recorded comparison and clutch inspection confirm incomplete release with the pedal depressed.",
  [...gearSelectionConditions, "binding-linked-to-engine-running", "clutch-release-shortfall-confirmed"]);
const selectorBinding = verifiedDiagnosticResult("selector-binding-confirmed",
  "The observed binding persists with the engine stopped and is localized to the selector mechanism.",
  [...gearSelectionConditions, "binding-present-engine-off", "selector-mechanism-source-confirmed"]);
const selectorMovesNormally = verifiedDiagnosticResult("selector-operation-verified-normal",
  "The applicable inspection found no binding in the selector mechanism through the affected range.",
  [...gearSelectionConditions, "selector-operation-verified-through-affected-range"]);
const bumpConditions = ["same-noise-reproduced", "applicable-suspension-inspection-used", "noise-localized-at-affected-corner"];
const linkNoise = verifiedDiagnosticResult("stabilizer-link-noise-isolated",
  "Inspection connects the recorded noise with play or looseness at a stabilizer link attachment.",
  [...bumpConditions, "stabilizer-link-confirmed-as-source"]);
const strutNoise = verifiedDiagnosticResult("spring-or-strut-noise-isolated",
  "Inspection connects the recorded noise with the spring, perch, or strut mounting area.",
  [...bumpConditions, "spring-or-strut-confirmed-as-source"]);

export const drivelineChassisEvidence = {
  "clutch-slip": {
    ...manual,
    title: "Manual clutch slips with the pedal released",
    competencyIds: ["clutch-torque-transfer"],
    requirements: ["Confirm a manual friction clutch and identify whether the symptom occurred in an already engaged gear."],
    symptomVariants: ["revs rise without more speed", "clutch slipping uphill", "engine races with the clutch pedal up"],
    relatedSystems: ["driveline"],
    hypotheses: [
      { id: "clutch-release-system-preload", description: "The release system may be holding the clutch partly disengaged.",
        supports: [releaseHoldingClutch], contradicts: [clutchFrictionLoss], sources: ["sachsClutchSlip"] },
      { id: "clutch-friction-or-clamping-loss", description: "The clutch may have insufficient friction or clamping capacity.",
        supports: [clutchFrictionLoss], contradicts: [releaseHoldingClutch], sources: ["sachsClutchSlip", "hondaManualClutch"] },
    ],
    checks: [{
      id: "compare-clutch-release-with-slippage", actor: "TECHNICIAN_TEST",
      action: "Review the recorded speed mismatch and the clutch release and friction findings.",
      prerequisite: "Confirm pedal release and a fixed gear, rule out wheel slip, and use the vehicle’s clutch inspection criteria.",
      safety: technicianSafety, distinguishes: ["clutch-release-system-preload", "clutch-friction-or-clamping-loss"],
      sources: ["sachsClutchSlip", "hondaManualClutch"], engineeringAssertionIds: ["sliding-clutch-friction"],
    }],
    verifiedFinding: "The documented inspection distinguishes incomplete clutch engagement from a friction or clamping defect.",
    escalation: "Loss of drive, smoke, fire, or an active stop warning overrides a clutch comparison.",
  },
  "manual-gear-grind": {
    ...manual,
    title: "Grinding or binding while selecting a manual gear",
    competencyIds: ["manual-gear-selection", "clutch-torque-transfer"],
    requirements: ["Confirm a manual friction clutch and identify the affected gears and engine state."],
    symptomVariants: ["grinds going into gear", "hard to shift while running", "shifter still binds with the engine off"],
    relatedSystems: ["driveline"],
    hypotheses: [
      { id: "incomplete-clutch-release", description: "Clutch drag may keep loading the gearbox while the pedal is depressed.",
        supports: [clutchDrag], contradicts: [selectorBinding], sources: ["sachsClutchRelease"] },
      { id: "selector-mechanism-binding", description: "The selector mechanism may be binding independently of engine operation.",
        supports: [selectorBinding], contradicts: [selectorMovesNormally], sources: ["gmManualShift"] },
    ],
    checks: [{
      id: "review-engine-off-and-running-shift-observations", actor: "TECHNICIAN_TEST",
      action: "Review the recorded gear selection with engine off and running, then localize a clutch release or selector fault.",
      prerequisite: "Identify the affected gears and use the exact gearbox and clutch inspection criteria.",
      safety: technicianSafety, distinguishes: ["incomplete-clutch-release", "selector-mechanism-binding"],
      sources: ["sachsClutchRelease", "gmManualShift"],
    }],
    verifiedFinding: "A documented inspection isolates a release fault or selector fault. A grind on a single shift can still require internal gearbox diagnosis.",
    escalation: "Loss of drive or inability to engage any gear overrides routine checks.",
  },
  "vibration-on-acceleration": {
    ...roadVehicle,
    title: "Vibration during acceleration",
    competencyIds: ["shaft-joint-articulation", "wheel-tire-uniformity"],
    requirements: ["Identify the driveline layout and distinguish the reported vibration from braking or a shift event."],
    symptomVariants: ["shakes under throttle", "vibration that eases when lifting off", "shudders on acceleration"],
    relatedSystems: ["wheels-tires", "transmission"],
    contextObservations: [{
      id: "acceleration-vibration-reported", kind: "SYMPTOM",
      description: "Vibration is reported under acceleration. This alone cannot identify the source.",
      sources: ["mazdaDriveVibration", "danaShaftVibration"],
    }],
    hypotheses: [
      { id: "load-dependent-driveline-vibration", description: "A loaded shaft or joint may be contributing to the vibration.",
        supports: [drivelineLoad], contradicts: [speedVibration], sources: ["mazdaDriveVibration", "danaShaftVibration"] },
      { id: "road-speed-wheel-or-tire-vibration", description: "A wheel or tire disturbance may persist at the same road speed.",
        supports: [speedVibration], contradicts: [drivelineLoad], sources: ["gmWheelVibration"] },
    ],
    checks: [{
      id: vibrationComparisonId, actor: "TECHNICIAN_TEST", action: "Compare verified vibration records in drive and coast at the same road speed and gear.",
      prerequisite: "Match the speed, gear and road. Confirm the suspected vibration source with the applicable procedure.",
      safety: technicianSafety, distinguishes: ["load-dependent-driveline-vibration", "road-speed-wheel-or-tire-vibration"],
      sources: ["mazdaDriveVibration", "danaShaftVibration", "gmWheelVibration"],
    }],
    verifiedFinding: "The matched comparison and inspection localize the reported vibration, with neutral context retained when the source is unresolved.",
    escalation: "Loss of drive or steering control, visible tire damage with unsafe handling, or an active stop warning takes priority.",
  },
  "differential-noise-on-coast": {
    ...manual,
    title: "Whine or growl on coast in a manual transaxle",
    competencyIds: ["manual-transaxle"],
    requirements: ["Confirm a manual gearbox and final drive that share a housing. Match the complaint to the recorded drive-to-coast event."],
    symptomVariants: ["manual transaxle whines when I let off the gas", "growl stays at the same speed in another gear", "whine gets louder when coasting"],
    relatedSystems: ["transmission", "wheels-tires"],
    contextObservations: [{
      id: "rolling-noise-changes-on-throttle-lift", kind: "SYMPTOM",
      description: "A change on throttle lift records when the noise occurs. Its source remains open.",
      sources: ["gmFinalDriveNoise", "mazdaWheelNoiseMimic"],
    }],
    hypotheses: [
      { id: "manual-transaxle-gearbox-noise", description: "The gearbox section of an integrated manual transaxle may contribute to the noise.",
        supports: [gearboxNoise], contradicts: [finalDriveNoise, rollingWheelNoise], sources: ["scionManualTransaxleNoise", "toyotaGearWhine"] },
      { id: "coast-noise-from-final-drive", description: "The final drive gear mesh or a bearing may contribute to the noise.",
        supports: [finalDriveNoise], contradicts: [gearboxNoise, rollingWheelNoise], sources: ["gmFinalDriveNoise"] },
      { id: "coast-noise-from-wheel-or-tire", description: "A wheel end or tire can produce a similar rolling noise.",
        supports: [rollingWheelNoise], contradicts: [gearboxNoise, finalDriveNoise], sources: ["mazdaWheelNoiseMimic", "audiWheelNoise"] },
    ],
    checks: [{
      id: "localize-coast-noise-across-driveline-and-wheel-ends", actor: "TECHNICIAN_TEST",
      action: "Compare the recorded sound at matched road speed and load. Localize it across the gearbox, final drive and wheel ends before identifying a repair.",
      prerequisite: "Use the applicable test conditions for the integrated manual unit. Record the gear and clutch states and compare the same noise.",
      safety: technicianSafety, distinguishes: ["manual-transaxle-gearbox-noise", "coast-noise-from-final-drive", "coast-noise-from-wheel-or-tire"],
      sources: ["scionManualTransaxleNoise", "toyotaGearWhine", "gmFinalDriveNoise", "mazdaWheelNoiseMimic"],
    }],
    verifiedFinding: "A qualified comparison localizes the reproduced noise to a confirmed source, including the gearbox or final drive sections when they share a housing.",
    escalation: "Loss of drive, loss of control, or an active stop warning takes priority.",
  },
  "steering-wander": {
    ...roadVehicle,
    title: "Steering wander requires repeated corrections",
    competencyIds: ["steering-force-path", "alignment-geometry"],
    requirements: ["Confirm repeated steering correction and distinguish it from a steady pull, brake-only pull, or steering shake."],
    symptomVariants: ["steering wanders on a straight road", "keeps needing small steering corrections", "darts left and right"],
    relatedSystems: ["wheels-tires"],
    contextObservations: [{
      id: "drift-changes-with-road-crown", kind: "SYMPTOM",
      description: "The reported drift changes with road slope. Record it separately from repeated steering wander.",
      sources: ["toyotaRoadCrown"],
    }],
    hypotheses: [
      { id: "excess-steering-or-suspension-play", description: "Play in the steering or suspension may be contributing to the wander.",
        supports: [steeringPlay], contradicts: [steeringGeometry], sources: ["jeepSteeringWander", "internationalChassisWander"] },
      { id: "alignment-geometry-contribution", description: "Wheel alignment geometry may be contributing to the wander.",
        supports: [steeringGeometry], contradicts: [geometryWithinLimits], sources: ["internationalChassisWander"] },
    ],
    checks: [{
      id: "distinguish-steering-play-from-geometry", actor: "TECHNICIAN_TEST",
      action: "Review steering and suspension play, tires, and alignment against the recorded handling complaint.",
      prerequisite: "Identify road slope and surface, measure play using the applicable method, and compare alignment with the exact vehicle specification.",
      safety: technicianSafety, distinguishes: ["excess-steering-or-suspension-play", "alignment-geometry-contribution"],
      sources: ["toyotaRoadCrown", "jeepSteeringWander", "internationalChassisWander"],
    }],
    verifiedFinding: "A qualified inspection identifies a source consistent with the reproduced wander and distinguishes it from road-induced drift.",
    escalation: "Loss of steering control or a vehicle stop warning overrides normal inspection.",
  },
  "clunk-over-bumps": {
    ...roadVehicle,
    title: "Suspension noise over bumps",
    competencyIds: ["suspension-wheel-motion"],
    requirements: ["Identify the corner and distinguish a bump-related noise from a braking, steering-only, or acceleration symptom."],
    symptomVariants: ["front end clunks over bumps", "rattle over rough pavement", "suspension noise when a wheel goes over a bump"],
    relatedSystems: ["wheels-tires"],
    hypotheses: [
      { id: "stabilizer-link-area-noise", description: "A stabilizer link or its attachment may be producing the noise.",
        supports: [linkNoise], contradicts: [strutNoise], sources: ["gmLinkClunk"] },
      { id: "spring-or-strut-area-noise", description: "The spring, strut, or mounting area may be producing the noise.",
        supports: [strutNoise], contradicts: [linkNoise], sources: ["gmLinkClunk", "vwSpringNoise"] },
    ],
    checks: [{
      id: "localize-bump-noise-before-selecting-part", actor: "TECHNICIAN_TEST",
      action: "Review the corner and conditions in which the sound occurred, then inspect for a matching source.",
      prerequisite: "Match the actual noise and the applicable suspension configuration. Inspect spring and link areas separately.",
      safety: technicianSafety, distinguishes: ["stabilizer-link-area-noise", "spring-or-strut-area-noise"],
      sources: ["gmLinkClunk", "vwSpringNoise"],
    }],
    verifiedFinding: "A qualified inspection links the reproduced noise to the specific assembly before parts are selected.",
    escalation: "Loss of steering control or unsafe handling overrides routine noise inspection.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
