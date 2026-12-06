// The location of the retest and the number of things changed bound what
// a shop can attribute to an intervention. Domain readers supply the actual
// observations and interpret a response at a wheel or cylinder.
export function interventionResult<L extends string | number>(
  affected: readonly L[],
  changes: readonly string[],
  observed?: { location: L; changed: boolean },
): "missing" | "different-location" | "unchanged" | "single-change" | "multiple-changes" {
  if (!observed) return "missing";
  if (!affected.includes(observed.location)) return "different-location";
  if (!observed.changed) return "unchanged";
  return changes.length === 1 ? "single-change" : "multiple-changes";
}
