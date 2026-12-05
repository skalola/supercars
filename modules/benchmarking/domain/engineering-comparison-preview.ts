import { prepareVehicleReasoning } from "@/modules/intelligence-orchestration/application/reason-about-vehicle";
import { MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import type { parseEngineeringApprovals } from "@/modules/mechanic-intelligence/application/engineering-approval";
import type { MechanicTrainingManifest } from "./mechanic-training";

const profile = { profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] } as const;

export function previewEngineeringComparison(manifest: MechanicTrainingManifest, approvals: ReturnType<typeof parseEngineeringApprovals>, now: Date) {
  const cases = manifest.cases.filter(({ split }) => split === "evaluation").map(({ id, input }) => {
    const observations = [input.symptom, ...(input.observations ?? [])];
    if (observations.length > 3) return { id, status: "EXCEEDS_TRIAL_TURN_LIMIT", evidenceIds: [] };
    const baseline = prepareVehicleReasoning(observations, profile, [], now).input;
    const candidate = prepareVehicleReasoning(observations, profile, approvals, now).input;
    if (!baseline && !candidate) return { id, status: "DETERMINISTIC", evidenceIds: [] };
    if (!baseline || !candidate) throw new Error("The engineering candidate changed provider eligibility.");
    const { engineeringEvidence, ...sharedInput } = candidate;
    if (JSON.stringify(sharedInput) !== JSON.stringify(baseline)) {
      throw new Error("The engineering candidate changed the shared provider input.");
    }
    const evidenceIds = engineeringEvidence?.map(({ id }) => id) ?? [];
    return {
      id,
      status: evidenceIds.length ? "EVIDENCE_ADDED" : "IDENTICAL",
      evidenceIds,
      // Only the serialized input object. Transport instructions and tokenization are separate.
      inputByteDelta: Buffer.byteLength(JSON.stringify(candidate)) - Buffer.byteLength(JSON.stringify(baseline)),
    };
  });
  return { edition: manifest.edition, mode: manifest.mode, providerRequests: 0, cases };
}
