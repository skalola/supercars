import edition from "@/data/mechanic-manuals/civilian-principles-v1.json";
import { asksForManualExplanation, manualInquiryKind } from "./manual-grounding";

// Facets nominate a graph subject. The database separately enforces publication, conflicts and live grants.
export function operatingPrincipleSubject(inquiry: string) {
  const kind = manualInquiryKind(inquiry);
  if (kind !== "IDENTIFICATION" && !asksForManualExplanation(kind)) return;
  // These affirmative definitions cannot decide exclusions, comparisons or repair choices.
  if (/\b(?:not|never|except|neither|unlike|versus|vs|instead of|rather than)\b/i.test(inquiry)) return;
  const words =
    " " +
    inquiry
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim() +
    " ";
  const contains = (phrase: string) => words.includes(" " + phrase + " ");
  const covers = (groups: string[][]) => groups.every((group) => group.some(contains));
  const namedFunction = /\b(?:function|role|purpose|work|works)\b|\bwhat does .+ do\b/i.test(inquiry);
  // Use the terminology of the published explanatory statement as a second
  // retrieval surface. Bind the named system to an observed physical process;
  // a term such as "water", "pressure" or "cold" by itself is ambiguous.
  const refrigeration = /\b(?:a c|ac|air conditioning|air conditioner|refrigerant|evaporator)\b/.test(words);
  const condensation = refrigeration && /\b(?:humid|humidity|moisture|condensation|condenses)\b/.test(words)
    && /\b(?:drip|drips|dripping|droplets|water|cold fins|condenses|condensation|condensate)\b/.test(words);
  const compression = refrigeration && /\bcompressor\b/.test(words) && /\bpressure\b/.test(words)
    && /\b(?:suction|discharge|outlet|inlet|vapor|vapour)\b/.test(words);
  const coolantControl = /\bthermostat\b/.test(words) && /\b(?:radiator|coolant|cooling system)\b/.test(words)
    && /\b(?:closes|closed|shut|opens|opening)\b/.test(words);
  const processes = new Set([...(condensation ? ["evaporator"] : []), ...(compression ? ["refrigerant-compressor"] : []),
    ...(coolantControl ? ["coolant-thermostat"] : [])]);
  const hits = edition.filter(
    ({ subject, search }) =>
      !search.excluded.some(contains) && (processes.has(subject) || covers(search.features) || (namedFunction && covers(search.named))),
  );
  if (hits.length === 1) return "principle:" + hits[0].subject;
}
