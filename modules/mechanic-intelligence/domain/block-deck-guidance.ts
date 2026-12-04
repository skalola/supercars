import type { ConsumerGuidance } from "./consumer-guidance";
import { blockDeckEvidence as evidence } from "./block-deck-evidence";
import { deckFlatnessFinding, limitLabel } from "./deck-flatness";
import { measurementQuestionStem, measurementRevision } from "./measurement-report";

type Topic = keyof typeof evidence;
const block = /\b(?:(?:cylinder|engine|short)[- ]block|block (?:deck|casting|wall|face|flatness|warpage|porosity))\b/;
const geometry = /\b(?:flat(?:ness)?|straight[- ]?edge|warp\w*|distortion|gap|feeler|blade)\b/;
const damage = /\b(?:groove|eroded|erosion|gouge\w*|scratch\w*|pit(?:ted|ting|s)?)\b/;
const material = /\b(?:resurfac\w*|machin(?:e|ed|ing)|skim\w*|cut depth|allowance)\b/;
const leak = /\b(?:porosity|crack\w*|pock[- ]?marks?|pinhole|coolant|antifreeze|jacket|dye|borescope)\b/;
const mixing = /\b(?:oil (?:in|into) (?:the )?coolant|coolant (?:in|into) (?:the )?(?:oil|sump)|mix(?:ed|ing)|oil cooler)\b/;
const wall = /\b(?:block wall|external|outside|residue|streak|down the side)\b/;
const unrelated = /\b(?:brake rotor|tire|wheel bearing|spark plug|valve lash|piston ring|(?:gallery|galley|core|cup|freeze|expansion)[- ]plug)\b/;
const headMeasurement = /\b(?:cylinder[- ]head|head deck)\b.*\b(?:measured|gap)\b/;
const prompts: Record<Topic, [string, string]> = {
  flatness: ["Check the cylinder block deck against its limit", "Which span and direction were checked?"],
  erosion: ["Locate the defect on the sealing land", "What is its measured depth and which sealing boundary does it cross?"],
  machining: ["Establish the remaining machining allowance", "What do the engine specification and prior machining records permit?"],
  liner: ["Verify the leak path at the liner and deck", "Was coolant dye traced to the liner-to-deck area under the prescribed test conditions?"],
  internal: ["Isolate the source of oil and coolant mixing", "Which shared fluid boundaries have been tested on this engine?"],
  external: ["Trace the first wet point on the casting", "Did fresh coolant emerge from the block wall itself, or track down from above?"],
};

export function blockDeckGuidance(reports: readonly string[]): ConsumerGuidance | undefined {
  let topic: Topic | undefined;
  let report = "";
  for (const raw of reports) {
    const text = measurementQuestionStem(raw).toLowerCase();
    if ((!topic && !block.test(text)) || unrelated.test(text) || (!block.test(text) && headMeasurement.test(text))) {
      topic = undefined;
      report = "";
      continue;
    }
    const revision = measurementRevision(text);
    const current = revision?.text ?? text;
    const previous: Topic | undefined = topic;
    if (material.test(current)) topic = "machining";
    else if (damage.test(current)) topic = "erosion";
    else if (leak.test(current) || (previous && mixing.test(current))) {
      if (mixing.test(current) || (previous === "internal" && !wall.test(current))) topic = "internal";
      else if (wall.test(current)) topic = "external";
      else topic = "liner";
    } else if (geometry.test(current) || (previous === "flatness" && limitLabel.test(current))
      || (/\bblock deck\b/.test(current) && /\b(?:inspect|check)\b/.test(current))) topic = "flatness";
    else topic = undefined;
    report = previous === "flatness" && topic === "flatness" && !revision ? report + ". " + current : current;
  }
  if (!topic) return;
  const entry = evidence[topic];
  const [title, question] = prompts[topic];
  const finding = topic === "flatness" ? deckFlatnessFinding(report, "block", entry.relationship) : { detail: entry.relationship, question };
  return { urgency: "UNDETERMINED", title, detail: finding.detail, question: finding.question,
    sources: [{ label: entry.source.publisher + " — " + entry.source.revision, href: entry.source.url }] };
}
