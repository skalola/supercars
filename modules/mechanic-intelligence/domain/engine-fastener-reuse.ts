import { convertWorkshopLength } from "./workshop-units";
import type { ConsumerGuidance } from "./consumer-guidance";
import { detroitMainCapMaxMm, fastenerReuseEvidence as evidence } from "./engine-fastener-reuse-evidence";
import { connector, numeral, reading } from "./measurement-quantity";
import { measurementQuestionStem, measurementRevision } from "./measurement-report";

type Topic = keyof typeof evidence;
const rod = /\b(?:(?:connecting |con[- ]?)?rod|big[- ]end)(?: bearing)?(?: cap)?[- ](?:bolt|fastener)s?\b/;
const main = /\bmain(?: bearing)?(?: cap)?[- ](?:bolt|fastener)s?\b/;
const engine = /\b(?:engine|short[- ]block|bottom[- ]end) (?:bolts?|fasteners?)\b/;
const reuse = /\b(?:re[- ]?us\w*|single[- ]use|one[- ]time|tty|torque[- ]to[- ]yield|angl\w*|inspect\w*|replac\w*|stretch\w*|elongat\w*|used|free length|unloaded length|gall\w*|corro\w*)\b/;
const continuation = /\b(?:dd1[356]|vk56|qx(?:56|80)|arp|procedure|manual|free length|unloaded length|installed length|loaded length|threads?|stretch|length limit|one[- ]time|single[- ]use|replace|gall\w*|corro\w*)\b/;
const other = /\b(?:head bolt|wheel bolt|lug nut|brakes?|tires?|tyres?|(?:other|another|different|second|next) (?:bolt|rod|engine))s?\b/;
const lengthUnit = String.raw`(mm|millimet(?:er|re)s?|in|inch(?:es)?)`;
const removedLength = new RegExp(String.raw`^(?:(?:measured length|current free length|removed bolt length)${connector})?(${numeral})\s*${lengthUnit}[.]?$`);
const lengthReport = new RegExp(String.raw`^(original|current) (?:free|unloaded) length${connector}(${numeral})\s*${lengthUnit}$`);
const damageConfirmed = /\b(?:threads? (?:are |is )?(?:galled|corroded)|(?:has|have|found) (?:galled|corroded) threads?)\b/;
const affirmative = (text: string) => !/\?|\b(?:if|maybe|no|not|never|possibly|might|without|unsure|or)\b|n['’]t\b/.test(text);
const identifiedArp = /\barp (?:[\w-]+ )?(?:(?:connecting |con[- ]?)?rod|big[- ]end)(?: bearing)?(?: cap)?[- ](?:bolt|fastener)s?\b|\b(?:bolts? (?:are|is) (?:from )?arp|(?:using|installed) arp bolts?)\b/;
const markedSingleUse = /^(?:it is|they are|these are|the bolts? (?:is|are)) (?:single[- ]use|one[- ]time[- ]use|torque[- ]to[- ]yield)[.!]?$/;
const mandatoryReplacement = /^(?:the |my )?(?:matched |service |factory )?(?:procedure|manual|instructions?) (?:says?|requires?|specif(?:y|ies)) (?:to )?(?:always replace(?: (?:it|them|the bolts?))?|(?:use |install )?new bolts?|single[- ]use|one[- ]time use|do not reuse)[.!]?$/;
const replacementGrowthInches = 0.001;

function permanentSet(reports: readonly string[]) {
  const values = new Map<string, number>();
  const question = "What are the original and current unloaded lengths of the same bolt, with units?";
  for (const report of reports) {
    const revision = measurementRevision(report);
    if (revision) values.clear();
    for (const clause of (revision?.text ?? report).split(/[;\n]|\.(?=\s|$)/)) {
      if (!/\b(?:free|unloaded) length\b/.test(clause)) continue;
      const hit = lengthReport.exec(clause.trim());
      if (!hit || values.has(hit[1])) return { question };
      const length = reading(hit[2], hit[3]);
      if (!Number.isFinite(length.value) || length.value <= 0) return { question };
      values.set(hit[1], convertWorkshopLength(length.value, length.unit === "in" ? "in" : "mm", "in"));
    }
  }
  const original = values.get("original"), current = values.get("current");
  if (original === undefined || current === undefined) return { question: original === undefined ? question : "What is the current free length of that same bolt after removal?" };
  const growth = Number((current - original).toFixed(9));
  if (growth < 0) return { question: "The second reading is shorter. Can you confirm the bolt, units and unloaded measuring points?" };
  return { detail: growth >= replacementGrowthInches
    ? `Permanent growth is ${growth} in. Replace this bolt under ARP’s criterion.`
    : `Permanent growth is ${growth} in, below ARP’s replacement criterion. Check condition and installation history before deciding on reuse.` };
}

function detroitLengthFinding(report: string, lastTurn: string) {
  const engines = new Set(report.match(/\bdd1[356]\b/g));
  const sample = removedLength.exec(lastTurn);
  const confirmedOE = /\b(?:stock|oe|oem|original[- ]equipment)\b/.test(report)
    && !/\b(?:maybe|if|or|not|unknown|unsure|aftermarket|other|another)\b/.test(report);
  if (!sample || !confirmedOE || engines.size !== 1) return "";
  const model = [...engines][0] as keyof typeof detroitMainCapMaxMm;
  const limit = detroitMainCapMaxMm[model];
  const length = reading(sample[1], sample[2]);
  const mm = Number((convertWorkshopLength(length.value, length.unit === "in" ? "in" : "mm")).toFixed(9));
  if (!Number.isFinite(mm) || mm <= 0) return "";
  return mm > limit ? `At ${mm} mm this bolt exceeds the ${model.toUpperCase()} maximum of ${limit} mm. Replace it.`
    : `At ${mm} mm this bolt meets the ${model.toUpperCase()} maximum-length check of ${limit} mm. Confirm the rest of the inspection before reuse.`;
}

export function engineFastenerReuse(reports: readonly string[]): ConsumerGuidance | undefined {
  let context: string[] = [];
  for (const raw of reports) {
    const turn = measurementQuestionStem(raw).toLowerCase().trim();
    const explicit = engine.test(turn) || main.test(turn) || rod.test(turn);
    if (other.test(turn)) context = [];
    else if (explicit && (reuse.test(turn) || context.length)) context = [turn];
    else if (context.length && (continuation.test(turn) || removedLength.test(turn))) context.push(turn);
    else context = [];
  }
  if (!context.length) return;
  const report = context.join(". ");
  const isRod = rod.test(report), isMain = main.test(report);
  let topic: Topic = "policy";
  let title = "Identify the fastener’s reuse rule";
  let question: string | undefined = "Which engine, joint or location, and fastener manufacturer are you checking?";
  let detail = "";
  const uncertainIdentity = /\b(?:if|maybe|possibly|unsure|either|another|different|not|isn['’]t|unknown)\b.*\b(?:arp|dd1[356]|vk56|qx80|qx56)\b/.test(report);
  if (context.some(turn => mandatoryReplacement.test(turn) || markedSingleUse.test(turn))) {
    title = "Follow the replacement instruction for this joint";
    detail = "The procedure you identified calls for new hardware. A dimension inside its limit cannot qualify the removed bolt for reuse.";
    question = "Does that procedure require replacing any companion bolts on the same joint?";
  } else if (!uncertainIdentity && isRod !== isMain) {
    if (isRod && (identifiedArp.test(report) || context.some(turn => /^arp[.!]?$/.test(turn)))) {
      topic = "permanent";
      title = "Check permanent stretch on the removed rod bolt";
      const result = permanentSet(context);
      question = result.question;
      detail = result.detail ?? "";
      if (context.some(turn => turn.split(/[.!;]/).some(clause => affirmative(clause) && damageConfirmed.test(clause)))) {
        topic = "damage";
        title = "Replace the damaged ARP bolt";
        question = "Do the mating threads also show damage?";
        detail = "";
      }
    } else if (!/\b(?:aftermarket|arp)\b/.test(report) && /\bdd1[356]\b/.test(report)) {
      topic = isRod ? "rod" : "main";
      title = isRod ? "Check the Detroit rod-cap replacement requirement" : "Check the Detroit main-cap bolt length";
      question = isRod ? undefined : "What is the removed bolt length, and is this the original-equipment fastener?";
      if (isMain) {
        detail = detroitLengthFinding(report, context.at(-1)!);
        if (detail) question = undefined;
      }
    } else if (isRod && /\b(?:vk56|qx56|qx80|itb20-019)\b/.test(report)) {
      topic = "servicePart";
      title = "Identify the VK56 rod bolt revision";
      question = "Which vehicle year and bolt type do you have?";
    }
  }
  const entry = evidence[topic];
  return { urgency: "UNDETERMINED", title, question, detail: [detail, entry.relationship].filter(Boolean).join(" "),
    sources: [{ label: entry.source.publisher + " — " + entry.source.revision, href: entry.source.url }] };
}
