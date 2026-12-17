import { extraSafetyFingerprintParts } from "./recovery-safety-fingerprint";
import { planChoices } from "@/modules/mechanic-intelligence/domain/engineering-plan-options";
import { authorizedRelationships } from "@/modules/mechanic-intelligence/domain/physics/relationships";
import { controlInvestigationInput, parallelInvestigationInput } from "@/modules/mechanic-intelligence/domain/control-investigation-strategy";
import { publicPathExercises } from "@/modules/mechanic-intelligence/domain/loaded-path-experience";
import { cognitiveRevision } from "@/modules/mechanic-intelligence/domain/cognitive-contract";
import { directUnitConversion } from "@/modules/mechanic-intelligence/domain/engineering-perception";
import { prepareSharedInquiry } from "@/lib/mechanic-assistant/prepare-shared-inquiry";
import { lookupAgentKnowledge } from "@/modules/mechanic-intelligence/infrastructure/knowledge/retrieval";
import "server-only";
import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isCurrentAdmin } from "@/lib/auth/current-user";
import { aiAllowance, aiDay, aiQuotaBlock, recoveryAiLimits, type AiAllowance } from "@/modules/demand-recovery/domain/recovery-ai-quota";
import { persistRecoveryCases } from "@/lib/enterprise/recovery-cases";
import { admittedPartsShadowRate, expireInterruptedPartsRuns, settlePartsShadowUsage } from "./parts-shadow-settlement";
import { recordAgentMeterEvent, sendAgentMeterEvent } from "./agent-billing-meter";
import { agentStripeConfig } from "./agent-billing-stripe";
import { reserveProviderCall } from "./recovery-provider-ledger";
import { configuredGroqModel, interpretRecoveryRequest, RecoveryAgentProviderError, type ProviderUsage } from "@/lib/enterprise/recovery-agent-provider";
import { previewPartnerImport } from "@/modules/demand-recovery/domain/partner-import";
import { groundedPartsRequest, readOnlyPartsResult } from "@/modules/demand-recovery/domain/parts-read-intent";
import { explicitProductConfiguration } from "@/modules/demand-recovery/domain/adviser-intent";
import { planRecoveryCases } from "@/modules/demand-recovery/domain/recovery-case-planner";
import { draftPartsEvidence, retrievePartsToolEvidence } from "./recovery-parts-evidence";
import { retailerRecoveryAllows } from "@/modules/demand-recovery/domain/retailer-capabilities";
import { isDiagnosticObjective } from "@/modules/intelligence-orchestration/domain/agent-capability-policy";
import { evaluateMechanicProviderTrial, evaluateMechanicReasoningTrial, prepareMechanicProviderTrial, prepareMechanicReasoningTrial, type MechanicEvidenceArm } from "@/lib/mechanic-assistant/evaluate-provider-trial";
import { MECHANIC_REASONING_REVISION } from "@/modules/intelligence-orchestration/application/reason-about-vehicle";
import { DIAGNOSTIC_RETRIEVAL_REVISION } from "@/modules/mechanic-intelligence/domain/retrieve-diagnostic-family";
import type { FactoryDiagnosticConfiguration } from "@/modules/mechanic-intelligence/domain/factory-diagnostic-configuration";

const ACTIVE_STATUSES = ["RUNNING", "CANCEL_REQUESTED"];

export class RecoveryAgentRunError extends Error {
  constructor(public readonly code: string, public readonly status: number, public readonly retryAt: Date | null = null, public readonly allowance?: AiAllowance, public readonly runRecorded = false) { super(code); }
}

type ConversationTurn = { message: string } & (
  { id: string; vehicle?: Prisma.InputJsonValue; intent?: "FOLLOW_UP" } | { datasetRevisionId: string; title: string; vehicle: Prisma.InputJsonValue }
);
type RecoveryRunInput = {
  organizationId: string;
  actorUserId: string | null;
  credential?: { id: string; environment: "test" | "live" };
  idempotencyKey: string;
  source: unknown;
  parentRunId?: string;
  turn?: ConversationTurn;
  reserveExecutionUnit?: (tx: Prisma.TransactionClient, now: Date) => Promise<void>;
  snapshot?: Prisma.InputJsonObject;
  adminEvaluation?: true;
};

type MechanicRunAdmission = { organizationId: string; actorUserId: string; idempotencyKey: string };
type PreparedMechanicRun =
  | { mode: "REASONING"; trial: ReturnType<typeof prepareMechanicReasoningTrial>; retrieval?: { configuration?: FactoryDiagnosticConfiguration } }
  | { mode: "ORDER"; trial: ReturnType<typeof prepareMechanicProviderTrial> };

