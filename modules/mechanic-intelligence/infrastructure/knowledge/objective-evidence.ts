import type { Span } from "../../domain/engineering-plan-options";
import { readInquiryMessage } from "../../domain/inquiry-context";
import { measurementQuestionStem } from "../../domain/measurement-report";
import { adjacentPublished, publishedEdgePassage, searchPublished, type KnowledgeContext, type PublishedEdge } from "./retrieval";

type AssertionRevision = { assertionId: string; sourceRevision: string };
type ObjectiveEvidenceRequest = {
  turns: readonly string[];
  objective: Span;
  previouslySeen?: readonly AssertionRevision[];
};

function normalizedWords(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function namesEndpoint(text: string, endpoint: string) {
  const label = normalizedWords(endpoint.slice(endpoint.indexOf(":") + 1));
  return label.length >= 4 && (" " + normalizedWords(text) + " ").includes(" " + label + " ");
}

function causalQuestion(text: string) {
  // A causal edge establishes a possible mechanism. Fault attribution,
  // comparison, compound requests, and repair decisions have separate gates.
  if (/\b(?:and|or|not|never|instead|only|except|safe|proves?|confirms?|ruled?|replace|repair|fix)\b|[?!.;].*\S/i.test(text)) return;
  const general = /^(?:what|which (?:conditions?|faults?|failures?)) (?:can|could|might|may) cause (.+?)[?.]?$/i.exec(text);
  if (general) return { proposedCause: null, symptom: general[1] };
  const specific = /^(?:can|could|might|may) (.+?) cause (.+?)[?.]?$/i.exec(text);
  if (specific) return { proposedCause: specific[1], symptom: specific[2] };
}

type IdentifiedEdge = PublishedEdge & { sourceCode: string };

function hasSourceIdentity(edge: PublishedEdge): edge is IdentifiedEdge {
  return !!edge.sourceCode && !!edge.revision;
}

function evidence(edge: IdentifiedEdge) {
  return {
    assertionId: edge.id,
    sourceCode: edge.sourceCode,
    sourceRevision: edge.revision,
    scope: edge.scope,
    conditions: edge.conditions,
    passage: publishedEdgePassage(edge),
  };
}

/**
 * Fetch evidence for an already identified span from the current user turn.
 * A retry may select a span but cannot supply evidence, replace the inquiry,
 * or change the trusted tenant, audience, or vehicle context.
 */
export async function retrieveObjectiveEvidence(request: ObjectiveEvidenceRequest, context: KnowledgeContext) {
  const { turns, objective, previouslySeen = [] } = request;
  const unresolved = (reason: "UNBOUND_OBJECTIVE" | "NO_APPLICABLE_EVIDENCE" | "ALREADY_RETRIEVED") =>
    ({ status: "UNRESOLVED" as const, reason, objectiveId: objective.id });
  if (objective.turn < 0 || objective.turn !== turns.length - 1 ||
      !/^[a-z][a-z0-9-]{0,31}$/i.test(objective.id) ||
      !Number.isSafeInteger(objective.start) || objective.start < 0 ||
      !/^\s*(?:what|which|how|why|where|when|does|do|can|could|may|might|identify|explain|describe|compare)\b/i.test(objective.text) ||
      objective.text.length > 500) return unresolved("UNBOUND_OBJECTIVE");

  const turn = turns[objective.turn];
  const parsed = readInquiryMessage(turn);
  const end = objective.start + objective.text.length;
  if (parsed.choices || !parsed.stem.includes(objective.text) ||
      measurementQuestionStem(turn).slice(objective.start, end) !== objective.text ||
      parsed.stem.length > 500) return unresolved("UNBOUND_OBJECTIVE");

  const authorized = { ...context, provider: true, observations: turns.slice(0, -1) };
  const rows = (await searchPublished(parsed.stem, authorized, true)).filter(hasSourceIdentity);
  const unseen = (row: PublishedEdge) => !previouslySeen.slice(0, 32).some(
    prior => prior.assertionId === row.id && prior.sourceRevision === row.revision,
  );
  const conceptual = rows.filter(row => row.groundedObjective && row.groundedObjective.coveredResults.length);
  if (conceptual.length) {
    const results = conceptual.filter(unseen).slice(0, 2).map(row => ({
      ...evidence(row), coveredResults: row.groundedObjective!.coveredResults,
    }));
    return results.length ? { status: "SUPPORTED" as const, objectiveId: objective.id, evidence: results }
      : unresolved("ALREADY_RETRIEVED");
  }

  const causal = causalQuestion(parsed.stem.trim());
  if (!causal) return unresolved("NO_APPLICABLE_EVIDENCE");
  const requestedSymptom = normalizedWords(causal.symptom).replace(/^(?:an?|the) /, "");
  const proposedCause = causal.proposedCause && normalizedWords(causal.proposedCause).replace(/^(?:an?|the) /, "");
  const causes = rows.filter(row => row.predicate === "CAN_CAUSE" && row.subject.startsWith("failure:") &&
    row.object.startsWith("symptom:") && namesEndpoint(objective.text, row.object) &&
    requestedSymptom === normalizedWords(row.object.slice("symptom:".length)) &&
    (!proposedCause || proposedCause === normalizedWords(row.subject.slice("failure:".length))));
  if (!causes.length) return unresolved("NO_APPLICABLE_EVIDENCE");
  const additions = causes.filter(unseen).slice(0, 2);
  if (!additions.length) return unresolved("ALREADY_RETRIEVED");

  const checks = context.channel === "B2B_API" ? await adjacentPublished(
    additions.map(cause => cause.subject), ["CHECKED_BY"], authorized,
  ) : [];
  const identifiedChecks = checks.filter(hasSourceIdentity);
  const results = additions.map(cause => {
    const linked = identifiedChecks.filter(check => check.subject === cause.subject && check.object.startsWith("check:"));
    return {
      ...evidence(cause),
      coveredResults: ["possible-cause:" + cause.object],
      ...(checks.length < 24 && linked.length === 1 && unseen(linked[0]) ? { distinguishingCheck: evidence(linked[0]) } : {}),
    };
  });
  return { status: "CONDITIONAL" as const, objectiveId: objective.id, evidence: results };
}

export type ObjectiveEvidenceReceipt = Awaited<ReturnType<typeof retrieveObjectiveEvidence>>;
