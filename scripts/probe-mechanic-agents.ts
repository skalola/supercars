// One fresh local conversation per agent. The only input is the inquiry shown to both.
import { findArmyManualPassage } from "../modules/mechanic-intelligence/infrastructure/army-manual-retrieval";
import { canGroundConsumer, groundConsumer } from "../modules/mechanic-intelligence/domain/manual-grounding";
import { readInquiryMessage } from "../modules/mechanic-intelligence/domain/inquiry-context";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";
import { engineeringInquiry, reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { CONSUMER_GUIDANCE_LIMIT } from "../modules/mechanic-intelligence/domain/consumer-guidance";

export function probeMechanicAgents(prompt: string, retrieve = findArmyManualPassage) {
  if (prompt.length > CONSUMER_GUIDANCE_LIMIT) throw Error("Prompt exceeds the public input limit");
  const [{ replies: localReplies }] = replayConsumerDiagnosticCase({ make: "unknown", generation: "unknown", system: "unknown",
    powertrain: "UNKNOWN", symptom: prompt, observations: [], evidence: [], fitment: [] });
  const replies = localReplies.map(g => canGroundConsumer(g) && !readInquiryMessage(prompt).choices
    ? groundConsumer(prompt, g, retrieve(prompt)) : g);
  const shop = reviewEngineeringInquiry(engineeringInquiry.parse({ mode: "ENGINEERING_INQUIRY", inquiry: prompt }), undefined, retrieve);
  if (shop.providerRequests !== 0) throw Error("Expected an offline evaluation");
  const ownerText = replies.flatMap(r => [r.title, r.detail, ...(r.nextChecks ?? []), ...(r.repairPaths ?? []), r.question]).filter(Boolean).join("\n");
  const result = shop.result;
  // Evaluate the actual follow-up separately from words that only appear in the explanation.
  const partnerQuestion = result.disposition === "ABSTAIN" ? result.explanation.match(/[^.!?]+\?\s*$/)?.[0].trim() : null;
  return {
    owner: { text: ownerText, sources: replies.flatMap(r => r.sources), questions: replies.flatMap(r => r.question ? [r.question] : []),
      choices: replies.flatMap(r => r.examChoice ? [r.examChoice] : []) },
    partner: { sources: "sources" in result ? [...(result.sources ?? [])] : [], text: [result.answer, result.explanation].filter(Boolean).join("\n"), questions: partnerQuestion ? [partnerQuestion] : [],
      choices: result.disposition === "ANSWERED" && result.examChoice ? [result.examChoice] : [], disposition: result.disposition },
  };
}