export async function runMechanicProviderEvaluation(input: { organizationId: string; actorUserId: string; idempotencyKey: string; message: string; mode?: "REASONING"; observations?: readonly string[]; evidenceArm?: MechanicEvidenceArm }) {
  const observations = [input.message, ...(input.observations ?? [])];
  const evidenceArm = input.mode === "REASONING" ? input.evidenceArm : undefined;
  const prepared = input.mode === "REASONING"
    ? { mode: "REASONING", trial: prepareMechanicReasoningTrial(observations, evidenceArm) } as const
    : { mode: "ORDER", trial: prepareMechanicProviderTrial(input.message) } as const;
  if (!(prepared.mode === "REASONING" ? prepared.trial.input : prepared.trial.selection)) return {
    result: { guidance: prepared.trial.guidance, decision: "DETERMINISTIC" }, replayed: false, providerRequests: 0,
  };
  const reasoningInput = prepared.mode === "REASONING" ? prepared.trial.input : null;
  const passage = reasoningInput && evidenceArm !== "BASELINE"
    ? await lookupAgentKnowledge(reasoningInput.observations.at(-1) ?? "", {
      channel:"B2B_API", tenant:input.organizationId, provider:true,
      observations: reasoningInput.observations,
    }) : null;
  if (passage && reasoningInput) reasoningInput.manualBackground = { text:passage.text, citation:passage.source.label };
  const evidence = reasoningInput?.engineeringEvidence;
  if (evidenceArm === "CANDIDATE" && !evidence?.length && !passage) {
    throw new RecoveryAgentRunError("ENGINEERING_EVIDENCE_UNAVAILABLE", 422);
  }
  const model = configuredGroqModel();
  const comparison = evidenceArm && reasoningInput ? {
    arm: evidenceArm, model,
    inquirySha256: fingerprint([reasoningInput.observations, reasoningInput.systems]),
    evidenceIds: [...(evidence?.map(({id})=>id) ?? []), ...(passage?.assertionIds ?? [])],
    inputSha256: fingerprint(reasoningInput),
  } : undefined;
  const source = {
    version: comparison ? `${MECHANIC_REASONING_REVISION}-comparison`
      : prepared.mode === "ORDER" ? "mechanic-evaluation-v1"
        : evidence ? `${MECHANIC_REASONING_REVISION}-engineering` : MECHANIC_REASONING_REVISION,
    records: [],
  };
  return runMeteredMechanic({ ...input, source, adminEvaluation: true,
    idempotencyKey: `mechanic:${fingerprint([input.actorUserId, input.idempotencyKey])}`, inputHash: fingerprint([
    source.version, input.actorUserId, prepared.mode === "REASONING" ? observations : input.message, ...(evidence ? [evidence] : []),
    ...(passage?.assertionIds ?? []), ...(comparison ? [comparison] : []),
  ]), model }, prepared, comparison);
}

export async function runConsumerMechanicReasoning(input: MechanicRunAdmission, observations: readonly string[], configuration?: FactoryDiagnosticConfiguration) {
  const trial = await prepareSharedInquiry(observations, "CONSUMER");
  if (!trial.input) return null;
  const model = configuredGroqModel();
  const source = { version: `consumer-mechanic-reasoning-v5:${cognitiveRevision}:${DIAGNOSTIC_RETRIEVAL_REVISION}`, records: [] };
  return runMeteredMechanic({ ...input, source, model,
    idempotencyKey: `consumer-mechanic:${fingerprint([input.actorUserId, input.idempotencyKey])}`,
    inputHash: fingerprint([source.version, model, trial.input, configuration ?? null, ...extraSafetyFingerprintParts(trial)]),
  }, { mode: "REASONING", trial, retrieval: { configuration } });
}

// Called by the local, authenticated pilot only after shared safety and capability admission.
export async function runAdaptiveProviderPilot(admission: MechanicRunAdmission, audience: "CONSUMER" | "SERVICE_SHOP", messages: readonly string[], publicExercise: boolean | "LOADED_PATH" = false) {
  const exercise = publicPathExercises.findIndex(text => messages.length === 1 && text === messages[0]);
  if (publicExercise === "LOADED_PATH" && exercise < 0) throw Error("Choose a registered public bench exercise");
  if (publicExercise === true && !directUnitConversion(messages)) throw Error("Only public scalar conversions can train this skill");
  const trial = await prepareSharedInquiry(messages, audience, admission.organizationId);
  if (!trial.input) return { result: { guidance: trial.guidance }, providerRequests: 0, promptTokens: 0, completionTokens: 0 };
  const source = { version: "adaptive-lab-v1:" + MECHANIC_REASONING_REVISION, ...(publicExercise === "LOADED_PATH" ? {purpose:"PUBLIC_LOADED_PATH_EXERCISE", exercise} : publicExercise ? {purpose:"OBJECTIVE_PUBLIC_UNIT_LAB"} : {}), records: [] };
  const model = configuredGroqModel();
  return runMeteredMechanic({ ...admission, model, source, adminEvaluation: true,
    idempotencyKey: "adaptive-pilot:" + fingerprint([admission.actorUserId, admission.idempotencyKey]),
    inputHash: fingerprint([source, audience, model, trial.input, ...extraSafetyFingerprintParts(trial)]) },
    { mode: "REASONING", trial });
}

