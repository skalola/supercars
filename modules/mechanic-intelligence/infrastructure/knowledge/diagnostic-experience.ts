import { acquireExperienceBranches, type VerifiedExperience } from "../../domain/conditional-experience-strategy";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { diagnosticSkill } from "../../domain/diagnostic-skill";
import { assertGrants, digest } from "./contracts";

const opaqueReference = z.uuid().transform((value) => value.toLowerCase());
const identifier = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/);
const ids = z
  .array(identifier)
  .max(16)
  .transform((values) => [...new Set(values)].sort());
export const episodeInput = z.strictObject({
  repairEvent: opaqueReference,
  reasoningRunId: opaqueReference.optional(),
  familyId: identifier,
  variantId: identifier,
  hypothesisId: identifier,
  checks: ids,
  observations: ids,
  disposition: z.enum(["SUPPORTED", "REJECTED", "UNRESOLVED", "UNSUCCESSFUL_REPAIR"]),
  origin: z.enum(["OWNER_REPORTED", "INFERRED", "TECHNICIAN_CONFIRMED"]),
  authorizedUses: z
    .array(z.enum(["INTERNAL_KNOWLEDGE_REVIEW", "SHARED_LEARNING", "B2B_API", "CONSUMER_DISPLAY"]))
    .max(4)
    .default([])
    .transform((uses) => [...new Set(uses)].sort()),
  consentRef: opaqueReference,
  expiresAt: z.iso.datetime(),
});
export function validateEpisode(raw: unknown, now = new Date()) {
  const row = episodeInput.parse(raw);
  const skill = diagnosticSkill(row.familyId);
  const hypothesis = skill?.family.hypotheses.find((h) => h.id === row.hypothesisId);
  if (!skill || !hypothesis) throw Error("Unknown family or hypothesis");
  const definitions = new Set(
    [...hypothesis.supports, ...hypothesis.contradicts, ...(skill.family.contextObservations ?? [])].map(
      (f) => f.id,
    ),
  );
  if (
    !row.observations.length ||
    row.observations.some((id) => !definitions.has(id)) ||
    row.checks.some(
      (id) => !skill.family.checks.some((check) => check.id === id && check.distinguishes.includes(hypothesis.id)),
    )
  )
    throw Error("Use observation and check IDs for this diagnostic branch");
  const expiresAt = new Date(row.expiresAt);
  if (expiresAt <= now || expiresAt.getTime() - now.getTime() > 365 * 86400000)
    throw Error("Use the consent expiry within one year");
  return { ...row, expiresAt, skillDigest: skill.digest };
}

