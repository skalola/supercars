import { publishSafeGuidance } from "./physical-action-safety";
import { workshopComparisonSubject } from "./workshop-relationship-index";
import type { ConsumerGuidance } from "./consumer-guidance";

export type ManualPassage = {
  heading: string;
  text: string;
  operatingPrinciple?: boolean;
  comparisonSubject?: string;
  source: { label: string; href: string };
};

// Ask whether the driver wants general operating behavior or a judgment about
// this vehicle. A workshop observation can introduce either kind of question.
const caseDecision = /\b(?:my|fault(?:y)?|fail(?:ed|ing|ure)?|prove|rule out|confirm|diagnos\w*|culprit|replac\w*|repair\w*|fix|inspect\w*|troubleshoot\w*|safe(?:ly)?|drive home|next (?:check|test|step)|should (?:I|we)|how (?:can|do|should) (?:I|we)|how (?:do you|to) (?:test|check|remove|fit|adjust)|how (?:much|many)|how to|can (?:I|we)|should be (?:tested|checked|done)|which (?:test|check|part)|what (?:is causing|does this mean)|test (?:next|first)|(?:check|test|inspect|replace) (?:next|first)|what (?:is wrong|caused|could cause)|can (?:it|this) be driven|specification|limit|tolerance|recommend|reading|measured|out of spec|malfunction)\b|\d/i;
// Require an explanatory question about a physical process. Requests for tests,
// thresholds, or repairs stay in the existing vehicle-specific path.
const explanatoryRequest = /\b(?:why (?:can|could|does|do|would)|how (?:does|do|can|would)|(?:which|what) (?:way|direction|motion|change|property|interaction|effect|output|physical|voltage|pressure|distance|travel)|(?:what|which) .{0,40}(?:process|phenomenon|change)|what (?:happens|would|should)|what .{1,65}(?:designed to|allow|permit|expect)|from (?:which|what) direction)\b/i;
const operatingBehavior = /\b(?:operat\w*|motion|flow|force|heat|pressure|voltage|current|angle|direction|speed|ratio|energy|mixture|distance|travel|displacement|moisture|condens\w*|humid\w*|vapor|vapour|coolant|spring|rotat\w*|mov\w*|expand\w*|compress\w*|transmit\w*|circulat\w*|allow\w*|permit\w*|function|purpose|role|interact\w*|designed|output|effect)\b/i;
// A supply reading and a physical response are distinct observations. Narrow this
// inference to questions explicitly asking whether the former establishes travel.
function upstreamMeasurement(inquiry: string) {
  const question = inquiry.match(/\b(?:does|can|would) ([^.!?]{1,110}?) (?:alone )?(?:prove|verify|establish|confirm|demonstrate|guarantee) (?:that )?([^.!?]+)\?/i);
  if (!question || !/\b(?:mov\w*|travel\w*|dr[io]ve|engag\w*|turn\w*|rotat\w*|open\w*|clos\w*|tighten\w*)\b/i.test(question[2])) return;
  // Combined input and position measurements can contain direct evidence of travel.
  if (/\b(?:and|plus|with|position|feedback|travel|movement)\b/i.test(question[1])) return;
  return question[1].match(/\b(?:pressure|voltage|current|command|vacuum)\b/i)?.[0].toLowerCase();
}

export function manualInputOutputAnswer(inquiry: string, passageText: string) {
  const input = upstreamMeasurement(inquiry);
  if (!input) return;
  const sentences = passageText.split(/(?<=[.!?])\s+/);
  const motion = /\b(?:mov\w*|driv\w*|push\w*|squeez\w*|tighten\w*|open\w*|clos\w*|engag\w*|turn\w*|rotat\w*|actuat\w*)\b/i;
  const quantity = new RegExp("\\b" + input + "\\b", "i");
  const mechanism = sentences.find(s => quantity.test(s) && motion.test(s))
    ?? sentences.slice(1).map((s,i) => sentences[i] + " " + s).find(s => quantity.test(s) && motion.test(s));
  if (!mechanism) return;
  const entityWords = /\b(?:pistons?|shoes?|bands?|servos?|valves?|motors?|diaphragms?|actuators?|solenoids?|clutch(?:es)?|doors?|linkages?|fans?|drums?)\b/gi;
  const components = (text: string) => (text.match(entityWords) ?? []).map(word => word.toLowerCase().replace(/s$/, ""));
  const discussed = new Set(components(inquiry));
  if (!components(mechanism).some(word => discussed.has(word))) return;
  return { title: "The input alone does not verify movement",
    detail: "The " + input + " describes the input to the mechanism. " + mechanism +
      " Verify actual travel or engagement during the same event before attributing a fault to a component." };
}

