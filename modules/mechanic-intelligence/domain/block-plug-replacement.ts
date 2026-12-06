import { convertWorkshopLength } from "./workshop-units";
import type { ConsumerGuidance } from "./consumer-guidance";
import { blockPlugEvidence as evidence } from "./block-plug-replacement-evidence";
import { engineInstallationEvidence } from "./engine-installation-evidence";
import { measurementQuestionStem, measurementRevision } from "./measurement-report";

export const plugOpening = /\b(?:gall?ery|galley|oil passage|water[- ]jacket|core|freeze|expansion|cup)[- ](?:cup[- ])?plugs?\b/;
const other = /\b(?:head|rocker|oil pan|drain plug|spark plug|transmission|gearbox|fuel rail|radiator|brake|tires?|tyres?|(?:another|other|different) (?:engine|plug))\b/;
const service = /\b(?:replac\w*|install\w*|press(?:ed|ing)?|fit(?:ting)?|seat(?:ing)?|driver|remov\w*|extract\w*|fell in(?:to)?|recess|flush|depth|deep|seal(?:ant|er)|oversize|protrusion|projection|tapping|tapped|threaded)\b/;
const follow = /\b(?:coolant|oil|cup|disc|threaded|press[- ]fit|jacket|bore|boss|fell|inside|removed|removal|extract\w*|goug\w*|pitt\w*|chips?|debris|sealant|sealer|rim|recess|depth|flywheel|clearance|projection|leak test|verify|check for leaks|drive plate)\b/;
const oil = /\b(?:oil|gall?ery|galley)\b/;
const coolant = /\b(?:coolant|antifreeze|water[- ]jacket)\b/;

const entries = { ...evidence, oilCheck: engineInstallationEvidence.level };
type Topic = keyof typeof entries;
const prompts: Record<Topic, [string, string]> = {
  design: ["Identify the opening and its replacement plug", "Does it close a coolant passage or an oil passage, and is the plug pressed or threaded?"],
  removal: ["Recover the old plug and inspect the opening", "Is the old plug fully accounted for, and what condition is the bore in?"],
  sealer: ["Check the sealing instructions for this fit", "Which plug design and bore does the engine procedure specify?"],
  bore: ["Inspect the plug bore before selecting the repair", "Is the damage across the sealing surface, and what bore condition does the engine procedure permit?"],
  cup: ["Seat the cup with the specified driver", "Which surface sets the installation depth for this opening?"],
  recess: ["Measure the pressed plug’s recess", "Which engine and plug location are you measuring, and what recess is specified?"],
  chips: ["Keep machining debris out of the oil gallery", "Does the procedure identify the barrier and require its removal before the closure goes in?"],
  projection: ["Check the threaded plug’s highest point", "What are the four heights above the boss, in order, with units?"],
  coolant: ["Verify the water-jacket plug seal", "Where did fresh coolant first appear during the specified test?"],
  oilCheck: ["Verify the oil gallery repair", "Did oil pressure respond as specified and did fresh oil appear at the cleaned repair?"],
};

function matchingToyota(report: string) {
  const years = report.match(/\b(?:19|20)\d{2}\b/g) ?? [];
  return years.length > 0 && years.every(year => Number(year) >= 2009 && Number(year) <= 2017)
    && /\bcorolla\b/.test(report) && /\b2zr-f(?:a)?e\b/.test(report)
    && /\brear\b/.test(report) && /\boil (?:gallery|galley)\b/.test(report)
    && !/\b(?:if|maybe|different|unsure|not|or|hypothetical|dd15|hybrid|swap\w*|water[- ]jacket|coolant|press[- ]fit|instead)\b/.test(report);
}

function projectionFinding(report: string) {
  const revised = measurementRevision(report)?.text ?? report;
  const clauses = revised.split(/[;\n]|\.(?=\s|$)/).map(clause => clause.trim().replace(/^:\s*/, "")).filter(Boolean);
  const measurements = clauses.filter(clause => /\bheight/i.test(clause));
  if (measurements.length !== 1 || measurements[0] !== clauses.at(-1)) return;
  const sample = /^heights? above (?:the )?boss\s*:\s*((?:\d*\.?\d+\s*,\s*){3}\d*\.?\d+)\s*(mm|inches|inch|in)\.?$/.exec(measurements[0]);
  if (!sample) return;
  const highest = Math.max(...sample[1].split(",").map(Number));
  const mm = Number((convertWorkshopLength(highest, sample[2] === "mm" ? "mm" : "in")).toFixed(8));
  if (!Number.isFinite(mm)) return;
  return mm > 1 ? `The highest point at ${mm} mm exceeds the bulletin’s 1 mm maximum. Resolve the clearance before reassembly.`
    : `The highest point at ${mm} mm meets the bulletin’s 1 mm maximum. This checks projection only.`;
}

export function blockPlugReplacement(reports: readonly string[]): ConsumerGuidance | undefined {
  let context = "";
  let latest = "";
  for (const raw of reports) {
    latest = measurementQuestionStem(raw).trim().toLowerCase();
    if (other.test(latest)) context = "";
    else if (plugOpening.test(latest) && service.test(latest)) context = latest;
    else if (context && follow.test(latest)) context += ". " + latest;
    else context = "";
  }
  if (!context) return;
  const matched = matchingToyota(context);
  // Conversion is location-specific. Leave unmatched conversion requests to the
  // existing gallery repair guidance, including Detroit's explicit prohibition.
  if (!matched && /\b(?:tap(?:ping)?|drill(?:ing)?|convert|conversion|threaded repair)\b/.test(context)) return;
  let topic: Topic = "design";
  if (/\b(?:gouge\w*|pitt\w*|corrod\w*|damaged bore|oversize)\b/.test(latest)) topic = "bore";
  else if (/\b(?:chips?|shavings|debris|temporary (?:plug|barrier))\b/.test(latest) && oil.test(context)) topic = "chips";
  else if (/\b(?:leak test|pressure test|verify|check for leaks|after installation)\b/.test(latest)) {
    if (coolant.test(context) && !oil.test(context)) topic = "coolant";
    else if (oil.test(context) && !coolant.test(context)) topic = "oilCheck";
  } else if (/\b(?:fell (?:in|into)|dropped (?:in|into)|extract\w*|remov(?:al|e|ing))\b/.test(latest)) topic = "removal";
  else if (/\b(?:sealant|sealer|retaining compound)\b/.test(latest)) topic = "sealer";
  else if (matched) topic = "projection";
  else if (oil.test(context) && /\b(?:cup|pressed|press[- ]fit)\b/.test(context) && /\b(?:depth|deep|recess|flush|sealant|sealer)\b/.test(latest)) topic = "recess";
  else if (/\b(?:cup|press[- ]fit cup)\b/.test(context) && !/\bthreaded\b/.test(context)) topic = "cup";
  const entry = entries[topic];
  const [title, question] = prompts[topic];
  const finding = topic === "projection" ? projectionFinding(latest) : undefined;
  const detail = topic === "oilCheck"
    ? "Remove residual oil and verify the engine oil level. If the lubrication circuit was emptied during overhaul, use the specified priming and oil pressure checks before first start. Inspect the plug area for a fresh leak under the prescribed conditions."
    : entry.relationship;
  const sources = topic === "oilCheck" ? [entry.source, evidence.projection.source] : [entry.source];
  return { urgency: "UNDETERMINED", title, detail: finding ? finding + " " + detail : detail, question: finding ? undefined : question,
    sources: sources.map(source => ({ label: source.publisher + " — " + source.revision, href: source.url })) };
}
