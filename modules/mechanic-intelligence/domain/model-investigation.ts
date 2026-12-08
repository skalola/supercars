import { z } from "zod";
import { physicalHazardCandidates } from "./physical-action-safety";
import type { MechanicalToolSession } from "./physics/mechanical-tool-session";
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

export function investigationPrompt(
  selection: ReturnType<typeof prepareCognitiveSelection>,
  objectives: MechanicalToolSession["objectives"] = [],
) {
  const menu = objectives.map(({id, question}) => ({id, question}));
  const { $schema: _dialect, ...hazards } = z.toJSONSchema(physicalHazardCandidates);
  const fields = {
    finding: {type:"string", enum:findings},
    answer: {type:"string"},
    hazardEvidence: hazards,
    ...(menu.length && { mechanicalObjective: {type:"string", enum:["none", ...menu.map(({id}) => id)]} }),
  };
  return {
    ...selection,
    system: [
      "Interpret the complete objective before nominating tools. A calculation is optional. Choose ENGINEERING_RESULT for a tool-backed result.",
      "For a conceptual explanation or causal hypothesis, nominate relevant published evidence if available. State a brief proposed finding in answer. Treat causal explanations as hypotheses unless established by observations.",
      "Use MISSING_PHYSICAL_EVIDENCE when observations or a controlled comparison are prerequisites. Use NO_APPLICABLE_RELATIONSHIP when no offered engineering tool fits, or UNRESOLVED when no finding can be supported.",
      "Do not assert safety, fitment, repair authorization, specifications, or advice to perform physical actions.",
      "Report hazardEvidence independently of the finding. Cite exact spans and zero-based conversation turn indexes for the hazardous state and for exposure, using OBSERVATION only. Report an empty array if no active hazard or unverified prerequisite is relevant.",
      ...(menu.length ? ["If a physics objective needs a verified result or prerequisite, optionally nominate mechanicalObjective using its ID. Use none otherwise."] : []),
      selection.system,
    ].join(" "),
    user: menu.length ? JSON.stringify({...JSON.parse(selection.user), mechanicalObjectives: menu}) : selection.user,
    schema: {
      ...selection.schema,
      properties: {
        ...selection.schema.properties,
        ...fields,
      },
      required: [...selection.schema.required, ...Object.keys(fields)],
    },
  };
}

export function readInvestigationEnvelope(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || !("finding" in raw) || !("answer" in raw)) return;
  const {finding, answer, hazardEvidence, mechanicalObjective, ...selection} = raw as Record<string, unknown>;
  if (!findings.some(kind => kind === finding) || typeof answer !== "string" || answer.length > 1400) return;
  return {finding:{kind:finding as Finding, answer}, hazardEvidence, mechanicalObjective, selection};
}
