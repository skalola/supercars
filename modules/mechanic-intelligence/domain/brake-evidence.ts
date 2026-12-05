import { MECHANIC_ARCHITECTURES, type DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";
import { technicianCheck, verifiedDiagnosticHypothesis as finding } from "./verified-diagnostic-hypothesis";

const common = {
  reviewTrack: "OWNER_TEST", architectures: MECHANIC_ARCHITECTURES,
  escalation: "Stop safely and arrange roadside assistance for impaired stopping or directional control, or an active red service brake warning.",
} as const;
const safety = "Keep the vehicle parked for assessment. Leave brake disassembly and performance testing to qualified service.";
const vacuum = finding("brake-assist-vacuum-supply", "The fitted vacuum system may supply too little assist.",
  ["vacuum-assist-confirmed", "operating-state-matched", "source-and-booster-inlet-compared-to-vehicle-specification"],
  "The supply reaching the booster falls short under the documented conditions.",
  "Vacuum at the booster inlet meets the applicable requirement through the event.", ["nhtsaBrakeVacuum"]);
const assist = finding("brake-assist-output-loss", "The fitted assist unit may deliver too little assistance despite an adequate supply.",
  ["assist-type-identified", "energy-supply-and-input-verified", "manufacturer-assist-response-test-performed"],
  "The unit fails its specified response test with valid inputs and supply.",
  "The unit meets its specified response through the reported event.", ["boschBrakeAssist", "nissanBrake"]);
const caliper = finding("asymmetric-caliper-motion", "A sticking caliper can create unequal braking force.",
  ["disc-brakes-identified-on-affected-axle", "same-axle-force-compared", "applicable-caliper-movement-check-performed"],
  "Inspection isolates restricted caliper movement at the wheel implicated by the brake-force comparison.",
  "The caliper moves and releases correctly during the reproduced imbalance.", ["hellaDiscInspection"]);
const friction = finding("unequal-friction-surface-condition", "Unequal friction at the two wheels can cause a pull under braking.",
  ["brake-imbalance-localized-to-axle", "both-friction-surfaces-inspected", "actuation-and-return-verified"],
  "Inspection ties the measured imbalance to a damaged or contaminated friction surface.",
  "The friction surfaces meet service criteria and a separate inspection localizes the imbalance elsewhere.", ["hellaDiscInspection"]);
const indicator = finding("audible-pad-wear-indicator-contact", "On equipped brakes, a wear tab can sound against the disc.",
  ["audible-indicator-fitted", "affected-corner-localized", "pad-wear-and-contact-mark-inspected"],
  "Inspection confirms wear indicator contact matching the noise.",
  "Inspection excludes indicator contact at the wheel that produces the noise.", ["hondaPadIndicator"]);
const fit = finding("brake-pad-hardware-contact", "Pad fit or retaining hardware can contribute to a brake squeal.",
  ["disc-brakes-identified", "same-noise-localized", "pad-seating-and-hardware-compared-with-service-information"],
  "Inspection ties the noise to an incorrectly seated pad or its hardware.",
  "Pad seating and hardware meet specification and the sound is localized elsewhere.", ["hellaDiscInspection", "nissanBrake"]);
const sensorCircuit = finding("wheel-speed-circuit-interruption", "An intermittent electrical connection can interrupt one wheel-speed signal.",
  ["abs-module-data-reviewed", "same-event-wheel-speeds-compared", "sensor-type-verified", "signal-compared-at-sensor-and-module"],
  "The signal is valid at the sensor but interrupted in the circuit to the module.",
  "The circuit passes signal and supply checks through the dropout.", ["hellaAbsSignal"]);
const encoder = finding("wheel-speed-encoder-defect", "A damaged encoder or impulse ring can distort the speed reported for one wheel.",
  ["abs-module-data-reviewed", "same-event-wheel-speeds-compared", "circuit-verified", "encoder-inspected-against-signal-pattern"],
  "A verified encoder defect matches the dropout in the wheel-speed signal.",
  "The encoder and mounting meet criteria and the dropout is isolated elsewhere.", ["hellaAbsSignal"]);

export const brakeEvidence = {
  "hard-brake-pedal": {
    ...common, title: "Identify the brake assist fitted to this vehicle", relatedSystems: ["electrical-electronics"], competencyIds: ["brake-pedal-pressure"],
    requirements: ["The operating state matters. A firm pedal before startup and a pedal that needs extra effort in motion require different assessments."],
    symptomVariants: ["hard brake pedal", "brake pedal is hard", "brake pedal feels hard", "brake pedal went hard", "brake pedal feels stiff", "brake pedal is stiff", "brake pedal is rock hard", "brake pedal got stiff", "brake pedal is suddenly hard", "brake pedal suddenly went hard", "brake pedal is hard to press", "brake pedal takes more effort"],
    hypotheses: [vacuum, assist],
    checks: [technicianCheck("verify-brake-assist-input-and-response", "Have the shop identify the assist system and check its supply and response in the reported operating state. Vacuum tests apply only to vacuum-assisted brakes.",
      "Record whether the vehicle was off, running or in Ready mode. Leave the vehicle parked if effort changed or its braking response is uncertain.", safety, [vacuum, assist])],
    verifiedFinding: "A matched test distinguishes insufficient supply from an assist unit that fails with valid inputs.",
  },
  "brake-pull": {
    ...common, title: "Check why the vehicle pulls during braking", relatedSystems: ["wheels-tires", "steering-suspension"], competencyIds: ["disc-friction-and-runout", "steering-force-path"],
    requirements: ["A pull that starts when the pedal is applied can come from unequal braking at the wheels. Note whether it also drifted before braking. Keep it parked for inspection."],
    symptomVariants: ["pulls left when braking", "pulls right when braking", "pulls to one side when braking", "pulls when I brake", "pulls to the left when I brake", "brake pull", "pulls to the right when I brake"],
    hypotheses: [caliper, friction],
    checks: [technicianCheck("compare-braking-side-to-side", "Ask the shop to compare braking force on both sides of the same axle, then inspect friction surfaces and brake application and release at the affected wheels.",
      "Report the direction and timing from the last trip. Direction alone cannot identify a failed caliper. Tire condition and steering also matter if it drifted off the brakes.", safety, [caliper, friction])],
    verifiedFinding: "A measured side-to-side difference and a localized inspection establish the cause of the pull.",
  },
  "brake-squeal": {
    ...common, title: "Distinguish an occasional brake squeak from persistent squeal", relatedSystems: ["wheels-tires"], competencyIds: ["disc-friction-and-runout"],
    requirements: ["A squeal on the first stop can sound like a wear indicator or pad hardware. Timing, brake design and a wheel inspection help separate them."],
    symptomVariants: ["brake squeal", "brakes squeal", "brakes are squealing", "brakes squeak", "squealing when I brake", "squeals while braking"],
    hypotheses: [indicator, fit],
    checks: [technicianCheck("inspect-friction-and-hardware-for-squeal", "Have the shop locate the sound and identify the fitted brakes. For disc brakes, inspect pad thickness, wear indicator contact and pad hardware at that wheel.",
      "From the last trip, note whether it went away after the first stop or remained after the brakes warmed up.", safety, [indicator, fit])],
    verifiedFinding: "Wear indicator contact or a localized fit issue explains the noise only after inspection.",
  },
  "intermittent-abs-warning": {
    ...common, title: "Trace the intermittent ABS warning", relatedSystems: ["electrical-electronics"], competencyIds: ["braking-and-stability-feedback"],
    requirements: ["An ABS light that returns after startup needs prompt attention. Anti-lock assistance may be unavailable during the fault. A lamp by itself cannot identify a sensor."],
    symptomVariants: ["intermittent ABS warning", "ABS light comes and goes", "ABS light keeps coming on", "ABS light comes on sometimes", "ABS warning comes and goes"],
    hypotheses: [sensorCircuit, encoder],
    checks: [technicianCheck("read-stored-abs-fault-before-clearing", "Have the shop read current and stored codes from the ABS module before clearing anything. If a code concerns wheel speed, compare all wheel speeds during the same recorded event.",
      "Save the warning text, lamp color and whether braking felt different. Other ABS codes need their own diagnostic path.", safety, [sensorCircuit, encoder]),
      technicianCheck("localize-recorded-wheel-speed-dropout", "Have the shop compare the affected signal at the sensor and module during the dropout, then inspect the wiring, encoder and sensor mounting.",
        "Confirm that the other wheels were still turning and the data came from the same event. Use the test for the fitted sensor type.", safety, [sensorCircuit, encoder])],
    verifiedFinding: "Module data and a matched circuit or encoder inspection localize the recorded signal dropout.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
