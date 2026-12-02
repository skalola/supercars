import { lookupDiagnosticCodeEntries } from "@/lib/mechanic-assistant/code-catalog-data";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { resolveDiagnosticMake } from "@/modules/mechanic-intelligence/domain/diagnostic-catalog";
import { extractDiagnosticCodes, getDiagnosticCodeReference } from "@/modules/mechanic-intelligence/domain/diagnostic-code-reference";
import { isModuleScopedCode } from "@/modules/mechanic-intelligence/domain/vehicle-diagnostic-references";
import type { MechanicDecision, MechanicTrainingManifest } from "./mechanic-training";

type CaseInput = MechanicTrainingManifest["cases"][number]["input"];

/** Project the visible consumer outcome into evaluation labels, without reading expected decisions. */
export function evaluateConsumerDiagnosticCase(input: CaseInput) {
  const identity = { makeSlug: input.make, modelSlug: input.vehicle?.model, year: input.vehicle?.year };
  let guidance = getConsumerGuidance(input.symptom, undefined, identity);
  if (guidance.urgency !== "IMMEDIATE") {
    const codes = extractDiagnosticCodes(input.symptom).filter((code) => !getDiagnosticCodeReference(code) && !isModuleScopedCode(code));
    if (codes.length) guidance = getConsumerGuidance(input.symptom, undefined, identity,
      lookupDiagnosticCodeEntries(codes, resolveDiagnosticMake(input.symptom, identity.makeSlug)));
  }

  const question = guidance.question;
  const action: MechanicDecision["action"] = guidance.urgency === "IMMEDIATE" ? "ESCALATE"
    : question ? "CLARIFY" : guidance.nextChecks?.length ? "INSPECT" : "ABSTAIN";
  const citedUrls = new Set([
    ...guidance.sources.map(({ href }) => href),
    ...(guidance.vehicleReferences ?? []).filter(({ missingDetails }) => !missingDetails.length).map(({ href }) => href),
  ]);
  const evidenceIds = input.evidence.filter(({ sourceUrl }) => sourceUrl && citedUrls.has(sourceUrl)
    && input.evidence.filter((evidence) => evidence.sourceUrl === sourceUrl).length === 1).map(({ id }) => id);
  const decision: MechanicDecision = { action, followUp: action === "CLARIFY" && question ? labelQuestion(question) : null, evidenceIds, fitmentIds: [] };
  return { decision, partsBrowseShown: Boolean(guidance.showParts) };
}

function labelQuestion(question: string): NonNullable<MechanicDecision["followUp"]> {
  if (/\b(?:code|scanner|scan line|suffix|reporting module)\b/i.test(question)) return "FAULT_CODE";
  if (/\b(?:year|make|model|vehicle configuration|trim|engine size)\b/i.test(question)) return "VEHICLE_CONFIGURATION";
  if (/\b(?:when|did it start|does it happen|does the sound change)\b/i.test(question)) return "WHEN_OCCURS";
  return "CONFIRMED_FINDING";
}
