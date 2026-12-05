import type { ConsumerGuidance } from "./consumer-guidance";
import { blockTeardownEvidence as evidence } from "./block-teardown-evidence";
import { measurementQuestionStem } from "./measurement-report";

type Topic = keyof typeof evidence;
type Part = "rod" | "main" | "shell" | "piston";
const parts: Record<Part, RegExp> = {
  shell: /\b(?:bearing (?:shells?|halves|inserts?)|(?:upper|lower) (?:main |rod )?bearing)\b/i,
  rod: /\b(?:con[- ]?rod|connecting rod|rod|big[- ]end) caps?\b|\b(?:fracture|crack)[- ]split (?:connecting )?rods?\b/i,
  main: /\bmain(?:[- ]bearing)? caps?\b/i,
  piston: /\bpistons?\b/i,
};
const inventory = /\b(?:tear(?:ing)?[- ]?down|disassembl\w*|strip(?:ping)?|organiz\w*|label\w*|tag\w*|keep track|keep .*order|mark\w*)\b/i;
const block = /\b(?:engine block|short[- ]block|bottom end|rotating assembly|engine tear[- ]?down)\b/i;
const identity = /\b(?:match\w*|original|orient\w*|direction|backwards|revers\w*|interchange\w*|swapp?\w*|same|fit\w*|stamp\w*|mark\w*|photos?|records?|lost|mixed|mix[- ]?up|label\w*|position|file|grind|smooth\w*|align\w*|tang|oil hole|where|order|which way|face[sd]?|keep|store|upper|lower)\b/i;
const missing = /\b(?:mixed (?:up|together)|got mixed|lost (?:the |my |their )?(?:labels?|marks?|order)|marks? (?:are |have )?(?:gone|missing)|can't tell which|unlabeled|unlabelled)\b/i;
const topics: Record<Topic, [string, string]> = {
  index: ["Index the short block before separating parts", "Which parts are still in their original positions?"],
  rod: ["Keep the rod and cap paired", "What records identify both the rod and the orientation of its cap?"],
  stamp: ["Decode the factory mark before using it", "Is there a separate teardown mark that connects this cap to one cylinder?"],
  face: ["Protect the fracture joint", "Are the original mating faces intact and traceable to the same rod?"],
  main: ["Identify the main cap’s saddle and direction", "Which service marks or photographs establish its original station and direction?"],
  shell: ["Keep each bearing half traceable to its journal", "Which journal and housing half did that shell come from?"],
  feed: ["Verify the shell against the oil feed", "Does the shell opening register with the feed in the housing at this position?"],
  piston: ["Record piston position and direction separately", "Which cylinder and engine reference end are shown in the teardown record?"],
};
type Context = { topic: Topic; part?: Part; unverified?: boolean };

function identify(text: string, previous?: Context): Context | undefined {
  const explicit = (Object.keys(parts) as Part[]).find(key => parts[key].test(text));
  const relevant = identity.test(text) || inventory.test(text) || missing.test(text);
  // A follow-up may only name the part, or describe its marks. Do not carry a
  // previous part into a new system or an independent measurement question.
  if (/\b(?:wheel bearing|cam(?:shaft)? caps?|valve cover|brake|tire)\b/i.test(text)) return;
  if (!explicit && block.test(text) && inventory.test(text)) return { topic: "index" };
  if (explicit === "piston" && !previous && !inventory.test(text)
    && !/\b(?:orient\w*|install\w*|remov\w*|mark\w*|arrow|notch|which way|face[sd]?|backwards|swapp?\w*|mixed)\b/i.test(text)) return;
  const part = explicit ?? (relevant ? previous?.part : undefined);
  if (!part || (!relevant && !(previous && explicit))) return;

  let topic: Topic = part;
  if (part === "rod") {
    if (/\b(?:fil(?:e|ing)|sand\w*|grind\w*|smooth\w*|abrasi\w*|ston(?:e|ing))\b/i.test(text)) topic = "face";
    else if (/\b(?:stamp\w*|manufacturing|size code|factory (?:mark|number)|grade)\b/i.test(text)) topic = "stamp";
  }
  if (part === "shell" && /\b(?:tang|lug|oil (?:feed|hole|passage)|grooved)\b/i.test(text)) topic = "feed";
  const loss = missing.exec(text);
  const reportedLoss = loss && !/\b(?:never|not|aren['’]t)\s*$/i.test(text.slice(0, loss.index));
  // Confirming a factory size code alone cannot recover identity. A restored
  // record needs to identify both the original location and the installed direction.
  const recovered = text.split(/[.!?;]/).filter(Boolean).length === 1 && /\b(?:photo(?:graph)?s?|teardown records?) (?:shows?|confirms?|identif(?:y|ies))\b/i.test(text)
    && /\b(?:cylinder|journal|saddle|station|original (?:rod|location))\b/i.test(text)
    && /\b(?:orientation|direction|which way)\b/i.test(text)
    && !/\?|\b(?:if|maybe|might|no|not|never|unknown|unsure|except|but|cannot|can't|can’t)\b/i.test(text);
  const unverified = Boolean(reportedLoss || (previous?.part === part && previous.unverified && !recovered));
  return { topic, part, unverified };
}

export function blockTeardownGuidance(reports: readonly string[]): ConsumerGuidance | undefined {
  let context: Context | undefined;
  for (const report of reports) context = identify(measurementQuestionStem(report), context);
  if (!context) return;
  const { topic, unverified } = context;
  const { source, relationship } = evidence[topic];
  const [title, question] = topics[topic];
  const hold = "Hold assembly until the original locations are verified from traceable marks, photographs or teardown records. If identification remains uncertain, use the manufacturer's service or replacement criteria. ";
  return { urgency: "UNDETERMINED", title: unverified ? "Verify the original location before assembly" : title,
    detail: (unverified ? hold : "") + relationship, question,
    sources: [{ label: source.publisher + " — " + source.revision, href: source.url }] };
}
