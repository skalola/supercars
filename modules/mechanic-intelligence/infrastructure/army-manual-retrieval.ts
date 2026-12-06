import snapshot from "@/data/mechanic-manuals/tm-9-8000.json";
import { manualInputOutputAnswer, manualInquiryKind, type ManualPassage } from "../domain/manual-grounding";

export const ARMY_MANUAL_URL = "https://www.radionerds.com/images/e/ea/TM_9-8000_PRINCIPLES_OF_AUTOMOTIVE_VEHICLES.pdf";
const stop = new Set("the and for but any its our your his her how why can are not had has did about after allow also are because before both car could does during each engine's explain figure from function have into manual might more most operated other part purpose role should some system systems than that their them then there these they this through under used uses using vehicle vehicles what when where which while will with without work works would".split(" "));

function terms(text: string) {
  return (text.toLowerCase().match(/[a-z]+/g) ?? []).filter(t => t.length >= 3 && !stop.has(t))
    .map(t => t.length > 4 && t.endsWith("s") ? t.slice(0, -1) : t);
}

function pairs(words: readonly string[]) {
  return words.slice(1).map((word, i) => words[i] + " " + word);
}

const rows = snapshot.map(row => {
  const [page, section, heading, text] = row as [number, string, string, string];
  const words = terms(text);
  return { page, section, heading, text, titleTerms: new Set(terms(heading)), words: new Set(words),
    phrases: new Set([...pairs(terms(heading)), ...pairs(words)]) };
});
const frequencies = new Map<string, number>();
for (const row of rows) for (const word of new Set([...row.titleTerms, ...row.words])) {
  frequencies.set(word, (frequencies.get(word) ?? 0) + 1);
}

export function findArmyManualPassage(inquiry: string): ManualPassage | null {
  const kind = manualInquiryKind(inquiry, false);
  if (!kind || kind === "WORKSHOP_COMPARISON") return null;
  const subject = kind === "THEORY" ? inquiry.toLowerCase()
    .replace(/^.*?\b(?:purpose|function|role) of\s+|^.*?\b(?:what|how) (?:is|are|do|does)\s+|^explain (?:how|why)\s+/, "")
    .split(/\b(?:do|work|when|while|during|in an?|on an?)\b/)[0] : inquiry;
  const ordered = terms(subject);
  const query = [...new Set(ordered)];
  if (!query.length) return null;
  const subjectPhrase = query.join(" ");
  const queryPairs = [...new Set(pairs(ordered))];
  const weighted = query.map(word => ({ word, weight: Math.log((rows.length + 1) / (1 + (frequencies.get(word) ?? 0))) }));
  let best: typeof rows[number] | undefined;
  let high = 0;
  for (const row of rows) {
    // A design variant cannot stand in for the unspecified component.
    const qualifiers = row.heading.toLowerCase().match(/no-sp[iIl]n|differential lock|limited[- ]slip|brushless|diesel|diaphragm|lockup|hydropneumatic|multifuel/g) ?? [];
    if (/\bopen differential\b/i.test(inquiry) && /\b(?:lock(?:ed|ing|s)?|sprag|no-sp[il]n)\b/i.test(row.heading + " " + row.text)) continue;
    if (qualifiers.some(term => !inquiry.toLowerCase().includes(term))) continue;
    let score = 0, titleHits = 0, textHits = 0;
    for (const { word, weight } of weighted) {
      if (row.titleTerms.has(word)) { titleHits++; score += weight; }
      if (row.words.has(word)) { textHits++; score += weight * 2; }
    }
    if (!textHits) continue;
    if (kind === "OPERATING_PRINCIPLE" || kind === "INPUT_OUTPUT") {
      const sharedPairs = queryPairs.filter(pair => row.phrases.has(pair)).length;
      // An operating question may describe the object in the stem and ask about
      // its behavior later. A lone common term is insufficient for an answer.
      if (textHits < 2 || (!sharedPairs && (!titleHits || textHits < 3))) continue;
      score += 4 * sharedPairs;
    }
    const subjectInText = query.every(word => row.words.has(word));
    const subjectInHeading = query.every(word => row.titleTerms.has(word));
    if (kind === "THEORY" && !(subjectInText || subjectInHeading)) continue;
    if (kind === "THEORY" && query.length === 1 && !titleHits && !new RegExp("^([Tt]he |[Aa]n? )?" + query[0] + "s?\\b").test(row.text)) continue;
    // Case background needs a stronger connection than a term such as "pump" alone.
    if (kind === "CONTEXT" && (textHits < 3 || titleHits < 2)) continue;

    if (/\b(?:allows?|transmits?|converts?|provides?|prevents?|absorbs?|consists?|controls?|reduces?|maintains?|increases?|forces?|circulates?|is used to)\b/i.test(row.text)) score += 2;
    if (kind === "THEORY") {
      const definition = /(?:purpose|function|role) of .{1,60} is to| (?:is|are) (?:designed|used) to| to (?:convert|reduce|increase|permit|allow|prevent|provide|dampen)|makes it possible to/i.test(row.text);
      if (definition && subjectInText && !/\bof (?:it|this|that) is to/i.test(row.text)) score += 12;
      if (row.text.toLowerCase().includes(subject.replace(/^(?:an? |the )/, "").trim().replace(/\?$/, ""))) score += 4;
      const first = terms(row.text.split(".")[0]).join(" ");
      if (first.startsWith(subjectPhrase + " ")) score += 24;
      if (first.includes(subjectPhrase)) score += 5;
      if (subjectInHeading && row.titleTerms.size === query.length) score += 10;
      if (titleHits === row.titleTerms.size && titleHits === query.length) score += 4;
    }
    if (score <= high) continue;
    if (kind === "INPUT_OUTPUT" && !manualInputOutputAnswer(inquiry, row.text)) continue;
    high = score;
    best = row;
  }
  if (!best) return null;
  return { heading: best.heading, text: best.text, source: {
    label: `TM 9-8000 (1985, Change 1), §${best.section}, PDF p. ${best.page}`,
    href: ARMY_MANUAL_URL + "#page=" + best.page,
  } };
}
