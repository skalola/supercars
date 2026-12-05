import { getMechanic100Family } from "@/modules/mechanic-intelligence/domain/mechanic-100";
import { rankVehicleInvestigation } from "./rank-vehicle-investigation";

type RankingInput = Parameters<typeof rankVehicleInvestigation>[0];
type CapabilityContext = Parameters<typeof rankVehicleInvestigation>[1];
type CompletedCheck = { checkId: string; findingId: string };

/** Consume trusted findings and completed checks from the same investigation. */
export function planVehicleInvestigation(input: RankingInput, context: CapabilityContext, completedChecks: readonly CompletedCheck[] = []) {
  const ranking = rankVehicleInvestigation(input, context);
  if (ranking.status !== "RANKED" && ranking.status !== "INSUFFICIENT_EVIDENCE") return { ranking, nextCheck: undefined };
  const entry = getMechanic100Family(input.familyId);
  if (entry?.status !== "SOURCE_BACKED") return { ranking, nextCheck: undefined };
  if (ranking.status === "INSUFFICIENT_EVIDENCE") return { ranking, nextCheck: entry.family.checks[0] };

  const completed = new Set(completedChecks.flatMap(({ checkId, findingId }) => {
    const linked = ranking.candidates.filter(({ checkIds }) => checkIds.includes(checkId));
    const verified = linked.some(({ evidence }) => evidence.some(({ id, basis }) => id === findingId && basis === "VERIFIED_TEST"));
    return verified && !linked.some(({ assessment }) => assessment === "MIXED") ? [checkId] : [];
  }));
  const remaining = entry.family.checks.filter(({ id }) => !completed.has(id));
  const preferred = ranking.candidates.filter(({ assessment, evidence }) => assessment === "SUPPORTED"
    && evidence.some(({ basis, direction }) => basis === "VERIFIED_TEST" && direction === "supports"));
  const nextCheck = preferred.flatMap(({ checkIds }) => checkIds)
    .map((id) => remaining.find((check) => check.id === id)).find(Boolean) ?? remaining[0];
  return { ranking, nextCheck };
}
