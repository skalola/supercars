import type { DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";
import { technicianCheck, verifiedDiagnosticHypothesis as finding } from "./verified-diagnostic-hypothesis";

const gasoline = ["GASOLINE", "HYBRID", "PLUG_IN_HYBRID"] as const;
const combustion = [...gasoline, "DIESEL"] as const;
const common = {
  reviewTrack: "OWNER_TEST", competencyIds: ["emissions-reaction-and-containment", "engine-control-feedback"],
  escalation: "Exhaust in the cabin, leaking liquid fuel or an active stop warning takes priority.",
} as const;
const vaporSafety = "Leave sealing, pressure and smoke tests to a shop with approved fuel-vapor equipment.";
const exhaustSafety = "Leave hot exhaust, underbody access and running-engine tests to qualified service.";
const containment = finding("vapor-boundary-leak", "Vapor escapes through a line, connection or filler seal.",
  ["gasoline-vapor-system-identified", "valve-sealing-state-verified", "approved-leak-test-under-specified-conditions"],
  "The leak test localizes vapor loss at a specific boundary.", "The suspect boundary holds under the applicable test conditions.", ["gmVaporLeak", "vwEmissionsCodes"]);
const sealing = finding("evap-isolation-valve-does-not-seal", "An isolation valve can leave the boundary open during the leak monitor.",
  ["installed-evap-layout-confirmed", "sealing-command-verified", "individual-valve-isolated-and-tested"],
  "The commanded valve leaks across its seat during the specified test.", "The isolated valve seals correctly during that test.", ["gmVaporLeak"]);
const purge = finding("purge-valve-flow-command-mismatch", "The purge valve may pass vapor when closed or restrict flow when commanded open.",
  ["command-and-actual-drive-verified", "purge-valve-tested-in-isolation", "flow-compared-to-fitted-system-procedure"],
  "Isolated valve flow disagrees with the verified drive state.", "Isolated valve flow follows the requested states during the fault.", ["gmVaporLeak", "gmPurgeFlow", "vwEmissionsCodes"]);
const path = finding("purge-plumbing-affects-flow", "A leaking, disconnected or restricted vapor path can distort the expected flow.",
  ["purge-plumbing-traced", "valve-response-verified", "affected-section-tested-independently"],
  "A specific line or connection fails its prescribed flow or sealing test.", "The affected path passes its applicable flow and sealing tests.", ["gmPurgeFlow", "gmVaporLeak"]);
const signal = finding("oxygen-feedback-signal-path", "The sensor or its wiring may report a misleading oxygen signal.",
  ["bank-position-and-sensor-design-verified", "exhaust-integrity-checked", "reference-mixture-and-circuit-response-compared"],
  "A verified mixture change and the fitted sensor circuit response disagree after external influences are excluded.",
  "The sensor and its circuit track a known mixture change under the specified conditions.", ["hellaOxygenSignal", "vwEmissionsCodes"]);
const leak = finding("exhaust-gas-leak-at-joint-or-pipe", "A leaking joint or pipe can make noise or affect a nearby sensor.",
  ["affected-exhaust-section-identified", "approved-integrity-test-performed", "leak-location-compared-with-complaint"],
  "A leak is localized in the affected section under representative conditions.", "The affected section passes the applicable integrity test during the complaint.", ["toyotaCatalystLeak"]);
const shield = finding("exhaust-shield-or-mount-contact", "Movement at a shield or mount can produce a metallic rattle.",
  ["affected-location-inspected-safely", "clearance-and-fasteners-checked", "contact-localized-to-reported-noise"],
  "The shop reproduces the same sound at a specific loose or contacting attachment.", "Attachments and clearance are verified and the sound is isolated elsewhere.", ["navistarExhaustShield"]);

export const exhaustEmissionsEvidence = {
  "evap-leak-code": {
    ...common, title: "Locate the loss of fuel-vapor containment", architectures: gasoline, relatedSystems: ["fuel-delivery"],
    requirements: ["On a gasoline-equipped vehicle, a failed EVAP leak monitor identifies a sealing or test-flow problem. Save the code and note whether it appeared after refueling."],
    symptomVariants: ["EVAP leak warning", "fuel vapor leak code", "scan shows P0456", "scan shows P0455", "scan shows P0442"],
    hypotheses: [containment, sealing], checks: [
      technicianCheck("localize-vapor-containment-loss", "Ask the shop to check the filler seal, line connections and whether the purge and vent paths seal during the vehicle’s prescribed leak test.",
        "Identify a screw-on cap versus a capless filler and save the freeze frame before clearing anything.", vaporSafety, [containment, sealing]),
      technicianCheck("verify-reported-filler-leak", "Have the shop isolate the filler seal and confirm the reported leak with the correct adapter and valve state, then verify that the system holds after repair.",
        "A smoke report is a location clue. A leak at a test adapter can mimic a filler leak.", vaporSafety, [containment]),
    ], verifiedFinding: "A localized boundary or valve test identifies the leak path.",
  },
  "evap-purge-flow-disagreement": {
    ...common, title: "Compare commanded purge with actual flow", architectures: gasoline, relatedSystems: ["fuel-delivery"],
    requirements: ["The gasoline vapor monitor saw unexpected purge flow. Save the exact code so the shop can tell whether the mismatch occurred during purge or when the valve should seal."],
    symptomVariants: ["incorrect purge flow", "purge flow during non purge", "EVAP purge flow fault", "scan shows P0441", "scan shows P0496"],
    hypotheses: [purge, path], checks: [technicianCheck("compare-purge-command-to-flow", "Have the shop compare commanded purge with actual flow and check how the valve seals when closed. Inspect the connected vapor lines for routing, leaks and restriction.",
      "Identify the valve command and monitor feedback method used on this vehicle. A command displayed on a scanner alone cannot prove flow.", vaporSafety, [purge, path]),
      technicianCheck("isolate-flow-while-commanded-closed", "With flow reported while purge was commanded closed, have the shop verify the electrical drive and test whether the isolated purge valve seals. If it seals, check the plumbing and monitor feedback.",
        "Record whether flow was measured independently or inferred from a scan value.", vaporSafety, [purge, path])],
    verifiedFinding: "Independent valve and line checks distinguish unexpected valve flow from a plumbing fault.",
  },
  "oxygen-sensor-signal-disagreement": {
    ...common, title: "Check what the oxygen sensor is reporting", architectures: combustion, relatedSystems: ["fuel-delivery", "electrical-electronics"],
    requirements: ["Identify the bank, sensor position and sensor type. A slow or implausible signal can reflect the circuit, actual exhaust composition or a leak ahead of the sensor."],
    symptomVariants: ["oxygen sensor slow response", "O2 sensor signal stuck", "lambda sensor signal fault", "scan shows P0133", "scan shows P0137"],
    hypotheses: [signal, leak], checks: [technicianCheck("verify-oxygen-signal-and-exhaust-integrity", "Ask the shop to check the wiring and exhaust upstream of the indicated sensor, then compare its response to a known mixture change using the fitted sensor’s procedure.",
      "Save the scan data with units. A wideband reading and a narrowband voltage use different interpretation.", exhaustSafety, [signal, leak]),
      technicianCheck("check-leak-location-against-oxygen-sensor", "Have the shop confirm the leak is upstream of the affected sensor, restore exhaust integrity if verified, and recheck sensor response under the original operating conditions.",
        "Keep the bank and sensor position from the scan. A leak beyond the sensor has a different significance.", exhaustSafety, [leak, signal])],
    verifiedFinding: "Circuit and exhaust integrity checks establish how the sensor responded to known conditions.",
  },
  "exhaust-leak-or-rattle": {
    ...common, title: "Locate the exhaust leak or rattle", architectures: combustion, relatedSystems: ["engine-combustion"],
    requirements: ["A metallic exhaust noise can come from a loose shield or mount. A leak at a joint or pipe can produce a ticking or puffing sound. The location and timing guide the inspection."],
    symptomVariants: ["exhaust rattle", "tailpipe rattles", "tailpipe rattle", "exhaust rattles", "exhaust ticking noise", "rattling exhaust heat shield", "exhaust leak noise"],
    hypotheses: [leak, shield], checks: [
      technicianCheck("localize-exhaust-noise", "Have the shop check exhaust joints and pipes for leakage and inspect shield fasteners, mounts and clearance where the noise originates.",
        "From a previous trip, note whether it followed engine speed or occurred mainly over bumps.", exhaustSafety, [leak, shield]),
      technicianCheck("inspect-exhaust-contact-on-movement", "Since the sound occurs over bumps, ask the shop to inspect shield fasteners, exhaust mounts and clearance for contact marks at the noise location.",
        "Leave underbody inspection to the shop. A loose shield and a leaking joint can coexist.", exhaustSafety, [shield, leak]),
    ], verifiedFinding: "Inspection localizes escaping gas or reproduces the sound at a specific contact point.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
