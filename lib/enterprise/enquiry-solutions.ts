import "server-only";
import type { Prisma } from "@prisma/client";
import { runRecoveryAgent } from "./recovery-agent-runs";
import { buildPartsSolution, expandSolutionContext, interpretSolutionRequest, reviseSolutionContext, type SolutionContext } from "@/modules/demand-recovery/domain/parts-solution";
import type { SolutionVehicle } from "@/modules/demand-recovery/domain/parts-fitment";
import { retailerAdviserAllows } from "@/modules/demand-recovery/domain/retailer-capabilities";

export function prepareEnquirySolution(message: string, records: readonly unknown[], vehicle: SolutionVehicle, revision: string) {
  const context = interpretSolutionRequest(message, records, vehicle);
  return context ? expandSolutionContext(context, records, revision) : null;
}

export async function continueEnquirySolution({ actor, key, input, previous, result, revision, authorizeMake }: {
  actor: Pick<Parameters<typeof runRecoveryAgent>[0], "actorUserId" | "organizationId" | "credential" | "reserveExecutionUnit">;
  key: string;
  input: { message: string; conversationId: string; replyToRunId: string; intent?: "FOLLOW_UP" };
  previous: Record<string, unknown>;
  result: unknown;
  revision: string;
  authorizeMake: (make: string) => void;
}) {
  // Structured context is generated server-side and read from an authorized conversation.
  const context = previous.solutionContext as SolutionContext;
  if (context.vehicle.make) authorizeMake(context.vehicle.make);
  const priorSolution = isObject(result) && isObject(result.solution) ? result.solution : null;
  const clarification = priorSolution && isObject(priorSolution.clarification) && Array.isArray(priorSolution.clarification.choices)
    && typeof priorSolution.clarification.choices[0] === "string" ? priorSolution.clarification.choices[0] : undefined;
  const records = previous.records as unknown[];
  const revised = reviseSolutionContext(input.message, context, records, clarification);
  const next = expandSolutionContext(revised ?? context, records, revision);
  const askingForQuote = retailerAdviserAllows("PREPARE_DRAFT", "DRAFT") && /\b(?:prepare|draft|review)\b.*\bquote\b/i.test(input.message);
  const explanation = !askingForQuote && !revised
    ? "The saved selection is shown below. You can name a candidate, change a component quantity, or state a product preference." : undefined;
  return runRecoveryAgent({
    ...actor, idempotencyKey: key, source: { ...previous, solutionContext: next }, parentRunId: input.replyToRunId,
    turn: { id: input.conversationId, message: input.message, ...(input.intent ? { intent: input.intent } : {}) },
    snapshot: solutionSnapshot(next, records, revision, explanation, askingForQuote),
  });
}

export function solutionSnapshot(context: SolutionContext, records: readonly unknown[], revision: string, explanation?: string, askingForQuote = false) {
  const solution = buildPartsSolution(context, records, revision);
  const basket = solution.basket;
  const draftQuote = askingForQuote && basket?.state === "REVIEWABLE" && basket.total ? {
    state: "REVIEW_REQUIRED",
    text: ["Draft for review", ...basket.lines.map((line) => `${line.reference}: ${line.packagesNeeded} package(s), ${line.units} individual units requested`),
      "Inventory and pricing must be confirmed before the quote is sent."].join("\n"),
  } : undefined;
  return JSON.parse(JSON.stringify({
    summary: draftQuote ? "A draft quote is ready for human review." : askingForQuote ? "Complete the basket and confirm current pricing before preparing a quote." : explanation ?? solution.summary,
    solution: { ...solution, ...(draftQuote ? { draftQuote } : {}) },
    qualification: { applications: solution.requirements.flatMap(({ candidates }) => candidates.flatMap((candidate) =>
      candidate.fitment.evidence.map((evidenceReference) => ({ productReference: candidate.reference, productType: candidate.productType, evidenceReference })))) },
    cases: [{
      status: solution.clarification ? "NEEDS_CLARIFICATION" : null,
      evidenceReferences: [...new Set(solution.requirements.flatMap(({ candidates }) => candidates.flatMap(({ fitment }) => fitment.evidence)))],
      questions: solution.clarification ? [`Does it have ${solution.clarification.choices[0]}?`] : [],
      reasons: [],
    }],
  })) as Prisma.InputJsonObject;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function unsupportedMaintenanceSnapshot(message: string): Prisma.InputJsonObject | undefined {
  if (!/\b(?:maintenance (?:is due|schedule|plan)|scheduled service|service (?:is due|interval)|parts (?:are )?(?:required|needed) for (?:this|a|the) service)\b/i.test(message)) return undefined;
  return {
    summary: "No authorized maintenance schedule is available in this parts catalog. Use a reviewed schedule for this vehicle before deciding what is due or which parts are required.",
    cases: [{ status: "UNSUPPORTED", reasons: [], evidenceReferences: [], questions: [] }],
  };
}