export function manualInquiryKind(inquiry: string, identifyFunction = true) {
  if (!inquiry || inquiry.length > 500 || /\b(?:recall|torque spec|tightening|disable|bypass (?:the )?(?:airbag|interlock)|high[- ]voltage|airbag|asbestos|weapon|military|ammunition)\b/i.test(inquiry)) return;
  if (workshopComparisonSubject(inquiry)) return "WORKSHOP_COMPARISON";
  if (upstreamMeasurement(inquiry)) return "INPUT_OUTPUT";
  // An embedded quantity clause describes a function ("controls how much ..."). A direct
  // request for a quantity or vehicle specification must still take the measured-data path.
  const decisionText = inquiry.replace(/\b(regulates?|controls?|determines?) how (?:much|many)\b/gi, "$1 the amount of");
  if (!caseDecision.test(decisionText) && /\b(?:what|which) (?:liquid|fluid|substance|material)\b/i.test(inquiry) &&
      /\b(?:where|how|why)\b/i.test(inquiry) && /\b(?:originate|origin|come from|form|produced|source)\b/i.test(inquiry)) return "OPERATING_PRINCIPLE";
  if (!caseDecision.test(decisionText)) {
    if (/\b(?:how (?:does|do) .+ work|what (?:is|are) (?:an? |the )?(?:purpose|function|role) of|what does (?:an? |the )?.+ do\b|explain (?:how|why|the function)|what (?:is|are) (?:an? |the )?[\w -]{3,50}\?\s*$)/i.test(inquiry)) return "THEORY";
    if (explanatoryRequest.test(inquiry) && operatingBehavior.test(inquiry)) return "OPERATING_PRINCIPLE";
    if (identifyFunction && /\b(?:what|which)\s+(?:(?:vehicle|alignment|wheel|steering)\s+)?(?:mechanism|angle|component|device|heat exchanger|part|valve|coil)\b|\bwhat is this .{0,35}called\b/i.test(inquiry)) return "IDENTIFICATION";
  }
  if (/\b(?:engine|brakes?|pump|clutch|steering|transmission|coolant|alternator|differential|bearings?|radiator|suspension|hydraulic|piston|compressor)\b/i.test(inquiry)) return "CONTEXT";
}

export function asksForManualExplanation(kind: ReturnType<typeof manualInquiryKind>) {
  return kind === "THEORY" || kind === "OPERATING_PRINCIPLE";
}

export function canGroundConsumer(guidance: ConsumerGuidance) {
  return guidance.urgency !== "IMMEDIATE" && !guidance.showParts && !guidance.examChoice
    && (!guidance.topic || guidance.testComparisonStatus === "INCOMPARABLE") && !guidance.nextTest && !guidance.observationsUnavailable;
}

export function groundConsumer(inquiry: string, guidance: ConsumerGuidance, passage?: ManualPassage | null): ConsumerGuidance {
  return publishSafeGuidance([inquiry], groundPassage(inquiry, guidance, passage));
}

function groundPassage(inquiry: string, guidance: ConsumerGuidance, passage?: ManualPassage | null): ConsumerGuidance {
  if (!passage || !canGroundConsumer(guidance)) return guidance;
  const kind = manualInquiryKind(inquiry);
  if (kind === "WORKSHOP_COMPARISON" && passage.comparisonSubject === workshopComparisonSubject(inquiry))
    return { ...guidance, title: guidance.testComparisonStatus ? guidance.title : "Compare measurements under matched conditions",
      detail: passage.text, sources: [passage.source], testComparisonStatus: "INCOMPARABLE" };
  if (guidance.testComparisonStatus === "INCOMPARABLE") return guidance;
  const inference = kind === "INPUT_OUTPUT" && manualInputOutputAnswer(inquiry, passage.text);
  if (inference && !guidance.nextChecks?.length) return { ...inference, urgency: "UNDETERMINED", sources: [passage.source] };
  const explanatory = asksForManualExplanation(kind);
  const answersQuestion = passage.operatingPrinciple ? explanatory || kind === "IDENTIFICATION" : explanatory && !guidance.sources.length;
  if (answersQuestion && !guidance.nextChecks?.length) return {
    urgency: "UNDETERMINED", title: passage.heading, detail: passage.text, sources: [passage.source],
  };
  // Background reading may accompany a case. A lexical match alone cannot establish its diagnosis.
  return { ...guidance,
    ...(explanatory ? { detail: guidance.detail + " The manual explains: " + passage.text } : {}),
    sources: [...guidance.sources, passage.source] };
}
