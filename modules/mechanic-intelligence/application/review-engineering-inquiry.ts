import { describeProblem } from "../domain/physics/problem";
import { networkRequest } from "../domain/physics/network-request";
import { simultaneousReadingConflict } from "../domain/simultaneous-reading-conflict";
import { physicalActionSafety } from "../domain/physical-action-safety";
import { continuedWorkshopComparison } from "../domain/workshop-comparison-pair";
import { workshopComparisonSubject } from "../domain/workshop-relationship-index";
import { replayMechanicConversation } from "../domain/diagnostic-investigation";
import { withoutTopicMarker } from "../domain/conversation-routing";
import { roadNoiseComparison } from "../domain/road-noise-comparison";
import { fuseProtectionGuidance } from "../domain/electrical-circuit-guidance";
import { getConsumerGuidance } from "../domain/consumer-guidance";
import { findArmyManualPassage } from "../infrastructure/army-manual-retrieval";
import { asksForManualExplanation, manualInputOutputAnswer, manualInquiryKind } from "../domain/manual-grounding";
import { candidateComparison } from "../domain/candidate-comparison";
import { readInquiryMessage } from "../domain/inquiry-context";
import { referencedMeasurement } from "../domain/referenced-measurement";
import { chooseExamAnswer, type ExamChoice } from "../domain/exam-choice";
import { transmissionModuleConfiguration, type ConfigurationVehicle } from "../domain/transmission-module-configuration";
import { networkIsolationInquiry } from "../domain/network-isolation-inquiry";
import { z } from "zod";
import { continueEngineeringCalculation, engineeringCalculation } from "../domain/engineering-calculation";
import { suppliedMeasurementRange } from "../domain/supplied-measurement-range";
import { measurementQuestionStem } from "../domain/measurement-report";
import { converterSlipInquiry } from "../domain/converter-slip";
import { dimensionalInquiry } from "../domain/paired-measurement";
import { obdRecordGuidance } from "../domain/obd-record-guidance";

const observation = z.string().trim().min(1).max(500);
export const engineeringInquiry = z.strictObject({
  mode: z.literal("ENGINEERING_INQUIRY"),
  inquiry: observation,
  followUp: z.union([observation, z.array(observation).min(1).max(4)]).optional(),
  reference: observation.regex(/^[^\r\n]+$/).optional(),
});
export const ENGINEERING_REVIEW_OPERATION = "mechanic.engineering.review";

type Inquiry = z.infer<typeof engineeringInquiry>;

type EngineeringReview = {
  mode: Inquiry["mode"];
  providerRequests: number;
  result: {
    explanation: string;
    sources?: readonly {label:string; href:string}[];
    question?: string;
    nextChecks?: readonly string[];
    examChoice?: ExamChoice;
  } & ({disposition:"ANSWERED"; answer:string} | {disposition:"ABSTAIN"; answer:null});
};

export function prepareEngineeringConversation(input: Inquiry, vehicle?: ConfigurationVehicle) {
  const updates = input.followUp;
  const messages = [input.inquiry, ...(typeof updates === "string" ? [updates] : updates ?? [])];
  const boundary = messages.findLastIndex(turn => withoutTopicMarker(turn) !== turn);
  const active = boundary < 0 ? messages : [withoutTopicMarker(messages[boundary]), ...messages.slice(boundary + 1)];
  const replay = Array.isArray(updates) ? replayMechanicConversation(active, vehicle ?? {}) : undefined;
  const turns = replay ? replay.state.reports.map(r => r.submitted ?? r.text) : active;
  const checks = replay?.guidance.urgency === "IMMEDIATE" ? [replay.guidance]
    : active.map((message, index) => index === 1 && typeof updates === "string"
        ? getConsumerGuidance(active[0], message)
        : getConsumerGuidance(message));
  const urgent = checks.find(guidance => guidance.urgency === "IMMEDIATE");
  const current = replay?.guidance ?? checks.at(-1);
  const electricalPath = current?.electricalPathFinding && !active.some(message => readInquiryMessage(message).choices)
    ? current : undefined;
  const pairedInquiry = continuedWorkshopComparison(turns.at(-2), turns.at(-1)!);
  return { turns, replay, active, urgent, pairedInquiry, electricalPath, comparison: current?.diagnosticComparison ? current : undefined };
}

