import type { Prisma } from "@prisma/client";
import { PARTS_ENQUIRY_VERSION } from "@/modules/demand-recovery/domain/enquiry-contract";

export function enquiryResult(run: { id: string; conversationId: string | null; status: string; result: Prisma.JsonValue; interpretation: Prisma.JsonValue; totalTokens: number | null; durationMs: number | null; lastErrorCode: string | null; retryAt: Date | null }) {
  const result = isObject(run.result) && Array.isArray(run.result.cases) ? run.result.cases[0] : null;
  const decision = isObject(result) ? result : null;
  const interpretation = isObject(run.interpretation) ? run.interpretation : null;
  return {
    version: PARTS_ENQUIRY_VERSION, runId: run.id, conversationId: run.conversationId, executionState: run.status,
    decisionState: decision?.status ?? null, summary: isObject(run.result) ? run.result.summary ?? interpretation?.explanation ?? null : interpretation?.explanation ?? null,
    task: isObject(run.result) ? run.result.task ?? null : null,
    component: interpretation?.requestedComponent ?? null, caseId: decision?.id ?? null, productReference: decision?.productReference ?? null,
    evidenceReferences: decision?.evidenceReferences ?? [], questions: decision?.questions ?? [], reasons: decision?.reasons ?? [],
    unresolvedConditions: interpretation?.unresolvedConditions ?? [],
    ...(isObject(run.result) && isObject(run.result.solution) ? { solution: run.result.solution } : {}),
    qualification: isObject(run.result) && isObject(run.result.qualification) ? run.result.qualification : null,
    usage: { totalTokens: run.totalTokens, durationMs: run.durationMs }, error: run.lastErrorCode, retryAt: run.retryAt,
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
