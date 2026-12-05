export type ChargingComparisonRequirement =
  | { outcome: "ALTERNATE_COMPLETES" | "INTERRUPTION_REPEATS"; mode?: "AC" | "DC" }
  | { outcome: "AC_INTERRUPTS_DC_COMPLETES" };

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
    || (original.mode !== "AC" && original.mode !== "DC") || !distinctKeys(original.equipmentKey, alternate.equipmentKey)
    || !distinctKeys(original.supplyKey, alternate.supplyKey)) return false;

  if (requirement.outcome === "AC_INTERRUPTS_DC_COMPLETES") {
    return original.mode === "AC" && alternate.mode === "DC" && alternate.outcome === "COMPLETED";
  }
  if (original.mode !== alternate.mode || (requirement.mode && original.mode !== requirement.mode)) return false;
  if (requirement.outcome === "ALTERNATE_COMPLETES") return alternate.outcome === "COMPLETED";
  return alternate.outcome === "INTERRUPTED" && alternate.phase === original.phase;
}