function evaluateInquiry({ inquiry, followUp }: { inquiry: string; followUp?: string }, vehicle?: ConfigurationVehicle) {
  const setup = transmissionModuleConfiguration(inquiry, followUp ? [followUp] : [], vehicle);
  if (setup) return setup;
  const network = networkIsolationInquiry(inquiry, followUp ? [followUp] : []);
  if (network) return network;
  const record = obdRecordGuidance(inquiry, followUp);
  if (record) return record;
  if (followUp === undefined) return engineeringCalculation(inquiry) ?? suppliedMeasurementRange(measurementQuestionStem(inquiry)) ?? dimensionalInquiry(inquiry) ?? converterSlipInquiry(inquiry);
  const continuation = continueEngineeringCalculation(followUp, inquiry) ?? dimensionalInquiry(inquiry, followUp) ?? converterSlipInquiry(inquiry, followUp);
  if (continuation) return continuation;
  if (/\bunder (?:that|the same) (?:load|conditions?)\b/i.test(followUp) && !/[?;]/.test(followUp) && !/\.\s+/.test(followUp)) {
    const stem = measurementQuestionStem(inquiry);
    // Only the range interpreter that requested this missing reading may carry its limit forward.
    if (suppliedMeasurementRange(stem)?.question) return suppliedMeasurementRange(followUp, stem);
  }
}

export function reviewEngineeringInquiry(input: Inquiry, vehicle?: ConfigurationVehicle, retrieve = findArmyManualPassage,
  conversation = prepareEngineeringConversation(input, vehicle)): EngineeringReview {
  const reviewed = composeEngineeringInquiry(input, vehicle, retrieve, conversation);
  if (conversation.urgent) return reviewed;
  const result = reviewed.result;
  const proposal = [result.answer, result.explanation, ...("nextChecks" in result ? result.nextChecks ?? [] : [])].join(". ");
  const hazard = physicalActionSafety(conversation.active, proposal);
  return hazard ? {mode:input.mode, providerRequests:0, result:{disposition:"ANSWERED" as const,
    answer:hazard.title, explanation:hazard.detail, sources:hazard.sources}} : reviewed;
}

