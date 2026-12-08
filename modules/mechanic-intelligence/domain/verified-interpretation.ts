import type { KnowledgePassage } from "./cognitive-contract";
import { applyCognitiveSelection } from "./cognitive-investigation";
import { planChoices } from "./engineering-plan-options";
import { asksForManualExplanation, manualInquiryKind } from "./manual-grounding";
import { operatingPrincipleSubject } from "./operating-principle-index";
import { workshopTheorySubject } from "./workshop-relationship-index";
import { measurementSample, separateSamples } from "./measurement-sample";

export function verifiedInterpretation(
  turns: readonly string[],
  passages: readonly KnowledgePassage[],
  audience: "OWNER" | "SHOP",
) {
  if (turns.length !== 1) return null;
  const text = turns[0];
  const common = { method: "none", facts: [], contradiction: "none" };
  const kind = manualInquiryKind(text);
  const explanation = asksForManualExplanation(kind);
  if (explanation || kind === "IDENTIFICATION") {
    const subjects = [operatingPrincipleSubject(text), workshopTheorySubject(text)].filter(Boolean);
    // Only an authorized, edition-bearing assertion from this inquiry is eligible.
    // A diagnostic cause, a repair instruction or an arbitrary semantic hit cannot answer a theory inquiry.
    const eligible = passages.flatMap((p, i) => {
      const coverage = p.groundedObjective;
      const proven = coverage && coverage.sourceRevision === p.sourceRevision &&
        p.assertionIds?.includes(coverage.assertionId) && coverage.coveredResults.length > 0;
      return p.assertionIds?.length &&
      p.sourceRevision &&
      p.relation &&
      (proven || (explanation && subjects.includes(p.relation.subject))) &&
      // An identity alone cannot complete a second, causal objective.
      (!/\b(?:where (?:does|did|would).+come from|how (?:does|did).+(?:form|originate))\b/i.test(text) ||
        /\b(?:from|by|because|causes?|produces?|forms?|condens\w*)\b/i.test(p.text)) &&
      ["PRODUCES", "DEPENDS_ON"].includes(p.relation.predicate)
        ? [i]
        : [];
    });
    if (eligible.length === 1)
      return applyCognitiveSelection(
        turns,
        { ...common, calculation: "none", passage: "e" + eligible[0] },
        passages,
        audience,
      );
  }
  const { choices, readings, spans, comparison } = planChoices(turns, audience);
  if (comparison) {
    const step = comparison.steps[0];
    return applyCognitiveSelection(turns, {...common, calculation:[step.op,...step.args].join(" "),passage:"none"}, passages, audience);
  }
  const question = spans.at(-1)?.text ?? "";
  // A uniquely bound equation can answer an explicitly quantitative request.
  // Require the physical premise in the report as well as a validated choice.
  const report = spans.slice(0, -1).map(span => span.text).join(" ");
  if (readings.length === 2 && !/\b(?:safe|diagnos\w*|fault|replace|cause|limit|but|uncertain|maybe|unknown|not|if)\b/i.test(text)) {
    const relation = /\binput (?:revolutions|turns)\b[^?!.]*(?:per|for|to) (?:one|a single|each) output\b/i.test(question) ? "ratio"
      : /\b(?:how fast|surface speed|tangential speed|rim speed)\b/i.test(question)
        && /\b(?:rim|surface|circumference)\b/i.test(question) && /\bdiameter\b/i.test(report) ? "surface_speed"
      : /\b(?:what|how much) (?:net |hydraulic |fluid )*force\b/i.test(question)
        && /\beffective area\b/i.test(report) && /\b(?:differential pressure|pressure difference|across (?:its|the|both) (?:two )?faces[^.!?;]*?difference|pressure drop)\b/i.test(report)
        && /\b(?:disregard\w*|neglect\w*|ignor\w*|without) friction\b/i.test(text) ? "hydraulic_force"
      : undefined;
    if (relation) {
      const operations = choices.filter(choice => choice.startsWith(relation + " "));
      if (operations.length === 1)
        return applyCognitiveSelection(turns, {...common, calculation:operations[0], passage:"none"}, passages, audience);
    }
  }
  if (
    readings.length !== 2 ||
    !/\b(?:meet|exceed|within|above|below|pass|fail)\b/i.test(question) ||
    /\b(?:fault|cause|replace|safe|repair|diagnos\w*|which part|why)\b/i.test(question) ||
    /\b(?:uncertain|unknown|unsure|disagree\w*|conflict\w*|wrong|different|unrelated|another|cold|hot|earlier|yesterday|suspect|might|incorrect)\b/i.test(
      text,
    )
  )
    return null;
  const bounds = choices.filter((c) => /^(?:min_limit|max_limit) /.test(c));
  if (bounds.length !== 1) return null;
  const [a, b] = readings.map((q) => measurementSample(turns, q));
  if (
    separateSamples(a, b) ||
    (a.numberedSite && b.numberedSite && a.numberedSite !== b.numberedSite) ||
    (a.bank && b.bank && a.bank !== b.bank) ||
    (a.shaft && b.shaft && a.shaft !== b.shaft)
  )
    return null;
  // Two dimensional peers can still belong to different components. Require a shared location or an unqualified supplied bound.
  const referenceId = bounds[0].split(" ")[2];
  const reference = readings.find((q) => q.id === referenceId)!;
  const source = spans.find((s) => s.start <= reference.start && reference.end <= s.start + s.text.length);
  const sites = (value: string) =>
    value.match(/\b(?:left|right|front|rear|inlet|outlet|feed|return)\b/gi)?.map((v) => v.toLowerCase()) ??
    [];
  const other = readings.find((q) => q.id !== referenceId)!;
  const observation = spans.find((s) => s.start <= other.start && other.end <= s.start + s.text.length);
  if (!source || !observation) return null;
  const referenceSites = sites(source.text),
    measuredSites = sites(observation.text);
  if (referenceSites.some((site) => !measuredSites.includes(site))) return null;
  if (
    !(
      /\b(?:same|this) (?:test|port|point|component|circuit|reading|measurement)\b/i.test(source.text) ||
      (/^\s*(?:the )?(?:supplied|specified|applicable) (?:minimum|maximum|(?:upper|lower) limit)(?: is| of|:)?\s/i.test(
        source.text,
      ) &&
        /^\s*[.!]?\s*$/.test(source.text.slice(reference.end - source.start)))
    )
  )
    return null;
  return applyCognitiveSelection(
    turns,
    { ...common, calculation: bounds[0], passage: "none" },
    passages,
    audience,
  );
}