export async function runShopEngineeringInquiry(principal: import("@/modules/enterprise/domain/api-client").EnterprisePrincipal, messages: readonly string[],
  modelId: string, requestKey: string) {
  if (principal.environment !== "test" || !principal.scopes.includes("mechanic:read") || process.env.VERCEL_ENV === "production" ||
    process.env.MECHANIC_PROVIDER_EVALUATION_ENABLED !== "true" || !process.env.GROQ_API_KEY?.trim() ||
    !process.env.MECHANIC_PROVIDER_ORGANIZATIONS?.split(",").map(x=>x.trim()).includes(principal.tenantId)) return null;
  const trial = await prepareSharedInquiry(messages, "SERVICE_SHOP", principal.tenantId, modelId);
  if (!trial.input?.cognitive) return null;
  const model=configuredGroqModel();
  const source={version:"shop-cognitive-v1",records:[]};
  return runMeteredMechanic({ organizationId:principal.tenantId, actorUserId:null, credential:{id:principal.id,environment:principal.environment},
    idempotencyKey:"shop-cognitive:"+fingerprint([principal.id,requestKey]), source,model,
    inputHash:fingerprint([source.version,trial.input,model,modelId,...extraSafetyFingerprintParts(trial)]) },
    {mode:"REASONING",trial});
}

async function procedureStillAvailable(trial: ReturnType<typeof prepareMechanicReasoningTrial>, trace: Record<string, unknown>, tenant: string) {
  const input = trial.input;
  if (!input?.cognitive || process.env.MECHANIC_PROCEDURAL_REUSE !== "1") return false;
  if (trace.reason === "VERIFIED_CONTROL_STRATEGY") {
    const signals = controlInvestigationInput(input.observations);
    if (!signals) return false;
    const { investigateWithPublishedControl } = await import("@/modules/mechanic-intelligence/infrastructure/knowledge/control-strategy-publication");
    const current = await investigateWithPublishedControl(signals, input.cognitive, tenant);
    return Boolean(current && current.id === trace.skillId && current.revision === trace.skillRevision);
  }
  if (trace.reason === "VERIFIED_PARALLEL_STRATEGY") {
    const signals = parallelInvestigationInput(input.observations);
    if (!signals) return false;
    const { investigateWithPublishedParallel } = await import("@/modules/mechanic-intelligence/infrastructure/knowledge/control-strategy-publication");
    const current = await investigateWithPublishedParallel(signals, input.cognitive, tenant);
    return Boolean(current && current.id === trace.skillId && current.revision === trace.skillRevision);
  }
  const { reuseObjectiveSkill } = await import("@/modules/mechanic-intelligence/infrastructure/knowledge/procedural-consolidation");
  const current = await reuseObjectiveSkill(input.observations, input.passages ?? [], input.cognitive, undefined, tenant);
  return Boolean(current && current.skillId === trace.skillId && current.skillRevision === trace.skillRevision);
}

function recordedRelationshipSources(request: unknown, remainingDepth = 4): Record<string, unknown>[] {
  if (!isRecord(request) || remainingDepth === 0) return [];
  const sources = Array.isArray(request.sources) ? request.sources.filter(row => isRecord(row) && isRecord(row.source)) : [];
  const goals = Array.isArray(request.goals) ? request.goals : [];
  const experiments = Array.isArray(request.experiments) ? request.experiments : [];
  return [
    ...sources as Record<string, unknown>[],
    ...goals.flatMap(goal => isRecord(goal) ? recordedRelationshipSources(goal.evidence, remainingDepth - 1) : []),
    ...experiments.flatMap(run => isRecord(run) ? recordedRelationshipSources(run.request, remainingDepth - 1) : []),
  ];
}

async function executableEvidenceStillAvailable(trace: Record<string, unknown>, audience: "OWNER" | "SHOP" | undefined, tenant: string) {
  const recorded = recordedRelationshipSources(trace.request);
  if (!recorded.length) return true;
  function includesEvidence(rows: ReturnType<typeof authorizedRelationships>, receipt: Record<string, unknown>) {
    const source = receipt.source;
    return isRecord(source) && rows.some(row =>
      row.id === receipt.id && row.version === receipt.version && row.source.id === source.id &&
      row.source.revision === source.revision && row.source.href === source.href);
  }
  const builtins = authorizedRelationships();
  const external = recorded.filter(receipt => !includesEvidence(builtins, receipt));
  if (!external.length) return true;
  if (!audience || process.env.MECHANIC_EXECUTABLE_KNOWLEDGE !== "1") return false;
  const { executableRegistry } = await import("@/modules/mechanic-intelligence/infrastructure/knowledge/executable-relationships");
  const current = await executableRegistry(audience === "OWNER" ? "CONSUMER_DISPLAY" : "B2B_API", tenant);
  return external.every(receipt => includesEvidence(current, receipt));
}

