import { engineCombustionEvidence } from "./engine-combustion-evidence";
import { createFamilyGuidance } from "./family-symptom-guidance";

const matchEngineFamily = createFamilyGuidance(engineCombustionEvidence);

export function getEngineCombustionGuidance(message: string, misfiresOnly = false) {
  return matchEngineFamily(message, misfiresOnly ? (id) => id.includes("misfire") : undefined);
}
