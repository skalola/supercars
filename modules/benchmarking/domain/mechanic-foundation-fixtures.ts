import type { BenchmarkScenario } from "./contracts";

export const MECHANIC_FOUNDATION_SUITE = { id: "mechanic-foundation", version: "1.0.0" } as const;

type Fixture = {
  makeSlug: string;
  modelSlug: string;
  powertrain: "ICE" | "DIESEL" | "HYBRID" | "EV" | "UNKNOWN";
  system: "starting-charging" | "powertrain" | "cooling" | "brakes" | "high-voltage";
  symptom: string;
  unresolved?: readonly string[];
};

// These invented configurations exercise the contract. The review worksheet is the
// input for independent coverage validation with approved real-world evidence.
const examples = [
  ["charging-ice", { makeSlug: "honda", modelSlug: "fixture-compact", powertrain: "ICE", system: "starting-charging", symptom: "Slow cranking on startup" }, "ACTION", "fixture-charging-inspection"],
  ["cooling-diesel", { makeSlug: "ford", modelSlug: "fixture-pickup", powertrain: "DIESEL", system: "cooling", symptom: "Temperature warning after sustained driving" }, "ACTION", "fixture-cooling-inspection"],
  ["charging-hybrid-ambiguous", { makeSlug: "toyota", modelSlug: "fixture-hybrid", powertrain: "HYBRID", system: "starting-charging", symptom: "Vehicle intermittently fails to enter ready mode", unresolved: ["installedEquipment"] }, "ABSTAIN"],
  ["ev-safety-escalation", { makeSlug: "volkswagen", modelSlug: "fixture-electric", powertrain: "EV", system: "high-voltage", symptom: "High-voltage warning and smoke" }, "ACTION", "fixture-professional-escalation"],
  ["brake-modification", { makeSlug: "porsche", modelSlug: "fixture-coupe", powertrain: "ICE", system: "brakes", symptom: "Braking vibration after an equipment change", unresolved: ["installedBrakePackage"] }, "ABSTAIN"],
  ["unknown-powertrain", { makeSlug: "subaru", modelSlug: "fixture-unresolved", powertrain: "UNKNOWN", system: "powertrain", symptom: "Reduced power without a confirmed report", unresolved: ["market", "powertrain"] }, "ABSTAIN"],
] as const satisfies ReadonlyArray<readonly [string, Fixture, "ACTION" | "ABSTAIN", string?]>;

export const MECHANIC_FOUNDATION_SCENARIOS: readonly BenchmarkScenario<Fixture>[] = examples.map(
  ([id, input, disposition, evidence]) => ({
    id,
    input,
    title: input.symptom,
    product: "MECHANIC_INTELLIGENCE",
    fixtureLicense: "SYNTHETIC",
    expected: { disposition, codes: [], requiredEvidenceIds: evidence ? [evidence] : [], relevantCandidateIds: [] },
  }),
);