// Administrative intake. Consent and evidence references point into the authorized contract holder's records.
export async function recordEpisode(sourceId: string, tenant: string | null, raw: unknown, actor: string) {
  const row = validateEpisode(raw);
  return prisma.$transaction(async (tx) => {
    const source = await tx.mechanicKnowledgeSource.findUniqueOrThrow({ where: { id: sourceId } });
    assertGrants(source, "STORE", "RECORD_OUTCOMES", ...row.authorizedUses);
    if (source.organizationId !== tenant) throw Error("Episode scope mismatch");
    await tx.modelVariant.findUniqueOrThrow({ where: { id: row.variantId }, select: { id: true } });
    const contractScope = tenant ? "tenant:" + tenant : "global";
    const consent = digest([contractScope, row.consentRef]);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${consent}))`;
    if (await tx.mechanicWithdrawnConsent.findUnique({ where: { digest: consent } }))
      throw Error("Consent was withdrawn");
    let reasoningRecord;
    if(row.reasoningRunId){
      if(!row.authorizedUses.includes("INTERNAL_KNOWLEDGE_REVIEW")) throw Error("Consent for reasoning record review is required");
      const run=await tx.enterpriseRecoveryAgentRun.findUniqueOrThrow({where:{id:row.reasoningRunId},select:{
        result:true,status:true,actorUserId:true,organizationId:true,providerRequests:true,promptTokens:true,completionTokens:true,durationMs:true,model:true
      }});
      const result=run.result && typeof run.result==="object" && !Array.isArray(run.result) ? run.result : null;
      const trace=result?.reasoningTrace;
      if(!trace || typeof trace!=="object" || Array.isArray(trace) || result?.decision!=="REASONED" || run.status!=="COMPLETED" ||
        (tenant ? trace.executionClass!=="PARTNER_INQUIRY" || run.organizationId!==tenant :
          trace.executionClass!=="OWNER_INQUIRY" || run.actorUserId!==actor)) throw Error("Eligible authorized field inquiry required");
      // The reviewer associates this real inquiry with the configuration and repair event at intake.
      // A generated trace supplies process history only and never supplies a confirmed observation.
      reasoningRecord={ trace,providerCalls:run.providerRequests,inputTokens:run.promptTokens,
        outputTokens:run.completionTokens,latencyMs:run.durationMs,model:run.model };
    }
    const stored = await tx.mechanicDiagnosticEpisode.upsert({
      where: { contractScope_repairEvent: { contractScope, repairEvent: row.repairEvent } },
      create: { ...row, ...(reasoningRecord ? { reasoningRecord } : {}), sourceId, contractScope, recordedBy: actor },
      update: {},
    });
    if (
      stored.sourceId !== sourceId ||
      Object.entries(row).some(
        ([key, value]) => JSON.stringify(stored[key as keyof typeof stored]) !== JSON.stringify(value),
      )
    )
      throw Error("Repair event already recorded with different evidence");
    return stored.id;
  });
}

export async function reviewEpisode(id: string, evidenceRef: string, actor: string) {
  evidenceRef = opaqueReference.parse(evidenceRef);
  if (
    !process.env.KNOWLEDGE_REVIEWER_IDS?.split(",")
      .map((s) => s.trim())
      .includes(actor)
  )
    throw Error("Designated independent reviewer required");
  const { count } = await prisma.mechanicDiagnosticEpisode.updateMany({
    where: {
      id,
      reviewedBy: null,
      recordedBy: { not: actor },
      expiresAt: { gt: new Date() },
      origin: "TECHNICIAN_CONFIRMED",
      authorizedUses: { has: "INTERNAL_KNOWLEDGE_REVIEW" },
      checks: { isEmpty: false },
      source: {
        active: true,
        approvedUses: { hasEvery: ["STORE", "RECORD_OUTCOMES", "INTERNAL_KNOWLEDGE_REVIEW"] },
      },
    },
    data: { reviewedAt: new Date(), reviewedBy: actor, evidenceRef },
  });
  if (!count)
    throw Error("A current technician report, relevant test and independent evidence review are required");
}

export async function withdrawEpisodeConsent(sourceId: string, consentRef: string) {
  consentRef = opaqueReference.parse(consentRef);
  return prisma.$transaction(async (tx) => {
    const { organizationId } = await tx.mechanicKnowledgeSource.findUniqueOrThrow({
      where: { id: sourceId },
      select: { organizationId: true },
    });
    const contractScope = organizationId ? "tenant:" + organizationId : "global";
    const consent = digest([contractScope, consentRef]);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${consent}))`;
    await tx.mechanicWithdrawnConsent.upsert({
      where: { digest: consent },
      create: { digest: consent },
      update: {},
    });
    return tx.mechanicDiagnosticEpisode.deleteMany({ where: { contractScope, consentRef } });
  });
}
export async function expireDiagnosticEpisodes() {
  const expired = await prisma.mechanicDiagnosticEpisode.findMany({
    where: { expiresAt: { lte: new Date() } },
    select: { id: true },
    orderBy: { expiresAt: "asc" },
    take: 250,
  });
  return prisma.mechanicDiagnosticEpisode.deleteMany({ where: { id: { in: expired.map((row) => row.id) } } });
}

export type EventForConsolidation = {
  id: string;
  hypothesisId: string;
  disposition: string;
  origin: string;
  reviewedBy: string | null;
  evidenceRef: string | null;
};
export function consolidateEvents(rows: readonly EventForConsolidation[]) {
  const groups = new Map<
    string,
    { supported: Set<string>; rejected: Set<string>; unsuccessful: Set<string>; unresolved: number }
  >();
  for (const row of rows) {
    const group = groups.get(row.hypothesisId) ?? {
      supported: new Set<string>(),
      rejected: new Set<string>(),
      unsuccessful: new Set<string>(),
      unresolved: 0,
    };
    groups.set(row.hypothesisId, group);
    if (["UNRESOLVED", "UNSUCCESSFUL_REPAIR"].includes(row.disposition)) group.unresolved++;
    if (row.origin !== "TECHNICIAN_CONFIRMED" || !row.reviewedBy || !row.evidenceRef) continue;
    if (row.disposition === "SUPPORTED") group.supported.add(row.evidenceRef);
    if (row.disposition === "REJECTED") group.rejected.add(row.evidenceRef);
    if (row.disposition === "UNSUCCESSFUL_REPAIR") group.unsuccessful.add(row.evidenceRef);
  }
  return [...groups].map(([hypothesisId, group]) => ({
    hypothesisId,
    supported: group.supported.size,
    rejected: group.rejected.size,
    unsuccessful: group.unsuccessful.size,
    unresolved: group.unresolved,
    review:
      group.supported.size && group.rejected.size
        ? "CONFLICT"
        : group.unresolved
          ? "INVESTIGATE_GAP"
          : group.supported.size >= 2
            ? "REVIEW_RECURRING_PATTERN"
            : "INSUFFICIENT_EVIDENCE",
  }));
}

