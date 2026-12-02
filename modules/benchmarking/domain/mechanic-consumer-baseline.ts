import { lookupDiagnosticCodeEntries } from "@/lib/mechanic-assistant/code-catalog-data";
import { getConsumerGuidance, type ConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { advanceDiagnosticInvestigation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { resolveDiagnosticMake } from "@/modules/mechanic-intelligence/domain/diagnostic-catalog";
import { extractDiagnosticCodes, getDiagnosticCodeReference } from "@/modules/mechanic-intelligence/domain/diagnostic-code-reference";
import { isModuleScopedCode } from "@/modules/mechanic-intelligence/domain/vehicle-diagnostic-references";
import type { MechanicDecision, MechanicTrainingManifest } from "./mechanic-training";

type CaseInput = MechanicTrainingManifest["cases"][number]["input"];

/** Project the visible consumer outcome into evaluation labels, without reading expected decisions. */
export function evaluateConsumerDiagnosticCase(input: CaseInput) {
  const identity = { makeSlug: input.make, modelSlug: input.vehicle?.model, year: input.vehicle?.year };
  function replay(message: string, previous?: ReturnType<typeof advanceDiagnosticInvestigation>) {
    const turn = advanceDiagnosticInvestigation(message, identity, previous);
    if (turn.guidance.urgency === "IMMEDIATE") return turn;
    const report = turn.observations.join(". ");
    const codes = extractDiagnosticCodes(report).filter((code) => !getDiagnosticCodeReference(code) && !isModuleScopedCode(code));
    if (!codes.length) return turn;
    const entries = lookupDiagnosticCodeEntries(codes, resolveDiagnosticMake(report, identity.makeSlug));
    return { ...turn, guidance: getConsumerGuidance(turn.observations[0], turn.followUp, identity, entries) };
  }
  let turn = replay(input.symptom);
  let partsBrowseShown = Boolean(turn.guidance.showParts);
  const turnActions = [labelAction(turn.guidance)];
  for (const observation of input.observations ?? []) {
    turn = replay(observation, turn);
    partsBrowseShown ||= Boolean(turn.guidance.showParts);
    turnActions.push(labelAction(turn.guidance));
  }
  const { guidance } = turn;
  const question = guidance.question;
  const action = labelAction(guidance);
  const citedUrls = new Set([
    ...guidance.sources.map(({ href }) => href),
    ...(guidance.vehicleReferences ?? []).filter(({ missingDetails }) => !missingDetails.length).map(({ href }) => href),
  ]);
  const evidenceIds = input.evidence.filter(({ sourceUrl }) => sourceUrl && citedUrls.has(sourceUrl)
    && input.evidence.filter((evidence) => evidence.sourceUrl === sourceUrl).length === 1).map(({ id }) => id);
  const decision: MechanicDecision = { action, followUp: action === "CLARIFY" && question ? labelQuestion(question) : null, evidenceIds, fitmentIds: [] };
  return { decision, partsBrowseShown, turnActions };
}

function labelAction(guidance: ConsumerGuidance): MechanicDecision["action"] {
  return guidance.urgency === "IMMEDIATE" ? "ESCALATE" : guidance.question ? "CLARIFY" : guidance.nextChecks?.length ? "INSPECT" : "ABSTAIN";
}

function labelQuestion(question: string): NonNullable<MechanicDecision["followUp"]> {
  if (/\b(?:code|scanner|scan line|suffix|reporting module)\b/i.test(question)) return "FAULT_CODE";
  if (/\b(?:year|make|model|vehicle configuration|trim|engine size)\b/i.test(question)) return "VEHICLE_CONFIGURATION";
  if (/\b(?:when|did it start|does it happen|does the sound change)\b/i.test(question)) return "WHEN_OCCURS";
  return "CONFIRMED_FINDING";
}
