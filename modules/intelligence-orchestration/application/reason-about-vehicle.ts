import type { Span } from "@/modules/mechanic-intelligence/domain/engineering-plan-options";
import type { ObjectiveEvidenceReceipt } from "@/modules/mechanic-intelligence/infrastructure/knowledge/objective-evidence";
import { generalExplanationKind } from "@/modules/mechanic-intelligence/domain/general-engineering-explanation";
import { inquiryWindow } from "@/modules/mechanic-intelligence/domain/inquiry-window";
import { cognitiveEligible } from "@/modules/mechanic-intelligence/domain/engineering-perception";
import type { KnowledgePassage } from "@/modules/mechanic-intelligence/domain/cognitive-contract";
import { z } from "zod";
import { advanceDiagnosticInvestigation, replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import type { ConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { VEHICLE_SYSTEM_KNOWLEDGE } from "@/modules/mechanic-intelligence/domain/vehicle-system-knowledge";
import { getSystemDiagnosticKnowledge } from "@/modules/mechanic-intelligence/domain/vehicle-system-relationships";
import { retrieveDiagnosticFamily } from "@/modules/mechanic-intelligence/domain/retrieve-diagnostic-family";
import { mechanic100Sources } from "@/modules/mechanic-intelligence/domain/mechanic-100-sources";
import { MECHANIC_ARCHITECTURES, type DiagnosticFamily } from "@/modules/mechanic-intelligence/domain/mechanic-100-family";
import type { FactoryDiagnosticConfiguration } from "@/modules/mechanic-intelligence/domain/factory-diagnostic-configuration";
import { selectEngineeringReasoningEvidence, type EngineeringReasoningEvidence } from "@/modules/mechanic-intelligence/application/engineering-approval";
import { capabilityAllowed, type AgentCapabilityContext } from "../domain/agent-capability-policy";

export const MECHANIC_REASONING_REVISION = "mechanic-reasoning-v1";
const questions = {
  WHEN: "When does it happen, and what changes immediately before or after it?",
  VEHICLE: "What year, make, model, and engine or powertrain is this?",
  SCAN: "What exact warning or fault code did you see, and which module reported it?",
  OBSERVATION: "What did you see, hear, or measure the last time it happened?",
} as const;

const systems = new Map(VEHICLE_SYSTEM_KNOWLEDGE.flatMap((guide) => {
  const knowledge = getSystemDiagnosticKnowledge(guide.id);
  return knowledge ? [[guide.id, { guide, knowledge }] as const] : [];
}));
const choices = [...systems.values()].map(({ guide }) => [guide.id, guide.label] as const);
const decisionSchema = z.strictObject({
  systems: z.array(z.string()).max(2),
  next: z.enum(["CHECK", "WHEN", "VEHICLE", "SCAN", "OBSERVATION", "ABSTAIN"]),
});
export const mechanicReasoningOutputSchema = {
  type: "object", additionalProperties: false, required: ["systems", "next"],
  properties: {
    systems: { type: "array", maxItems: 2, items: { type: "string", enum: choices.map(([id]) => id) } },
    next: { type: "string", enum: ["CHECK", ...Object.keys(questions), "ABSTAIN"] },
  },
} as const;

function redactObservation(text: string) {
  return text.replace(/\b[A-HJ-NPR-Z0-9]{17}\b/gi, "[VIN]")
    .replace(/\b[^\s@]+@[^\s@]+\.[^\s@]+\b/g, "[email]")
    .replace(/(?:\+?\d{1,3}[ .-])?(?:\(\d{3}\)|\b\d{3})[ .-]?\d{3}[ .-]?\d{4}\b/g, "[phone]")
    .replace(/https?:\/\/\S+/gi, "[link]");
}

export type MechanicReasoningInput = { retrieveOutcome?: (claim:string) => Promise<KnowledgePassage | undefined>; retrieveEvidence?: (sourceSpan: string) => Promise<readonly KnowledgePassage[]>; retrieveObjectiveEvidence?: (objective: Span) => Promise<ObjectiveEvidenceReceipt>; retrievalOperations?: number; cognitive?: "OWNER" | "SHOP"; passages?: readonly KnowledgePassage[]; manualBackground?: { text: string; citation: string }; symptomFirst?: true; observations: readonly string[]; systems: typeof choices; engineeringEvidence?: readonly EngineeringReasoningEvidence[] };

function needsReasoning(guidance: ConsumerGuidance) {
  return guidance.urgency !== "IMMEDIATE" && !guidance.electricalPathFinding && !guidance.showParts && !guidance.topic && !guidance.nextTest && !guidance.nextChecks?.length
    && !guidance.observationsUnavailable && !guidance.vehicleReferences?.length;
}

export function prepareVehicleReasoning(observations: readonly string[], context: AgentCapabilityContext,
  approvals: Parameters<typeof selectEngineeringReasoningEvidence>[0] = [], now = new Date(), cognitive = false) {
  const investigation = replayMechanicConversation(observations, {});
  if (!investigation) throw new Error("A diagnostic observation is required.");
  const { guidance } = investigation;
  // Keep the active investigation's reports for local safety checks. The provider
  // window below is separately scoped and redacted. Reference passages are not reports.
  const safetyObservations = investigation.state.reports.map(({ text }) => text);
  const detail = investigation.observations.join(" ");
  const suppliedObservation = /\b(?:my|our|vehicle|car|truck|engine|brakes?|steering|pedal|transmission|wheels?|tires?|bonnet|hood|battery|dashboard|gear|accelerat\w*|driv\w*)\b/i.test(detail);
  const urgentAtAnyTurn = observations.some((observation) => advanceDiagnosticInvestigation(observation, {}).guidance.urgency === "IMMEDIATE");
  const awaitingOwner = context.profile.audience === "CONSUMER" && guidance.question && guidance.ownerPrompt;
  const eligible = !awaitingOwner && capabilityAllowed(context, "ASSESS_SYMPTOM") && !urgentAtAnyTurn && needsReasoning(guidance) && suppliedObservation;
  const audience = context.profile.audience === "CONSUMER" ? "OWNER" : "SHOP";
  const explanation = generalExplanationKind(investigation.observations);
  const useTools = cognitive && !urgentAtAnyTurn && capabilityAllowed(context, "ASSESS_SYMPTOM") &&
    cognitiveEligible(investigation.observations, guidance, audience, explanation === "THEORY" || (!awaitingOwner && needsReasoning(guidance) && explanation === "HYPOTHESIS"));
  if (!eligible && !useTools) return { guidance, input: null, safetyObservations };
  const relevant = useTools ? investigation.observations : inquiryWindow(investigation.observations);
  const bounded = relevant.map((text) => redactObservation(text).slice(0, useTools ? 1000 : 360));
  const evidence = selectEngineeringReasoningEvidence(approvals, bounded, now);
  const input: MechanicReasoningInput = { ...(useTools ? { cognitive: audience } : {}), ...(context.profile.audience === "CONSUMER" ? { symptomFirst: true as const } : {}), observations: bounded, systems: choices, ...(evidence.length ? { engineeringEvidence: evidence } : {}) };
  return { guidance, input, safetyObservations };
}

const changedPowertrain = /\b(?:(?:engine|motor|gearbox|transmission|powertrain) (?:was |has been |is )?(?:swap\w*|converted|replaced)|(?:swapped|converted|replaced) (?:the |my )?(?:engine|motor|gearbox|transmission|powertrain)|(?:manual|automatic|engine|transmission|gearbox) swap)\b/i;

function checkFamilyConfiguration(family: DiagnosticFamily, configuration: FactoryDiagnosticConfiguration | undefined) {
  const architectures = configuration?.architectures.length ? configuration.architectures : MECHANIC_ARCHITECTURES;
  if (!architectures.some((architecture) => family.architectures.includes(architecture))
    || (family.transmission && configuration?.transmission && family.transmission !== configuration.transmission)) return "EXCLUDED";
  if (family.transmission && !configuration?.transmission) return "TRANSMISSION_UNKNOWN";
  if (!architectures.every((architecture) => family.architectures.includes(architecture))) return "ARCHITECTURE_UNKNOWN";
  return "COMPATIBLE";
}

export function applyVehicleReasoning(guidance: ConsumerGuidance, proposal: unknown, retrievalObservations?: readonly string[],
  factoryConfiguration?: FactoryDiagnosticConfiguration, symptomFirst = false): ConsumerGuidance | undefined {
  if (!needsReasoning(guidance) || (symptomFirst && guidance.question && guidance.ownerPrompt)) return undefined;
  const parsed = decisionSchema.safeParse(proposal);
  if (!parsed.success) return undefined;
  const { systems: selected, next } = parsed.data;
  if (new Set(selected).size !== selected.length || selected.some((id) => !systems.has(id))
    || (next === "ABSTAIN" ? selected.length > 0 : selected.length === 0)) return undefined;
  if (next === "ABSTAIN") return guidance;
  if (symptomFirst && next === "SCAN") return guidance;
  const candidates = selected.map((id) => systems.get(id)!);
  const sources = [...new Map(candidates.map(({ guide }) => [guide.source.href, guide.source])).values()];
  const retrieved = next === "CHECK" && retrievalObservations ? retrieveDiagnosticFamily(retrievalObservations, selected) : undefined;
  const configuration = retrievalObservations?.some((report) => changedPowertrain.test(report)) ? undefined : factoryConfiguration;
  const applicability = retrieved ? checkFamilyConfiguration(retrieved.family, configuration) : undefined;
  if (retrieved && applicability !== "EXCLUDED") {
    const { family } = retrieved;
    if (applicability === "TRANSMISSION_UNKNOWN" || applicability === "ARCHITECTURE_UNKNOWN") return {
      urgency: guidance.urgency,
      title: "Confirm the vehicle configuration before narrowing the cause",
      detail: family.requirements[0],
      question: applicability === "TRANSMISSION_UNKNOWN" ? "Which transmission is fitted?" : "What engine or powertrain is fitted?",
      sources,
    };
    const check = family.checks[0];
    const hypotheses = family.hypotheses.filter(({ id }) => check.distinguishes.includes(id)).slice(0, 3);
    const references = [...new Set([...check.sources, ...hypotheses.flatMap(({ sources: ids }) => ids)])]
      .map((id) => mechanic100Sources[id]).filter(({ use }) => use === "PUBLIC_LINK_REFERENCE").slice(0, 3);
    const usesFactoryConfiguration = Boolean(configuration
      && (family.transmission || !MECHANIC_ARCHITECTURES.every((architecture) => family.architectures.includes(architecture))));
    return {
      urgency: guidance.urgency,
      title: family.title,
      detail: [
        ...(usesFactoryConfiguration ? ["The manufacturer’s VIN data matches the factory configuration for these checks. Verify the equipment now fitted before using them."] : []),
        ...hypotheses.map(({ description }) => description),
      ].join(" "),
      nextChecks: [family.requirements[0], check.action, check.prerequisite, check.safety],
      sources: [...references.map(({ title: label, href }) => ({ label, href })),
        ...(usesFactoryConfiguration ? [{ label: "NHTSA vPIC factory configuration", href: "https://vpic.nhtsa.dot.gov/" }] : [])],
    };
  }
  const detail = [
    `Possible systems to investigate include ${candidates.map(({ guide }) => guide.label.toLowerCase()).join(" and ")}.`,
    ...candidates.map(({ knowledge }) => knowledge.failureMode.description),
    "The next observations can help distinguish these possibilities.",
  ].join(" ");
  return {
    urgency: guidance.urgency, title: "Narrow down the reported problem", detail,
    ...(next === "CHECK" ? { nextChecks: candidates.map(({ knowledge }) => knowledge.inspection.steps[0]) } : { question: questions[next] }),
    sources,
  };
}
