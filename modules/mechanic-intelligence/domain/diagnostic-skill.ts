import { createHash } from "node:crypto";
import { getMechanic100Family, getMechanic100FamilySources } from "./mechanic-100";
import { HYPOTHESIS_RANKING_VERSION, rankDiagnosticHypotheses } from "./rank-diagnostic-hypotheses";

export const PATHWAY_REVISION = "adaptive-pathway-1";
export const PATHWAY_POLICY = Object.freeze({
  minIndependentOutcomes: 2,
  outcomeWeight: 1,
  ownerEffort: 1,
  technicianEffort: 2,
  maxReleaseAgeDays: 365,
});
function compileSkill(familyId: string) {
  const entry = getMechanic100Family(familyId);
  if (entry?.status !== "SOURCE_BACKED") return null;
  const definition = {
    revision: PATHWAY_REVISION,
    ranking: HYPOTHESIS_RANKING_VERSION,
    policy: PATHWAY_POLICY,
    familyId,
    system: entry.system,
    family: entry.family,
    references: getMechanic100FamilySources(entry.family),
  };
  return {
    ...definition,
    review: entry.technicalReview,
    digest: createHash("sha256").update(JSON.stringify(definition)).digest("hex"),
  };
}

// Only the authored revision is cached. Rights, vehicle state, outcomes and release status are read per inquiry.
const skillCache = new Map<string, NonNullable<ReturnType<typeof compileSkill>>>();
export function diagnosticSkill(id: string) {
  const cached = skillCache.get(id);
  if (cached) return cached;
  const skill = compileSkill(id);
  if (skill) skillCache.set(id, skill);
  return skill;
}

type RankingInput = Parameters<typeof rankDiagnosticHypotheses>[0];
export type ExperienceSignal = {
  hypothesisId: string;
  supported: number;
  rejected: number;
  unsuccessful?: number;
};
export type SkillInput = Omit<RankingInput, "reviewedOutcomes"> & {
  actor: "OWNER" | "TECHNICIAN";
  // Confirmed by the caller for this investigation. Missing prerequisites never open a branch.
  confirmedPrerequisites: readonly string[];
  completedChecks: readonly string[];
};
export function evaluatePathway(input: SkillInput, experience: readonly ExperienceSignal[] = []) {
  const skill = diagnosticSkill(input.familyId);
  const ranked = rankDiagnosticHypotheses(input);
  if (!skill || ranked.status !== "RANKED") return { status: ranked.status, candidates: [], actions: [] };
  const candidates = ranked.candidates.map((c) => {
    const history = experience.find((row) => row.hypothesisId === c.id);
    // Independent repair events can break a tie only when this vehicle supplies positive evidence.
    const historyWeight =
      c.assessment === "SUPPORTED" &&
      history &&
      history.supported >= PATHWAY_POLICY.minIndependentOutcomes &&
      !history.rejected &&
      !history.unsuccessful
        ? PATHWAY_POLICY.outcomeWeight
        : 0;
    return {
      ...c,
      historyWeight,
      conflictingHistory: Boolean(history?.rejected || history?.unsuccessful),
      points: c.heuristicPoints + historyWeight,
    };
  });
  const priority = { SUPPORTED: 0, MIXED: 1, UNASSESSED: 2, WEAKENED: 3 };
  candidates.sort((a, b) => priority[a.assessment] - priority[b.assessment] || b.points - a.points);
  const open = new Set(candidates.filter((c) => c.assessment !== "WEAKENED").map((c) => c.id));
  const actions = skill.family.checks
    .filter(
      (check) =>
        (input.actor === "TECHNICIAN" || check.actor === "OWNER_OBSERVATION") &&
        input.confirmedPrerequisites.includes(check.prerequisite) &&
        !input.completedChecks.includes(check.id),
    )
    .map((check) => {
      const utility = check.distinguishes.filter((id) => open.has(id)).length;
      // Coarse effort proxy only. We do not invent labour hours or prices.
      const effort =
        check.actor === "TECHNICIAN_TEST" ? PATHWAY_POLICY.technicianEffort : PATHWAY_POLICY.ownerEffort;
      return { ...check, utility, effort, priority: utility / effort };
    })
    .filter((check) => check.utility > 0)
    .sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id));
  return { status: ranked.status, candidates, actions };
}
