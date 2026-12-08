import type { applyCognitiveSelection } from "./cognitive-investigation";
import type { ConsumerGuidance } from "./consumer-guidance";
type Plan = NonNullable<ReturnType<typeof applyCognitiveSelection>>;

export function presentEngineeringInquiry(
  plan: Plan,
  urgency: ConsumerGuidance["urgency"],
  turns: readonly string[],
) {
  const background = plan.selected
    .filter((p) => !plan.linked || p.relation?.predicate === "CAN_CAUSE")
    .map(
      (p) =>
        (p.relation?.predicate === "CAN_CAUSE"
          ? "Possible cause from published evidence: "
          : "Technical background: ") + p.text,
    );
  const detail =
    [
      plan.conflict && "The reports conflict. Confirm which observation applies to this operating condition.",
      plan.conditional && "Possible explanation: " + plan.conditional,
      plan.prediction?.text,
      plan.conditionalRepair,
      ...background,
    ]
      .filter(Boolean)
      .join(" ") || plan.calculations.map((c) => c.assumption).join(" ");
  const needsNextCheck = !plan.conflict && plan.calculations.length > 0 && !plan.check &&
    /\b(?:what (?:should (?:I|we) (?:test|check)|(?:to )?(?:test|check) next)|next (?:test|check)|how (?:can|do|would) (?:I|we) (?:distinguish|isolate|localize))\b/i.test(turns.at(-1) ?? "");
  const guidance: ConsumerGuidance = {
    urgency,
    title: plan.conflict ? "Reconcile the reported observations" : plan.finding || "What the observations suggest",
    detail: needsNextCheck ? detail + " The measurement alone does not locate the fault." : detail,
    ...(needsNextCheck && { question: "Which points did you measure and under what operating condition?" }),
    nextChecks: plan.check && !plan.conflict ? [plan.check] : undefined,
    sources: [
      ...plan.selected.map((p) => p.source),
      ...(plan.methodSource ? [{ label: "Technical reference", href: plan.methodSource }] : []),
    ],
  };
  const trace = {
    revision: plan.revision,
    method: plan.method,
    prediction: plan.prediction?.id ?? null,
    link: plan.linked ?? null,
    hypothesis: plan.conditional ?? null,
    recommendedCheck: plan.linked ? null : (plan.check ?? null),
    calculations: plan.calculations,
    knowledge: plan.selected.flatMap((p) => p.assertionIds ?? []),
    observedFacts: plan.facts.length,
    quantities: plan.observations.map(({ id, turn, start, end, value, unit, unitInherited, seriesPosition, spreadLimit }) => ({
      id,
      turn,
      start,
      end,
      value,
      unit,
      unitInherited: !!unitInherited,
      ...(seriesPosition && { seriesPosition }),
      ...(spreadLimit && { spreadLimit }),
    })),
    facts: plan.facts.map((f) => {
      const start = turns[f.turn].indexOf(f.quote);
      return { kind: f.kind, turn: f.turn, start, end: start + f.quote.length, origin: "REPORTED" };
    }),
    contradiction: plan.conflict,
  };
  return { guidance, trace };
}

// A validated explanation may supplement an existing diagnostic check. The original check
// retains its safety and scope; linked repair suggestions never replace it.
export function preserveDiagnosticCheck(guidance: ConsumerGuidance, presented: ConsumerGuidance,
  selected: Plan["selected"], hasCalculation: boolean): ConsumerGuidance {
  if (!guidance.nextTest && !guidance.equivalentAnswers?.length) return presented;
  const background = selected.filter(p => p.relation && ["PRODUCES","DEPENDS_ON"].includes(p.relation.predicate));
  const sources = [...(guidance.sources ?? []), ...background.map(p=>p.source)];
  return {...guidance, detail: [...new Set([hasCalculation ? presented.title : undefined, guidance.detail,
    ...background.map(p=>p.text)].filter(Boolean))].join(" "),
    sources:[...new Map(sources.map(s=>[s.href,s])).values()]};
}

// Preserve an independently established diagnostic check when another operation
// resolves a quantity in the same inquiry. Keep the calculation assumptions visible.
export function combineEngineeringCheck(quantity: ConsumerGuidance, diagnostic: ConsumerGuidance): ConsumerGuidance {
  if (!diagnostic.nextTest && !diagnostic.equivalentAnswers?.length && !diagnostic.serviceDecision) return quantity;
  return {
    ...diagnostic,
    title: quantity.title,
    detail: [...new Set([quantity.detail, diagnostic.title, diagnostic.detail].filter(Boolean))].join(" "),
    sources: [...new Map([...quantity.sources, ...diagnostic.sources].map(source => [source.href, source])).values()],
  };
}
