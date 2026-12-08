import "server-only";
import { prepareVehicleReasoning } from "@/modules/intelligence-orchestration/application/reason-about-vehicle";
import { MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import {
  adjacentPublished,
  cognitivePassages,
  lookupAgentKnowledge,
} from "@/modules/mechanic-intelligence/infrastructure/knowledge/retrieval";

import { outcomeSubject } from "@/modules/mechanic-intelligence/domain/operating-principle-index";

export async function prepareSharedInquiry(
  turns: readonly string[],
  audience: "CONSUMER" | "SERVICE_SHOP",
  tenant?: string,
  modelId?: string,
) {
  // Static review approvals authorize development evaluation only. Published graph grants govern user inquiries.
  const trial = prepareVehicleReasoning(
    turns,
    { profile: MECHANIC_GENERAL_PROFILES[audience], intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] },
    [],
    new Date(),
    true,
  );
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
        if (!target) return;
        const edges = await adjacentPublished([target.subject], ["PRODUCES"], context);
        input.retrievalOperations = telemetry.queries;
        const applicable = edges.filter(edge => edge.operatingPrinciple && edge.object === target.object);
        if (applicable.length !== 1) return;
        const edge = applicable[0];
        return {text:[edge.statement,...edge.conditions].join(" "), sourceRevision:edge.revision,
          relation:{subject:edge.subject,predicate:edge.predicate,object:edge.object}, assertionIds:[edge.id],
          source:{label:[edge.name, edge.revision, edge.locator].join(" · "), href:edge.locator.startsWith("https://") ? edge.locator : edge.url}};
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
