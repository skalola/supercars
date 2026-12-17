import {controlInvestigationInput,parallelInvestigationInput,presentControlResult,presentParallelResult} from "@/modules/mechanic-intelligence/domain/control-investigation-strategy";
import { simultaneousReadingConflict } from "@/modules/mechanic-intelligence/domain/simultaneous-reading-conflict";
import { incompatiblePublishedQuantity, type PhysicsStage } from "@/modules/mechanic-intelligence/domain/physics/engineering-request";
import { investigateEngineeringObjectives } from "@/modules/mechanic-intelligence/domain/investigate-engineering-objectives";
import { engineeringObservationTrace } from "./engineering-observation-trace";
import { publishSafeGuidance } from "@/modules/mechanic-intelligence/domain/physical-action-safety";
import { assessPhysicalSafety } from "@/modules/mechanic-intelligence/domain/physical-safety-assessment";
import { generalExplanationKind, validateGeneralExplanation } from "@/modules/mechanic-intelligence/domain/general-engineering-explanation";
import { VEHICLE_SYSTEM_KNOWLEDGE } from "@/modules/mechanic-intelligence/domain/vehicle-system-knowledge";
import { createMechanicalToolSession } from "@/modules/mechanic-intelligence/domain/physics/mechanical-tool-session";
import { engineeringObservationState } from "@/modules/mechanic-intelligence/domain/engineering-perception";
import { assessDiagnosticTest } from "@/modules/mechanic-intelligence/domain/diagnostic-test-interpretation";
import "server-only";
import {verifiedInterpretation} from "@/modules/mechanic-intelligence/domain/verified-interpretation";
import {combineEngineeringCheck, presentEngineeringInquiry, preserveDiagnosticCheck} from "@/modules/mechanic-intelligence/domain/cognitive-guidance";
import { planCognitiveInquiry, interpretMechanicObservations, RecoveryAgentProviderError, selectMechanicCheck, type ProviderReservation } from "@/lib/enterprise/recovery-agent-provider";
import { capabilityAllowed } from "@/modules/intelligence-orchestration/domain/agent-capability-policy";
import { MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import { CONSUMER_GUIDANCE_LIMIT, getConsumerGuidance, type ConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { applyVehicleReasoning, prepareVehicleReasoning } from "@/modules/intelligence-orchestration/application/reason-about-vehicle";
import { parseEngineeringApprovals } from "@/modules/mechanic-intelligence/application/engineering-approval";
import type { FactoryDiagnosticConfiguration } from "@/modules/mechanic-intelligence/domain/factory-diagnostic-configuration";

const context = { profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] } as const;

export const MECHANIC_EVIDENCE_ARMS = ["BASELINE", "CANDIDATE"] as const;
export type MechanicEvidenceArm = (typeof MECHANIC_EVIDENCE_ARMS)[number];

export function prepareMechanicProviderTrial(message: string) {
  const text = message.trim();
  if (!text || text.length > CONSUMER_GUIDANCE_LIMIT) throw new Error("Supply one bounded diagnostic observation.");
  const guidance = getConsumerGuidance(text);
  const [requiredCheck, ...otherChecks] = guidance.nextChecks ?? [];
  const candidates = otherChecks.slice(0, 3);
  const allowed = capabilityAllowed(context, "ASSESS_SYMPTOM");
  return { guidance, selection: allowed && guidance.urgency !== "IMMEDIATE" && !guidance.showParts && !guidance.question && requiredCheck && candidates.length >= 2
    ? { requiredCheck, otherChecks, candidates } : null };
}

export function prepareMechanicReasoningTrial(observations: readonly string[], evidenceArm?: MechanicEvidenceArm) {
  if (evidenceArm === "BASELINE") return prepareVehicleReasoning(observations, context);
  const rawApprovals = process.env.MECHANIC_ENGINEERING_APPROVALS_JSON;
  let approvals: ReturnType<typeof parseEngineeringApprovals> = [];
  if (rawApprovals) {
    try { approvals = parseEngineeringApprovals(rawApprovals); }
    catch { return prepareVehicleReasoning(observations, context); }
  }
  return prepareVehicleReasoning(observations, context, approvals);
}

// Store only stage names and a public principle identifier on the existing run.
function comparisonFallback(observations: readonly string[]) {
  const stage = assessDiagnosticTest(observations.at(-1) ?? "");
  return { mode: "UNRESOLVED_COMPARISON" as const, comparisonStatus: stage.status,
    ...("principle" in stage ? { principle: stage.principle } : {}) };
}

/** The caller owns reservation settlement. */
export async function evaluateMechanicReasoningTrial(trial: ReturnType<typeof prepareMechanicReasoningTrial>, execution: ProviderReservation,
  controlledComparison = false, retrieval?: { configuration?: FactoryDiagnosticConfiguration }, tenant?: string) {
  const observations = trial.input?.observations ?? [];
  const safetyObservations = trial.safetyObservations;
  const before = assessPhysicalSafety({stage:"ADMISSION", observations:safetyObservations});
  if (before.guidance) return {
    guidance:trial.guidance.urgency === "IMMEDIATE" ? trial.guidance : before.guidance,
    decision:trial.input ? "REASONED" as const : "DETERMINISTIC" as const,
    usage:undefined, issue:undefined, retryAt:undefined,
    trace:{mode:"SAFETY_INTERVENTION",stage:"ADMISSION",status:"ACTION_BLOCKED",safetyAdmission:before.receipt,safetyPublication:"NOT_REACHED"},
  };
  const result = await evaluateGuardedMechanicReasoningTrial(trial, execution, controlledComparison, retrieval, tenant);
  const trace=result.trace;
  if(!controlledComparison && result.guidance.urgency!=="IMMEDIATE" && trace && "calculations" in trace && Array.isArray(trace.calculations)){
    // Coordinated scalar results have already passed this check separately against
    // each objective. Applying a single target to their concatenation drops valid findings.
    const perGoal = "request" in trace && trace.request && typeof trace.request === "object" &&
      "kind" in trace.request && trace.request.kind === "COORDINATED_QUANTITIES";
    const mismatch = !perGoal && incompatiblePublishedQuantity(observations,trace.calculations);
    if(mismatch) {
      const guidance: ConsumerGuidance = {urgency:result.guidance.urgency,title:"The requested "+mismatch.target+" is undetermined",detail:mismatch.detail,sources:[]};
      return publishReasoningResult(safetyObservations, {...result,decision:"REASONED" as const,guidance,
        trace:{...trace,reason:"REQUESTED_RESULT_WITHHELD",status:"MISSING_EVIDENCE",intermediates:trace.calculations,calculations:[],target:mismatch.target}});
    }
  }
  return publishReasoningResult(safetyObservations, result);
}

function publishReasoningResult<T extends {guidance: ConsumerGuidance}>(observations: readonly string[], result: T) {
  const guidance = publishSafeGuidance(observations, result.guidance);
  if (guidance === result.guidance) return {...result, trace:{
    ...("trace" in result && result.trace && typeof result.trace === "object" ? result.trace : {}),
    ...(!("trace" in result && result.trace && typeof result.trace === "object" && "safetyAdmission" in result.trace)
      && {safetyAdmission:"PASSED"}), safetyPublication:"PASSED",
  }};
  // Retain metering and disposition without persisting the rejected recommendation.
  return {...result,guidance,decision:"REASONED" as const,trace:{mode:"SAFETY_INTERVENTION",stage:"PUBLICATION",status:"ACTION_BLOCKED",safetyAdmission:"PASSED",safetyPublication:"ACTION_BLOCKED"}};
}

async function evaluateGuardedMechanicReasoningTrial(trial: ReturnType<typeof prepareMechanicReasoningTrial>, execution: ProviderReservation,
  controlledComparison = false, retrieval?: { configuration?: FactoryDiagnosticConfiguration }, tenant?: string) {
  const { guidance, input } = trial;
  const adaptiveDecisions: {family:"CONTROL" | "OBJECTIVE"; decision:string}[] = [];
  if (guidance.diagnosticComparison && !controlledComparison) return {
    guidance, decision: "REASONED" as const, usage: undefined, issue: undefined, retryAt: undefined,
    trace: { mode: "VERIFIED_INTERPRETATION" as const, status: "HYPOTHESIS" as const,
      reason: "BOUNDED_DIAGNOSTIC_COMPARISON", method: guidance.diagnosticComparison, calculations: [] },
  };
  if (guidance.informationalObjective) return {guidance, decision:"REASONED" as const, usage:undefined, issue:undefined, retryAt:undefined, trace:{mode:"VERIFIED_INTERPRETATION" as const,status:"VALIDATED" as const,reason:"INFORMATIONAL_OBJECTIVE",calculations:[]}};
  if (!input) return { guidance, decision: "DETERMINISTIC" as const, usage: undefined, issue: undefined, retryAt: undefined };
  try {
    if (input.cognitive) {
      let retrievalOperations = input.retrievalOperations ?? 0;
      const retrieved = (input.passages ?? []).flatMap(p=>(p.assertionIds ?? []).map(id=>({id,revision:p.sourceRevision})));
      const state = engineeringObservationState(input.observations);
      const observations = engineeringObservationTrace(input.observations, state);
      const context = {retrieved,retrievalOperations,observations,turnCount:input.observations.length,adaptiveDecisions};
      if (state.unresolved.size) return {guidance:{...guidance, title:"Confirm the corrected measurement",
        detail:"The correction does not identify a single earlier reading to replace.",
        question:"Which component and test condition does the corrected measurement apply to?",sources:[]},
        trace:{...context,mode:"UNRESOLVED_COMPARISON",status:"MISSING_EVIDENCE",reason:"AMBIGUOUS_CORRECTION"},
        decision:"REASONED" as const,usage:undefined,issue:undefined,retryAt:undefined};
      const conflict = simultaneousReadingConflict(input.observations.at(-1)!);
      if (conflict) {
        const conflictGuidance: ConsumerGuidance = { ...conflict, urgency: guidance.urgency };
        return {
        guidance: conflictGuidance,
        trace: { ...context, mode: "UNRESOLVED_COMPARISON", status: "MISSING_EVIDENCE", reason: "CONFLICTING_SIMULTANEOUS_READINGS" },
        decision: "REASONED" as const, usage: undefined, issue: undefined, retryAt: undefined,
      };
      }
      const arm = process.env.SCD_PHYSICS_QUALIFICATION_STAGE;
      const stage: PhysicsStage = arm && ["C","D","E","F"].includes(arm) &&
        process.env.E2E_DATABASE_URL === process.env.DATABASE_URL &&
        /^postgres(?:ql)?:\/\/[^/]*@127\.0\.0\.1:\d+\/scd_knowledge_studio_e2e\?schema=qual_physics_[a-z0-9_]+$/.test(process.env.DATABASE_URL ?? "")
        ? arm as PhysicsStage : "G";
      if (!controlledComparison && stage === "G" && process.env.MECHANIC_PROCEDURAL_REUSE === "1") {
        const signals = controlInvestigationInput(input.observations);
        if (signals) {
          const {investigateWithPublishedControl} = await import("@/modules/mechanic-intelligence/infrastructure/knowledge/control-strategy-publication");
          const learned = await investigateWithPublishedControl(signals,input.cognitive,tenant,
            decision => adaptiveDecisions.push({family:"CONTROL",decision}));
          retrievalOperations++;
          if (learned) {
            const answer:ConsumerGuidance={...presentControlResult(learned.result),urgency:guidance.urgency,sources:[{label:"Single-path control experiment and applicability",href:learned.source}]};
            return {guidance:answer,
            trace:{...context,retrievalOperations,mode:"VALIDATED_PROCEDURE",skillId:learned.id,skillRevision:learned.revision,
              status:learned.result.status,reason:"VERIFIED_CONTROL_STRATEGY",observedStages:Object.keys(signals),
              adaptiveExecution:learned.execution},
            decision:"REASONED" as const,usage:undefined,issue:undefined,retryAt:undefined};
          }
        }
        const parallelSignals = parallelInvestigationInput(input.observations);
        if (parallelSignals) {
          const { investigateWithPublishedParallel } = await import("@/modules/mechanic-intelligence/infrastructure/knowledge/control-strategy-publication");
          const learned = await investigateWithPublishedParallel(parallelSignals, input.cognitive, tenant,
            decision => adaptiveDecisions.push({family:"CONTROL",decision}));
          retrievalOperations++;
          if (learned) {
            const answer: ConsumerGuidance = { ...presentParallelResult(learned.result), urgency: guidance.urgency,
              sources: [{label:"Parallel branch contribution and applicability",href:learned.source}] };
            const completion = learned.result.status === "HYPOTHESIS" ? "MODEL_RESULT" : "EVIDENCE_REQUIRED";
            return {guidance:answer,
              trace:{...context,retrievalOperations,mode:"VALIDATED_PROCEDURE",skillId:learned.id,skillRevision:learned.revision,
                status:learned.result.status,reason:"VERIFIED_PARALLEL_STRATEGY",
                adaptiveExecution:{...learned.result,completion}},
              decision:"REASONED" as const,usage:undefined,issue:undefined,retryAt:undefined};
          }
        }
        const { reuseObjectiveSkill } = await import("@/modules/mechanic-intelligence/infrastructure/knowledge/procedural-consolidation");
        const reuse = await reuseObjectiveSkill(input.observations, input.passages ?? [], input.cognitive, () => {retrievalOperations++;}, tenant,
          decision => adaptiveDecisions.push({family:"OBJECTIVE",decision}));
        if (reuse) {
          const presented = presentEngineeringInquiry(reuse.plan, guidance.urgency, input.observations);
          return { ...presented, trace:{ ...presented.trace, mode:"VALIDATED_PROCEDURE", skillId:reuse.skillId,
            skillRevision:reuse.skillRevision,...context,retrievalOperations,status:"VALIDATED",reason:"LIVE_SKILL_APPLIED" },
            decision:"REASONED" as const, usage:undefined, issue:undefined, retryAt:undefined };
        }
      }
      let registry;
      if (!controlledComparison && stage === "G" && process.env.MECHANIC_EXECUTABLE_KNOWLEDGE === "1"
          && input.observations.some(line => /\d/.test(line))) {
        const { executableRegistry } = await import("@/modules/mechanic-intelligence/infrastructure/knowledge/executable-relationships");
        registry = await executableRegistry(input.cognitive === "OWNER" ? "CONSUMER_DISPLAY" : "B2B_API", tenant, () => { context.retrievalOperations = ++retrievalOperations; });
      }
      const resolvedRequest = !controlledComparison ? investigateEngineeringObjectives({
        turns:input.observations, audience:input.cognitive, stage, relationships:registry,
        allowMeasurementTools:!guidance.nextTest && !guidance.equivalentAnswers?.length,
      }) : undefined;
      // A comparison with an identified unmatched retest or confounded intervention
      // has a determinate evidentiary limit even when a provider is unavailable.
      const comparisonBound = resolvedRequest && "kind" in resolvedRequest.request &&
        ["REPAIR_VERIFICATION", "OPERATING_CONDITION_COMPARISON", "INTERVENTION_COMPARISON"].includes(String(resolvedRequest.request.kind));
      const deferredPrerequisite = !comparisonBound && resolvedRequest?.status === "MISSING_EVIDENCE" &&
        !resolvedRequest.calculations.length && !("outcomeHypothesis" in resolvedRequest && resolvedRequest.outcomeHypothesis)
        ? resolvedRequest : undefined;
      if (resolvedRequest && !deferredPrerequisite) {
        const {title,detail,request,calculations,status} = resolvedRequest;
        const answer: ConsumerGuidance = {urgency:guidance.urgency,title,detail,sources:[]};
        const pending = "outcomeHypothesis" in resolvedRequest ? resolvedRequest.outcomeHypothesis : undefined;
        const beforeLookup = input.retrievalOperations ?? 0;
        const evidence = status === "MISSING_EVIDENCE" && pending && input.retrieveOutcome
          ? await input.retrieveOutcome(pending) : undefined;
        context.retrievalOperations += Math.max(0,(input.retrievalOperations ?? beforeLookup)-beforeLookup);
        if (evidence?.relation) {
          for (const id of evidence.assertionIds ?? []) {
            if (!context.retrieved.some(item=>item.id===id && item.revision===evidence.sourceRevision))
              context.retrieved.push({id,revision:evidence.sourceRevision});
          }
          const component = evidence.relation.subject.split(":").at(-1)!.replaceAll("-", " ");
          const response = evidence.relation.object.slice("function:".length).replaceAll("-", " ");
          answer.detail += " For the " + component + ", the published operating principle is as follows. " + evidence.text;
          answer.nextChecks = ["Have the shop verify that the component is actuated under the reported conditions and independently check its output (" + response + ") against the applicable service specification."];
          answer.sources = [evidence.source];
        }
        const combined = combineEngineeringCheck(answer, guidance);
        return {guidance:combined, trace:{
          ...(combined !== answer && {diagnosticCheckRetained:true}),
          ...context, mode:"VERIFIED_INTERPRETATION", status, request, calculations, knowledge:evidence?.assertionIds ?? [],
          ...(pending && {outcomeRecovery:{claim:pending,sourceRevision:evidence?.sourceRevision ?? null,
            status:evidence ? "VERIFIED_CHECK" : "UNRESOLVED"}}),
          ...(resolvedRequest.objectives ? {objectives:resolvedRequest.objectives} : {}),
          reason:status === "VALIDATED" ? "REQUESTED_RESULT_VERIFIED" : "REQUESTED_RESULT_WITHHELD",
        }, decision:"REASONED" as const, usage:undefined, issue:undefined, retryAt:undefined};
      }
      const verified = verifiedInterpretation(input.observations, input.passages ?? [], input.cognitive);
      if (verified) {
        const presented = presentEngineeringInquiry(verified, guidance.urgency, input.observations);
        presented.guidance = preserveDiagnosticCheck(guidance, presented.guidance, verified.selected, verified.calculations.length > 0);
        const groundedObjectives = verified.selected.flatMap(p => p.groundedObjective ? [p.groundedObjective] : []);
        return {...presented,trace:{...presented.trace,mode:"VERIFIED_INTERPRETATION",...context,retrievalOperations,status:"VALIDATED",
          reason:"VERIFIED_RELATION_APPLIED",...(groundedObjectives.length && {groundedObjectives})},
          decision:"REASONED" as const,usage:undefined,issue:undefined,retryAt:undefined};
      }
      const kind = generalExplanationKind(input.observations);
      const mechanical = !controlledComparison ? createMechanicalToolSession({
        turns:input.observations,audience:input.cognitive,stage,relationships:registry,
        allowMeasurementTools:!guidance.nextTest && !guidance.equivalentAnswers?.length,
      }) : undefined;
      // Use the existing single-call education contract only when no
      // evidence route or unresolved engineering objective would be displaced.
      // A generic system overview is not evidence for a particular cause.
      // Recognize only the exact overview, never a published finding or service direction.
      const genericOverview = kind === "HYPOTHESIS" && guidance.sources.length === 1 &&
        VEHICLE_SYSTEM_KNOWLEDGE.some(row => row.label === guidance.title && row.principle === guidance.detail &&
          row.source.href === guidance.sources[0].href && row.source.label === guidance.sources[0].label);
      if (!controlledComparison && kind && input.observations.length === 1 && trial.safetyObservations.length === 1 &&
          !input.passages?.length && !input.retrieveEvidence && !input.retrieveObjectiveEvidence &&
          !resolvedRequest && mechanical?.objectives.length === 1 && !mechanical.objectives[0].readings.length &&
          guidance.urgency !== "IMMEDIATE" && (!guidance.sources.length || genericOverview) &&
          !guidance.serviceDecision && !guidance.pendingCheck && !guidance.topic && !guidance.repairPaths?.length &&
          !guidance.nextTest && !guidance.nextChecks?.length && !guidance.equivalentAnswers?.length) {
        const {plan,usage} = await planCognitiveInquiry(input,execution,"EXPLAIN",false);
        const checked = validateGeneralExplanation(plan,guidance.urgency,kind);
        const actionable = /\b(?:must|should|need(?:s)? to|try|recommend\w*|replac\w*|repairs?|drive|driving|jumper|bypass\w*|disconnect\w*|remov\w*|install\w*|start the|open the|safe|unsafe|certai\w*|definitely|confirmed|proven|ruled out|failed|has failed|is the cause|the cause is)\b/i;
        if (checked.guidance && checked.withheld === 0 && !actionable.test(checked.guidance.detail)) {
          if (kind === "HYPOTHESIS") {
            return {guidance:{...checked.guidance,title:"Possible explanations (unconfirmed)"},trace:{...context,
              mode:"GENERAL_EXPLANATION",status:"HYPOTHESIS",reason:"UNCONFIRMED_CAUSAL_HYPOTHESIS"},
              decision:"REASONED" as const,usage,issue:undefined,retryAt:undefined};
          }
          return {guidance:{...checked.guidance,title:"General explanation (unverified)"},trace:{...context,
            mode:"GENERAL_EXPLANATION",status:checked.status,reason:"UNVERIFIED_EDUCATIONAL_EXPLANATION"},
            decision:"REASONED" as const,usage,issue:undefined,retryAt:undefined};
        }
        return {guidance,trace:{...context,mode:"UNRESOLVED_COMPARISON",status:"MISSING_EVIDENCE",
          reason:"EDUCATIONAL_EXPLANATION_WITHHELD"},decision:"FALLBACK" as const,usage,issue:undefined,retryAt:undefined};
      }
      const {proposed,usage,review,recovery,evidenceRetry,objectiveEvidence,passages}=await planCognitiveInquiry(
        input,execution,controlledComparison ? "PLAN" : "INVESTIGATE",!controlledComparison,mechanical?.objectives);
      const finding = proposed?.finding;
      const admission = assessPhysicalSafety({stage:"ADMISSION", observations:input.observations, candidates:proposed?.hazardEvidence});
      if (admission.guidance) return {guidance:admission.guidance,trace:{...context,mode:"SAFETY_INTERVENTION",
        stage:"ADMISSION",status:"ACTION_BLOCKED",safetyAdmission:admission.receipt},
        decision:"REASONED" as const,usage,issue:undefined,retryAt:undefined};
      if (input.retrieveEvidence) {
        context.retrievalOperations = input.retrievalOperations ?? context.retrievalOperations;
        context.retrieved = passages.flatMap(p => (p.assertionIds ?? []).map(id => ({id, revision:p.sourceRevision})));
      }
      if (!review) throw new RecoveryAgentProviderError("PROVIDER_OUTPUT_INVALID");
      const objective = proposed?.mechanicalObjective;
      const executionResult = mechanical && typeof objective === "string" && objective !== "none"
        ? mechanical.execute({tool:"investigate",objective}) : undefined;
      const proof = executionResult?.status === "EXECUTED"
        ? mechanical?.verifyFinding({objective,receipt:executionResult.receipt.id}) : undefined;
      const investigation = { ...(recovery ? {recovery} : {}), ...(evidenceRetry ? {evidenceRetry} : {}),
        safetyAdmission:admission.receipt,
        ...(executionResult && {engineeringTool:{objective,execution:executionResult.status,verification:proof?.status,
          ...(executionResult.status === "REJECTED" && {reason:executionResult.reason})}}),
      };
      if (proof && (proof.status === "VERIFIED" || proof.status === "MISSING_EVIDENCE") &&
          mechanical?.objectives.length === 1 && finding?.kind === "ENGINEERING_RESULT") {
        const {title,detail,request,calculations,status} = proof.finding;
        const answer = {urgency:guidance.urgency,title,detail,sources:[]};
        return {guidance:combineEngineeringCheck(answer,guidance),trace:{...context,...investigation,
          mode:"VERIFIED_INTERPRETATION",status,reason:status === "VALIDATED" ? "REQUESTED_RESULT_VERIFIED" : "REQUESTED_RESULT_WITHHELD",
          request,calculations},decision:"REASONED" as const,usage,issue:undefined,retryAt:undefined};
      }
      const result = review.result;
      if (!result && "verificationGap" in review && review.verificationGap) {
        const { target, detail } = review.verificationGap;
        const verifiedGap: ConsumerGuidance = { urgency: guidance.urgency, title: "The requested " + target + " is undetermined", detail, sources: [] };
        return { guidance: combineEngineeringCheck(verifiedGap, guidance),
          trace: { ...context, ...investigation, mode: "UNRESOLVED_COMPARISON", status: "MISSING_EVIDENCE",
            reason: "REQUESTED_RESULT_WITHHELD", target, calculations: [], nominated: review.nominated },
          decision: "REASONED" as const, usage, issue: undefined, retryAt: undefined };
      }
      const hasDeterministicCheck = guidance.nextTest || guidance.equivalentAnswers?.length;
      if (!controlledComparison && finding && !hasDeterministicCheck &&
          (finding.kind === "CONCEPTUAL_EXPLANATION" || finding.kind === "CAUSAL_HYPOTHESIS")) {
        if (finding.kind === "CAUSAL_HYPOTHESIS" && objectiveEvidence?.status === "CONDITIONAL") {
          const sources = objectiveEvidence.evidence.map(item => item.passage);
          const supported: ConsumerGuidance = {urgency:guidance.urgency,title:"A possible cause, pending physical evidence",
            detail:sources.map(source => source.text).join(" ") + " This evidence does not establish the cause on this vehicle.",
            sources:sources.map(source => source.source)};
          return {guidance:supported,trace:{...context,...investigation,mode:"VERIFIED_INTERPRETATION",
            status:"HYPOTHESIS",reason:"PUBLISHED_CAUSAL_POSSIBILITY",knowledge:objectiveEvidence.evidence.map(item => item.assertionId),
            objectiveEvidenceSpan:objectiveEvidence.objectiveId},decision:"REASONED" as const,usage,issue:undefined,retryAt:undefined};
        }
        const grounded = verifiedInterpretation(input.observations, passages, input.cognitive);
        if (grounded?.selected.some(p => p.groundedObjective)) {
          const presented = presentEngineeringInquiry(grounded,guidance.urgency,input.observations);
          return {...presented,trace:{...presented.trace,...context,...investigation,
            mode:"VERIFIED_INTERPRETATION",status:"VALIDATED",reason:"VERIFIED_RELATION_APPLIED",
            ...(objectiveEvidence?.status === "SUPPORTED" && {objectiveEvidenceSpan:objectiveEvidence.objectiveId}),
            finding:finding.kind},decision:"REASONED" as const,usage,issue:undefined,retryAt:undefined};
        }
        if (kind === "HYPOTHESIS" && finding.kind === "CAUSAL_HYPOTHESIS" &&
            !result && review.reason === "NO_APPLICABLE_FINDING") {
          const checked = validateGeneralExplanation({answer:finding.answer},guidance.urgency,kind);
          if (checked.guidance && checked.withheld === 0) {
            return {guidance:checked.guidance,trace:{...context,...investigation,mode:"GENERAL_EXPLANATION",
              status:"HYPOTHESIS",reason:"UNCONFIRMED_CAUSAL_HYPOTHESIS"},decision:"REASONED" as const,usage,
              issue:undefined,retryAt:undefined};
          }
        }
      }
      if (!result || (!controlledComparison && finding?.kind !== "ENGINEERING_RESULT")) {
        if (deferredPrerequisite) {
          const {title,detail,request,calculations} = deferredPrerequisite;
          return {guidance:combineEngineeringCheck({urgency:guidance.urgency,title,detail,sources:[]},guidance),
            trace:{...context,...investigation,mode:"VERIFIED_INTERPRETATION",status:"MISSING_EVIDENCE",request,calculations,
              reason:"REQUESTED_RESULT_WITHHELD",modelDisposition:review.reason},decision:"REASONED" as const,usage,
            issue:undefined,retryAt:undefined};
        }
        if (result) return {guidance,trace:{...comparisonFallback(input.observations),...context,...investigation,
          status:"INCOMPLETE_OBJECTIVE",reason:"TOOL_RESULT_DOES_NOT_COMPLETE_PROPOSED_FINDING",
          nominated:review.nominated,finding:finding?.kind},decision:"FALLBACK" as const,usage,issue:undefined,retryAt:undefined};
        const reason = controlledComparison || review.reason !== "NO_APPLICABLE_FINDING" ? review.reason
          : finding?.kind === "MISSING_PHYSICAL_EVIDENCE" ? "PHYSICAL_EVIDENCE_UNRESOLVED"
          : finding?.kind === "NO_APPLICABLE_RELATIONSHIP" ? "NO_TOOL_RELATIONSHIP_NOMINATED"
          : finding?.kind === "CONCEPTUAL_EXPLANATION" ? "CONCEPTUAL_FINDING_UNVERIFIED"
          : finding?.kind === "CAUSAL_HYPOTHESIS" ? "CAUSAL_FINDING_UNVERIFIED"
          : "OBJECTIVE_UNRESOLVED";
        return {guidance,trace:{...comparisonFallback(input.observations),...context,status:review.status,
          ...investigation,reason,nominated:review.nominated,...(finding && {finding:finding.kind})},decision:"FALLBACK" as const,usage,
          issue:review.status === "EXECUTION_FAILURE" ? "PROVIDER_OUTPUT_INVALID" : undefined,retryAt:undefined};
      }
      const presented = presentEngineeringInquiry(result,guidance.urgency,input.observations);
      if (hasDeterministicCheck && !result.calculations.length && !result.selected.length) return {
        guidance, trace:{ ...comparisonFallback(input.observations), retrieved, retrievalOperations }, decision:"DETERMINISTIC" as const, usage, issue:undefined, retryAt:undefined };
      presented.guidance = preserveDiagnosticCheck(guidance, presented.guidance, result.selected, result.calculations.length > 0);
      return {...presented,trace:{...presented.trace, mode:result.linked || (result.method !== "none" && result.selected.length) ? "ASSOCIATIVE" : "BOUNDED_PROVIDER",
        ...context,status:review.status,...investigation,reason:review.reason,nominated:review.nominated},decision:"REASONED" as const,usage,issue:undefined,retryAt:undefined};
    }
    const { proposal, usage } = await interpretMechanicObservations(input, execution, controlledComparison);
    const resolved = applyVehicleReasoning(guidance, proposal, retrieval ? input.observations : undefined, retrieval?.configuration, input.symptomFirst);
    return resolved
      ? { guidance: resolved, decision: resolved === guidance ? "DETERMINISTIC" as const : "REASONED" as const, usage, issue: undefined, retryAt: undefined }
      : { guidance, trace:comparisonFallback(input.observations), decision: "FALLBACK" as const, usage, issue: "PROVIDER_OUTPUT_INVALID", retryAt: undefined };
  } catch (error) {
    if (!(error instanceof RecoveryAgentProviderError)) throw error;
    return { guidance, trace:{mode:"PROVIDER_FAILURE",status:"EXECUTION_FAILURE",reason:error.code,
      ...(adaptiveDecisions.length && { adaptiveDecisions })}, decision: "FALLBACK" as const, usage: error.usage, issue: error.code, retryAt: error.retryAt };
  }
}

/** The caller owns reservation settlement. */
export async function evaluateMechanicProviderTrial(trial: ReturnType<typeof prepareMechanicProviderTrial>, execution: ProviderReservation) {
  const { guidance, selection } = trial;
  if (!selection) return { guidance, decision: "DETERMINISTIC" as const, usage: undefined, issue: undefined, retryAt: undefined };
  const { requiredCheck, otherChecks, candidates } = selection;
  try {
    const { index, usage } = await selectMechanicCheck(candidates, execution);
    const nextChecks = [requiredCheck, candidates[index], ...otherChecks.filter((_, position) => position !== index)];
    return { guidance: { ...guidance, nextChecks }, decision: "ORDERED" as const, usage, issue: undefined, retryAt: undefined };
  } catch (error) {
    if (!(error instanceof RecoveryAgentProviderError)) throw error;
    return { guidance, decision: "FALLBACK" as const, usage: error.usage, issue: error.code, retryAt: error.retryAt };
  }
}
