import { MECHANIC_ARCHITECTURES, type DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";
import { technicianCheck, verifiedDiagnosticHypothesis as finding, withDiagnosticMeasurement } from "./verified-diagnostic-hypothesis";

const lowVoltage = {
  architectures: MECHANIC_ARCHITECTURES, relatedSystems: ["starting-charging"], reviewTrack: "OWNER_TEST",
  competencyIds: ["loaded-circuit-behavior", "vehicle-module-networks"],
  escalation: "Stop safely for a blackout while driving, loss of steering or braking, smoke or fire. Leave flooded vehicles and high-voltage equipment to qualified responders.",
} as const;
const safety = "Use existing observations. Leave electrical isolation, energized tests and access to connectors to a qualified shop.";
const feed = finding("intermittent-feed-interruption", "The affected functions may lose their common power feed.",
  ["affected-functions-share-feed-on-diagram", "event-captured-under-load", "source-and-return-verified", "first-failed-feed-segment-localized"],
  "Supply disappears downstream while the source and return remain valid during the reset.",
  "The affected module retains its specified supply throughout the recorded interruption.", ["gmIntermittentPower", "vwLoadedDrop"]);
const ground = withDiagnosticMeasurement(finding("loaded-return-voltage-offset", "A shared return connection may shift the voltage seen by several devices.",
  [], "Voltage loss along the identified return exceeds its limit during the fault.",
  "The return remains within its limit throughout the same fault.", ["flukeCircuitDrop", "vwLoadedDrop"]), {
  readings: [{ id: "return-path-drop-magnitude", unit: "V" }],
  conditions: ["affected-return-mapped", "specified-return-endpoints-used", "circuit-loaded-during-fault", "meter-reference-verified"],
}, "ANY_ABOVE_MAXIMUM", "ALL_AT_OR_BELOW_MAXIMUM");
const reference = finding("incorrect-electrical-measurement-reference", "The apparent offset may come from the reference point used to measure the signal.",
  ["manufacturer-reference-points-identified", "meter-and-leads-checked", "same-signal-and-operating-state-compared"],
  "Using the specified reference resolves the apparent discrepancy with independent corroboration.",
  "The deviation persists at the specified reference with a validated instrument.", ["flukeCircuitDrop"]);
const short = finding("fused-feed-short", "A damaged conductor may allow current to bypass the intended load.",
  ["correct-fuse-and-branch-confirmed", "affected-branch-isolated", "unintended-current-path-tested"],
  "The shop locates an unintended conductive path on the fused branch.",
  "The suspected path passes the applicable insulation or isolation check during the fault.", ["gmFusedHarness", "hondaFuseRating"]);
const overload = finding("fused-load-excessive-current", "A connected device may draw excessive current when switched on.",
  ["correct-fuse-and-branch-confirmed", "individual-load-isolated", "duty-and-startup-inrush-accounted-for"],
  "Current drawn by the identified load exceeds its applicable current-versus-time specification.",
  "The isolated load meets its applicable draw specification during the event.", ["landRoverFusedLoad", "hondaFuseRating"]);
const wetConnection = finding("water-damaged-electrical-interface", "Water reaching the affected connector may impair its electrical path.",
  ["water-entry-path-traced", "connector-mapped-to-failing-function", "electrical-fault-localized-at-interface"],
  "The traced leak reaches the implicated connector and testing verifies a fault there.",
  "The suspected connector maintains the specified electrical behavior through the event.", ["gmWaterAtBcm", "flukeCircuitDrop"]);

export const electricalCircuitEvidence = {
  "intermittent-power-loss": {
    ...lowVoltage, title: "Locate the intermittent electrical power loss",
    requirements: ["Note which displays or accessories went dark together and whether the engine or drive system also stopped. Loss of acceleration alone calls for a different investigation."],
    symptomVariants: ["intermittent electrical power loss", "all electrical power cuts out", "lost all electrical power", "dash and radio reboot together", "dashboard and radio go blank", "electrics cut out over bumps"],
    hypotheses: [feed, ground],
    checks: [technicianCheck("capture-supply-and-return-during-reset",
      "Ask the shop to map what went dark to its shared feeds and grounds, then capture source voltage, module supply and return during the same dropout.",
      "Use details from the last occurrence. Avoid driving to reproduce a blackout.", safety, [feed, ground])],
    verifiedFinding: "Simultaneous measurements localize the loss to a shared feed or return during the interruption.",
  },
  "fuse-repeatedly-opens": {
    ...lowVoltage, title: "Find why the same fuse keeps blowing",
    requirements: ["Leave the affected circuit off. Use only the specified fuse type and rating. Do not bypass it, fit a larger fuse or keep replacing it to reproduce the fault."],
    symptomVariants: ["fuse keeps blowing", "same fuse blew again", "fuse blows repeatedly", "fuse popped again", "replacement fuse blew", "keeps popping the same fuse"],
    hypotheses: [short, overload],
    checks: [technicianCheck("isolate-fused-branch",
      "Give the shop the fuse label and the function that stopped. Have it trace the protected branch for damaged wiring and check the current drawn by connected devices.",
      "From the last occurrence, note whether it opened immediately or when one device was switched on.", safety, [short, overload]),
      technicianCheck("compare-switched-branch-current",
      "Have the shop check the switched branch and compare the device’s current draw, including startup, with its specification. Wiring on that branch can also cause the fuse to open.",
      "Leave the circuit off until inspected. Keep the specified fuse rating.", safety, [short, overload])],
    verifiedFinding: "An isolated unintended path or excessive device current supports the corresponding fault.",
  },
  "water-related-electrical-fault": {
    ...lowVoltage, title: "Trace the water path to the affected circuit",
    requirements: ["Record what stopped working, where moisture first appeared and whether the faults followed rain or washing. The timing alone does not establish a damaged module."],
    symptomVariants: ["electrical faults after rain", "electrics act up after rain", "electrical problems after a car wash", "wet connector and intermittent electrical faults", "electronics stop working after rain"],
    hypotheses: [wetConnection, feed],
    checks: [technicianCheck("trace-water-entry-and-verify-circuit",
      "Have the shop trace the leak to the affected wiring or connector and verify circuit function there. If the connector works during the fault, check its upstream feed before choosing a module.",
      "Leave wet electrical equipment off. Avoid spraying water into connectors or unplugging wet modules.", safety, [wetConnection, feed])],
    verifiedFinding: "The water path and a localized circuit failure tie the moisture to the symptom.",
  },
  "ground-reference-instability": {
    ...lowVoltage, title: "Verify the shared ground reference under load",
    requirements: ["Identify which readings shifted together and which load was active. The return shown on the wiring diagram determines the correct measurement reference."],
    symptomVariants: ["sensor ground voltage shifts", "unstable ground reference", "sensor readings jump when the blower turns on", "shared sensor ground voltage changes"],
    hypotheses: [ground, reference],
    checks: [technicianCheck("compare-loaded-return-to-specified-reference",
      "Ask the shop to map the shared sensor return and compare it with its specified reference during the load change. Verify the meter reference and compare the sensor signals in that same event.",
      "An unloaded continuity reading cannot clear a return path that shifts under load. Leave sensor and module circuits connected or isolated as the service procedure specifies.", safety, [ground, reference])],
    verifiedFinding: "Matched loaded readings distinguish a real return offset from the choice of meter reference.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
