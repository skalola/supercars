import { MECHANIC_ARCHITECTURES, type DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";
import { technicianCheck, verifiedDiagnosticHypothesis as finding } from "./verified-diagnostic-hypothesis";

const common = {
  architectures: MECHANIC_ARCHITECTURES, reviewTrack: "OWNER_TEST",
  escalation: "Stop safely and arrange roadside assistance for sudden loss of steering assistance, inability to maintain control, or a suspension stop warning.",
} as const;
const safety = "Use existing observations. Leave road testing, lifting and work on loaded springs or pressurized suspension to qualified service.";
const supply = finding("electric-steering-supply-dropout", "A loss of power at an electric assist unit can increase steering effort.",
  ["electric-assist-fitted", "assist-demand-and-output-recorded", "loaded-feed-and-return-checked-at-assist-unit"],
  "The module supply falls outside its applicable range as assistance drops.",
  "Power and return meet specification throughout the captured loss of assist.", ["gmEpsInterruption"]);
const hydraulic = finding("inadequate-hydraulic-steering-supply", "A hydraulic steering gear may receive insufficient flow or pressure.",
  ["hydraulic-steering-fitted", "fluid-and-drive-condition-inspected", "applicable-flow-and-pressure-test-performed", "effort-event-matched"],
  "Testing localizes insufficient hydraulic delivery to the gear during high steering effort.",
  "Measured delivery meets the applicable pressure and flow criteria through the event.", ["bendixSteeringSupply"]);
const input = finding("electric-steering-torque-input-interruption", "An interrupted torque input can disable electric steering assistance.",
  ["electric-assist-fitted", "module-supply-stable-through-event", "input-signal-and-assist-response-captured", "input-circuit-localized"],
  "The input circuit fails its applicable test at the time assistance is interrupted.",
  "Input signals and circuit behavior remain valid through the interruption.", ["nissanEpsInput"]);
const bind = finding("mechanical-steering-joint-binding", "A binding steering joint can add effort even when assistance is available.",
  ["steering-layout-identified", "assist-operation-verified", "joint-resistance-isolated-by-applicable-inspection"],
  "Inspection reproduces and isolates unexpected resistance at the steering joint.",
  "The joint moves as specified while the heavy steering is reproduced elsewhere.", ["steeringJointBinding"]);
const center = finding("steering-center-and-wheel-alignment", "The alignment can leave the steering wheel angled when the car tracks straight.",
  ["tires-and-steering-linkage-inspected", "level-alignment-setup-confirmed", "straight-tracking-confirmed", "steering-center-and-individual-toe-reviewed"],
  "A matched alignment inspection identifies an error relating steering center to straight-ahead wheel position.",
  "The straight-ahead position and alignment meet specification during the check.", ["toyotaRoadCrown"]);
const pull = finding("steering-correction-for-tire-pull", "A driver may hold the wheel at an angle to counter a pull from a tire.",
  ["steady-pull-confirmed", "road-crown-accounted-for", "tire-position-comparison-permitted-and-documented"],
  "The pull changes with the tested tire under the applicable comparison.",
  "The tire comparison excludes the suspected tire's lateral force as the cause.", ["toyotaRoadCrown"]);
const damping = finding("reduced-suspension-damping", "Insufficient damping can let the body keep oscillating after a bump.",
  ["body-motion-after-single-bump-confirmed", "tire-and-load-condition-checked", "mounts-secure", "fitted-damper-function-assessed"],
  "The damper fails the applicable functional assessment at the affected corner.",
  "Damping meets the applicable criteria under the conditions that produced the motion.", ["kybRideControl"]);
const mount = finding("damper-attachment-movement", "Movement at a damper attachment can compromise control of the spring's motion.",
  ["affected-corner-identified", "damper-attachments-inspected", "movement-compared-with-applicable-criteria"],
  "Inspection ties excess movement at a damaged attachment to the loss of ride control.",
  "The attachments remain secure and their movement meets the applicable criteria.", ["kybRideControl"]);
const spring = finding("insufficient-coil-spring-support", "A damaged or sagging coil spring can reduce the supported height at a corner.",
  ["load-bearing-coil-fitted", "level-surface-specified-load-and-datums-used", "actual-spring-and-seating-inspected"],
  "Physical inspection and height measurements tie loss of support to the spring.",
  "The installed spring and its seating meet applicable support and condition checks.", ["monroeSpringCondition"]);
const air = finding("air-suspension-localized-leak", "A leak in an air-supported suspension can lower a parked vehicle.",
  ["air-spring-fitted", "matched-load-and-temperature-accounted-for", "height-change-documented", "commanded-leveling-accounted-for", "leak-path-tested"],
  "A localized leak explains a measured height change without a lowering command.",
  "The suspected air path holds under the applicable test during the height change.", ["bmwParkedHeight"]);
const leveling = finding("commanded-air-suspension-height-change", "A leveling command can change parked ride height even when the air circuit holds.",
  ["automatic-leveling-fitted", "height-change-documented", "control-command-and-measured-motion-compared", "system-hold-tested"],
  "The measured height change follows a recorded command and the circuit passes its hold test.",
  "The height changes without the corresponding command and a separate test localizes a leak.", ["bmwParkedHeight"]);

export const steeringSuspensionEvidence = {
  "heavy-steering": {
    ...common, title: "Separate loss of steering assist from mechanical binding", competencyIds: ["steering-force-path"], relatedSystems: ["electrical-electronics", "wheels-tires"],
    requirements: ["Extra effort can come from the assist system or a joint that resists turning. Keep the vehicle parked if this is new. If effort suddenly increases while driving, pull over safely and arrange assistance."],
    symptomVariants: ["heavy steering", "stiff steering", "steering feels heavy", "steering feels stiff", "steering wheel is hard to turn", "steering went heavy", "steering got heavy", "steering became hard to turn", "steering wheel got hard to turn", "steering suddenly became stiff", "steering suddenly got heavy", "steering suddenly went heavy"],
    hypotheses: [bind, supply, hydraulic],
    checks: [technicianCheck("separate-steering-load-from-assistance", "Have the shop check tires and steering linkage, identify the fitted assist type and test its output. Electric systems need a loaded power and ground check. Hydraulic systems need the specified supply checks.",
      "Tell the shop when the effort changed, whether the vehicle was running or in Ready mode and whether turning one direction felt different.", safety, [bind, supply, hydraulic])],
    verifiedFinding: "A matched inspection isolates mechanical resistance or an assist supply failure.",
  },
  "steering-wheel-off-center": {
    ...common, title: "Distinguish an off-center wheel from a steering pull", competencyIds: ["alignment-geometry"], relatedSystems: ["wheels-tires"],
    requirements: ["A crooked wheel on a car that tracks straight calls for a different inspection from a wheel held at an angle to keep a drifting car in its lane."],
    symptomVariants: ["steering wheel is off center", "steering wheel off center", "crooked steering wheel", "steering wheel is crooked", "wheel is crooked when driving straight"],
    hypotheses: [center, pull],
    checks: [technicianCheck("compare-wheel-center-and-path", "Tell the shop whether it tracked straight or needed steady correction. Have it inspect tire condition, steering play and alignment before making adjustments.",
      "Use what you noticed on a previous trip. Leave driving checks to the shop.", safety, [center, pull]),
      technicianCheck("verify-center-while-tracking-straight", "Since it tracks straight, ask for the before-adjustment alignment readings and the steering wheel position with the wheels straight ahead.",
        "Have the shop confirm steering linkage condition and the vehicle-specific alignment setup first.", safety, [center])],
    verifiedFinding: "Tracking behavior and the alignment or tire comparison identify why the wheel is held off center.",
  },
  "excessive-bounce": {
    ...common, title: "Check what lets the body keep bouncing after a bump", competencyIds: ["suspension-wheel-motion"], relatedSystems: ["wheels-tires"],
    requirements: ["Continued up-and-down body movement after one bump raises a ride-control concern. A single impact noise or a vibration on smooth pavement points to different checks."],
    symptomVariants: ["keeps bouncing after a bump", "excessive bounce after bumps", "bounces several times after a bump", "car keeps bouncing over bumps", "suspension keeps bouncing"],
    hypotheses: [damping, mount],
    checks: [technicianCheck("localize-repeated-body-motion", "Ask the shop to check the affected axle's dampers and attachments, tire condition and spring support. A visual leak or a bounce count alone cannot identify the failed part.",
      "Describe whether the body continued moving after the road smoothed out and which end you felt it from.", safety, [damping, mount])],
    verifiedFinding: "Damper performance and attachment inspection distinguish weak damping from lost motion at a mount.",
  },
  "uneven-ride-height": {
    ...common, title: "Measure the height difference and identify what supports that corner", competencyIds: ["suspension-wheel-motion"], relatedSystems: ["wheels-tires"],
    requirements: ["A low corner can reflect load, spring condition or an air-leveling system. Compare all corners on level ground using the maker's reference points, tire pressures and loading conditions."],
    symptomVariants: ["uneven ride height", "one corner sits low", "car leans to one side when parked", "one side sits lower", "one corner drops overnight", "suspension sags on one side"],
    hypotheses: [spring, air, leveling],
    checks: [technicianCheck("identify-height-support-and-compare-corners", "Have the shop compare heights at the specified points and identify the support at each corner. On a coil-sprung corner, check the spring and its seat. On an air-supported corner, compare measured height with the leveling command.",
      "Note the load, the surface and whether it changes while parked. Stay out from underneath a low vehicle.", safety, [spring, air, leveling]),
      technicianCheck("compare-parked-air-height-and-command", "With air suspension and a parked height drop, have the shop compare actual height with leveling commands over the parked interval and test the affected air circuit for leaks.",
        "Compare like loads and account for temperature. The low corner alone cannot identify a leaking air spring.", safety, [air, leveling])],
    verifiedFinding: "Measurements and a support-specific inspection distinguish a coil defect, air loss and commanded movement.",
  },
  "steering-assist-interruption": {
    ...common, title: "Investigate the interruption in steering assist", competencyIds: ["steering-force-path", "loaded-circuit-behavior"], relatedSystems: ["electrical-electronics"],
    requirements: ["An assist cutoff can suddenly change the force needed to steer, even if assistance returns. Keep the vehicle parked and arrange roadside assistance."],
    symptomVariants: ["steering assist cuts out", "steering assist cut out", "power steering cuts out", "power steering cuts in and out", "steering assist keeps cutting out", "power steering went out", "lost power steering", "intermittent loss of power steering", "power steering comes and goes", "steering assist stopped working", "steering assist went away"],
    hypotheses: [supply, input, hydraulic],
    checks: [technicianCheck("capture-steering-assist-interruption", "After the vehicle is secured, have the shop identify the steering system. On electric assist, preserve the module faults and compare its supply, torque input and assist response during the recorded event.",
      "A warning or a return to normal effort cannot identify a failed steering rack. Hydraulic systems require their own supply and linkage checks.", safety, [supply, input, hydraulic])],
    verifiedFinding: "A matched event and configuration-specific test isolate the electrical interruption or insufficient hydraulic delivery.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
