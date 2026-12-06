"use server";

import { lookupAgentKnowledge } from "@/modules/mechanic-intelligence/infrastructure/knowledge/retrieval";

export async function lookupMechanicManual(inquiry: string, previous?: readonly string[], modelId?: string) {
  return typeof inquiry === "string"
    ? lookupAgentKnowledge(inquiry, {
        channel: "CONSUMER_DISPLAY",
        observations: Array.isArray(previous)
          ? previous
              .slice(-2)
              .filter((s): s is string => typeof s === "string")
              .map((s) => s.slice(0, 500))
          : [],
        modelId: typeof modelId === "string" && /^[\w-]{1,100}$/.test(modelId) ? modelId : undefined,
      })
    : null;
}
