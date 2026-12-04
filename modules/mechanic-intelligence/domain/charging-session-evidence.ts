export type ChargingComparisonRequirement = "ALTERNATE_COMPLETES" | "INTERRUPTION_REPEATS";

type ChargingSession = {
  mode: "AC" | "DC";
  equipmentKey: string;
  supplyKey: string;
} & (
  | { outcome: "INTERRUPTED"; phase: "HANDSHAKE" | "ENERGY_TRANSFER" }
  | { outcome: "COMPLETED" }
);

/** Keys identify equipment and supply within the evidence packet only. */
export type ChargingSessionComparison = readonly [ChargingSession, ChargingSession];

function distinctKeys(first: string, second: string) {
  const left = first.trim();
  const right = second.trim();
  return Boolean(left && right && left !== right);
}

export function chargingComparisonMeetsRequirement(
  requirement: ChargingComparisonRequirement,
  sessions?: ChargingSessionComparison,
) {
  if (sessions?.length !== 2) return false;
  const [original, alternate] = sessions;
  if (original.outcome !== "INTERRUPTED" || (original.phase !== "HANDSHAKE" && original.phase !== "ENERGY_TRANSFER")
    || (original.mode !== "AC" && original.mode !== "DC") || original.mode !== alternate.mode
    || !distinctKeys(original.equipmentKey, alternate.equipmentKey)
    || !distinctKeys(original.supplyKey, alternate.supplyKey)) return false;

  if (requirement === "ALTERNATE_COMPLETES") return alternate.outcome === "COMPLETED";
  return alternate.outcome === "INTERRUPTED" && alternate.phase === original.phase;
}
