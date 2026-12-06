import { performance } from "node:perf_hooks";
import {
  capabilityAllowed,
  type AgentCapabilityContext,
} from "@/modules/intelligence-orchestration/domain/agent-capability-policy";
import { prepareVehicleReasoning } from "@/modules/intelligence-orchestration/application/reason-about-vehicle";
import { advanceDiagnosticInvestigation, replayMechanicConversation } from "../domain/diagnostic-investigation";
import { PATHWAY_POLICY, diagnosticSkill, evaluatePathway, type SkillInput } from "../domain/diagnostic-skill";
import type { DiagnosticVehicleIdentity } from "../domain/vehicle-diagnostic-references";
import { digest } from "../infrastructure/knowledge/contracts";
import { adjacentPublished } from "../infrastructure/knowledge/retrieval";
import { readExperienceBatch } from "../infrastructure/knowledge/diagnostic-experience";

type CaseInput = {
  identity: DiagnosticVehicleIdentity;
  messages: readonly string[];
  tenant: string | null;
  modelId?: string;
  variantId?: string;
  // Trusted structured findings bound to this investigation and confirmed configuration.
  candidates: readonly { binding: string; input: Omit<SkillInput, "safety"> }[];
};
export function investigationBinding(
  observations: readonly string[],
  identity: DiagnosticVehicleIdentity,
  modelId?: string,
  variantId?: string,
) {
  return digest([
    observations,
    identity.makeSlug,
    identity.modelSlug,
    identity.year,
    identity.vin,
    modelId,
    variantId,
  ]);
}

