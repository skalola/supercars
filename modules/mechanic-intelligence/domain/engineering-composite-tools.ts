// These operations consume caller-supplied observations. They cannot establish
// vehicle-specific limits or authorize physical tests or component replacement.
const comparison = {
  inputs: ["measured dimension", "matching dimension"],
  outputUnit: "difference in the requested compatible unit",
  applicability: "A supplied reference applies to the same measurement under comparable conditions.",
  evidence: "An identified measurement and a supplied specification bound to the reference operand.",
} as const;
const definitions = {
  compare: { ...comparison, purpose: "Locate a measurement relative to a supplied reference.", equation: "measured − reference" },
  max_limit: { ...comparison, purpose: "Evaluate a supplied inclusive upper limit.", equation: "measured ≤ maximum" },
  min_limit: { ...comparison, purpose: "Evaluate a supplied inclusive lower limit.", equation: "measured ≥ minimum" },
  range: {
    purpose: "Locate a reading within or outside a supplied closed interval.",
    inputs: ["measured dimension", "matching dimension", "matching dimension"],
    outputUnit: "unit of the measurement or a compatible requested unit",
    applicability: "The lower and upper bounds apply together to the measured quantity.",
    evidence: "One supplied range passage identifies both bounds in ascending order after normalization.",
    equation: "lower ≤ measured ≤ upper",
  },
  loaded_path: {
    purpose: "Compare supply-side and return-side losses at an energized load.",
    inputs: ["voltage", "voltage", "voltage"],
    outputUnit: "V",
    applicability: "Source, feed and return terminal potentials for one energized circuit share a reference.",
    evidence: "Affirmative common reference and energized condition with three labeled distinct readings in the same turn.",
    equation: "load = feed − return; supply loss = source − feed; return loss = return",
  },
} as const;
export type CompositeOperation = keyof typeof definitions;
export const compositeToolCatalog = Object.entries(definitions).map(([id, definition]) => ({
  ...definition, id: id as CompositeOperation, version: 1, kind: "composite" as const,
  audiences: ["OWNER", "SHOP"] as const, maxOperands: definition.inputs.length,
  restrictions: "Interpret supplied measurements only. Never substitute a generated factory value.",
  safety: "Existing intake and answer safety checks apply. No physical action is authorized by this result.",
  outputSchema: "op, args, value, unit, formula, assumption, text; loaded_path also returns supply and ground losses.",
  failureReasons: ["MISSING_OR_INVALID_EVIDENCE", "INCOMPATIBLE_DIMENSION", "INVALID_OPERAND_OR_ORDER"],
}));

export function compositeOperandsSupported(op: string, count: number) {
  const entry = compositeToolCatalog.find(tool => tool.id === op);
  return !entry || count === entry.maxOperands;
}

// A reference to a possible, commanded or explicitly absent test condition
// is insufficient to establish the prerequisites of a loaded measurement.
function affirmed(text: string) {
  return !/\b(?:not|never|without|unconfirmed|unknown|unsure|if|whether|might|would|could|commanded|requested|assum(?:e|ed)|didn['’]t|wasn['’]t|isn['’]t|weren['’]t)\b/i.test(text);
}
export function reportedLoad(text: string) {
  const loadConfirmed = /\b(?:energized|under load|drawing current)\b/i.test(text)
    || /\b(?:pump|motor|blower|fan|load|actuator) (?:is|was) (?:running|operating)\b/i.test(text);
  return affirmed(text) && loadConfirmed
    && !/\b(?:de[- ]?energized|unloaded|no load|off)\b/i.test(text) && !text.trimEnd().endsWith("?");
}
export function reportedCommonReference(text: string) {
  return affirmed(text) && /\b(?:negative (?:battery )?(?:post|terminal)|battery negative|common ground)\b/i.test(text)
    && !text.trimEnd().endsWith("?");
}
