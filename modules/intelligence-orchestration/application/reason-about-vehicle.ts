import { z } from "zod";
import { advanceDiagnosticInvestigation, replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import type { ConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { VEHICLE_SYSTEM_KNOWLEDGE } from "@/modules/mechanic-intelligence/domain/vehicle-system-knowledge";
import { getSystemDiagnosticKnowledge } from "@/modules/mechanic-intelligence/domain/vehicle-system-relationships";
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

export type MechanicReasoningInput = { observations: readonly string[]; systems: typeof choices; engineeringEvidence?: readonly EngineeringReasoningEvidence[] };

function needsReasoning(guidance: ConsumerGuidance) {
  return guidance.urgency !== "IMMEDIATE" && !guidance.showParts && !guidance.topic && !guidance.nextChecks?.length
    && !guidance.observationsUnavailable && !guidance.vehicleReferences?.length;
}

export function prepareVehicleReasoning(observations: readonly string[], context: AgentCapabilityContext,
  approvals: Parameters<typeof selectEngineeringReasoningEvidence>[0] = [], now = new Date()) {
  const investigation = replayMechanicConversation(observations, {});
  if (!investigation) throw new Error("A diagnostic observation is required.");
  const { guidance } = investigation;
  const detail = investigation.observations.join(" ");
  const suppliedObservation = /\b(?:my|our|vehicle|car|truck|engine|brakes?|steering|pedal|transmission|wheels?|tires?|bonnet|hood|battery|dashboard|gear|accelerat\w*|driv\w*)\b/i.test(detail);
  const urgentAtAnyTurn = observations.some((observation) => advanceDiagnosticInvestigation(observation, {}).guidance.urgency === "IMMEDIATE");
  const eligible = capabilityAllowed(context, "ASSESS_SYMPTOM") && !urgentAtAnyTurn && needsReasoning(guidance) && suppliedObservation;
  if (!eligible) return { guidance, input: null };
  const bounded = [investigation.observations[0], ...investigation.observations.slice(1).slice(-2)].map((text) => redactObservation(text).slice(0, 360));
  const evidence = selectEngineeringReasoningEvidence(approvals, bounded, now);
  const input: MechanicReasoningInput = { observations: bounded, systems: choices, ...(evidence.length ? { engineeringEvidence: evidence } : {}) };
  return { guidance, input };
}

export function applyVehicleReasoning(guidance: ConsumerGuidance, proposal: unknown): ConsumerGuidance | undefined {
  if (!needsReasoning(guidance)) return undefined;
  const parsed = decisionSchema.safeParse(proposal);
  if (!parsed.success) return undefined;
  const { systems: selected, next } = parsed.data;
  if (new Set(selected).size !== selected.length || selected.some((id) => !systems.has(id))
    || (next === "ABSTAIN" ? selected.length > 0 : selected.length === 0)) return undefined;
  if (next === "ABSTAIN") return guidance;
  const candidates = selected.map((id) => systems.get(id)!);
  const sources = [...new Map(candidates.map(({ guide }) => [guide.source.href, guide.source])).values()];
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
