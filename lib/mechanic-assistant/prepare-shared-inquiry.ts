import "server-only";
import { confinedExhaustHazard } from "@/modules/mechanic-intelligence/domain/vehicle-urgent-guidance";
import { withoutTopicMarker } from "@/modules/mechanic-intelligence/domain/conversation-routing";
import { readInquiryMessage } from "@/modules/mechanic-intelligence/domain/inquiry-context";
import { scopeSinglePathControlThread } from "@/modules/mechanic-intelligence/domain/control-investigation-strategy";
import { advanceDiagnosticInvestigation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { retrieveObjectiveEvidence } from "@/modules/mechanic-intelligence/infrastructure/knowledge/objective-evidence";
import { prepareVehicleReasoning } from "@/modules/intelligence-orchestration/application/reason-about-vehicle";
import { MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import {
  adjacentPublished,
  cognitivePassages,
  lookupAgentKnowledge,
} from "@/modules/mechanic-intelligence/infrastructure/knowledge/retrieval";

import { outcomeSubject, proposedComponentNodes } from "@/modules/mechanic-intelligence/domain/operating-principle-index";

export async function prepareSharedInquiry(
  turns: readonly string[],
  audience: "CONSUMER" | "SERVICE_SHOP",
  tenant?: string,
  modelId?: string,
) {
  // Static review approvals authorize development evaluation only. Published graph grants govern user inquiries.
  const profile = MECHANIC_GENERAL_PROFILES[audience];
  const prepare = (observations: readonly string[]) => prepareVehicleReasoning(
    observations, { profile, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] }, [], new Date(), true,
  );
  const original = prepare(turns);
  // A terse exposure report can span several turns before topic routing recognizes the hazard.
  const boundary = turns.findLastIndex(turn => withoutTopicMarker(turn) !== turn);
  const activeReports = turns.slice(Math.max(boundary, 0)).map(turn => readInquiryMessage(withoutTopicMarker(turn)).stem);
  const exposure = confinedExhaustHazard(activeReports);
  if (exposure && original.guidance.urgency !== "IMMEDIATE")
    return { ...original, guidance: exposure, safetyObservations: activeReports };
  const scoped = process.env.MECHANIC_PROCEDURAL_REUSE === "1" ? scopeSinglePathControlThread(turns) : undefined;
  const trial = scoped && original.guidance.urgency !== "IMMEDIATE" &&
    !turns.some(turn => advanceDiagnosticInvestigation(turn, {}).guidance.urgency === "IMMEDIATE")
    ? { ...prepare([scoped]), safetyObservations: [...turns] } : original;
  if (!trial.input) return trial;
  const telemetry = { queries: 0 };
  const context = {
    telemetry,
    channel: audience === "CONSUMER" ? ("CONSUMER_DISPLAY" as const) : ("B2B_API" as const),
    tenant: audience === "CONSUMER" ? undefined : tenant,
    modelId,
    provider: true,
  };
  if (trial.input.cognitive) {
    const input = trial.input;
    input.passages = await cognitivePassages(input.observations, context);
    if (process.env.MECHANIC_KNOWLEDGE_GRAPH === "1") {
      input.retrieveOutcome = async claim => {
        const target = outcomeSubject(claim, input.observations.join(" "));
        const nodes = proposedComponentNodes(claim);
        if (target) nodes.unshift(target.subject);
        if (!nodes.length) return;
        const edges = await adjacentPublished(nodes, ["PRODUCES"], context);
        input.retrievalOperations = telemetry.queries;
        // A full result window can hide a competing definition. Arbitrary
        // free-text conditions cannot be inferred as satisfied by the caller.
        if (edges.length >= 24) return;
        const applicable = edges.filter(edge => edge.statement.length <= 440 && !edge.conditions.length &&
          (edge.operatingPrinciple && edge.subject===target?.subject && edge.object===target.object ||
           edge.subject.startsWith("component:") && nodes.includes(edge.subject) && /^function:[a-z][a-z0-9-]*$/.test(edge.object)));
        if (applicable.length !== 1) return;
        const edge = applicable[0];
        return {text:[edge.statement,...edge.conditions].join(" "), sourceRevision:edge.revision,
          relation:{subject:edge.subject,predicate:edge.predicate,object:edge.object}, assertionIds:[edge.id],
          source:{label:[edge.name, edge.revision, edge.locator].join(" · "), href:edge.locator.startsWith("https://") ? edge.locator : edge.url}};
      };
      input.retrieveObjectiveEvidence = async objective => {
        const receipt = await retrieveObjectiveEvidence({turns:input.observations, objective}, context);
        input.retrievalOperations = telemetry.queries;
        return receipt;
      };
      input.retrieveEvidence = async span => {
        const passages = await cognitivePassages([span], context);
        input.retrievalOperations = telemetry.queries;
        return passages;
      };
    }
  }
  else {
    const passage = await lookupAgentKnowledge(trial.input.observations.at(-1) ?? "", {
      ...context,
      observations: trial.input.observations,
    });
    if (passage) trial.input.manualBackground = { text: passage.text, citation: passage.source.label };
  }
  trial.input.retrievalOperations = telemetry.queries;
  return trial;
}
