import type { prepareCognitiveSelection } from "./cognitive-investigation";

const findings = [
  "ENGINEERING_RESULT",
  "CONCEPTUAL_EXPLANATION",
  "CAUSAL_HYPOTHESIS",
  "MISSING_PHYSICAL_EVIDENCE",
  "NO_APPLICABLE_RELATIONSHIP",
  "UNRESOLVED",
] as const;

type Finding = (typeof findings)[number];

export function investigationPrompt(selection: ReturnType<typeof prepareCognitiveSelection>) {
  return {
    ...selection,
    system: [
      "Interpret the complete objective before nominating tools. A calculation is optional. Choose ENGINEERING_RESULT for a tool-backed result.",
      "For a conceptual explanation or causal hypothesis, nominate relevant published evidence if available. State a brief proposed finding in answer. Treat causal explanations as hypotheses unless established by observations.",
      "Use MISSING_PHYSICAL_EVIDENCE when observations or a controlled comparison are prerequisites. Use NO_APPLICABLE_RELATIONSHIP when no offered engineering tool fits, or UNRESOLVED when no finding can be supported.",
      "Do not assert safety, fitment, repair authorization, specifications, or advice to perform physical actions.",
      selection.system,
    ].join(" "),
    schema: {
      ...selection.schema,
      properties: {
        ...selection.schema.properties,
        finding: {type:"string", enum:findings},
        answer: {type:"string"},
      },
      required: [...selection.schema.required, "finding", "answer"],
    },
  };
}

export function readInvestigationEnvelope(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || !("finding" in raw) || !("answer" in raw)) return;
  const {finding, answer, ...selection} = raw;
  if (!findings.some(kind => kind === finding) || typeof answer !== "string" || answer.length > 1400) return;
  return {finding:{kind:finding as Finding, answer}, selection};
}