function composeEngineeringInquiry(input: Inquiry, vehicle?: ConfigurationVehicle, retrieve = findArmyManualPassage,
  conversation = prepareEngineeringConversation(input, vehicle)) {
  const { turns, replay, urgent } = conversation;
  if (urgent) return {mode:input.mode, providerRequests:0, result:{disposition:"ANSWERED" as const,
    answer:urgent.title, explanation:urgent.detail, sources:urgent.sources}};
  const comparisonResult = conversation.comparison;
  if (comparisonResult && !input.reference) return { mode: input.mode, providerRequests: 0, result: {
    disposition: "ANSWERED" as const, answer: comparisonResult.title, explanation: comparisonResult.detail,
    nextChecks: comparisonResult.nextChecks, sources: comparisonResult.sources,
  } };
  const conflict = simultaneousReadingConflict(turns.at(-1)!);
  if (conflict) return { mode: input.mode, providerRequests: 0, result: {
    disposition: "ABSTAIN" as const, answer: null, explanation: conflict.detail, sources: conflict.sources,
  } };
  const path = conversation.electricalPath;
  if (path) return { mode: input.mode, providerRequests: 0, result: { disposition: "ANSWERED" as const,
    answer: path.title, explanation: path.detail, sources: path.sources,
    ...(path.nextChecks?.length ? { nextChecks: path.nextChecks } : {}) } };
  const scoped = turns.map(readInquiryMessage);
  const initial = scoped[0];
  const update = scoped.length > 1 ? scoped.at(-1) : undefined;
  const source = update?.references.length ? update : initial;
  const references = [...source.references, ...(input.reference ? [input.reference] : [])];
  const protection = !initial.choices && !references.length && fuseProtectionGuidance(update?.stem ?? initial.stem, initial.stem);
  if (protection) return { mode: input.mode, providerRequests: 0, result: { disposition: "ANSWERED" as const,
    answer: protection.title, explanation: protection.detail, sources: protection.sources } };
  // Explicit multi-objective circuit reports already have independently solved
  // typed results. This path needs neither a provider key nor a prose nomination.
  if (!initial.choices && !references.length) {
    const network = networkRequest(describeProblem(scoped.map(turn => turn.stem)));
    if (network && (("objectiveKind" in network.request && network.request.objectiveKind === "BOUND_CIRCUIT_PAIR") ||
        ("voltageEndpoints" in network.request && network.request.voltageEndpoints))) {
      return {
        mode: input.mode, providerRequests: 0,
        result: network.status === "VALIDATED"
          ? { disposition: "ANSWERED" as const, answer: network.title, explanation: network.detail }
          : { disposition: "ABSTAIN" as const, answer: null, explanation: network.detail },
        trace: { mode: "VERIFIED_INTERPRETATION", status: network.status,
          request: network.request, calculations: network.calculations },
      };
    }
  }
  const referenced = referencedMeasurement(references, source.stem, source === initial ? update?.stem : undefined);
  const evaluated = roadNoiseComparison(scoped.map(t => t.stem))
    ?? (replay?.guidance.topic === "MEASUREMENT" ? replay.guidance : undefined)
    ?? evaluateInquiry({ inquiry: scoped.at(-2)?.stem ?? initial.stem, followUp: update?.stem }, vehicle)
    ?? referenced;
  const comparison = !evaluated && !update && !references.length ? candidateComparison(initial.stem) : undefined;
  const answer = evaluated ?? comparison;
  const examChoice = !update && initial.choices && answer && !answer.question && answer.urgency !== "IMMEDIATE"
    ? chooseExamAnswer(initial.stem, initial.choices, answer.title, answer.equivalentAnswers, answer.serviceDecision) : undefined;
  const missing = answer?.question ? `${answer.detail} ${answer.question}` : "The supplied observations do not establish a supported engineering relationship.";
  const inquiry = conversation.pairedInquiry ?? update?.stem ?? initial.stem;
  const kind = manualInquiryKind(inquiry);
  const subject = kind === "WORKSHOP_COMPARISON" ? workshopComparisonSubject(inquiry) : undefined;
  if (!initial.choices && (subject || (!answer && (!references.length || asksForManualExplanation(kind))))) {
    const passage = retrieve(inquiry);
    if (subject && passage?.comparisonSubject === subject)
      return { mode: input.mode, providerRequests: 0, result: { disposition: "ANSWERED" as const,
        answer: "Compare measurements under matched conditions", explanation: passage.text, sources: [passage.source] } };
    // A supplied method can accompany an operating question. Use only an independently
    // retrieved, published principle for that question when a reference is present.
    if (passage && !subject && (!references.length || passage.operatingPrinciple)) {
      const sources = [passage.source];
      const inference = kind === "INPUT_OUTPUT" && manualInputOutputAnswer(inquiry, passage.text);
      if (inference) return { mode: input.mode, providerRequests: 0,
        result: { disposition: "ANSWERED" as const, answer: inference.title, explanation: inference.detail, sources } };
      if (asksForManualExplanation(kind) || (kind === "IDENTIFICATION" && passage.operatingPrinciple)) return { mode: input.mode, providerRequests: 0,
        result: { disposition: "ANSWERED" as const, answer: passage.heading, explanation: passage.text, sources } };
      return { mode: input.mode, providerRequests: 0, result: { disposition: "ABSTAIN" as const,
        answer: null, explanation: missing, sources } };
    }
  }
  return {
    mode: input.mode, providerRequests: 0,
    result: answer && (!answer.question || answer.testComparisonStatus === "INCOMPARABLE")
      ? { disposition: "ANSWERED" as const, answer: answer.title, explanation: answer.question ? missing : answer.detail,
          ...(answer.question ? { question: answer.question } : {}),
          ...((answer === comparison || answer === referenced || answer.topic === "OBD_RECORD" || answer.topic === "MEASUREMENT") && answer.sources.length ? { sources: answer.sources } : {}), ...(examChoice ? { examChoice } : {}) }
      : { disposition: "ABSTAIN" as const, answer: null, explanation: missing },
  };
}
