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
  const hits = edition.filter(
    ({ search }) =>
      !search.excluded.some(contains) && (covers(search.features) || (namedFunction && covers(search.named))),
  );
  if (hits.length === 1) return "principle:" + hits[0].subject;
}