async function runMeteredMechanic(execution: RecoveryRunInput & { source: Source; inputHash: string; model: string },
  prepared: PreparedMechanicRun, comparison?: { arm: MechanicEvidenceArm; model: string; inquirySha256: string; evidenceIds: string[]; inputSha256: string }) {
  const run = await reserveRun({ ...execution, provider: "GROQ" });
  if (run.replayed && prepared.mode === "REASONING" && isRecord(run.value.result) && isRecord(run.value.result.reasoningTrace)) {
    const trace = run.value.result.reasoningTrace;
    if (trace.mode === "VALIDATED_PROCEDURE" && !await procedureStillAvailable(prepared.trial, trace, execution.organizationId)) {
      throw new RecoveryAgentRunError("REVIEW_PROCEDURE_WITHDRAWN", 409);
    }
    if (trace.mode === "VERIFIED_INTERPRETATION") {
      const input = prepared.trial.input;
      const available = new Set(input?.passages?.flatMap(p => p.assertionIds ?? []));
      if (input?.cognitive && input.retrieveObjectiveEvidence && typeof trace.objectiveEvidenceSpan === "string") {
        const span = planChoices(input.observations, input.cognitive).spans.find(item => item.id === trace.objectiveEvidenceSpan);
        const current = span ? await input.retrieveObjectiveEvidence(span) : undefined;
        if (current && current.status !== "UNRESOLVED") {
          for (const item of current.evidence) available.add(item.assertionId);
        }
      }
      if ((Array.isArray(trace.knowledge) && trace.knowledge.some(id => typeof id !== "string" || !available.has(id))) ||
          !await executableEvidenceStillAvailable(trace, input?.cognitive, execution.organizationId)) {
        throw new RecoveryAgentRunError("REVIEW_EVIDENCE_WITHDRAWN", 409);
      }
    }
  }
  if (run.replayed) return { runId:run.value.id,result: run.value.result, status: run.value.status, replayed: true, providerRequests: run.value.providerRequests, promptTokens: run.value.promptTokens, completionTokens: run.value.completionTokens, totalTokens: run.value.totalTokens, durationMs: run.value.durationMs };
  const started = performance.now();
  let reserved = 0;
  const reservation = {
    reserve: async (tokens: number, prior?: { calls: number; consumed: number }) => { reserved = await reserveProviderCall(run.value.id, tokens, prior); },
  };
  const evaluation = prepared.mode === "REASONING"
    ? await evaluateMechanicReasoningTrial(prepared.trial, reservation, Boolean(comparison), prepared.retrieval, execution.organizationId)
    : await evaluateMechanicProviderTrial(prepared.trial, reservation);
  const {guidance,decision,usage,issue,retryAt}=evaluation;
  const result = { guidance, decision, ...("trace" in evaluation && evaluation.trace ? {reasoningTrace:{...evaluation.trace,executionClass:execution.adminEvaluation?"EVALUATION":execution.credential?.environment==="test"?"SANDBOX":execution.credential?"PARTNER_INQUIRY":"OWNER_INQUIRY"}} : {}), ...(issue ? { issue } : {}), ...(comparison ? { comparison } : {}) } as unknown as Prisma.InputJsonObject;
  const localMode = "trace" in evaluation ? evaluation.trace?.mode : undefined;
  const localProcedure = !usage && (localMode === "VALIDATED_PROCEDURE" || localMode === "VERIFIED_INTERPRETATION");
  const accounting = localProcedure ? {provider:"NONE", model:localMode!, providerRequests:0, promptTokens:0,
    completionTokens:0, totalTokens:0, reservedTokens:0, estimatedCostMicros:0, durationMs:Math.round(performance.now()-started)} : settleUsage(usage, reserved);
  const completed = await finishRun(run.value, execution, { status: "COMPLETED", result, lastErrorCode: issue, retryAt,
    ...accounting, completedAt: new Date() }, localProcedure || Boolean(usage && !usage.unknownUsage));
  return { runId:completed.id,result: completed.result, status: completed.status, replayed: false, providerRequests: completed.providerRequests, promptTokens: completed.promptTokens, completionTokens: completed.completionTokens, totalTokens: completed.totalTokens, durationMs: completed.durationMs };
}

