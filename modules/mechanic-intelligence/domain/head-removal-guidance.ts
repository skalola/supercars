import type { ConsumerGuidance } from "./consumer-guidance";
import { headRemovalEvidence as evidence } from "./head-removal-evidence";
import { measurementQuestionStem } from "./measurement-report";

const head = /\b(?:cylinder[- ]heads?|head gasket|head (?:deck|bolts?)|(?:lifted|pulled|removed|removing|lifting|pulling) (?:the )?head|head (?:is )?off)\b/i;
const teardown = /\b(?:remov(?:al|ing|ed|e)|lift(?:ed|ing)?|pull(?:ed|ing)?|tear[- ]?down|dismantl\w*|took off|head (?:is )?off)\b/i;
const surface = /\b(?:deck|gasket (?:surface|residue)|sealing (?:face|surface)|mating (?:face|surface))s?\b/i;
const clean = /\b(?:clean\w*|scrap(?:e|ing|er|ed)|prep(?:are|aring|aration)?)\b/i;
const abrasive = /\b(?:roloc|scotch[- ]?brite|abrasive (?:disc|disk|pad|wheel)|bristle disc|sanding (?:disc|disk)|die grinder)\b/i;
const web = /\b(?:track|streak|soot|blacken\w*|gas mark|burn\w*)\b/i;
const adjacent = /\bbetween (?:the |two |adjacent )*(?:cylinders?|bores?|combustion chambers?|fire rings?)\b/i;
const liquid = /\b(?:white (?:deposits?|residue)|coolant (?:stains?|tracks?|port|passage)|looks? (?:fine|normal|clean)|no visible (?:mark|damage))\b/i;
const positions = /\b(?:rocker arms?|shims?|cam(?:shaft)? caps?)\b/i;
const lossAction = /\b(?:already (?:scraped|cleaned|discarded)|threw (?:it|the gasket) (?:out|away)|discarded (?:the |my )?(?:old )?gasket)\b/i;
function reportsLostEvidence(text: string) {
  return text.split(/[.!?;,]|\bbut\b/i).some(clause => lossAction.test(clause)
    && !/\b(?:if|might|could|never|not|haven['’]t|didn['’]t|hadn['’]t)\b/i.test(clause)
    && /\b(?:gasket|faces?|deck|surfaces?|both sides|it)\b/i.test(clause));
}
const preserve = /\b(?:record|document|photograph|save|keep|before (?:i |we )?clean\w*|inspect|look for)\b/i;
const other = /\b(?:valve cover gasket|intake manifold gasket|tire|brake disc|exhaust gasket)\b/i;

const prompts = {
  record: ["Record the joint before cleaning", "Where was leakage suspected, and what marks line up on the gasket, head and block?"],
  track: ["Trace the path across the gasket", "Which two openings does the track connect, and do the original cylinder tests agree?"],
  jacket: ["Follow the mark to the coolant opening", "Does the mark run continuously from the cylinder sealing ring to the coolant opening?"],
  liquid: ["Check the fluid evidence against the original tests", "Where did the leak first show up before the head was removed?"],
  release: ["Release the clamping load in the specified stages", "Which engine and head-bolt removal diagram are you working from?"],
  positions: ["Keep the valve-train parts indexed", "Can each part still be traced to its original valve or bearing position?"],
  clean: ["Prepare the sealing faces for inspection", "Is any residue still raised above the deck or lodged in a passage?"],
  abrasive: ["Protect the deck and the oil passages", "Which surfaces and open passages could the abrasive or debris reach?"],
} as const;
type Topic = keyof typeof prompts;

function identify(text: string, inContext: boolean): Topic | "lost" | undefined {
  if (other.test(text) || !(head.test(text) || inContext)) return;
  const removal = teardown.test(text) || inContext;
  if (abrasive.test(text)) return "abrasive";
  if (reportsLostEvidence(text)) return "lost";
  if (positions.test(text) && removal && /\b(?:label|mark|mix\w*|record|where|order|keep|orientation|positions?|shims?)\b/i.test(text)) return "positions";
  if (/\b(?:bolts?|fasteners?)\b/i.test(text) && /\b(?:loosen\w*|undo|back off|release|removal order)\b/i.test(text)) return "release";
  if (web.test(text) && (removal || /gasket/i.test(text))) {
    const coolantEndpoint = /\b(?:to|into|toward) (?:a |the |an )?(?:coolant|water) (?:hole|opening|jacket|passage|port)\b/i.test(text);
    if (coolantEndpoint && /\b(?:fire ring|sealing ring|cylinder|bore)\b/i.test(text)) return "jacket";
    if (adjacent.test(text)) return "track";
  }
  if (liquid.test(text) && (removal || /\b(?:used|old|discard)\b/i.test(text))) return "liquid";
  if (clean.test(text) && (surface.test(text) || /(?:how|what).*(?:clean|scrap)/i.test(text) && removal) && !/\b(?:before|record|document)\b/i.test(text)) return "clean";
  if (head.test(text) && removal && !/\b(?:flatness|runout|clearance|lash|torque|timing|seat width|pressure test)\b/i.test(text)
    && (preserve.test(text) || /\bhead removal\b/i.test(text))) return "record";
}

export function headRemovalGuidance(reports: readonly string[]): ConsumerGuidance | undefined {
  let topic: ReturnType<typeof identify>;
  for (const report of reports) topic = identify(measurementQuestionStem(report), topic !== undefined);
  if (!topic) return;
  const missing = topic === "lost";
  const key = topic === "lost" ? "record" : topic;
  const [title, question] = prompts[key];
  const entries = key === "abrasive" ? [evidence.abrasive, evidence.clean] : [evidence[key]];
  return { urgency: "UNDETERMINED", title: missing ? "Recover the remaining inspection evidence" : title,
    detail: missing ? "Cleaning or discarding the gasket can erase the original leak pattern. Review any earlier photographs and cylinder or cooling-system test results. Document the remaining head and block surfaces and verify the suspected leak by an appropriate test."
      : entries.map(entry => entry.relationship).join(" "),
    question: missing ? "Which photographs or pre-removal test results are still available?" : question,
    sources: entries.map(({ source }) => ({ label: source.publisher + " — " + source.revision, href: source.url })) };
}
