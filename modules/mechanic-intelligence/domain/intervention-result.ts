// The location of the retest and the number of things changed bound what
// a shop can attribute to an intervention. Domain readers supply the actual
// observations and interpret a response at a wheel or cylinder.
export type InterventionConditions = {
  baseline: Readonly<Record<string, string>>;
  retest: Readonly<Record<string, string>>;
};

// Only compare the dimensions declared relevant by the baseline investigation.
// An absent retest dimension is unknown, even when the other dimensions agree.
export function compareInterventionConditions({ baseline, retest }: InterventionConditions) {
  const required = Object.entries(baseline);
  if (required.some(([key, value]) => value && retest[key] && retest[key] !== value)) return "incomparable";
  if (!required.length || required.some(([key, value]) => !value || !retest[key])) return "missing";
  return "comparable";
}

export function interventionResult<L extends string | number>(
  affected: readonly L[],
  changes: readonly string[],
  observed?: { location: L; changed: boolean },
  conditions?: InterventionConditions,
): "incomparable" | "missing" | "different-location" | "unchanged" | "single-change" | "multiple-changes" {
  if (conditions) {
    const compatibility = compareInterventionConditions(conditions);
    if (compatibility !== "comparable") return compatibility;
  }
  if (!observed || !changes.length) return "missing";
  if (!affected.includes(observed.location)) return "different-location";
  if (!observed.changed) return "unchanged";
  return changes.length === 1 ? "single-change" : "multiple-changes";
}
