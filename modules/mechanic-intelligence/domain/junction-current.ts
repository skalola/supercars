// Steady, unidirectional loads on a single feed split or return junction.
export type LoadJunction = { branches: string[]; exhaustive: boolean };
export type SegmentCurrent = { segment: string; amps: number };
export const commonSegment = "common";
const fmt = (value: number) => String(Number(value.toPrecision(6)));

type CurrentResolution = { reason: string; amps?: number; conflict?: boolean; needsInventory?: boolean };

export function currentThroughSegment(junction: LoadJunction, segment: string, observations: SegmentCurrent[]): CurrentResolution {
  const currents = new Map<string, number>();
  const conflict = { conflict: true, reason: "The reported currents disagree for this junction. Recheck the measurement locations and operating state." };
  if ((segment !== commonSegment && !junction.branches.includes(segment)) || junction.branches.includes(commonSegment)
    || new Set(junction.branches).size !== junction.branches.length || !junction.branches.length) return conflict;
  for (const { segment: key, amps } of observations) {
    if ((!junction.branches.includes(key) && key !== commonSegment) || !Number.isFinite(amps) || amps < 0) return conflict;
    if (currents.has(key) && currents.get(key) !== amps) return conflict;
    currents.set(key, amps);
  }
  const total = currents.get(commonSegment);
  const known = junction.branches.filter(b => currents.has(b));
  const sum = known.reduce((n, b) => n + currents.get(b)!, 0);
  if (!Number.isFinite(sum)) return conflict;
  const all = junction.exhaustive && known.length === junction.branches.length;
  // Allow floating-point addition noise, without inventing a meter tolerance.
  if (total !== undefined) {
    const epsilon = 8 * Number.EPSILON * Math.max(sum, total);
    if (sum - total > epsilon || (all && Math.abs(total - sum) > epsilon)) {
      const labels = known.map(b => `${b} ${fmt(currents.get(b)!)} A`).join(", ");
      return { conflict: true, reason: `The reported total is ${fmt(total)} A, but the recorded branches (${labels}) sum to ${fmt(sum)} A. These readings do not balance for the stated junction.` };
    }
  }
  const measured = currents.get(segment);
  if (measured !== undefined) return { amps: measured,
    reason: segment === commonSegment ? "The shared-wire reading already includes the branch currents."
      : `Use the measured current in the ${segment} branch for its own wire.` };
  if (segment === commonSegment && all) return { amps: sum,
    reason: `The listed branches are the only loads. Their currents add to ${known.map(b => fmt(currents.get(b)!)).join(" + ")} = ${fmt(sum)} A in the common section.` };
  if (segment !== commonSegment && junction.exhaustive && total !== undefined && known.length === junction.branches.length - 1) {
    const amps = Math.max(0, total - sum);
    return { amps, reason: `The shared section carries ${fmt(total)} A. Subtracting ${fmt(sum)} A in the other branches leaves ${fmt(amps)} A in the ${segment} branch.` };
  }
  if (!junction.exhaustive && known.length === junction.branches.length) return {
    reason: "The recorded branch currents cover the named loads. The wiring description leaves open whether other branches also carry current.",
    needsInventory: true,
  };
  return { reason: segment === commonSegment ? "A branch reading alone does not establish the total through the shared wire."
    : `The available readings do not establish how much current passed through the ${segment} branch.` };
}