export async function runRecoveryAgent(input: RecoveryRunInput) {
  const idempotencyKey = input.idempotencyKey.trim();
  if (!idempotencyKey || idempotencyKey.length > 160) throw new RecoveryAgentRunError("IDEMPOTENCY_KEY_INVALID", 400);
  const source = asSource(input.source);
  if (input.snapshot) {
    if (!input.turn || (input.credential ? !input.reserveExecutionUnit : !input.actorUserId)) throw new RecoveryAgentRunError("INSPECTION_NOT_ALLOWED", 403);
    const run = await reserveRun({ ...input, idempotencyKey, inputHash: fingerprint({ source, turn: input.turn, parentRunId: input.parentRunId, environment: input.credential?.environment }), source, provider: "NONE", model: "DETERMINISTIC" });
    return { ...publicRun(run.value), replayed: run.replayed, allowance: undefined };
  }
  const initialPreview = previewPartnerImport(source);
  if (!initialPreview.valid) throw Object.assign(new RecoveryAgentRunError("IMPORT_VALIDATION_FAILED", 422), { issues: initialPreview.issues });
  const requestRecords = source.records.filter((record): record is Record<string, unknown> => isRecord(record) && record.kind === "UNRESOLVED_REQUEST");
  if (requestRecords.length !== 1) throw new RecoveryAgentRunError("ONE_UNRESOLVED_REQUEST_REQUIRED", 422);
  const objective = isDiagnosticObjective(String(requestRecords[0].requestText)) ? "DIAGNOSIS" : "SHOPPING";
  if (objective === "DIAGNOSIS") throw new RecoveryAgentRunError("CAPABILITY_NOT_ALLOWED", 403);
  const inputHash = fingerprint(input.turn ? { source, turn: input.turn, parentRunId: input.parentRunId, environment: input.credential?.environment } : source);
  const provider = "GROQ";
  const model = configuredGroqModel();
  const run = await reserveRun({ ...input, idempotencyKey, inputHash, source, provider, model });
  if (run.replayed) {
    const allowance = input.actorUserId && !input.credential ? await getAiAllowance(input.actorUserId) : undefined;
    return { ...publicRun(run.value), replayed: true, allowance };
  }

  let providerUsage: ProviderUsage | undefined;
  let reserved = 0;
  try {
    const request = requestRecords[0];
    const providerResult = await interpretRecoveryRequest(String(request.requestText).replace(/\b[A-HJ-NPR-Z0-9]{17}\b/gi, "[VIN supplied separately]"),
      async (toolRequest) => {
        if (!retailerRecoveryAllows(toolRequest.toolPlan, objective)) throw new RecoveryAgentProviderError("CAPABILITY_NOT_ALLOWED");
        const grounded = groundedPartsRequest(request, source.records, toolRequest);
        const plan = toolRequest.toolPlan.filter((tool) => grounded.purpose === "VEHICLE" ? tool === "RESOLVE_VEHICLE"
          : grounded.purpose === "APPLICATION" ? tool !== "CHECK_INVENTORY" : true);
        const evidence = await retrievePartsToolEvidence(source, request, { ...toolRequest, ...grounded, toolPlan: plan }, !input.turn);
        return { ...evidence, grounded };
      }, recoveryAiLimits().runTokens, {
        reserve: async (tokens, prior) => { reserved = await reserveProviderCall(run.value.id, tokens, prior); },
      });
    providerUsage = providerResult;
    // For conversations, provider-extracted configuration is a hint. Application conditions
    // require a user-reported value independently matched against the authorized records.
    const reportedText = String(request.requestText);
    const explicitConfiguration = input.turn && !/\b(?:not|without|uncertain|unknown)\b/i.test(reportedText)
      ? source.records.filter(isRecord).filter((record) => record.kind === "APPLICATION" && typeof record.productReference === "string")
        .map((record) => explicitProductConfiguration(reportedText, [record], String(record.productReference))).find(Boolean)
      : undefined;
    const { purpose, ...grounded } = providerResult.evidence.grounded;
    const interpretation = { ...providerResult.interpretation, ...grounded,
      currentConfiguration: input.turn ? explicitConfiguration ?? null : typeof request.currentConfiguration === "string" ? request.currentConfiguration : null };
    const enrichedSource = applyInterpretation(source, request, interpretation, providerResult.evidence.resolvedVehicle, providerResult.evidence.records);
    const preview = previewPartnerImport(enrichedSource);
    if (!preview.valid) throw Object.assign(new RecoveryAgentRunError("INTERPRETATION_VALIDATION_FAILED", 422), { issues: preview.issues });
    const current = await prisma.enterpriseRecoveryAgentRun.findUnique({ where: { id: run.value.id }, select: { cancelRequestedAt: true } });
    if (current?.cancelRequestedAt) {
      const cancelled = await finishRun(run.value, input, { status: "CANCELLED", ...settleUsage(providerResult, reserved), completedAt: new Date() }, false);
      return { ...publicRun(cancelled), replayed: false, allowance: run.allowance };
    }
    const accounting = { ...settleUsage(providerResult, reserved), completedAt: new Date(),
      toolCalls: providerResult.evidence.receipts.filter((receipt) => receipt.status !== "MISSING_PREREQUISITE").length };
    if (purpose !== "DRAFT") {
      const resolved = providerResult.evidence.resolvedVehicle;
      const vehicle = { make: typeof request.make === "string" ? request.make : resolved?.make,
        model: typeof request.model === "string" ? request.model : resolved?.model,
        year: Number.isInteger(request.year) ? Number(request.year) : resolved?.year ?? undefined };
      const result = readOnlyPartsResult(purpose, grounded.requestedComponent, grounded.quantity, vehicle,
        typeof interpretation.currentConfiguration === "string" ? interpretation.currentConfiguration : undefined,
        providerResult.evidence.records, enrichedSource.records, providerResult.evidence.receipts.map((receipt) => receipt.tool));
      const completed = await finishRun(run.value, input, { status: "COMPLETED", ...accounting,
        interpretation: interpretation as unknown as Prisma.InputJsonValue,
        result: { ...result, toolReceipts: providerResult.evidence.receipts, execution: "BLOCKED" } as unknown as Prisma.InputJsonValue,
      }, !providerResult.unknownUsage);
      return { ...publicRun(completed), replayed: false, allowance: run.allowance };
    }
    const cases = planRecoveryCases(enrichedSource);
    const saved = await persistRecoveryCases({ organizationId: input.organizationId, actorUserId: input.actorUserId, source: enrichedSource, cases });
    const qualification = draftPartsEvidence(enrichedSource.records, cases[0], interpretation.position);
    const completed = await finishRun(run.value, input, {
      status: "COMPLETED", interpretation: interpretation as unknown as Prisma.InputJsonValue,
      result: { preview, cases: saved, qualification, toolReceipts: providerResult.evidence.receipts, execution: "BLOCKED" } as unknown as Prisma.InputJsonValue,
      recoveryCaseId: saved[0]?.id, ...accounting,
    }, !providerResult.unknownUsage);
    return { ...publicRun(completed), replayed: false, allowance: run.allowance };
  } catch (error) {
    const code = error instanceof RecoveryAgentProviderError || error instanceof RecoveryAgentRunError ? error.code : error instanceof Error && "code" in error ? String(error.code) : "AGENT_RUN_FAILED";
    const retryAt = error instanceof RecoveryAgentProviderError ? error.retryAt : error instanceof RecoveryAgentRunError ? error.retryAt : null;
    const usage = error instanceof RecoveryAgentProviderError ? error.usage : providerUsage;
    await finishRun(run.value, input, {
      status: "FAILED", lastErrorCode: code, retryAt, ...settleUsage(usage, reserved), completedAt: new Date(),
    }, false);
    const allowance = run.allowance && !usage?.providerRequests
      ? { ...run.allowance, remaining: Math.min(run.allowance.limit, run.allowance.remaining + 1) } : run.allowance;
    if (error instanceof RecoveryAgentRunError) throw Object.assign(new RecoveryAgentRunError(code, error.status, retryAt, allowance, true), "issues" in error ? { issues: error.issues } : {});
    if (error instanceof RecoveryAgentProviderError) throw new RecoveryAgentRunError(code, code === "CAPABILITY_NOT_ALLOWED" ? 403 : code === "PROVIDER_NOT_CONFIGURED" ? 503 : code === "PROVIDER_RATE_LIMITED" ? 429 : 502, retryAt, allowance, true);
    throw error;
  }
}

