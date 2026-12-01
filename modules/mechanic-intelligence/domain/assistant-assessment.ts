import type { MechanicAssistantProfile } from "./assistant-profiles";
import type { MechanicIntelligenceAssessment } from "./contracts";

export const MECHANIC_ASSISTANT_ASSESSMENT_VERSION = "1.0.0" as const;

export type MechanicAssistantAssessment = {
  version: typeof MECHANIC_ASSISTANT_ASSESSMENT_VERSION;
  profile: Pick<MechanicAssistantProfile, "id" | "version" | "audience" | "makeSlug">;
  assessment: MechanicIntelligenceAssessment;
  nextStep: "CLARIFY_VEHICLE" | "CLARIFY_SYMPTOM" | "REVIEW_CHECKS" | "PROFESSIONAL_INSPECTION" | "INSUFFICIENT_EVIDENCE";
  parts: readonly {
    partId: string;
    evidenceIds: readonly string[];
    fitment: "VERIFIED_COMPATIBLE";
  }[];
};
