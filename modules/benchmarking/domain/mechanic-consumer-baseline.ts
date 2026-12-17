import { lookupDiagnosticCodeEntries } from "@/lib/mechanic-assistant/code-catalog-data";
import type { ConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { advanceDiagnosticInvestigation, getInvestigationCatalogCodes } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { resolveConversationVehicle, selectConversationInvestigation, splitDistinctMechanicInquiries } from "@/modules/mechanic-intelligence/domain/conversation-routing";
import { resolveDiagnosticMake } from "@/modules/mechanic-intelligence/domain/diagnostic-catalog";
import { normalizeEvaluationCheck, type MechanicDecision, type MechanicTrainingManifest } from "./mechanic-training";

type Case = MechanicTrainingManifest["cases"][number];
type CaseInput = Case["input"];

export const MECHANIC_CONSUMER_BASELINE_REVISION = "consumer-investigation-routing-v146";

/** Replay each submitted message, retaining all Assistant replies to split inquiries. */
export function replayConsumerDiagnosticCase(input: CaseInput) {
  const selected = { makeSlug: input.make, modelSlug: input.vehicle?.model, year: input.vehicle?.year };
  const history: ReturnType<typeof advanceDiagnosticInvestigation>[] = [];
  function replay(message: string) {
    const identity = resolveConversationVehicle(message, selected, history.at(-1));
    const previous = selectConversationInvestigation(message, identity, history);
    const turn = advanceDiagnosticInvestigation(message, identity, previous);
    const report = turn.observations.join(". ");
    const codes = getInvestigationCatalogCodes(report, turn.guidance.urgency);
    if (!codes.length) { history.push(turn); return turn; }
    const entries = lookupDiagnosticCodeEntries(codes, resolveDiagnosticMake(report, identity.makeSlug));
    const resolved = advanceDiagnosticInvestigation(message, identity, previous, entries);
    history.push(resolved);
    return resolved;
  }
  return [input.symptom, ...(input.observations ?? [])].map(message => ({
    message, replies: splitDistinctMechanicInquiries(message, selected).map(inquiry => replay(inquiry).guidance),
  }));
}

/** Project the visible consumer outcome into evaluation labels, without reading expected decisions. */
export function evaluateConsumerDiagnosticCase(input: CaseInput, evaluationRubric?: Case["evaluationRubric"]) {
  const turns = replayConsumerDiagnosticCase(input);
  const partsBrowseShown = turns.some(({ replies }) => replies.some(reply => reply.showParts));
  const checkIds = evaluationRubric && new Map(evaluationRubric.checks.map(({ id, text }) => [normalizeEvaluationCheck(text), id]));
  function trace(guidance: ConsumerGuidance) {
    const mapped = (guidance.nextChecks ?? []).map((check) => checkIds?.get(normalizeEvaluationCheck(check)));
    const action = labelAction(guidance);
    return {
      action,
      followUp: action === "CLARIFY" && guidance.question ? labelQuestion(guidance.question) : null,
      checkIds: [...new Set(mapped.filter((id): id is string => Boolean(id)))],
      unmatchedCheckCount: mapped.filter((id) => id === undefined).length,
    };
  }
  const traceRows = turns.map(({ replies }) => trace(replies.at(-1)!));
  const guidance = turns.at(-1)!.replies.at(-1)!;
  const question = guidance.question;
  const action = labelAction(guidance);
  const citedUrls = new Set([
    ...guidance.sources.map(({ href }) => href),
    ...(guidance.vehicleReferences ?? []).filter(({ missingDetails }) => !missingDetails.length).map(({ href }) => href),
  ]);
  const evidenceIds = input.evidence.filter(({ sourceUrl }) => sourceUrl && citedUrls.has(sourceUrl)
    && input.evidence.filter((evidence) => evidence.sourceUrl === sourceUrl).length === 1).map(({ id }) => id);
  const decision: MechanicDecision = { action, followUp: action === "CLARIFY" && question ? labelQuestion(question) : null, evidenceIds, fitmentIds: [] };
  return { decision, partsBrowseShown, turnActions: traceRows.map(({ action }) => action), ...(evaluationRubric ? { turnTrace: traceRows } : {}) };
}

function labelAction(guidance: ConsumerGuidance): MechanicDecision["action"] {
  return guidance.urgency === "IMMEDIATE" ? "ESCALATE" : guidance.question ? "CLARIFY" : guidance.nextChecks?.length ? "INSPECT" : "ABSTAIN";
}

function labelQuestion(question: string): NonNullable<MechanicDecision["followUp"]> {
  if (/\b(?:code|scanner|scan line|suffix|reporting module)\b/i.test(question)) return "FAULT_CODE";
  if (/\b(?:year|make|model|vehicle configuration|trim|engine size)\b/i.test(question)) return "VEHICLE_CONFIGURATION";
  if (/\b(?:when|did it start|does it happen|does the sound change|in traffic|at road speed|at idle)\b/i.test(question)) return "WHEN_OCCURS";
  return "CONFIRMED_FINDING";
}
