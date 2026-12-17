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
  const drainOrigin = /\b(?:drain|drainage|drips)\b/.test(words) && /\b(?:liquid|fluid|water|condensate)\b/.test(words) && /\b(?:origin|originate|come from|forms?|source)\b/.test(words);
  const condensation = refrigeration && (drainOrigin || ( /\b(?:humid|humidity|moisture|condensation|condenses)\b/.test(words)
    && /\b(?:drip|drips|dripping|droplets|water|cold fins|condenses|condensation|condensate)\b/.test(words)));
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

// Resolve a proposed physical outcome separately from its upstream calculation.
// A partial name is only a candidate: the response must state its applicability.
export function outcomeSubject(claim: string, report: string) {
  const words = (line: string) => " " + line.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() + " ";
  const proposed = words(claim);
  const context = words(report);
  const hits = edition.filter(record => {
    if (record.search.excluded.some(term => context.includes(" " + term + " "))) return false;
    const name = record.subject.split("-").at(-1)!;
    return proposed.includes(" " + name + " ");
  });
  return hits.length === 1 ? {subject:"principle:" + hits[0].subject, object:"function:" + hits[0].function} : undefined;
}

// Graph component names are full canonical phrases. This lookup is independent
// of the bundled edition so newly published functions can serve an existing agent.
export function proposedComponentNodes(claim:string) {
  const stop = new Set("a an the this that in into of on and or but is are was were can will does did at its not never with to has have".split(" "));
  const words = claim.toLowerCase().match(/[a-z][a-z0-9-]*/g) ?? [];
  const nodes = new Set<string>();
  for (let start=0;start<words.length && nodes.size<36;start++) {
    const name:string[]=[];
    for (const word of words.slice(start,start+4)) {
      if (stop.has(word)) break;
      name.push(word);
      if (nodes.size<36) nodes.add("component:"+name.join("-"));
    }
  }
  return [...nodes];
}
