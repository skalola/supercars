import "server-only";
import { prisma } from "@/lib/prisma";
import { getPartnerImportMembership } from "@/lib/enterprise/partner-import-access";
import { canApproveRecoveryCase } from "@/modules/demand-recovery/domain/recovery-approval-policy";

const resource = "ENQUIRY_ASSESSMENT";
export const enquiryAssessments = ["CORRECT", "INCORRECT", "NOT_ASSESSABLE"] as const;
type Assessment = typeof enquiryAssessments[number];

export async function listEnquiryReviewWorkspaces(actorUserId: string) {
  return prisma.enterpriseOrganizationMembership.findMany({
    where: { userId: actorUserId, status: "ACTIVE", organization: { status: "ACTIVE" } },
    orderBy: { createdAt: "asc" }, take: 10, select: { organization: { select: { id: true, name: true } } },
  });
}

export async function listEnquiryReviews(actorUserId: string, organizationId: string, classification?: "SAMPLE" | "CUSTOMER") {
  const membership = await getPartnerImportMembership(actorUserId, organizationId);
  if (!membership) return null;
  const canReviewAll = canApproveRecoveryCase(membership.role);
  const runs = await prisma.enterpriseRecoveryAgentRun.findMany({
    where: { organizationId, conversationId: { not: null }, ...(classification ? { conversation: { datasetRevision: { classification } } } : {}), ...(canReviewAll ? {} : { actorUserId }) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 25,
    select: {
      id: true, conversationId: true, conversationMessage: true, status: true, result: true, interpretation: true, createdAt: true,
      totalTokens: true, durationMs: true, estimatedCostMicros: true,
      recoveryCase: { select: { outcome: { select: { outcome: true } } } },
      conversation: { select: { vehicle: true, datasetRevision: { select: { id: true, name: true, classification: true, sourceReference: true } } } },
    },
  });
  const reviews = runs.length ? await prisma.enterpriseAuditEvent.findMany({
    where: { organizationId, resource, requestId: { in: runs.map(({ id }) => id) } },
    orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
    distinct: ["requestId"],
    select: { requestId: true, outcome: true, context: true },
  }) : [];
  const byRun = new Map(reviews.map((review) => [review.requestId, review]));
  return runs.map((run) => {
    const result = object(run.result);
    const decision = object(Array.isArray(result?.cases) ? result.cases[0] : null);
    const interpretation = object(run.interpretation);
    const assessment = byRun.get(run.id);
    const note = object(assessment?.context)?.note;
    return {
      id: run.id, conversationId: run.conversationId, message: run.conversationMessage,
      executionState: run.status, decisionState: string(decision?.status), summary: string(result?.summary) ?? string(interpretation?.explanation),
      component: string(interpretation?.requestedComponent), product: string(decision?.productReference),
      evidence: strings(decision?.evidenceReferences), unresolved: strings(interpretation?.unresolvedConditions),
      questions: strings(decision?.questions), reasons: strings(decision?.reasons),
      vehicle: object(run.conversation?.vehicle), dataset: run.conversation?.datasetRevision,
      usage: { tokens: run.totalTokens, durationMs: run.durationMs, costMicros: run.status === "COMPLETED" ? run.estimatedCostMicros : null },
      downstreamOutcome: run.recoveryCase?.outcome?.outcome ?? null,
      assessment: assessment ? { rating: assessment.outcome, note: string(note) } : null,
    };
  });
}

export async function assessEnquiryRun(input: { actorUserId: string; organizationId: string; runId: string; rating: Assessment; note: string }) {
  const membership = await getPartnerImportMembership(input.actorUserId, input.organizationId);
  if (!membership || !enquiryAssessments.includes(input.rating) || input.note.length > 500) return false;
  const run = await prisma.enterpriseRecoveryAgentRun.findFirst({
    where: {
      id: input.runId, organizationId: input.organizationId, status: "COMPLETED", conversationId: { not: null },
      ...(canApproveRecoveryCase(membership.role) ? {} : { actorUserId: input.actorUserId }),
    },
    select: { id: true },
  });
  if (!run) return false;
  await prisma.enterpriseAuditEvent.create({
    data: {
      organizationId: input.organizationId, actorUserId: input.actorUserId, requestId: run.id,
      method: "POST", route: "/developers/results", resource, requiredScope: "enquiry:review",
      outcome: input.rating, status: 200, context: { note: input.note.trim() || null },
    },
    select: { id: true },
  });
  return true;
}

function object(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function string(value: unknown) { return typeof value === "string" ? value : null; }
function strings(value: unknown) { return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : []; }
