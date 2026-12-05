import type { ConsumerGuidance } from "./consumer-guidance";
import { measurementQuestionStem, measurementRevision, measurementStatements } from "./measurement-report";
import { pistonOilDeliveryEvidence as evidence } from "./piston-oil-delivery-evidence";

type Topic = keyof typeof evidence;
const subject = /\bpiston[- ](?:(?:cooling|oil|spray)[- ])*(?:jets?|nozzles?|squirters?)\b|\bpiston oil (?:delivery|supply)\b/;
const controlId = /\b(?:n522|f447)\b/;
const differentSystem = /\b(?:washer|windshield|windscreen|fuel injector|injector nozzle|brakes?|tyres?|tires?|turbo oil feed|transmission|fuel pressure|spark plugs?|wheel bearings?|main cap|rod cap|brake caliper|coolant hose|fuel rail|fuel pump)\b/;
const target = /\b(?:aim\w*|target|spray pattern|alignment|where .*spray|stream|gallery inlet)\b/;
const contact = /\b(?:witness mark|skirt (?:mark|recess)|contact|bent|broken|deform\w*|struck|clearance|scor(?:e|ed|ing))\b/;
const retention = /\b(?:loose|fell out|backed out|retention|dislodged)\b/;
const passage = /\b(?:air (?:passes|flows|test)|compressed air|blow through|blew through|passage test)\b/;
const restricted = /\b(?:clog\w*|blockage|blocked|restrict\w*|debris|dry|doesn.t spray|no flow|no spray)\b/;
const supply = /\b(?:oil pressure|gallery pressure|pressure (?:switch|gauge)|shared supply|commanded|switched|all .*dry|none .*spray)\b/;
const dryOutlet = /\b(?:one|a single|only one) (?:jet|nozzle|outlet|squirter) (?:is |was |stays? )?dry\b/;
const othersFlow = /\b(?:others|other (?:jets|nozzles|outlets)) (?:all )?(?:spray|flow)\b/;

// Only pair affirmative outlet observations from the same report or the immediate follow-up.
function outletComparison(previous: string, current: string) {
  const observed = measurementStatements(current).trim();
  if (!observed || /\b(?:if|maybe|might|possibly|whether|never|not|different|another|or)\b|n['’]t\b/.test(observed)) return false;
  if (dryOutlet.test(observed) && othersFlow.test(observed)) return true;
  return /^one (?:jet|nozzle|outlet|squirter) (?:is |was )?dry[.!]?$/.test(previous)
    && /^(?:the )?(?:others|other (?:jets|nozzles|outlets)) (?:all )?(?:spray|flow)(?:ed)?[.!]?$/.test(observed);
}

const prompts: Record<Topic, [string, string]> = {
  path: ["Trace oil delivery to the piston", "Which engine is this, and what did you observe at the nozzle?"],
  supply: ["Check pressure and flow at their measurement points", "Where was pressure measured, and did any other jet spray during the same test?"],
  control: ["Compare the cooling request with gallery pressure", "What cooling state was requested and what did the gallery switch report?"],
  restriction: ["Trace the feed to the affected jet", "Which other outlets delivered oil under the same test conditions?"],
  contact: ["Check the nozzle against the piston skirt", "Do the mark and nozzle line up, and does the nozzle meet the specified clearance?"],
  passage: ["Check passage and spray direction separately", "Has the installed jet been checked against its specified target?"],
  aim: ["Verify where the oil stream lands", "Where did the stream land on the specified target?"],
  retention: ["Inspect how the nozzle seats in the block", "Which crankcase and nozzle are fitted, and what secures the nozzle in its seat?"],
};

function selectTopic(text: string): Topic | undefined {
  if (controlId.test(text)) return "control";
  if (contact.test(text)) return "contact";
  if (retention.test(text)) return "retention";
  if (passage.test(text)) return "passage";
  if (dryOutlet.test(text) && othersFlow.test(text)) return "restriction";
  if (supply.test(text)) return "supply";
  if (target.test(text)) return "aim";
  if (restricted.test(text)) return "restriction";
  if (subject.test(text)) return "path";
}

function targetFinding(text: string) {
  const observations = measurementStatements(text).trim();
  // Interpret a direct report only. Alternatives, qualified statements and
  // contradictory findings leave the comparison open.
  const observation = /^(?:the )?(?:stream|jet|spray) (hits|misses) (?:the )?(?:specified )?target[.!]?$/i.exec(observations);
  if (!observation) return;
  return observation[1] === "misses"
    ? "The reported stream is off target. Check nozzle seating, orientation and damage before returning the assembly to service."
    : "The stream was on target under the reported test conditions. Oil quantity remains a separate check.";
}

export function pistonOilDelivery(reports: readonly string[]): ConsumerGuidance | undefined {
  let topic: Topic | undefined;
  let latest = "";
  let compared = false;
  for (const raw of reports) {
    const stem = measurementQuestionStem(raw).toLowerCase().trim();
    const revision = measurementRevision(stem);
    const previous = latest;
    latest = (revision?.text ?? stem).replace(/^[: ,]+/, "").trim();
    compared = Boolean(topic || subject.test(stem)) && !differentSystem.test(latest) && outletComparison(revision ? "" : previous, latest);
    if (differentSystem.test(latest) || (!topic && !subject.test(stem) && !controlId.test(stem))) topic = undefined;
    else topic = compared ? "restriction" : selectTopic(latest);
  }
  if (!topic) return;
  const { source, relationship } = evidence[topic];
  const [title, prompt] = prompts[topic];
  const promptAfterComparison = "What did the inspection show at the dry nozzle and its feed passage?";
  const finding = topic === "aim" ? targetFinding(latest) : undefined;
  return { title, urgency: "UNDETERMINED", detail: finding ? finding + " " + relationship : relationship,
    question: compared ? promptAfterComparison : finding ? undefined : prompt, sources: [{ label: source.publisher + " — " + source.revision, href: source.url }] };
}
