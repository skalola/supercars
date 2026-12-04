import { verifiedDiagnosticResult, type DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";

const operatingConditions = ["exact-window-and-circuit-layout-confirmed", "same-direction-and-operation-mode-tested",
  "window-lock-and-vehicle-operating-state-accounted-for", "applicable-window-test-used"];
const commandFault = verifiedDiagnosticResult("window-command-path-fault-localized",
  "The applicable test isolates a missing or invalid window request to its switch, wiring, or module path.",
  [...operatingConditions, "failed-input-or-command-localized"]);
const commandValid = verifiedDiagnosticResult("window-command-verified-during-fault",
  "The intended request reaches the window drive as specified during the reproduced fault.",
  [...operatingConditions, "valid-command-verified-during-fault"]);
const supplyFault = verifiedDiagnosticResult("window-drive-supply-fault-localized",
  "A feed, ground or connector fault is localized under the applicable operating load.",
  [...operatingConditions, "applicable-circuit-load-used", "feed-ground-or-connector-fault-localized"]);
const supplyValid = verifiedDiagnosticResult("window-drive-supply-verified-under-load",
  "The relevant supply and return meet the applicable loaded checks.",
  [...operatingConditions, "applicable-circuit-load-used", "supply-and-return-meet-applicable-criteria"]);
const motorFault = verifiedDiagnosticResult("window-drive-fault-isolated-with-valid-inputs",
  "The window drive fails the applicable isolated test with valid supply and command.",
  [...operatingConditions, "supply-and-command-verified", "mechanical-travel-load-isolated", "window-drive-fails-isolated-test"]);
const motorValid = verifiedDiagnosticResult("window-drive-passes-isolated-test",
  "The window drive meets its applicable checks with the travel load isolated.",
  [...operatingConditions, "mechanical-travel-load-isolated", "window-drive-passes-applicable-test"]);
const bind = verifiedDiagnosticResult("window-glass-or-regulator-bind-localized",
  "A separate mechanical inspection localizes resistance to the glass, guide, or regulator during the reported travel.",
  [...operatingConditions, "electrical-drive-operation-verified", "glass-guide-or-regulator-binding-isolated"]);
const travelValid = verifiedDiagnosticResult("window-glass-and-regulator-travel-verified",
  "The glass and regulator move through the affected range within applicable criteria.",
  [...operatingConditions, "glass-and-regulator-travel-meet-applicable-criteria"]);

export const cabinElectricalEvidence = {
  "power-window-inoperative": {
    reviewTrack: "OWNER_TEST",
    title: "Power side window fails to move or binds during travel",
    competencyIds: ["cabin-electrical-functions"],
    architectures: ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID", "BATTERY_ELECTRIC"],
    requirements: ["Confirm the affected powered side window, command location, direction, lock setting, and whether manual and one-touch travel differ."],
    symptomVariants: ["passenger window works from the driver’s switch only", "window fails from both switches", "window goes up slowly or binds"],
    relatedSystems: ["electrical-electronics", "starting-charging"],
    contextObservations: [{
      id: "window-command-locations-behave-differently",
      kind: "SYMPTOM",
      description: "The reported result differs by control location. The switch and command path need applicable checks.",
      sources: ["mitsubishiWindowControls", "stellantisFrontWindowCircuit"],
    }],
    hypotheses: [
      { id: "window-switch-or-command-path-fault", description: "The switch input or command path may fail.",
        supports: [commandFault], contradicts: [commandValid], sources: ["mitsubishiWindowControls", "stellantisFrontWindowCircuit"] },
      { id: "window-drive-feed-or-ground-fault", description: "A shared or door-local feed or ground may fail under load.",
        supports: [supplyFault], contradicts: [supplyValid], sources: ["gmWindowTravel", "stellantisFrontWindowCircuit"] },
      { id: "window-drive-fault", description: "The window motor or integrated drive may fail despite valid inputs.",
        supports: [motorFault], contradicts: [motorValid], sources: ["gmWindowTravel"] },
      { id: "window-mechanical-travel-fault", description: "The glass, guide or regulator may bind.",
        supports: [bind], contradicts: [travelValid], sources: ["gmWindowTravel"] },
    ],
    checks: [{
      id: "separate-window-commands-supply-drive-and-travel",
      actor: "TECHNICIAN_TEST",
      action: "Compare the requested direction from the available switches, test the applicable supply and command, and isolate electrical drive from mechanical travel.",
      prerequisite: "Use the fitted circuit and window hardware. Record the lock, operating state and one-touch behavior separately.",
      safety: "Keep clear of moving glass. Leave door disassembly and powered circuit tests to qualified service.",
      distinguishes: ["window-switch-or-command-path-fault", "window-drive-feed-or-ground-fault", "window-drive-fault", "window-mechanical-travel-fault"],
      sources: ["mitsubishiWindowControls", "mitsubishiWindowAuto", "stellantisFrontWindowCircuit", "gmWindowTravel"],
    }],
    verifiedFinding: "Applicable tests identify whether the command path, supply, drive or mechanical travel accounts for the reported failure.",
    escalation: "Electrical smoke or fire overrides window diagnosis.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