export async function resumeRecoveryAgent(input: { organizationId: string; actorUserId: string; parentRunId: string; idempotencyKey: string; answer: string }) {
  const answer = input.answer.trim();
  if (!answer || answer.length > 500) throw new RecoveryAgentRunError("CLARIFICATION_ANSWER_INVALID", 400);
  const parent = await prisma.enterpriseRecoveryAgentRun.findFirst({ where: { id: input.parentRunId, organizationId: input.organizationId, conversationId: null }, select: { id: true, input: true, recoveryCase: { select: { status: true } } } });
  if (!parent) throw new RecoveryAgentRunError("RUN_NOT_FOUND", 404);
  if (parent.recoveryCase?.status !== "NEEDS_CLARIFICATION") throw new RecoveryAgentRunError("RUN_NOT_RESUMABLE", 409);
  const source = asSource(parent.input);
  const records = source.records.map((record) => isRecord(record) && record.kind === "UNRESOLVED_REQUEST" ? { ...record, requestText: `${String(record.requestText)}\nClarification answer: ${answer}` } : record);
  return runRecoveryAgent({ organizationId: input.organizationId, actorUserId: input.actorUserId, idempotencyKey: input.idempotencyKey, source: { ...source, records }, parentRunId: parent.id });
}

export async function requestRecoveryAgentCancellation(input: { organizationId: string; runId: string }) {
  const run = await prisma.enterpriseRecoveryAgentRun.findFirst({ where: { id: input.runId, organizationId: input.organizationId }, select: { id: true, status: true } });
  if (!run) throw new RecoveryAgentRunError("RUN_NOT_FOUND", 404);
  if (!ACTIVE_STATUSES.includes(run.status)) return run;
  return prisma.enterpriseRecoveryAgentRun.update({ where: { id: run.id }, data: { status: "CANCEL_REQUESTED", cancelRequestedAt: new Date() }, select: { id: true, status: true } });
}

const chargedAiRun: Prisma.EnterpriseRecoveryAgentRunWhereInput = {
  provider: "GROQ",
  OR: [{ reservedTokens: { gt: 0 } }, { providerRequests: { gt: 0 } }, { status: { in: ACTIVE_STATUSES } }],
};

export async function getAiAllowance(actorUserId: string) {
  const now = new Date();
  const admin = await isCurrentAdmin(actorUserId);
  const count = await prisma.enterpriseRecoveryAgentRun.count({
    where: { ...chargedAiRun, actorUserId, siteAdminRun: admin, createdAt: { gte: aiDay(now).start } },
  });
  return aiAllowance(admin, count, now);
}