// Shared, operator-only shadow evaluator. Never dispatches a second provider call or issues a repair.
export async function assessAdaptiveInvestigation(
  data: CaseInput,
  context: AgentCapabilityContext,
  repositories = { adjacentPublished, readExperienceBatch },
  now = new Date(),
) {
  const start = performance.now();
  let reads = 0;
  let retrievalMs = 0;
  async function retrieve<T>(work: () => Promise<T>) {
    reads++;
    const began = performance.now();
    try {
      return await work();
    } finally {
      retrievalMs += performance.now() - began;
    }
  }
  const metrics = () => ({
    retrievalReads: reads,
    retrievalMs,
    elapsedMs: performance.now() - start,
    providerCalls: 0,
  });
  if (!capabilityAllowed(context, "ASSESS_SYMPTOM"))
    return { mode: "NOT_AUTHORIZED", metrics: metrics() } as const;
  const consumer = context.profile.audience === "CONSUMER";
  if (!consumer && !data.tenant) return { mode: "NOT_AUTHORIZED", metrics: metrics() } as const;
  const active = replayMechanicConversation(data.messages, data.identity);
  if (!active) return { mode: "MISSING_OBSERVATION", metrics: metrics() } as const;
  const working = {
    latestIntent: active.observations.at(-1),
    outstandingQuestion: active.state.outstandingQuestion,
  };
  if (
    active.state.safety === "IMMEDIATE" ||
    active.guidance.showParts ||
    data.messages.some((m) => advanceDiagnosticInvestigation(m, data.identity).state.safety === "IMMEDIATE")
  )
    return { mode: "EXISTING_GUIDANCE", guidance: active.guidance, working, metrics: metrics() } as const;
  const fallback = () => {
    const trial = prepareVehicleReasoning(active.observations, context, [], new Date(), true);
    return {
      mode: trial.input ? "BOUNDED_PROVIDER" : "EXISTING_GUIDANCE",
      working,
      guidance: active.guidance,
      providerEligible: !!trial.input,
      metrics: metrics(),
    } as const;
  };
  if (data.candidates.length > 2 || !data.variantId || !data.modelId || (consumer && data.tenant))
    return fallback();
  if (
    active.state.vehicle.makeSlug !== data.identity.makeSlug ||
    active.state.vehicle.modelSlug !== data.identity.modelSlug ||
    active.state.vehicle.year !== data.identity.year ||
    active.state.vehicle.vin !== data.identity.vin
  )
    return fallback();
  const binding = investigationBinding(active.observations, active.state.vehicle, data.modelId, data.variantId);
  const channel = consumer ? "CONSUMER_DISPLAY" : "B2B_API";
  const candidates = data.candidates.filter((c) => c.binding === binding);
  if (
    !candidates.length ||
    candidates.length !== data.candidates.length ||
    new Set(candidates.map((c) => c.input.familyId)).size !== candidates.length
  )
    return fallback();
  const eligible = candidates.map(({ input }) => {
    const skill = diagnosticSkill(input.familyId);
    const branch = { ...input, actor: consumer ? ("OWNER" as const) : input.actor, safety: active.state.safety };
    const local = evaluatePathway(branch);
    return { skill, branch, local };
  });
  if (eligible.some((c) => !c.skill || !c.local.actions.length)) return fallback();
  if (eligible.length === 2) {
    const [a, b] = eligible.map((e) => e.skill!);
    if (
      a.system !== b.system &&
      !a.family.relatedSystems.includes(b.system) &&
      !b.family.relatedSystems.includes(a.system)
    )
      return fallback();
  }
  const edges = await retrieve(() =>
    repositories.adjacentPublished(
      eligible.map((e) => "family:" + e.branch.familyId),
      ["VALIDATED_PATHWAY"],
      { channel, tenant: data.tenant ?? undefined, modelId: data.modelId, variantId: data.variantId },
    ),
  );
  const pathways = [];
  for (const { skill, branch, local } of eligible) {
    // Require an exact variant release. This version cannot verify additional free-text release conditions.
    const edge = edges.find(
      (e) =>
        e.subject === "family:" + branch.familyId &&
        e.object === "skill:" + skill!.digest &&
        e.scope === "variant:" + data.variantId &&
        !e.conditions.length &&
        e.publishedAt <= now &&
        now.getTime() - e.publishedAt.getTime() <= PATHWAY_POLICY.maxReleaseAgeDays * 86400000,
    );
    if (!edge) return fallback();
    const history = await retrieve(() =>
      repositories.readExperienceBatch(
        branch.familyId,
        data.variantId!,
        data.tenant,
        channel,
        local.candidates.flatMap((c) => c.evidence.map((e) => e.id)),
      ),
    );
    if (history.truncated) return fallback();
    const result = evaluatePathway(branch, history.signals);
    if (
      !result.candidates.some((c) => c.assessment === "SUPPORTED") ||
      result.candidates.some((c) => c.assessment === "MIXED" || c.conflictingHistory)
    )
      return fallback();
    const verified = result.candidates.filter(
      (c) =>
        c.assessment === "SUPPORTED" &&
        c.evidence.some((e) => e.direction === "supports" && e.basis === "VERIFIED_TEST"),
    );
    const failures = verified.map((c) => "failure:" + c.id);
    const repairEdges =
      branch.actor === "TECHNICIAN" && failures.length
        ? await retrieve(() =>
            repositories.adjacentPublished(
              failures,
              ["REPAIR_AFTER"],
              { channel, tenant: data.tenant ?? undefined, modelId: data.modelId, variantId: data.variantId },
              "in",
            ),
          )
        : [];
    const conditionalRepairs = repairEdges
      .filter(
        (r) =>
          r.predicate === "REPAIR_AFTER" &&
          failures.includes(r.object) &&
          r.scope === edge.scope &&
          r.conditions.length,
      )
      .map((r) => ({
        operation: r.subject,
        failure: r.object,
        conditions: r.conditions,
        assertionId: r.id,
        requiresConfirmation: true as const,
      }));
    pathways.push({
      familyId: branch.familyId,
      skillDigest: skill!.digest,
      assertionId: edge.id,
      result,
      conditionalRepairs,
    });
  }
  return {
    mode: pathways.length === 1 ? "REUSE_PATHWAY" : "COMPOSE_PATHWAYS",
    working,
    pathways,
    metrics: metrics(),
  } as const;
}