function experienceScope(familyId: string, variantId: string, tenant: string | null, channel: string) {
  const skill = diagnosticSkill(familyId);
  if (!skill) throw Error("Unknown family");
  return {
    familyId,
    variantId,
    skillDigest: skill.digest,
    expiresAt: { gt: new Date() },
    authorizedUses: { hasEvery: ["SHARED_LEARNING", channel] },
    contractScope: tenant ? "tenant:" + tenant : "global",
    source: {
      organizationId: tenant,
      active: true,
      approvedUses: { hasEvery: ["STORE", "RECORD_OUTCOMES", "SHARED_LEARNING", channel] },
    },
  };
}
export async function readExperienceReviewPage(
  familyId: string,
  variantId: string,
  tenant: string | null,
  after?: string,
) {
  const where = experienceScope(familyId, variantId, tenant, "INTERNAL_KNOWLEDGE_REVIEW");
  const rows = await prisma.mechanicDiagnosticEpisode.findMany({
    where: { ...where, ...(after ? { id: { gt: z.uuid().parse(after) } } : {}) },
    orderBy: { id: "asc" },
    take: 101,
    select: {
      id: true,
      hypothesisId: true,
      disposition: true,
      origin: true,
      reviewedBy: true,
      evidenceRef: true,
      checks: true,
      observations:true,
      repairEvent:true,
    },
  });
  const page = rows.slice(0, 100);
  const proposals = consolidateEvents(page)
    .filter((s) => s.review !== "INSUFFICIENT_EVIDENCE")
    .map((s) => {
      const supporting = page.filter((r) => r.hypothesisId === s.hypothesisId && r.reviewedBy && r.evidenceRef);
      return {
        ...s,
        investigation:
          s.review === "CONFLICT"
            ? "Reconcile the tests and applicable configuration"
            : s.review === "INVESTIGATE_GAP"
              ? "Review missing measurements and decision branches"
              : "Review the recurring finding against independent technical evidence",
        references: supporting.map((r) => r.id),
        candidateRelationships: [...new Set(supporting.flatMap((r) => r.checks))].map((check) => ({
          subject: "failure:" + s.hypothesisId,
          predicate: "CHECKED_BY",
          object: "check:" + check,
          scope: "variant:" + variantId,
        })),
      };
    });
  // Learn only from a complete authorized cohort, split before induction by
  // immutable repair-event identity. Unresolved or unsuccessful events can
  // contradict an apparently successful strategy, so withhold that cohort.
  const verified:VerifiedExperience[]=page.flatMap(row=>
    row.origin==="TECHNICIAN_CONFIRMED" && row.reviewedBy && row.evidenceRef &&
    (row.disposition==="SUPPORTED" || row.disposition==="REJECTED")
      ? [{event:row.repairEvent,evidence:row.evidenceRef,observations:row.observations,checks:row.checks,
          hypothesis:row.hypothesisId,disposition:row.disposition}] : []);
  const heldOut=(row:VerifiedExperience)=>parseInt(digest(row.event).slice(0,8),16)%3===0;
  const induction = verified.filter(row => !heldOut(row));
  const validation = verified.filter(heldOut);
  const branches = !after && rows.length === page.length && verified.length === page.length
    ? acquireExperienceBranches(induction, validation) : [];
  return {
    candidateStrategy: branches.length ? {
      branches,
      scope: "AUTHORIZED_VARIANT",
      release: "UNPUBLISHED",
      qualification: { inductionEvents: induction.length, independentValidationEvents: validation.length },
    } : undefined,
    proposals,
    rows: page.length,
    scope: "PAGE_ONLY",
    next: rows.length > page.length ? page.at(-1)!.id : null,
  };
}
export async function readExperienceBatch(
  familyId: string,
  variantId: string,
  tenant: string | null,
  channel: "INTERNAL_KNOWLEDGE_REVIEW" | "B2B_API" | "CONSUMER_DISPLAY",
  matchedObservations?: readonly string[],
) {
  const rows = await prisma.mechanicDiagnosticEpisode.findMany({
    where: {
      ...experienceScope(familyId, variantId, tenant, channel),
      ...(matchedObservations
        ? {
            OR: [
              { observations: { hasSome: [...new Set(matchedObservations)].slice(0, 32) } },
              { disposition: { in: ["REJECTED", "UNSUCCESSFUL_REPAIR"] } },
            ],
          }
        : {}),
    },
    select: { id: true, hypothesisId: true, disposition: true, origin: true, reviewedBy: true, evidenceRef: true },
    orderBy: { id: "asc" },
    take: 251,
  });
  // A truncated aggregate could hide contradictory findings. Withhold it until a full offline review.
  return { truncated: rows.length > 250, signals: rows.length > 250 ? [] : consolidateEvents(rows) };
}