async function reserveRun(input: RecoveryRunInput & { inputHash: string; source: Source; provider: string; model: string }) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('recovery-agent-global'))`;
    const now = new Date();
    if (input.adminEvaluation && !(await isCurrentAdmin(input.actorUserId, tx))) throw new RecoveryAgentRunError("ADMIN_REQUIRED", 403);
    if (!input.snapshot) await expireInterruptedPartsRuns(tx, now);
    const existing = await tx.enterpriseRecoveryAgentRun.findUnique({ where: { organizationId_idempotencyKey: { organizationId: input.organizationId, idempotencyKey: input.idempotencyKey } }, select: runSelect });
    if (existing) {
      if (existing.inputHash !== input.inputHash) throw new RecoveryAgentRunError("IDEMPOTENCY_KEY_REUSED", 409);
      return { replayed: true as const, value: existing };
    }
    const runTokens = 0;
    let siteAdminRun = false;
    let allowance: AiAllowance | undefined;
    if (input.snapshot && !input.credential) {
      const since = new Date(now.getTime() - 60 * 60 * 1_000);
      const count = await tx.enterpriseRecoveryAgentRun.count({ where: { actorUserId: input.actorUserId, provider: "NONE", createdAt: { gte: since } } });
      if (count >= 30) throw new RecoveryAgentRunError("ASSISTANT_READ_LIMIT", 429);
    } else if (!input.snapshot) {
      siteAdminRun = input.adminEvaluation === true || (!input.credential && await isCurrentAdmin(input.actorUserId, tx));
      const limits = recoveryAiLimits();
      const { start } = aiDay(now);
      const [usage] = await tx.$queryRaw<{
        active: number; shared: number; workspace: number; user: number;
      }[]>`
        SELECT
          count(*) FILTER (WHERE "status" IN ('RUNNING', 'CANCEL_REQUESTED'))::int AS active,
          count(*) FILTER (WHERE "createdAt" >= ${start})::int AS shared,
          count(*) FILTER (WHERE "createdAt" >= ${start} AND NOT "siteAdminRun" AND "organizationId" = ${input.organizationId})::int AS workspace,
          count(*) FILTER (WHERE "createdAt" >= ${start} AND "siteAdminRun" = ${siteAdminRun} AND "actorUserId" = ${input.actorUserId})::int AS "user"
        FROM "EnterpriseRecoveryAgentRun"
        WHERE "provider" = 'GROQ'
          AND ("createdAt" >= ${start} OR "status" IN ('RUNNING', 'CANCEL_REQUESTED'))
          AND ("reservedTokens" > 0 OR "providerRequests" > 0 OR "status" IN ('RUNNING', 'CANCEL_REQUESTED'))
      `;
      const hasUser = Boolean(input.actorUserId && !input.credential);
      if (hasUser) allowance = aiAllowance(siteAdminRun, usage.user, now, limits);
      const block = aiQuotaBlock({ ...usage, admin: siteAdminRun, hasUser, now, minute: 0, daily: 0, adminTokens: 0, plannedTokens: 0 }, limits);
      if (block) throw new RecoveryAgentRunError(block.code, 429, block.retryAt, allowance);
      if (hasUser) allowance = aiAllowance(siteAdminRun, usage.user + 1, now, limits);
    }
    await input.reserveExecutionUnit?.(tx, now);
    let conversationId: string | undefined;
    if (input.turn && "id" in input.turn) {
      conversationId = input.turn.id;
      const latest = await tx.enterpriseRecoveryAgentRun.findFirst({
        where: { organizationId: input.organizationId, conversationId, status: { notIn: ["FAILED", "CANCELLED"] } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { id: true, status: true, result: true, recoveryCase: { select: { status: true } } },
      });
      const latestCase = isRecord(latest?.result) && Array.isArray(latest.result.cases) ? latest.result.cases[0] : null;
      const needsClarification = (latest?.recoveryCase?.status ?? (isRecord(latestCase) ? latestCase.status : null)) === "NEEDS_CLARIFICATION";
      if (latest?.id !== input.parentRunId || latest?.status !== "COMPLETED" || (input.turn.intent === "FOLLOW_UP" ? needsClarification : !needsClarification)) throw new RecoveryAgentRunError("RUN_NOT_RESUMABLE", 409);
      const updated = await tx.enterpriseEnquiryConversation.updateMany({
        where: { organizationId: input.organizationId, id: conversationId, deletedAt: null },
        data: { updatedAt: now, vehicle: input.turn.vehicle },
      });
      if (!updated.count) throw new RecoveryAgentRunError("CONVERSATION_NOT_FOUND", 404);
    } else if (input.turn) {
      const { datasetRevisionId, title, vehicle } = input.turn;
      const conversation = await tx.enterpriseEnquiryConversation.create({
        data: { organizationId: input.organizationId, datasetRevisionId, creatorUserId: input.actorUserId, creatorCredentialId: input.credential?.id, credentialEnvironment: input.credential?.environment, title, vehicle }, select: { id: true },
      });
      conversationId = conversation.id;
    }
    const value = await tx.enterpriseRecoveryAgentRun.create({ data: { organizationId: input.organizationId, actorUserId: input.actorUserId, actorCredentialId: input.credential?.id, shadowRateVersion: input.turn ? admittedPartsShadowRate(input) : undefined, siteAdminRun, parentRunId: input.parentRunId, conversationId, conversationMessage: input.turn?.message, idempotencyKey: input.idempotencyKey, inputHash: input.inputHash, provider: input.provider, model: input.model, input: input.source as unknown as Prisma.InputJsonValue, reservedTokens: runTokens, ...(input.snapshot ? { status: "COMPLETED", result: input.snapshot, completedAt: now, totalTokens: 0, durationMs: 0 } : {}), estimatedCostMicros: 0 }, select: runSelect });
    if (input.snapshot) await settlePartsShadowUsage(tx, value, input, true);
    return { replayed: false as const, value, allowance };
  });
}

async function finishRun(run: { id: string; shadowRateVersion: string | null }, input: RecoveryRunInput, data: Prisma.EnterpriseRecoveryAgentRunUncheckedUpdateInput, usageKnown: boolean) {
  const mayMeter = Boolean(input.turn && usageKnown && data.status === "COMPLETED" && agentStripeConfig());
  if (!run.shadowRateVersion && !mayMeter) return prisma.enterpriseRecoveryAgentRun.update({ where: { id: run.id }, data, select: runSelect });
  const write = async (tx: Prisma.TransactionClient) => {
    const changed = await tx.enterpriseRecoveryAgentRun.updateMany({
      where: { id: run.id, status: { in: ACTIVE_STATUSES } }, data,
    });
    const saved = await tx.enterpriseRecoveryAgentRun.findUniqueOrThrow({ where: { id: run.id }, select: runSelect });
    if (changed.count && run.shadowRateVersion) await settlePartsShadowUsage(tx, saved, input, usageKnown);
    const queued = Boolean(changed.count && mayMeter && await recordAgentMeterEvent(tx, saved));
    return { saved, queued };
  };
  const { saved, queued } = await prisma.$transaction(write);
  if (queued) await sendAgentMeterEvent(run.id);
  return saved;
}

export function settleUsage(usage: ProviderUsage | undefined, reservation: number) {
  const providerRequests = usage?.providerRequests ?? 0;
  return {
    providerRequests,
    reservedTokens: !providerRequests ? 0 : usage?.unknownUsage ? Math.max(reservation, usage.totalTokens) : usage?.totalTokens ?? reservation,
    promptTokens: usage?.promptTokens ?? null,
    completionTokens: usage?.completionTokens ?? null,
    totalTokens: usage?.totalTokens ?? null,
    providerRateLimit: usage ? { ...usage.rateLimit, applicationReservedTokens: reservation } : undefined,
    durationMs: usage?.durationMs,
    estimatedCostMicros: usage && !usage.unknownUsage ? costUsage(usage.promptTokens, usage.completionTokens) : null,
  };
}

type Source = { version: unknown; records: unknown[]; [key: string]: unknown };
function asSource(value: unknown): Source { if (!isRecord(value) || !Array.isArray(value.records)) throw new RecoveryAgentRunError("SOURCE_REQUIRED", 400); return value as Source; }
function applyInterpretation(source: Source, request: Record<string, unknown>, interpretation: { requestedComponent: string | null; quantity: number | null; currentConfiguration: string | null }, resolvedVehicle?: { make: string; model: string; year: number | null }, evidenceRecords: unknown[] = []) {
  const enriched = source.records.map((record) => record === request ? { ...request, requestedComponent: request.requestedComponent || interpretation.requestedComponent || undefined, quantity: request.quantity || interpretation.quantity || undefined, currentConfiguration: request.currentConfiguration || interpretation.currentConfiguration || undefined, make: request.make || resolvedVehicle?.make, model: request.model || resolvedVehicle?.model, year: request.year || resolvedVehicle?.year || undefined } : record);
  const existingIds = new Set(enriched.filter(isRecord).map((record) => String(record.externalId)));
  return { ...source, records: [...enriched, ...evidenceRecords.filter((record) => isRecord(record) && !existingIds.has(String(record.externalId)))] };
}
function costUsage(inputTokens: number | null, outputTokens: number | null) {
  const inputRate = optionalNonNegative(process.env.RECOVERY_AI_INPUT_COST_MICROS_PER_MILLION_TOKENS);
  const outputRate = optionalNonNegative(process.env.RECOVERY_AI_OUTPUT_COST_MICROS_PER_MILLION_TOKENS);
  if (inputTokens === null || outputTokens === null || inputRate === null || outputRate === null) return null;
  return Math.ceil((inputTokens * inputRate + outputTokens * outputRate) / 1_000_000);
}
function fingerprint(value: unknown) { return crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex"); }
function optionalNonNegative(raw: string | undefined) { const value = Number(raw); return raw && Number.isFinite(value) && value >= 0 ? value : null; }
function isRecord(value: unknown): value is Record<string, unknown> { return Boolean(value && typeof value === "object" && !Array.isArray(value)); }
const runSelect = { id: true, shadowRateVersion: true, actorCredentialId: true, siteAdminRun: true, organizationId: true, recoveryCaseId: true, parentRunId: true, conversationId: true, idempotencyKey: true, inputHash: true, status: true, provider: true, model: true, interpretation: true, result: true, promptTokens: true, completionTokens: true, totalTokens: true, reservedTokens: true, providerRequests: true, durationMs: true, providerRateLimit: true, toolCalls: true, estimatedCostMicros: true, retryAt: true, cancelRequestedAt: true, completedAt: true, lastErrorCode: true, createdAt: true, updatedAt: true } as const;

function publicRun({ shadowRateVersion: _rate, actorCredentialId: _credential, siteAdminRun: _admin, ...run }: Prisma.EnterpriseRecoveryAgentRunGetPayload<{ select: typeof runSelect }>) {
  void _rate;
  void _credential;
  void _admin;
  return run;
}
